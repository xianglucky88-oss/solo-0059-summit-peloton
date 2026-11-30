import { finishOrder, teamOrder } from '../core/standings.js';
import { teams, teamName } from '../core/teams.js';
import { formatClock } from '../core/clock.js';

const orderText = { wait:'等候中', lead:'带骑中' };

function riderLine(state, rider) {
  const item = document.createElement('li');
  item.className = `rider team-${rider.team}`;
  const place = rider.finish === null ? `${Math.max(0, Math.round(rider.position))} m` : `个人 ${formatClock(rider.finish)}`;
  const tag = rider.order ? ` · ${orderText[rider.order]}` : '';
  const draft = rider.draft > .05 ? ` · 尾流${Math.round(rider.draft * 100)}%` : '';
  item.textContent = `${rider.name} · ${place} · ${(rider.speed * 3.6).toFixed(0)} km/h · 体力${rider.energy.toFixed(0)}% · ${rider.points}分${tag}${draft}`;
  return item;
}

export function leaderboard(target, state) {
  target.replaceChildren();
  const order = finishOrder(state.riders);
  for (const team of teams) {
    const head = document.createElement('li');
    head.className = `team-head team-${team.id}`;
    const rank = teamOrder(state).findIndex(t => t.id === team.id) + 1;
    const teamSeconds = state.teamResults.get(team.id);
    const teamText = teamSeconds === null ? '队成绩待第二人越线' : `队成绩 ${formatClock(teamSeconds)}（第 ${rank} 队）`;
    head.textContent = `${teamName(team.id)} · ${teamText}`;
    target.append(head);
    for (const rider of order.filter(r => r.team === team.id)) target.append(riderLine(state, rider));
  }
}
