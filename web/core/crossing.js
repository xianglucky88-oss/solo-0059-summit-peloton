export function crossingTime(before, distance, start, delta, marker) {
  if (before >= marker || before + distance < marker || distance <= 0) return null;
  return start + delta * (marker - before) / distance;
}
export function chronological(left, right) {
  return left.time - right.time || left.rider.id.localeCompare(right.rider.id);
}
