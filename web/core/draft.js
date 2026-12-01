import { leewardSign } from './wind.js';

export const wakeOffset = .9;
export const wakeReach = 1.3;
export const draftReach = 12;

// Fraction of a leader's wake that reaches a follower at this lateral offset.
// Windward riders get nothing, sitting directly behind gets a partial tow,
// and the leeward shoulder of the echelon gets the main benefit.
export function lateralFactor(followerLane, aheadLane, wind) {
  if (!wind) return 1;
  const lateral = ((followerLane ?? 0) - (aheadLane ?? 0)) * leewardSign(wind);
  if (lateral < 0) return 0;
  return Math.max(0, 1 - Math.abs(lateral - wakeOffset) / wakeReach);
}

// `quality` is how much of the wake the lateral position catches (0..1);
// `bonus` folds in the following distance. Only the leeward shoulder reaches
// the main tow, so quality separates "slotted into the echelon" from merely
// sitting in the slipstream.
export function draftDetail(rider, riders, wind = null) {
  let best = { bonus: 0, quality: 0, ahead: null, gap: null, lateral: 0 };
  let nearest = null;
  for (const ahead of riders) {
    if (ahead === rider || ahead.finish !== null) continue;
    const gap = ahead.position - rider.position;
    if (!(gap > .25 && gap <= draftReach)) continue;
    if (!nearest || gap < nearest.gap) nearest = { ahead, gap };
    const quality = lateralFactor(rider.lane, ahead.lane, wind);
    const bonus = (draftReach - gap) / draftReach * quality;
    if (bonus > best.bonus) best = { bonus, quality, ahead, gap, lateral: (rider.lane ?? 0) - (ahead.lane ?? 0) };
  }
  // With no wake at all the nearest rider ahead is still the reference the
  // readout needs to say which side the rider is on.
  if (!best.ahead && nearest) {
    const { ahead, gap } = nearest;
    best = { bonus: 0, quality: 0, ahead, gap, lateral: (rider.lane ?? 0) - (ahead.lane ?? 0) };
  }
  return best;
}
