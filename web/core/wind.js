// Crosswind zones. `from` is the side the wind blows from; the sheltered
// (leeward) side is the opposite one. Lanes are metres from the centre line,
// positive towards the right-hand side of the road.
export function windZones(course) {
  return course.wind ?? [];
}
export function windAt(course, position) {
  // Riders stage behind the start line; treat that as the first metre.
  const at = Math.max(0, position);
  let current = null;
  for (const zone of windZones(course)) {
    if (at >= zone.start) current = zone;
    else break;
  }
  return current;
}
export function leewardSign(wind) {
  if (!wind) return 1;
  return wind.from === 'right' ? -1 : 1;
}
