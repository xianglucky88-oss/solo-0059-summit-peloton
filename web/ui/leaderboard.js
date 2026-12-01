import { teamOrder } from '../core/standings.js';
import { formatClock } from '../core/clock.js';
import { failureLabel } from '../core/relay.js';
export function leaderboard(target, state) {
  target.replaceChildren(...teamOrder(state.teams).flatMap(team => {
    const head = document.createElement('li');
    head.className = 'team-head';
    const teamTime = team.status === 'handed' ? formatClock(team.receiver.finish) : '未完成';
    const points = team.anchor.points + team.receiver.points;
    head.textContent = `${team.name} · 队时 ${teamTime} · 山顶 ${points} 分`;
    const detail = document.createElement('ol');
    detail.className = 'team-detail';
    for (const rider of [team.anchor, team.receiver]) {
      const item = document.createElement('li');
      const role = rider.role === 'anchor' ? '首棒' : '接棒';
      const where = rider.finish !== null ? formatClock(rider.finish)
        : rider.phase === 'waiting' ? '1700m 待命' : `${Math.round(rider.position)} m`;
      item.textContent = `${role} ${rider.name} · ${where} · 体力 ${rider.energy.toFixed(0)}%`;
      if (team.status === 'failed') item.title = failureLabel(team);
      detail.append(item);
    }
    return [head, detail];
  }));
}
