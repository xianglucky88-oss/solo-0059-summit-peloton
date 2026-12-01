import { pieceAt, evaluateElevation, evaluateGrade } from './profile.js';

/**
 * Average grade over the (possibly short) stretch travelled between two mileages.
 * Integrating piece by piece means one long push that skims over an entire short
 * transition still feels the grades inside it, not just the grade where it began.
 * Mileage before the start of the course continues the first segment's grade.
 */
export function travelledGrade(profile, start, end) {
  if (!(end > start)) return null;
  const length = profile.length;
  const first = pieceAt(profile, 0);
  const opening = first.kind === 'line' ? first.grade : evaluateGrade(first, 0);
  let elevation = 0, travelled = 0;
  if (start < 0) {
    const until = Math.min(0, end);
    elevation += (until - start) * opening;
    travelled += until - start;
    start = until;
  }
  const to = Math.min(length, end);
  for (let at = Math.max(0, start); at < to;) {
    const piece = pieceAt(profile, at);
    const until = Math.min(to, piece.end);
    if (!(until > at)) break;
    elevation += evaluateElevation(piece, until) - evaluateElevation(piece, at);
    travelled += until - at;
    at = until;
  }
  return travelled > 0 ? elevation / travelled : null;
}
