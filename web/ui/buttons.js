import { canFeed } from '../core/feed.js';
import { completed } from '../core/state.js';
import { nextSummit, routeAt, insideLane } from '../core/lane.js';
export function buttons(elements,state) {
  elements.start.disabled=completed(state);
  elements.start.textContent=state.running ? '暂停' : state.elapsed ? '继续' : '开始比赛';
  elements.feed.disabled=!state.running || !canFeed(state.player,state.course.feed);
  elements.export.disabled=!completed(state);
  for (const button of elements.commands.querySelectorAll('[data-pace]')) {
    button.disabled=state.player.finish !== null;
    button.setAttribute('aria-pressed',String(button.dataset.pace===state.player.pace));
  }
  const marker=state.player.finish === null ? nextSummit(state,state.player) : null;
  const route=marker ? routeAt(state.player,marker) : null;
  const locked=insideLane(state,state.player) !== null;
  for (const button of elements.routes.querySelectorAll('[data-route]')) {
    const blocked=button.dataset.route==='lane' && marker !== null && state.player.position >= marker.entry && !locked;
    button.disabled=!marker || locked || blocked;
    button.setAttribute('aria-pressed',String(button.dataset.route===route));
  }
}
