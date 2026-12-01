import { clampLane, laneBounds } from './road.js';
import { draftReach, wakeOffset } from './draft.js';
import { leewardSign, windAt } from './wind.js';

export function choosePace(rider, course, elapsed) {
  if (rider.energy < 16) return 'save';
  const summit = course.summits.find(marker => marker.at > rider.position);
  const approaching = summit && summit.at - rider.position < 190;
  if (course.length - rider.position < 250 || (approaching && rider.energy > 65)) return 'attack';
  if (rider.draft > .55 && rider.energy < 45 && Math.floor(elapsed / 8) % 3 === 1) return 'save';
  return 'race';
}

// Echelon line: with nobody ahead the rider hugs the windward edge; behind
// another rider they aim for that rider's leeward shoulder.
export function chooseLine(rider, course, riders) {
  const wind = windAt(course, rider.position);
  if (!wind) { rider.targetLane = 0; return; }
  const side = leewardSign(wind);
  let ahead = null;
  for (const other of riders) {
    if (other === rider || other.finish !== null) continue;
    const gap = other.position - rider.position;
    if (gap > .25 && gap <= draftReach && (!ahead || gap < ahead.gap)) ahead = { rider: other, gap };
  }
  const [low, high] = laneBounds(course, rider.position);
  const wanted = ahead ? (ahead.rider.lane ?? 0) + side * wakeOffset : -side * Math.max(-low, high);
  rider.targetLane = Math.max(low, Math.min(high, wanted));
}
