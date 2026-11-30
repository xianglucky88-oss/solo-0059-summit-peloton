import { completed } from './state.js';
import { planMotion } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';
import { processCornerEvent } from './corner-events.js';
import { OFF_REJOIN_DISTANCE } from './step-motion.js';
export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return;
  const plans = state.riders.filter(rider => rider.finish === null).map(rider => ({ rider, next:planMotion(rider, state, delta) }));
  const summits = [], finishers = [];
  for (const { rider, next } of plans) {
    const crossing = at => crossingTime(rider.position, next.position - rider.position, state.elapsed, delta, at);
    for (const marker of state.course.summits) {
      const time = crossing(marker.at);
      if (time !== null) summits.push({ rider, marker, time });
    }
    const time = crossing(state.course.length);
    if (time !== null) finishers.push({ rider, time });
    processCornerEvent(rider, state, next);
    if (next.flags.runoff) {
      rider.runoffCorners.add(next.flags.offIndex);
      next.off = { status:true, cornerIndex:next.flags.offIndex, rejoin:OFF_REJOIN_DISTANCE, reason:next.flags.runoff };
    }
    if (next.flags.rejoin) next.off = { status:false, cornerIndex:-1, rejoin:0, reason:'' };
    const { flags, mode, ...patch } = next;
    Object.assign(rider, patch);
    if (rider !== state.player && rider.energy < 72) feed(rider, state.course.feed);
  }
  state.elapsed += delta;
  awardSummits(state, summits);
  classifyFinish(state, finishers);
  if (completed(state)) state.running = false;
}
