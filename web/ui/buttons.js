import { canFeed } from '../core/feed.js';
import { completed } from '../core/state.js';
import { controllable, canSelect, canRequest, canStartRiding } from '../core/pace.js';
export function buttons(elements, state) {
  elements.start.disabled = completed(state);
  elements.start.textContent = state.running ? '暂停' : state.elapsed ? '继续' : '开始比赛';
  elements.export.disabled = !completed(state);

  const selected = state.riders.find(r => r.id === state.selectedId);
  // 车手切换
  for (const button of elements.selectrider.querySelectorAll('[data-select]')) {
    const rider = state.riders.find(r => r.id === button.dataset.select);
    button.disabled = !canSelect(state, rider);
    button.setAttribute('aria-pressed', String(rider.id === state.selectedId));
  }
  // 档位：只对可控的选中车手生效
  const paceEnabled = Boolean(selected) && controllable(state, selected);
  for (const button of elements.commands.querySelectorAll('[data-pace]')) {
    button.disabled = !paceEnabled;
    button.setAttribute('aria-pressed', String(Boolean(selected) && button.dataset.pace === selected.pace));
  }
  elements.feed.disabled = !state.running || !selected || !canFeed(selected, state.course.feed);
  // 接力指令
  elements.startride.disabled = !state.running || !canStartRiding(state);
  elements.requesthandoff.disabled = !state.running || !canRequest(state);
  elements.requesthandoff.textContent = state.playerTeam.requested ? '已请求交棒' : '提前请求交棒';
}
