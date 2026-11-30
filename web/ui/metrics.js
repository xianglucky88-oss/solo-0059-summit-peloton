import { formatClock } from '../core/clock.js';
import { cornerAt, cornerEntrySpeed } from '../core/handling.js';
export function metrics(target,state) {
  const player = state.player;
  const corner = cornerAt(state.course, player.position);
  const grip = corner
    ? `${Math.round(state.surface.grip * 100)}%（弯限 ${(cornerEntrySpeed(corner,state.surface)*3.6).toFixed(0)} km/h）`
    : `${Math.round(state.surface.grip * 100)}%`;
  const rows = [['比赛时间',formatClock(state.elapsed)],['里程',`${Math.max(0,player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力',`${player.energy.toFixed(0)}%`],['速度',`${(player.speed*3.6).toFixed(1)} km/h`],
    ['路面',`${state.surface.label} · 抓地 ${grip}`],
    ['当前动作',player.off.status ? '冲出骑行线·失速回线' : player.braking ? '刹车' : player.coasting ? '收力滑行' : player.pace === 'save' ? '节能' : player.pace === 'attack' ? '进攻' : '巡航'],
    ['尾流利用',`${Math.round(player.draft*100)}%`],['山顶积分',player.points]];
  target.replaceChildren(...rows.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value; return [dt,dd];
  }));
}
