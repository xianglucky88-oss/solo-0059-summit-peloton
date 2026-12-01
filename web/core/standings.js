import { progressAt } from './road.js';
// 未完赛时按已完成赛程（去程+回程里程）排序；完赛后按回到起点的真实时刻
export function finishOrder(riders, course) {
  return [...riders].sort((a,b) => {
    if (a.finish === null && b.finish === null) return progressAt(b, course) - progressAt(a, course) || a.id.localeCompare(b.id);
    return (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.id.localeCompare(b.id);
  });
}
export function mountainOrder(riders) {
  return [...riders].sort((a,b) => b.points - a.points || (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.id.localeCompare(b.id));
}
