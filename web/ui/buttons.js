import { canFeed } from '../core/feed.js';
import { completed } from '../core/state.js';
export function buttons(elements,state) {
  elements.start.disabled=completed(state);
  elements.start.textContent=state.running ? '暂停' : state.elapsed ? '继续' : '开始比赛';
  elements.feed.disabled=!state.running || !canFeed(state.player,state.course.feed);
  elements.export.disabled=!completed(state);
  elements.surface.disabled=state.running || state.elapsed > 0;
  for (const button of elements.commands.querySelectorAll('[data-pace]')) {
    button.disabled=state.player.finish !== null;
    button.setAttribute('aria-pressed',String(button.dataset.pace===state.player.pace));
  }
  for (const button of elements.riding.querySelectorAll('[data-hold]')) {
    const field = button.dataset.hold;
    button.disabled=state.player.finish !== null || state.player.off.status;
    button.setAttribute('aria-pressed',String(Boolean(state.player[field])));
  }
}
