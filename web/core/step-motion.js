import { gradeAt } from './grade.js';
import { effort } from './effort.js';
import { spend } from './energy.js';
import { draftBonus } from './draft.js';
import { teamPace, leadTargetSpeed } from './teamwork.js';
export function planMotion(rider, state, delta) {
  const draft = draftBonus(rider, state.riders);
  const pace = rider === state.player ? rider.pace : teamPace(rider, state);
  // 带骑中的前车按凝聚力目标压速，速度与体耗同步下降
  const cap = rider !== state.player && rider.order === 'lead' ? leadTargetSpeed(state, rider) : null;
  const { speed, burn } = effort({ ...rider, pace }, gradeAt(state.course, rider.position), draft, cap);
  return { pace, speed, draft, energy:spend(rider.energy, burn, delta), position:rider.position + speed * delta };
}
