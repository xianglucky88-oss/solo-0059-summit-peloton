import { gradeAt } from './grade.js';
import { effort } from './effort.js';
import { spend } from './energy.js';

const PROJECT_LIMIT = 40;
const PROJECT_STEP = .2;

// 以指定配速沿同一段坡向山口外推，估计过线时刻与过线时剩余体力。
// 与正式推进共用同一套 effort/spend 计算，仅做前向估计；
// 途中坡段发生变化或在估计上限内无法到达时返回 null。
export function projectCrossing(rider, course, targetAt, chosenPace) {
  let position = rider.position;
  let energy = rider.energy;
  let elapsed = 0;
  const startGrade = gradeAt(course, rider.position);
  while (position < targetAt) {
    const grade = gradeAt(course, position);
    if (grade !== startGrade) return null;
    const { speed, burn } = effort({ ...rider, pace:chosenPace }, grade, 0);
    const step = Math.min(PROJECT_STEP, (targetAt - position) / speed);
    position += speed * step;
    energy = spend(energy, burn, step);
    elapsed += step;
    if (elapsed > PROJECT_LIMIT) return null;
  }
  return { time:elapsed, energy };
}
