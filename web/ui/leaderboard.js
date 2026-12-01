import { finishOrder } from '../core/standings.js';
import { formatClock } from '../core/clock.js';
export function leaderboard(target,state) {
  target.replaceChildren(...finishOrder(state.riders).map(rider => {
    const item=document.createElement('li');
    const position=rider.finish === null ? `${Math.max(0,Math.round(rider.position))} m` : formatClock(rider.finish);
    const energy=rider.finish === null ? '' : ` · 完赛体力 ${(rider.finishEnergy ?? rider.energy).toFixed(0)}%`;
    item.textContent=`${rider.name} · ${position} · ${rider.points} 分${energy}`;
    return item;
  }));
}
