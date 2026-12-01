import { chronological } from './crossing.js';
import { logEvent, raceMessage } from './event-log.js';
export function classifyFinish(state, finishers) {
  for (const { rider, time } of finishers.sort(chronological)) {
    if (rider.finish !== null) continue;
    rider.finish = time;
    rider.position = state.course.length;
    rider.speed = 0;
    rider.phase = 'done';
    logEvent(state, raceMessage(rider, '已越线'), time);
  }
}
