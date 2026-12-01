import { completed } from './state.js';
import { planMotion } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';
import { recordEnergySegment } from './energy-log.js';

export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return false;
  const active = state.riders.filter(rider => rider.finish === null);
  const plans = active.map(rider => ({ rider, next: planMotion(rider, state, delta) }));
  const summits = [], finishers = [];
  for (const { rider, next } of plans) {
    const from = rider.position;
    const travel = next.position - from;
    // Crossing times use the actual ridden distance and its duration, so a
    // step that is cut at the line records nothing past it.
    const crossing = at => crossingTime(from, travel, state.elapsed, next.seconds, at);
    for (const marker of state.course.summits) {
      const time = crossing(marker.at);
      if (time !== null) summits.push({ rider, marker, time });
    }
    const atLine = crossing(state.course.length);
    if (atLine !== null) {
      // The step is cut at the line, so next.energy is the energy on crossing.
      finishers.push({ rider, time: atLine });
    }
    if (rider === state.player) recordPlayerSpend(state, rider, next);
    Object.assign(rider, {
      position: next.position, speed: next.speed, draft: next.draft, energy: next.energy,
    });
  }
  const finished = new Set(finishers.map(finisher => finisher.rider));
  // Feeding happens after the step, and never for a rider that has already
  // crossed the line (feeding must not touch the recorded finish energy).
  for (const { rider } of plans) {
    if (rider === state.player || finished.has(rider)) continue;
    if (rider.energy < 72) feed(rider, state.course.feed);
  }
  state.elapsed += delta;
  awardSummits(state, summits);
  classifyFinish(state, finishers);
  if (completed(state)) state.running = false;
  return true;
}

// The player's record stores the real deduction over the real distance. The
// step is split at the moment the tank empties: all of the step's deduction
// happens while still spending, and the remaining distance is recorded as
// ridden with zero deduction.
function recordPlayerSpend(state, rider, next) {
  const from = Math.max(0, rider.position);
  const end = Math.max(from, next.position);
  if (!(end > from)) return;
  const spent = Math.min(end, from + Math.max(0, next.spentDistance));
  if (spent > from) recordEnergySegment(state.energyLog, from, spent, next.deduction, state.elapsed);
  if (end > spent) recordEnergySegment(state.energyLog, spent, end, 0, state.elapsed);
}
