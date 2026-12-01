import { gradeAt } from './grade.js';
import { effort } from './effort.js';
import { spend } from './energy.js';
import { draftDetail } from './draft.js';
import { choosePace } from './opponent.js';

export function planMotion(rider, state, delta, wind = null) {
  const detail = draftDetail(rider, state.riders, wind);
  const draft = detail.bonus;
  const pace = rider === state.player ? rider.pace : choosePace({ ...rider, draft }, state.course, state.elapsed);
  const { speed, burn } = effort({ ...rider, pace }, gradeAt(state.course, rider.position), draft);
  return {
    pace, speed, draft, quality: detail.quality, lead: detail.ahead?.id ?? null,
    tuck: detail.quality > 0,
    energy: spend(rider.energy, burn, delta), position: rider.position + speed * delta,
  };
}
