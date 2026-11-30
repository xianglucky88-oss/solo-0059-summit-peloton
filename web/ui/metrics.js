import { formatClock } from '../core/clock.js';

export function metrics(target, state) {
  const player = state.player;
  const inField = player.inField !== false;
  const rows = [['比赛时间', formatClock(state.elapsed)]];
  if (!inField && state.stage === 2) {
    rows.push(['状态', '未入围 · 观赛中']);
  } else if (state.stage === 2 && !player.started && player.finish === null) {
    rows.push(['状态', `等待发车 · T+${player.startOffset} 秒`]);
  }
  rows.push(
    ['里程', `${Math.max(0, player.position).toFixed(0)} / ${state.course.length} m`],
    ['体力', `${player.energy.toFixed(0)}%`],
    ['速度', `${(player.speed * 3.6).toFixed(1)} km/h`],
    ['尾流利用', `${Math.round(player.draft * 100)}%`],
    ['本段山顶积分', player.points],
  );
  target.replaceChildren(...rows.flatMap(([label, value]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = label; dd.textContent = value; return [dt, dd];
  }));
}
