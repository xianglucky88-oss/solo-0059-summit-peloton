import { formatClock } from '../core/clock.js';
import { incidentLabel, REPAIR_SECONDS } from '../core/incident.js';
export function metrics(target,state) {
  const player = state.player;
  const incident = player.incident;
  let repair = '—';
  if (incident && incident.repairUntil !== null) {
    repair = `${formatClock(incident.repairUntil)}（还剩 ${Math.max(0, incident.repairUntil - state.elapsed).toFixed(1)} s，共 ${REPAIR_SECONDS} s）`;
  }
  const rows = [['比赛时间',formatClock(state.elapsed)],['里程',`${Math.max(0,player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力',`${player.energy.toFixed(0)}%`],['速度',`${(player.speed*3.6).toFixed(1)} km/h`],['尾流利用',`${Math.round(player.draft*100)}%`],['山顶积分',player.points],
    ['故障状态',incidentLabel(player) || '正常'],['换车',repair]];
  target.replaceChildren(...rows.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value; return [dt,dd];
  }));
}
