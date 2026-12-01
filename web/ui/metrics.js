import { formatClock } from '../core/clock.js';
import { progressAt } from '../core/road.js';
import { overtakeStatusText } from '../core/overtake-command.js';
const legText = { out:'去程 · 上坡向折返点', return:'回程 · 下坡向起点' };
export function metrics(target,state) {
  const player = state.player;
  const rows = [
    ['比赛时间',formatClock(state.elapsed)],
    ['赛程',`${Math.max(0,progressAt(player,state.course)).toFixed(0)} / ${state.course.length} m`],
    ['地面里程',`${Math.max(0,player.position).toFixed(0)} m（${legText[player.leg]}）`],
    ['体力',`${player.energy.toFixed(0)}%`],
    ['速度',`${(player.speed*3.6).toFixed(1)} km/h`],
    ['尾流利用',`${Math.round(player.draft*100)}%`],
    ['山顶积分',player.points],
    ['车道/超车',player.overtake ? overtakeStatusText[player.overtake] : '留在本方车道'],
  ];
  target.replaceChildren(...rows.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value; return [dt,dd];
  }));
}
