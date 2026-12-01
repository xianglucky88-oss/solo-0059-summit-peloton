import { completed } from './state.js';
import { planMotion } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';
import { segmentCrossings, applySegmentCrossings, syncSegmentState } from './segment.js';
export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return;
  syncSegmentState(state);
  const plans = state.riders.filter(rider => rider.finish === null).map(rider => ({ rider, next:planMotion(rider, state, delta) }));
  for (const plan of plans) plan.crossing = at => crossingTime(plan.rider.position, plan.next.position - plan.rider.position, state.elapsed, delta, at);
  const summits = [], finishers = [];
  // Resolve every gate event across all riders by its true sub-frame time, so
  // two riders crossing in the same update are still ordered correctly.
  const timingEvents = segmentCrossings(state, plans, state.elapsed, delta);
  // Apply before positions move so gate energy can be interpolated across the
  // update rather than read after the full delta has been spent.
  applySegmentCrossings(state, timingEvents, state.elapsed, delta);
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
