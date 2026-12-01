import { profileFor, pieceAt, evaluateGrade } from './profile.js';

/** Grade of the surface actually ridden at a given mileage, including transitions. */
export function gradeAt(course, position) {
  const profile = profileFor(course);
  const at = Math.max(0, Math.min(course.length, position));
  return evaluateGrade(pieceAt(profile, at), at);
}
