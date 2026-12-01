import { gradeAt } from './grade.js';
import { effort } from './effort.js';
import { spend } from './energy.js';
import { draftBonus } from './draft.js';
import { choosePace } from './opponent.js';

// Plan one rider's motion for a step without committing anything.
// - `distance` is the actual distance ridden this step, cut at the finish line.
// - `spentDistance` is the part of it ridden while still losing energy; once
//   the tank hits zero the rest of the step is ridden with no deduction.
// - `deduction` is the energy actually lost over the step, never past zero.
export function planMotion(rider, state, delta) {
  const draft = draftBonus(rider, state.riders);
  const pace = rider === state.player ? rider.pace : choosePace({ ...rider, draft }, state.course, state.elapsed);
  const grade = gradeAt(state.course, rider.position);
  const { speed, burn } = effort({ ...rider, pace }, grade, draft);
  const remaining = Math.max(0, state.course.length - rider.position);
  // Snap to the line when the step would reach it, so the finish is caught
  // even if floating error makes the travel a hair short.
  const distance = remaining > 0 && speed * delta >= remaining - 1e-9 ? remaining : Math.min(speed * delta, remaining);
  const seconds = speed > 0 ? distance / speed : 0;
  const position = distance >= remaining ? state.course.length : rider.position + distance;
  // Clamp like spend() so recovery and feeding never offset a past loss and
  // the energy at the line is the energy actually deducted.
  const energy = spend(rider.energy, burn, seconds);
  const deduction = Math.max(0, rider.energy - energy);
  // Time (and distance) until the tank would be empty. Beyond it the rider
  // still covers ground but loses nothing, so the record splits the two.
  const spentSeconds = burn > 0 ? Math.min(seconds, rider.energy / burn) : 0;
  return { pace, speed, draft, position, distance, seconds, spentSeconds,
    spentDistance: speed * spentSeconds, energy, deduction };
}
