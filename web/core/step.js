import { completed } from './state.js';
import { planMotion } from './step-motion.js';
import { stepRace } from './race-log.js';
import { feed } from './feed.js';
export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return false;
  const plans = state.riders.filter(rider => rider.finish === null)
    .map(rider => ({ rider, before:rider.position, next:planMotion(rider, state, delta) }));
  for (const { rider, next } of plans) {
    Object.assign(rider, next);
    if (rider !== state.player && rider.energy < 72) feed(rider, state.course.feed);
  }
  // Race time still marks the start of the interval here, so crossings and
  // passes can be timestamped inside it rather than at the refresh boundary.
  stepRace(state, plans, delta);
  state.elapsed += delta;
  if (completed(state)) state.running = false;
  return true;
}
