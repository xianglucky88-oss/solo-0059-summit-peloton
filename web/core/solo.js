import { effort } from './effort.js';
import { gradeAt } from './grade.js';
import { logEvent } from './event-log.js';

export const SOLO = Object.freeze({ gap: 6, grace: 3, penalty: 5, minEnergy: 30 });
const EPS = 1e-9;

export function inSoloZone(course, position) {
  const zone = course.soloZone;
  return Boolean(zone) && position >= zone.start && position < zone.end;
}

function activeRiderInZone(course, rider) {
  return rider.finish === null && inSoloZone(course, rider.position);
}

// Nearest unfinished rider ahead inside the zone. Both riders must be inside the
// zone for the solo-riding restriction to apply.
export function soloCue(course, rider, riders) {
  if (!activeRiderInZone(course, rider)) return null;
  let nearest = null;
  for (const ahead of riders) {
    if (ahead === rider || !activeRiderInZone(course, ahead)) continue;
    const gap = ahead.position - rider.position;
    if (gap > 0 && gap <= SOLO.gap && (nearest === null || gap < nearest.gap)) {
      nearest = { rider: ahead, gap };
    }
  }
  return nearest;
}

export function remainingGrace(rider) {
  if (!rider.following || rider.followPenalized) return 0;
  return Math.max(0, SOLO.grace - rider.followTime);
}

function closeEpisode(rider) {
  rider.following = false;
  rider.followTime = 0;
  rider.followPenalized = false;
}

// Advance the continuous-following clock over the interval riders actually
// travelled. Positions are treated as linear inside a step so a rider who
// detaches exactly at the deadline is still compliant. Time is the race clock,
// so pausing for any length of time does not consume grace.
export function updateSolo(state, from, to, previous = new Map()) {
  if (!(to > from)) return;
  const riders = state.riders;
  const zone = state.course.soloZone;
  if (!zone) return;
  const startOf = rider => previous.has(rider.id) ? previous.get(rider.id) : rider.position;
  const positionAt = (rider, time) => startOf(rider) + (rider.position - startOf(rider)) * (time - from) / (to - from);
  const inZoneAt = (rider, time) => rider.finish === null
    && positionAt(rider, time) >= zone.start && positionAt(rider, time) < zone.end;
  const gapAt = (rider, ahead, time) => positionAt(ahead, time) - positionAt(rider, time);
  const nearestAt = (rider, time) => {
    if (!inZoneAt(rider, time)) return null;
    let nearest = null;
    for (const ahead of riders) {
      if (ahead === rider || !inZoneAt(ahead, time)) continue;
      const gap = gapAt(rider, ahead, time);
      if (gap > 0 && gap <= SOLO.gap && (nearest === null || gap < nearest.gap)) nearest = { rider: ahead, gap };
    }
    return nearest;
  };
  const followsAt = (rider, time) => nearestAt(rider, time) !== null;

  const crossing = (a, b, value, push) => {
    if (b === a) return;
    const time = from + (value - a) * (to - from) / (b - a);
    if (time > from + EPS && time < to - EPS) push(time);
  };

  for (const rider of riders) {
    const cuts = new Set([from, to]);
    const push = time => cuts.add(time);
    for (const other of riders) {
      for (const boundary of [zone.start, zone.end]) crossing(startOf(other), other.position, boundary, push);
    }
    for (const other of riders) {
      if (other === rider) continue;
      const a = startOf(other) - startOf(rider), b = other.position - rider.position;
      crossing(a, b, 0, push);
      crossing(a, b, SOLO.gap, push);
    }

    // Merge all the moments the following condition holds into intervals.
    const times = [...cuts].sort((a, b) => a - b);
    const intervals = [];
    for (let index = 0; index < times.length - 1; index++) {
      const left = times[index], right = times[index + 1];
      if (right - left <= EPS) continue;
      if (!followsAt(rider, (left + right) / 2)) continue;
      const last = intervals.at(-1);
      if (last && Math.abs(last.end - left) <= EPS) last.end = right;
      else intervals.push({ start: left, end: right });
    }

    let episode = rider.following
      ? { start: rider.followStart, penalized: rider.followPenalized }
      : null;
    if (episode && (intervals.length === 0 || intervals[0].start > from + EPS)) episode = null;

    const penalize = at => {
      episode.penalized = true;
      rider.penalty += SOLO.penalty;
      const cue = nearestAt(rider, at);
      rider.penalties.push({ at, seconds: SOLO.penalty, gap: cue ? cue.gap : 0 });
      logEvent(state, `${rider.name} · 独骑区跟车超时 +${SOLO.penalty} 秒`, at);
    };
    // A continuous episode is one stretch of unbroken following. Leaving the
    // zone, opening the gap, or flowing from one wheel to the next all keep the
    // same clock while the rider never has a moment without someone ahead.
    const settle = intervalEnd => {
      if (!episode) return;
      if (!episode.penalized && intervalEnd - episode.start > SOLO.grace + EPS) penalize(episode.start + SOLO.grace);
      closeEpisode(rider);
      episode = null;
    };

    for (const [index, interval] of intervals.entries()) {
      if (episode && index > 0) settle(intervals[index - 1].end);
      if (!episode) episode = { start: interval.start, penalized: false };
      if (!episode.penalized && interval.end - episode.start > SOLO.grace + EPS) penalize(episode.start + SOLO.grace);
      if (interval.end < to - EPS) settle(interval.end);
    }

    if (episode) {
      rider.following = true;
      rider.followStart = episode.start;
      rider.followPenalized = episode.penalized;
      rider.followTime = to - episode.start;
    } else {
      closeEpisode(rider);
    }
  }
}

