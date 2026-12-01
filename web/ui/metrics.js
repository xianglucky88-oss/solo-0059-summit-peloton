import { formatClock } from '../core/clock.js';
import { remainingGrace, inSoloZone } from '../core/solo.js';
export function metrics(target,state) {
  const player = state.player;
  const solo = inSoloZone(state.course,player.position);
  const grace = !solo ? '区外'
    : player.followPenalized ? '已罚'
    : player.following ? `${remainingGrace(player).toFixed(1)} 秒` : '未跟车';
  const rows = [['比赛时间',formatClock(state.elapsed)],['里程',`${Math.max(0,player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力',`${player.energy.toFixed(0)}%`],['速度',`${(player.speed*3.6).toFixed(1)} km/h`],['尾流利用',`${Math.round(player.draft*100)}%`],['山顶积分',player.points],
    ['独骑宽限',grace],['独骑罚时',`${player.penalty} 秒`]];
  target.replaceChildren(...rows.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value; return [dt,dd];
  }));
}
