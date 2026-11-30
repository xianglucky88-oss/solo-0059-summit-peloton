import { completed } from './state.js';
import { planMotion } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';
import { updateTeamOrders } from './teamwork.js';
export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return;
  updateTeamOrders(state);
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
    Object.assign(rider, next);
    if (rider !== state.player && rider.energy < 72) feed(rider, state.course.feed);
  }
  state.elapsed += delta;
  awardSummits(state, summits);
  classifyFinish(state, finishers);
  if (completed(state)) state.running = false;
}
