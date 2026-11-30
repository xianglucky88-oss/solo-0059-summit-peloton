export function crossingTime(before, distance, start, delta, marker) {
  if (before >= marker || before + distance < marker || distance <= 0) return null;
  return start + delta * (marker - before) / distance;
}
