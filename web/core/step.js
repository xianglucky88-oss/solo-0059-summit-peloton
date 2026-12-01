import { completed } from './state.js';
import { planPace, planMotion } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';
import { SLICE, TICK } from './slice.js';

/**
 * The race always advances in the same fixed simulation slices, whatever chunks
 * of time the caller hands in.  Elapsed time is derived from the number of slices
 * already run, so playback speed only decides how many slices happen per real
 * second — never the physics, body cost, or the order of summit crossings.
 */
export { SLICE };

/** Advance the race by `delta` seconds of race time; returns whether anything ran. */
export function step(state, delta) {
  if (!state.running || completed(state) || !(delta > 0)) return false;
  state.time = (state.time ?? state.elapsed) + delta;
  state.slices ??= Math.round(state.elapsed * TICK);
  const target = Math.floor(state.time * TICK + 1e-6);
  let advanced = false;
  while (state.slices < target && state.running && !completed(state)) {
    state.slices += 1;
    state.elapsed = state.slices * SLICE;
    advance(state, SLICE);
    advanced = true;
  }
  return advanced;
}

function advance(state, delta) {
  planPace(state);
  const plans = state.riders.filter(rider => rider.finish === null)
    .map(rider => ({ rider, next:planMotion(rider, state, delta) }));
  const summits = [], finishers = [];
  for (const { rider, next } of plans) {
    const crossing = at => crossingTime(rider.position, next.position - rider.position, state.elapsed, delta, at);
    for (const marker of state.course.summits) {
      const time = crossing(marker.at);
      if (time !== null) summits.push({ rider, marker, time });
    }
    const time = crossing(state.course.length);
    if (time !== null) finishers.push({ rider, time });
    Object.assign(rider, next);
    if (rider !== state.player && rider.energy < 72) feed(rider, state.course.feed);
  }
  // Crossings inside a transition are ranked by their real times.
  awardSummits(state, summits);
  classifyFinish(state, finishers);
  if (completed(state)) state.running = false;
}
