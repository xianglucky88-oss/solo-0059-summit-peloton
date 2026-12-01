import { canFeed } from '../core/feed.js';
import { completed } from '../core/state.js';
import { leaderAhead } from '../core/overtake.js';
export function buttons(elements,state) {
  elements.start.disabled=completed(state);
  elements.start.textContent=state.running ? '暂停' : state.elapsed ? '继续' : '开始比赛';
  elements.feed.disabled=!state.running || !canFeed(state.player,state.course.feed);
  elements.export.disabled=!completed(state);
  for (const button of elements.commands.querySelectorAll('[data-pace]')) {
    button.disabled=state.player.finish !== null;
    button.setAttribute('aria-pressed',String(button.dataset.pace===state.player.pace));
  }
  const phase = state.player.overtake;
  const hasLeader = state.player.finish === null && !!leaderAhead(state.player, state.riders);
  elements.overtake.disabled = state.player.finish !== null || !!phase || !hasLeader;
  elements.cancelOvertake.disabled = !phase;
  elements.overtake.textContent = phase === 'waiting' ? '正在等待空档…'
    : phase ? '正在借道超车…' : '请求借道超车';
}
