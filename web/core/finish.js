import { chronological } from './crossing.js';
import { logRaceEvent, raceMessage } from './event-log.js';
export function classifyFinish(state, finishers) {
  for (const { rider, time } of finishers.sort(chronological)) {
    rider.finish = time;
    rider.position = state.course.length;
    rider.speed = 0;
    logRaceEvent(state, rider, raceMessage(rider, '已越线'), time);
  }
}
