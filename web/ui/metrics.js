import { formatClock } from '../core/clock.js';
import { rideStatus } from '../core/ride-status.js';
export function metrics(target,state) {
  const player = state.player;
  const status = rideStatus(player,state.riders,state.course);
  const rows = [
    ['比赛时间',formatClock(state.elapsed)],['里程',`${Math.max(0,player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力',`${player.energy.toFixed(0)}%`],['速度',`${(player.speed*3.6).toFixed(1)} km/h`],
    ['走线',status.lane],['侧风',status.windLabel],['跟车状态',status.label,status.tone],
    ['尾流利用',`${Math.round(player.draft*100)}%`],['山顶积分',player.points],
  ];
  target.replaceChildren(...rows.flatMap(([label,value,tone]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value;
    if (tone) dd.className=`tone-${tone}`;
    return [dt,dd];
  }));
}
