import { finishOrder, officialTime } from '../core/standings.js';
import { formatClock } from '../core/clock.js';
export function leaderboard(target,state) {
  target.replaceChildren(...finishOrder(state.riders).map((rider,index) => {
    const item=document.createElement('li');
    let detail;
    if (rider.finish === null) {
      detail=`${Math.max(0,Math.round(rider.position))} m`;
      if (rider.penalty) detail+=` · 罚时 ${rider.penalty} 秒`;
    } else {
      detail=`越线 ${formatClock(rider.finish)} · 罚时 ${rider.penalty} 秒 · 正式 ${formatClock(officialTime(rider))}`;
    }
    item.textContent=`${index + 1}. ${rider.name} · ${detail} · ${rider.points} 分`;
    return item;
  }));
}