function speedFor(rider, requestedPace, grade, draft) {
  return effort({ ...rider, pace: requestedPace }, grade, draft).speed;
}

// Computer riders must obey the same rule. On a steady grade they either lift
// the pace enough to complete the pass inside the grace window, or sit up and
// open more than six metres if the pass is no longer possible. Once one of
// those manoeuvres starts, it is seen through until the gap is actually clear,
// otherwise the pair would trade places every few metres.
export function soloPace(rider, state, draft) {
  if (rider === state.player) return null;
  if (!activeRiderInZone(state.course, rider)) {
    rider.soloMode = null;
    return null;
  }
  if (rider.followPenalized) return null;

  const cue = soloCue(state.course, rider, state.riders);
  if (cue === null) {
    if (rider.soloMode === 'attack' && nearestBehind(rider, state.riders, SOLO.gap) !== null) return 'attack';
    if (rider.soloMode === 'yield' && nearestAhead(rider, state.riders, SOLO.gap + .5) !== null) return 'save';
    rider.soloMode = null;
    return null;
  }

  const remaining = SOLO.grace - rider.followTime;
  if (remaining <= 0) return null;
  const grade = gradeAt(state.course, rider.position);
  const frontGrade = gradeAt(state.course, cue.rider.position);
  const frontSpeed = cue.rider.speed > 0.1
    ? cue.rider.speed
    : speedFor(cue.rider, cue.rider.pace || 'race', frontGrade, 0);

  if (rider.energy >= SOLO.minEnergy) {
    const attackSpeed = speedFor(rider, 'attack', grade, draft);
    const closing = attackSpeed - frontSpeed;
    const overtakeTime = closing > 1e-6 ? (cue.gap + .05) / closing : Infinity;
    if (overtakeTime <= remaining) {
      rider.soloMode = 'attack';
      return 'attack';
    }
  }

  const saveSpeed = speedFor(rider, 'save', grade, draft);
  const opening = frontSpeed - saveSpeed;
  const yieldTime = opening > 1e-6 ? (SOLO.gap + .1 - cue.gap) / opening : Infinity;
  if (yieldTime <= remaining) {
    rider.soloMode = 'yield';
    return 'save';
  }
  rider.soloMode = null;
  return null;
}

function nearestAhead(rider, riders, maxGap) {
  let best = null;
  for (const ahead of riders) {
    if (ahead === rider || ahead.finish !== null) continue;
    const gap = ahead.position - rider.position;
    if (gap > 0 && gap <= maxGap && (best === null || gap < best)) best = gap;
  }
  return best;
}

function nearestBehind(rider, riders, maxGap) {
  let best = null;
  for (const behind of riders) {
    if (behind === rider || behind.finish !== null) continue;
    const gap = rider.position - behind.position;
    if (gap > 0 && gap <= maxGap && (best === null || gap < best)) best = gap;
  }
  return best;
}
