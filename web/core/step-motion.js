import { gradeAt } from './grade.js';
import { effort } from './effort.js';
import { spend } from './energy.js';
import { draftBonus } from './draft.js';
import { choosePace } from './opponent.js';
import { chasePaceFor } from './segment.js';
export function planMotion(rider, state, delta) {
  const draft = draftBonus(rider, state.riders);
  let pace = rider.pace;
  if (rider !== state.player) {
    // A rider chasing the timing table overrides the normal plan only while
    // riding inside the timed segment and only when a chase is actually viable.
    const chase = rider.chasesSegment ? chasePaceFor(state, rider) : null;
    pace = chase ?? choosePace({ ...rider, draft }, state.course, state.elapsed);
  }
  const { speed, burn } = effort({ ...rider, pace }, gradeAt(state.course, rider.position), draft);
  return { pace, speed, draft, energy:spend(rider.energy, burn, delta), position:rider.position + speed * delta };
}
