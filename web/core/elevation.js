import { profileFor, pieceAt, evaluateElevation } from './profile.js';

/** Elevation of the surface actually ridden at a given mileage, including transitions. */
export function elevationAt(course, position) {
  const profile = profileFor(course);
  const at = Math.max(0, Math.min(course.length, position));
  return evaluateElevation(pieceAt(profile, at), at);
}
