import { chronological } from './crossing.js';
import { logRaceEvent, raceMessage } from './event-log.js';
const awards = [5,3,1];
export function awardSummits(state, crossings) {
  for (const { rider, marker, time } of crossings.sort(chronological)) {
    const arrivals = state.summits.get(marker.at);
    const points = awards[arrivals.length] ?? 0;
    arrivals.push(rider.id);
    rider.points += points;
    if (points) logRaceEvent(state, rider, raceMessage(rider, `${marker.name} +${points} 分`), time);
  }
}
