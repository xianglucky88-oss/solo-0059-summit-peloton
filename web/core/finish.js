import { logEvent, raceMessage } from './event-log.js';
export function classifyFinish(state, { rider, time }) {
  rider.finish = time;
  rider.position = state.course.length;
  rider.speed = 0;
  logEvent(state, raceMessage(rider, '已越线'), time);
}
