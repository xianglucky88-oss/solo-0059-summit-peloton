import { canFeed } from '../core/feed.js';
import { pendingStage2, validInterval } from '../core/stage.js';

export function buttons(elements, state) {
  const phase = state.phase;
  const racingNow = phase === 'stage1' || phase === 'stage2';
  const playerInField = state.player.inField !== false;
  const playerActive = playerInField && state.player.finish === null;

  elements.start.disabled = !racingNow;
  if (!racingNow) elements.start.textContent = '本段已结束';
  else if (state.running) elements.start.textContent = '暂停';
  else if (state.elapsed > 0) elements.start.textContent = '继续';
  else elements.start.textContent = phase === 'stage2' ? '发车' : '开始比赛';
  elements.feed.disabled = !state.running || !racingNow || !playerActive || !canFeed(state.player, state.course.feed);
  elements.export.disabled = phase !== 'finished';

  for (const button of elements.commands.querySelectorAll('[data-pace]')) {
    button.disabled = !racingNow || !playerActive;
    button.setAttribute('aria-pressed', String(button.dataset.pace === state.player.pace));
  }

  const pending = pendingStage2(state);
  elements.interval.disabled = phase !== 'prep' && phase !== 'stage2-ready';
  if (document.activeElement !== elements.interval) elements.interval.value = String(pending.interval);
  elements.advance.disabled = phase !== 'stage1-results';
  elements.back.disabled = phase !== 'prep' && phase !== 'stage2-ready';
  elements.confirm.disabled = phase !== 'prep' && phase !== 'stage2-ready';
  elements.confirm.textContent = pending.confirmed ? '重新确认发车安排' : '确认发车安排';
  elements.next.disabled = !(pending.confirmed && (phase === 'stage2-ready' || phase === 'prep'));
}
