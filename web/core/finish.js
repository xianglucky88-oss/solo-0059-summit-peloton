import { chronological } from './crossing.js';
import { logEvent, raceMessage } from './event-log.js';
import { gatherBlockers } from './neutral.js';
export function classifyFinish(state, finishers) {
  for (const { rider, time } of finishers.sort(chronological)) {
    rider.finish = time;
    rider.position = state.course.length;
    rider.speed = 0;
    rider.neutral = false;
    logEvent(state, raceMessage(rider, '已越线'), time);
  }
  if (state.neutral && finishers.length) {
    if (!state.riders.some(rider => rider.finish === null)) {
      logEvent(state, '全部车手已越线，中立结束。');
      return;
    }
    const left = gatherBlockers(state).length === 0;
    const note = left ? '车群已收拢，可放行' : '越线车手已退出车群，等待其余车手收拢';
    logEvent(state, `有人越线，中立继续：${note}。`);
  }
}
