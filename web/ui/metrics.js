import { formatClock } from '../core/clock.js';
const paceLabel = name => ({save:'节能',race:'巡航',attack:'进攻'}[name] ?? name);
export function metrics(target,state) {
  const player = state.player;
  const rows = [['比赛时间',formatClock(state.elapsed)],['里程',`${Math.max(0,player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力',`${player.energy.toFixed(0)}%`],['速度',`${(player.speed*3.6).toFixed(1)} km/h`],['尾流利用',`${Math.round(player.draft*100)}%`],['山顶积分',player.points]];
  if (player.neutral) rows.push(['当前意图',`中立中，放行后生效：${paceLabel(player.intent)}`]);
  target.replaceChildren(...rows.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value; return [dt,dd];
  }));
}
