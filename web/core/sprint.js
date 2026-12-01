import { chronological } from './crossing.js';
import { logEvent, raceMessage } from './event-log.js';
const awards = [5,3,1];
// 只处理去程穿越：回程经过山口（summit-return）不会进入这里，因此不重复计分
export function awardSummits(state, crossings) {
  for (const { rider, at, time } of crossings.sort(chronological)) {
    const marker = state.course.summits.find(item => item.at === at);
    const arrivals = state.summits.get(at);
    const points = awards[arrivals.length] ?? 0;
    arrivals.push(rider.id);
    rider.points += points;
    if (points) logEvent(state, raceMessage(rider, `${marker.name} +${points} 分`), time);
  }
}
