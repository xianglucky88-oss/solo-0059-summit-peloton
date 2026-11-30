import { formatClock } from '../core/clock.js';
import { partnerOf, teamFinishTime } from '../core/teams.js';
export function metrics(target,state) {
  const player = state.player;
  const partner = partnerOf(state, player);
  const teamSeconds = teamFinishTime(state, player.team);
  const gap = partner ? Math.max(0, partner.position - player.position) : 0;
  const rows = [
    ['比赛时间',formatClock(state.elapsed)],
    ['里程',`${Math.max(0,player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力',`${player.energy.toFixed(0)}%`],
    ['速度',`${(player.speed*3.6).toFixed(1)} km/h`],
    ['尾流利用',`${Math.round(player.draft*100)}%`],
    ['与队友车距', partner && partner.finish === null ? `${gap.toFixed(0)} m` : '队友已越线'],
    ['接应状态', state.pickup ? '已叫队友接应' : '未叫接应'],
    ['本队队成绩', teamSeconds === null ? '待队友越线' : formatClock(teamSeconds)],
    ['山顶积分',player.points],
  ];
  target.replaceChildren(...rows.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value; return [dt,dd];
  }));
}
