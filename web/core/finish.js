import { chronological } from './crossing.js';
import { logEvent, raceMessage } from './event-log.js';
// 回到起点（里程 0）才计完赛，按真实越线时刻排名
export function classifyFinish(state, finishers) {
  for (const { rider, time } of finishers.sort(chronological)) {
    rider.finish = time;
    rider.position = 0;
    rider.speed = 0;
    logEvent(state, raceMessage(rider, '已回到起点完赛'), time);
  }
}
