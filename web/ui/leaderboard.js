import { finishOrder } from '../core/standings.js';
import { formatClock } from '../core/clock.js';
import { riderState } from '../core/lane.js';
export function leaderboard(target,state) {
  target.replaceChildren(...finishOrder(state.riders).map(rider => {
    const item=document.createElement('li');
    const position=rider.finish === null ? `${Math.max(0,Math.round(rider.position))} m` : formatClock(rider.finish);
    const note=rider.finish === null ? riderState(state,rider).label : '';
    item.textContent=`${rider.name} · ${position} · ${rider.points} 分${note ? ` · ${note}` : ''}`;
    return item;
  }));
}
