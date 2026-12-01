import { canFeed } from '../core/feed.js';
import { completed } from '../core/state.js';
export function buttons(elements,state) {
  const player = state.player;
  elements.start.disabled=completed(state);
  elements.start.textContent=state.running ? '暂停' : state.elapsed ? '继续' : '开始比赛';
  elements.feed.disabled=!state.running || !canFeed(player,state.course.feed);
  elements.export.disabled=!completed(state);
  for (const button of elements.commands.querySelectorAll('[data-pace]')) {
    button.disabled=player.finish !== null || player.dnf || player.incident !== null;
    button.setAttribute('aria-pressed',String(button.dataset.pace===player.pace));
  }
  const beforeStart = state.elapsed === 0;
  elements.incidentSetup.disabled = !beforeStart;
  elements.incidentRider.disabled = !beforeStart;
  elements.punctureAt.disabled = !beforeStart;
  elements.armPuncture.disabled = !beforeStart;
  elements.changeBike.disabled=player.incident === null || player.incident.applied || player.finish !== null || player.dnf;
  elements.retire.disabled=player.finish !== null || player.dnf;
}
