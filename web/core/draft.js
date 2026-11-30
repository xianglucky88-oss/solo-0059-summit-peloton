export function onCourse(rider) {
  return rider.finish === null && rider.started !== false;
}
export function draftBonus(rider, riders) {
  if (!onCourse(rider)) return 0;
  let best = 0;
  for (const ahead of riders) {
    if (!onCourse(ahead)) continue;
    const gap = ahead.position - rider.position;
    if (gap > .25 && gap <= 12) best = Math.max(best, (12 - gap) / 12);
  }
  return best;
}
