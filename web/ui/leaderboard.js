import { finishOrder } from '../core/standings.js';
import { formatClock } from '../core/clock.js';
export function leaderboard(target,state) {
  target.replaceChildren(...finishOrder(state.riders).map(rider => {
    const item=document.createElement('li');
    let position;
    if (rider.finish !== null) position=formatClock(rider.finish);
    else if (rider.out !== null) position=`${rider.out.summit}淘汰`;
    else position=`${Math.max(0,Math.round(rider.position))} m`;
    item.textContent=`${rider.name} · ${position} · ${rider.points} 分`;
    if (rider.out !== null) item.classList.add('eliminated');
    return item;
  }));
}
