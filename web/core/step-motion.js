import { gradeAt } from './grade.js';
import { effort } from './effort.js';
import { spend } from './energy.js';
import { draftBonus } from './draft.js';
import { choosePace } from './opponent.js';
export function planMotion(rider, state, delta) {
  const draft = draftBonus(rider, state.riders);
  const pace = rider === state.player ? rider.pace : choosePace({ ...rider, draft }, state.course, state.elapsed);
  const { speed, burn } = effort({ ...rider, pace }, gradeAt(state.course, rider.position), draft);
  return { pace, speed, draft, from:rider.position, to:rider.position + speed * delta,
    energy:spend(rider.energy, burn, delta) };
}
