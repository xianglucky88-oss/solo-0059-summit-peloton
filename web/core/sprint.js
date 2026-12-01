import { chronological } from './crossing.js';
import { logEvent, raceMessage } from './event-log.js';
const awards = [5,3,1];
export function awardSummits(state, crossings) {
  for (const { rider, marker, time } of crossings.sort(chronological)) {
    const key = `${rider.id}@${marker.at}`;
    if (state.seenMarkers.has(key)) continue;
    state.seenMarkers.add(key);
    const arrivals = state.summits.get(marker.at);
    const points = awards[arrivals.length] ?? 0;
    arrivals.push({ rider:rider.id, time });
    rider.points += points;
    if (points) logEvent(state, raceMessage(rider, `${marker.name} +${points} 分`), time);
  }
}
