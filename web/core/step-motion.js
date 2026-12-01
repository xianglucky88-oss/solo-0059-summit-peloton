import { gradeAt } from './grade.js';
import { effort } from './effort.js';
import { spend } from './energy.js';
import { draftBonus } from './draft.js';
import { chooseAnchorPace } from './opponent.js';
// 等待中的接棒人、已退出/失败/完赛的车手没有骑行计划
export function planStep(rider, state, delta) {
  if (rider.phase === 'waiting' || rider.phase === 'retired' || rider.phase === 'failed' || rider.finish !== null) return null;
  const draft = draftBonus(rider, state.riders);
  // 电脑接棒人的档位由 controlCpuTeam 按会合策略设定；只有首棒用通用配速 AI
  const pace = rider.team === 'cpu' && rider.role === 'anchor'
    ? chooseAnchorPace({ ...rider, draft }, state.course, state.elapsed)
    : rider.pace;
  const { speed, burn } = effort({ ...rider, pace }, gradeAt(state.course, rider.position), draft);
  return { pace, speed, draft,
    energy:spend(rider.energy, burn, delta),
    position:rider.position + speed * delta };
}
