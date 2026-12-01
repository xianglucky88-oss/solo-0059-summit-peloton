import { canFeed } from '../core/feed.js';
import { completed } from '../core/state.js';
export function buttons(elements,state) {
  elements.start.disabled=completed(state);
  elements.start.textContent=state.running ? '暂停' : state.elapsed ? '继续' : '开始比赛';
  elements.feed.disabled=!state.running || !canFeed(state.player,state.course.feed);
  elements.export.disabled=!completed(state);
  const mode = elements.mode;
  if (mode && mode.value !== state.mode) mode.value = state.mode;
  const playerDone = state.player.finish !== null || state.player.out !== null;
  for (const button of elements.commands.querySelectorAll('[data-pace]')) {
    button.disabled=playerDone;
    button.setAttribute('aria-pressed',String(button.dataset.pace===state.player.pace));
  }
}
