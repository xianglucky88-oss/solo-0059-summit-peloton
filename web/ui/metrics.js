import { formatClock } from '../core/clock.js';
import { bestSegmentTime, segmentResults } from '../core/segment.js';
export function metrics(target,state) {
  const player = state.player;
  const segment = player.segment;
  const best = bestSegmentTime(state);
  const timing = segment && !segment.result
    ? `计时中 ${formatClock(state.elapsed - segment.entryTime)}${segment.target !== null ? ` / 目标 ${formatClock(segment.target)}` : ''}`
    : segment?.result ? formatClock(segment.result.seconds) : '—';
  const rows = [['比赛时间',formatClock(state.elapsed)],['里程',`${Math.max(0,player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力',`${player.energy.toFixed(0)}%`],['速度',`${(player.speed*3.6).toFixed(1)} km/h`],['尾流利用',`${Math.round(player.draft*100)}%`],['山顶积分',player.points],
    ['北坡计时',timing],['北坡最快',best ? formatClock(best.seconds) : '—']];
  target.replaceChildren(...rows.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value; return [dt,dd];
  }));
}
