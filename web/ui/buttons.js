import { canFeed } from '../core/feed.js';
import { completed } from '../core/state.js';
export function buttons(elements,state) {
  elements.start.disabled=completed(state);
  elements.start.textContent=state.running ? '暂停' : state.elapsed ? '继续' : '开始比赛';
  elements.feed.disabled=!state.running || !canFeed(state.player,state.course.feed);
  elements.export.disabled=!completed(state);
  const active=state.riders.filter(rider=>rider.finish===null).length;
  elements.neutral.disabled=!state.running || !!state.neutral || completed(state) || active<2;
  elements.release.disabled=!state.neutral;
  const intent=state.player.neutral ? state.player.intent : state.player.pace;
  for (const button of elements.commands.querySelectorAll('[data-pace]')) {
    button.disabled=state.player.finish !== null;
    button.setAttribute('aria-pressed',String(button.dataset.pace===intent));
  }
}
