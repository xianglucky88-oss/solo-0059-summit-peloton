export function draftBonus(rider, riders) {
  let best = 0;
  for (const ahead of riders) {
    const gap = ahead.position - rider.position;
    if (!ahead.dnf && ahead.finish === null && gap > .25 && gap <= 12) best = Math.max(best, (12 - gap) / 12);
  }
  return best;
}
