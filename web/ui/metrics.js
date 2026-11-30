import { formatClock } from '../core/clock.js';
import { riderState } from '../core/lane.js';
export function metrics(target,state) {
  const player = state.player;
  const route = riderState(state,player).label || '主路';
  const rows = [['比赛时间',formatClock(state.elapsed)],['里程',`${Math.max(0,player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力',`${player.energy.toFixed(0)}%`],['速度',`${(player.speed*3.6).toFixed(1)} km/h`],['尾流利用',`${Math.round(player.draft*100)}%`],
    ['当前走法',route],['山顶积分',player.points]];
  target.replaceChildren(...rows.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value; return [dt,dd];
  }));
}
