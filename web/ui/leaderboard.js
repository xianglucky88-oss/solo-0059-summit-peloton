import { finishOrder } from '../core/standings.js';
import { formatClock } from '../core/clock.js';
import { progressAt } from '../core/road.js';
const legTag = { out:'去', return:'回' };
export function leaderboard(target,state) {
  target.replaceChildren(...finishOrder(state.riders,state.course).map(rider => {
    const item=document.createElement('li');
    const position=rider.finish === null ? `${Math.round(progressAt(rider,state.course))} m · ${legTag[rider.leg]}` : formatClock(rider.finish);
    item.textContent=`${rider.name} · ${position} · ${rider.points} 分`;
    return item;
  }));
}
