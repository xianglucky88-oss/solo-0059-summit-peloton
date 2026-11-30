export function crossingTime(before, distance, start, delta, marker) {
  if (before >= marker || before + distance < marker || distance <= 0) return null;
  return start + delta * (marker - before) / distance;
}
export function chronological(left, right) {
  return left.time - right.time || (left.rider.order ?? 0) - (right.rider.order ?? 0) || left.rider.id.localeCompare(right.rider.id);
}
