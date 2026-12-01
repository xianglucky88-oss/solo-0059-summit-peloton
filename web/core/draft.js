// 仅 racing 阶段的车手参与尾流：
// 待命/预骑的接棒人不与车列互相产生尾流；已交棒退出或失败的车手也不参与。
export function draftBonus(rider, riders) {
  if (rider.phase !== 'racing') return 0;
  let best = 0;
  for (const ahead of riders) {
    if (ahead.phase !== 'racing' || ahead === rider) continue;
    const gap = ahead.position - rider.position;
    if (gap > .25 && gap <= 12) best = Math.max(best, (12 - gap) / 12);
  }
  return best;
}
