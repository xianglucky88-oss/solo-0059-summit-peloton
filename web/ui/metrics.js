import { formatClock } from '../core/clock.js';
export function metrics(target,state) {
  const player = state.player;
  const modeText = state.mode === 'visual' ? '目视赛' : '普通赛';
  const rows = [['比赛模式',modeText],['比赛时间',formatClock(state.elapsed)],['里程',`${Math.max(0,player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力',`${player.energy.toFixed(0)}%`],['速度',`${(player.speed*3.6).toFixed(1)} km/h`],['尾流利用',`${Math.round(player.draft*100)}%`],['山顶积分',player.points]];
  if (state.mode === 'visual' && !state.riders.every(rider => rider.finish !== null)) {
    const count = state.visible.get(player.id)?.size ?? 0;
    rows.splice(1, 0, ['当前看见对手', `${count} 人`]);
  }
  target.replaceChildren(...rows.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value; return [dt,dd];
  }));
}
