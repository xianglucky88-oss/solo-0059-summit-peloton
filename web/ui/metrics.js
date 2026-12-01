import { formatClock } from '../core/clock.js';
import { gateStatus } from '../core/gate.js';

function gateRows(state) {
  if (state.mode !== 'cutoff') return [];
  const rows = [];
  for (const gate of state.gates.values()) {
    const status = gateStatus(gate, state.elapsed);
    let value;
    if (status === 'pending') value = '未开';
    else if (status === 'open') value = `开启 · 剩 ${Math.max(0, gate.close - state.elapsed).toFixed(1)} 秒`;
    else value = '已关门';
    rows.push([`${gate.marker.name}关门`, value]);
  }
  return rows;
}

export function metrics(target,state) {
  const player = state.player;
  const rows = [['比赛时间',formatClock(state.elapsed)],['里程',`${Math.max(0,player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力',`${player.energy.toFixed(0)}%`],['速度',`${(player.speed*3.6).toFixed(1)} km/h`],['尾流利用',`${Math.round(player.draft*100)}%`],['山顶积分',player.points]];
  if (player.out) rows.push(['参赛状态',`已在${player.out.summit}被淘汰`]);
  else if (player.finish !== null) rows.push(['参赛状态','已完赛']);
  else rows.push(['参赛状态','参赛中']);
  rows.push(...gateRows(state));
  target.replaceChildren(...rows.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value;
    if (label.endsWith('关门')) dd.classList.add('gate');
    return [dt,dd];
  }));
}
