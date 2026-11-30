import { gradeAt } from './grade.js';
import { effort } from './effort.js';
import { spend } from './energy.js';
import { draftBonus } from './draft.js';
import { choosePace } from './opponent.js';
export function planMotion(rider, state, delta) {
  const draft = draftBonus(rider, state.riders);
  const pace = rider.id === state.player.id ? rider.pace : choosePace({ ...rider, draft }, state.course, state.elapsed);
  const { speed, burn } = effort({ ...rider, pace }, gradeAt(state.course, rider.position), draft);
  return { pace, speed, draft, energy:spend(rider.energy, burn, delta), position:rider.position + speed * delta };
}
