import { direction } from './road.js';
// 只有同向、同车道、且在骑行方向前方的前车能提供尾流
export function draftBonus(rider, riders) {
  const way = direction(rider.leg);
  let best = 0;
  for (const ahead of riders) {
    if (ahead === rider || ahead.finish !== null) continue;
    if (ahead.leg !== rider.leg || ahead.lane !== rider.lane) continue;
    const gap = (ahead.position - rider.position) * way;
    if (gap > .25 && gap <= 12) best = Math.max(best, (12 - gap) / 12);
  }
  return best;
}
