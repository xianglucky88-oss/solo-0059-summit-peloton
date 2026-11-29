export function choosePace(rider, course, elapsed) {
  if (rider.energy < 16) return 'save';
  const summit = course.summits.find(marker => marker.at > rider.position);
  const approaching = summit && summit.at - rider.position < 190;
  if (course.length - rider.position < 250 || (approaching && rider.energy > 65)) return 'attack';
  if (rider.draft > .55 && rider.energy < 45 && Math.floor(elapsed / 8) % 3 === 1) return 'save';
  return 'race';
}
