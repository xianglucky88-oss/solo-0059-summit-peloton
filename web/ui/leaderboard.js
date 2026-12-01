import { finishOrder } from '../core/standings.js';
import { formatClock } from '../core/clock.js';
import { incidentLabel } from '../core/incident.js';
export function leaderboard(target,state) {
  target.replaceChildren(...finishOrder(state.riders).map(rider => {
    const item=document.createElement('li');
    let position;
    if (rider.dnf) position='退赛';
    else if (rider.finish !== null) position=formatClock(rider.finish);
    else position=`${Math.max(0,Math.round(rider.position))} m`;
    const status=incidentLabel(rider);
    item.textContent=`${rider.name} · ${position} · ${rider.points} 分${status ? ` · ${status}` : ''}`;
    return item;
  }));
}
