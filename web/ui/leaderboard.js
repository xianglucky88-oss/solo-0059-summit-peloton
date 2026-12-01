import { finishOrder } from '../core/standings.js';
import { segmentResults } from '../core/segment.js';
import { formatClock } from '../core/clock.js';
export function leaderboard(target,state) {
  const timed = new Map(segmentResults(state).map((result,index) => [result.riderId, { result, rank:index + 1 }]));
  target.replaceChildren(...finishOrder(state.riders).map(rider => {
    const item=document.createElement('li');
    const position=rider.finish === null ? `${Math.max(0,Math.round(rider.position))} m` : formatClock(rider.finish);
    const entry=timed.get(rider.id);
    const segment=entry ? ` · 北坡 #${entry.rank} ${formatClock(entry.result.seconds)}`
      : rider.segment && !rider.segment.result ? ' · 北坡计时中' : '';
    item.textContent=`${rider.name} · ${position} · ${rider.points} 分${segment}`;
    return item;
  }));
}
