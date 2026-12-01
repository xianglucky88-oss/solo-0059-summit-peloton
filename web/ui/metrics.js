import { formatClock } from '../core/clock.js';
import { failureLabel } from '../core/relay.js';
const phaseLabel = {
  waiting: '待命', riding: '预骑', racing: '竞赛', retired: '已交棒', done: '已冲线', failed: '未完成',
};
const paceLabel = { save: '节能', race: '巡航', attack: '进攻' };
function riderLine(rider) {
  const pos = rider.phase === 'waiting' ? '1700 m 待命' : `${Math.max(0, rider.position).toFixed(0)} m`;
  return `${rider.role === 'anchor' ? '首棒' : '接棒'} ${rider.name}｜${phaseLabel[rider.phase] ?? rider.phase}｜`
    + `${pos}｜体力 ${rider.energy.toFixed(0)}%｜${paceLabel[rider.pace] ?? rider.pace}`
    + (rider.finish !== null ? `｜冲线 ${formatClock(rider.finish)}` : '');
}
export function metrics(target, state) {
  const rows = [['比赛时间', formatClock(state.elapsed)]];
  for (const team of state.teams) {
    const baton = team.status === 'handed' ? team.receiver.name : team.anchor.name;
    let head = `${team.name}｜持棒：${baton}`;
    if (team.status === 'handed') head += `｜交棒 ${team.handoff.position.toFixed(0)}m @ ${formatClock(team.handoff.time)}`;
    if (team.status === 'failed') head += `｜${failureLabel(team)}`;
    if (team.requested && team.status === 'racing') head += '｜交棒请求已发';
    rows.push([head, ''], [riderLine(team.anchor), ''], [riderLine(team.receiver), '']);
  }
  target.replaceChildren(...rows.flatMap(([label, value]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = label; dd.textContent = value;
    dt.classList.add('metric-head');
    return [dt, dd];
  }));
}
