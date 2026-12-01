import { gradeAt } from './grade.js';
import { effort } from './effort.js';
import { spend } from './energy.js';
import { draftBonus } from './draft.js';
import { choosePace } from './opponent.js';
import { profileFor } from './profile.js';
import { travelledGrade } from './travel.js';
import { pace as paces } from './pace.js';

const PASSES = 8;

/** Decide the pace of every rider before a slice is simulated. */
export function planPace(state) {
  for (const rider of state.riders) {
    if (rider.finish !== null) continue;
    if (rider === state.player) {
      if (state.pacePlan) rider.pace = state.pacePlan(state);
      else if (!Object.hasOwn(paces, rider.pace)) rider.pace = 'race';
    } else {
      rider.pace = state.pacePlan
        ? state.pacePlan(state, rider)
        : choosePace({ ...rider, draft: rider.draft }, state.course, state.elapsed);
    }
  }
}

/**
 * How far a rider moves and how much energy that costs over `delta` seconds.
 *
 * Speed and body cost both use the average grade across the stretch actually
 * covered, so one push long enough to skim over a short transition pays for the
 * grades inside it instead of only its starting grade.  Distance and grade are
 * iterated together until the stretch and its average grade agree.
 */
export function planMotion(rider, state, delta) {
  const draft = draftBonus(rider, state.riders);
  const pace = rider.pace;
  if (!(delta > 0)) return { pace, speed:0, draft, energy:rider.energy, position:rider.position };
  const limit = state.course.length;
  const profile = profileFor(state.course);
  const start = rider.position;
  const startGrade = gradeAt(profile, start);
  const measure = end => travelledGrade(profile, start, end) ?? startGrade;
  let distance = Math.max(0, effort({ ...rider, pace }, startGrade, draft).speed * delta);
  let grade = measure(start + distance);
  for (let pass = 0; pass < PASSES; pass++) {
    const next = Math.max(0, effort({ ...rider, pace }, grade, draft).speed * delta);
    if (next === distance) break;
    distance = next;
    grade = measure(start + distance);
  }
  const end = Math.min(limit, start + distance);
  const travelled = travelledGrade(profile, start, end) ?? startGrade;
  const { burn } = effort({ ...rider, pace }, travelled, draft);
  const speed = delta > 0 ? (end - start) / delta : 0;
  return { pace, speed, draft, energy:spend(rider.energy, burn, delta), position:end };
}
