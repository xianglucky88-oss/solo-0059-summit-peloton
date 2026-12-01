import { chronological } from './crossing.js';
import { logEvent, raceMessage } from './event-log.js';
export function classifyFinish(state, finishers) {
  for (const { rider, time } of finishers.sort(chronological)) {
    rider.finish = time;
    rider.finishEnergy = rider.energy;
    rider.position = state.course.length;
    rider.speed = 0;
    logEvent(state, raceMessage(rider, '已越线'), time);
  }
}
