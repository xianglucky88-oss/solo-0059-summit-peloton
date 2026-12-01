export function crossingTime(before, distance, start, delta, marker) {
  // The tolerance keeps a step that ends exactly at the line (where
  // `before + distance` may round a hair below the marker) from missing it.
  if (before >= marker || before + distance < marker - 1e-9 || distance <= 0) return null;
  return start + delta * Math.min(1, (marker - before) / distance);
}
export function chronological(left, right) {
  return left.time - right.time || left.rider.id.localeCompare(right.rider.id);
}
