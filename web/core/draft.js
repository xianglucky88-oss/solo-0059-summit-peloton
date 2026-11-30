import { DRAFT_RANGE } from './teamwork.js';
export function draftBonus(rider, riders) {
  let best = 0;
  for (const ahead of riders) {
    const gap = ahead.position - rider.position;
    if (ahead.finish === null && gap > .25 && gap <= DRAFT_RANGE) best = Math.max(best, (DRAFT_RANGE - gap) / DRAFT_RANGE);
  }
  return best;
}
