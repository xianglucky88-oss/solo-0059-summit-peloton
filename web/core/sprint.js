import { logEvent, raceMessage } from './event-log.js';
const awards = [5,3,1];
export function awardSummit(state, rider, marker, time=state.elapsed) {
  const arrivals = state.summits.get(marker.at);
  const points = awards[arrivals.length] ?? 0;
  arrivals.push(rider.id);
  rider.points += points;
  if (points) logEvent(state, raceMessage(rider, `${marker.name} +${points} 分`), time);
  return points;
}
