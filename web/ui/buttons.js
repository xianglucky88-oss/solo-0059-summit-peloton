import { canFeed } from '../core/feed.js';
import { completed } from '../core/state.js';
import { canRequestPickup } from '../core/teamwork.js';
export function buttons(elements,state) {
  elements.start.disabled=completed(state);
  elements.start.textContent=state.running ? '暂停' : state.elapsed ? '继续' : '开始比赛';
  elements.feed.disabled=!state.running || !canFeed(state.player,state.course.feed);
  elements.pickup.disabled=!state.running || !canRequestPickup(state);
  elements.pickup.textContent=state.pickup ? '取消接应' : '叫队友接应';
  elements.pickup.setAttribute('aria-pressed',String(!!state.pickup));
  elements.export.disabled=!completed(state);
  for (const button of elements.commands.querySelectorAll('[data-pace]')) {
    button.disabled=state.player.finish !== null;
    button.setAttribute('aria-pressed',String(button.dataset.pace===state.player.pace));
  }
}
