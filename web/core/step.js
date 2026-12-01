import { completed } from './state.js';
import { planMotion } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';
import { chooseLine } from './opponent.js';
import { resolveFormation } from './formation.js';
import { windAt } from './wind.js';

// No rider can move faster than this, so a slice no longer than
// boundaryGap / ceilingSpeed cannot carry anyone past a boundary.
const ceilingSpeed = 30;

function courseBoundaries(course) {
  const wind = (course.wind ?? []).map(zone => zone.start);
  const road = (course.road ?? []).map(zone => zone.start);
  return [...wind, ...road].filter(at => at > 0).sort((a, b) => a - b);
}

function sliceLength(state, remaining, boundaries) {
  let length = remaining;
  for (const rider of state.riders) {
    if (rider.finish !== null) continue;
    // A rider pinned right on a boundary must not re-split on it forever.
    const next = boundaries.find(at => at > rider.position + 1e-6);
    if (next !== undefined) length = Math.min(length, Math.max(1e-9, (next - rider.position) / ceilingSpeed));
  }
  return Math.max(1e-12, length);
}

function advance(state, delta) {
  for (const rider of state.riders) {
    if (rider.finish === null && rider !== state.player) chooseLine(rider, state.course, state.riders);
  }
  // Wind is sampled at the start of the slice: the metres ridden before a
  // boundary are still paid for under the wind blowing there.
  const plans = state.riders
    .filter(rider => rider.finish === null)
    .map(rider => {
      const wind = windAt(state.course, rider.position);
      return { rider, wind, next: planMotion(rider, state, delta, wind) };
    });
  const proposals = new Map(plans.map(({ rider, next }) => [rider.id, next.position]));
  const formation = resolveFormation(state.riders, proposals, state.course, delta);
  const summits = [], finishers = [];
  for (const { rider, next } of plans) {
    const placed = formation.get(rider.id);
    // A refused gap also caps progress, so the loser slots in behind the
    // rider who owns the slot instead of drawing level.
    const position = Math.min(next.position, placed.position);
    const crossing = at => crossingTime(rider.position, position - rider.position, state.elapsed, delta, at);
    for (const marker of state.course.summits) {
      const time = crossing(marker.at);
      if (time !== null) summits.push({ rider, marker, time });
    }
    const time = crossing(state.course.length);
    if (time !== null) finishers.push({ rider, time });
    const moved = position - rider.position;
    Object.assign(rider, next, {
      position,
      speed: delta > 0 ? Math.max(0, moved) / delta : rider.speed,
      lane: placed.lane, laneBlocked: placed.refused, held: placed.held, laneLimited: placed.limited,
    });
    if (rider !== state.player && rider.energy < 72) feed(rider, state.course.feed);
  }
  state.elapsed += delta;
  awardSummits(state, summits);
  classifyFinish(state, finishers);
}

export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return;
  const boundaries = courseBoundaries(state.course);
  let remaining = delta, guard = 0;
  while (remaining > 1e-9 && guard++ < 4096 && !completed(state)) {
    const slice = Math.min(remaining, sliceLength(state, remaining, boundaries));
    advance(state, slice);
    remaining -= slice;
  }
  if (completed(state)) state.running = false;
}
