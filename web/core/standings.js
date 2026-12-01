export function officialTime(rider) {
  return rider.finish === null ? null : rider.finish + rider.penalty;
}
export function finishOrder(riders) {
  return [...riders].sort((a,b) => {
    if (a.finish === null && b.finish === null) return b.position - a.position;
    return (officialTime(a) ?? Infinity) - (officialTime(b) ?? Infinity) || a.id.localeCompare(b.id);
  });
}
export function mountainOrder(riders) {
  return [...riders].sort((a,b) => b.points - a.points || (officialTime(a) ?? Infinity) - (officialTime(b) ?? Infinity) || a.id.localeCompare(b.id));
}
