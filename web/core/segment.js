import { effort } from './effort.js';
import { gradeAt } from './grade.js';
import { spend } from './energy.js';
import { draftBonus } from './draft.js';
import { formatClock } from './clock.js';
import { logEvent, raceMessage } from './event-log.js';

// A chase must leave at least this much energy when it exits the tail gate.
export const ENERGY_FLOOR = 45;

// Only accept a plan that clearly beats the target, never merely ties it.
const CONFIDENCE_MARGIN = .05;
const PROJECTION_STEP = .05;
// Least aggressive first: save, then cruise, then sprint.
const CHASE_PACES = ['save', 'race', 'attack'];

export function timingOf(state) {
  return state.course.timing ?? null;
}

// Results rank by net time. Equal net times fall back to who actually reached
// the tail gate first, then to rider id so the order is always stable.
export function segmentOrder(results) {
  return [...results].sort((left, right) =>
    left.seconds - right.seconds
    || (left.exitTime ?? Infinity) - (right.exitTime ?? Infinity)
    || left.riderId.localeCompare(right.riderId));
}

export function segmentResults(state) {
  return segmentOrder(state.segmentResults ?? []);
}

// Fastest net time already completed strictly before `before` (an absolute
// race-clock time). A missing exitTime counts as already posted.
export function bestSegmentTime(state, before = Infinity) {
  let best = null;
  for (const result of state.segmentResults ?? []) {
    if (result.exitTime != null && result.exitTime >= before) continue;
    if (best === null || result.seconds < best.seconds) best = result;
  }
  return best;
}

export function segmentResultFor(rider) {
  return rider.segment?.result ?? null;
}

// Ride `pace` forward from a state until easing can still win, then coast. The
// first moment save alone beats the target with the floor intact ends the push.
function simulatePhase(state, rider, pace, from, target, draft) {
  const segment = timingOf(state);
  let { position, energy, seconds } = from;
  let guard = 0;
  while (position < segment.end && guard++ < 40000) {
    const { speed, burn } = effort({ ...rider, pace, energy }, gradeAt(state.course, position), draft);
    position = Math.min(segment.end, position + speed * PROJECTION_STEP);
    energy = spend(energy, burn, PROJECTION_STEP);
    seconds += PROJECTION_STEP;
    // Ease once coasting the rest still beats the target with the floor intact.
    const coast = simulateCoast(state, rider, { position, energy, seconds }, draft);
    if (coast.seconds <= target - CONFIDENCE_MARGIN && coast.energy >= ENERGY_FLOOR) {
      return { pace, switchAt:position, finishSeconds:coast.seconds, exitEnergy:coast.energy };
    }
    if (energy < ENERGY_FLOOR) break;
  }
  if (position >= segment.end && seconds <= target - CONFIDENCE_MARGIN && energy >= ENERGY_FLOOR) {
    return { pace, switchAt:segment.end, finishSeconds:seconds, exitEnergy:energy };
  }
  return null;
}

function simulateCoast(state, rider, from, draft) {
  const segment = timingOf(state);
  let { position, energy, seconds } = from;
  let guard = 0;
  while (position < segment.end && guard++ < 40000) {
    const { speed, burn } = effort({ ...rider, pace:'save', energy }, gradeAt(state.course, position), draft);
    position = Math.min(segment.end, position + speed * PROJECTION_STEP);
    energy = spend(energy, burn, PROJECTION_STEP);
    seconds += PROJECTION_STEP;
  }
  return { seconds, energy };
}

// Plan the least aggressive way to beat `target`: sprint on `pace` until
// coasting the remaining distance still wins, then ease to save. Returns null
// when no pace can win while keeping the energy floor, meaning "ride normal".
export function planChase(state, rider, target, from, draft) {
  for (const pace of CHASE_PACES) {
    const plan = simulatePhase(state, rider, pace, from, target, draft);
    if (plan) return plan;
  }
  return null;
}

// The pace the chase plan asks for at this instant. The plan was fixed at the
// opening gate, so this is a pure lookup and never flickers frame to frame.
// A live safety check drops to save if the push would now break the floor.
export function chasePaceFor(state, rider) {
  const segment = rider.segment;
  if (!segment || !segment.chase || segment.result) return null;
  const plan = segment.chase;
  if (rider.position >= plan.switchAt) return 'save';
  const draft = draftBonus(rider, state.riders);
  const { speed, burn } = effort({ ...rider, pace:plan.pace },
    gradeAt(state.course, rider.position), draft);
  const secondsToSwitch = speed > 0 ? (plan.switchAt - rider.position) / speed : 0;
  // Coast is nearly energy-neutral, so energy at the switch is what the gate
  // floor has to survive. Conditions can worsen mid-run; save when they do.
  if (rider.energy - burn * secondsToSwitch < ENERGY_FLOOR) return 'save';
  return plan.pace;
}

// Freeze the target at entry: only results completed before this instant are
// in play. Anything posted later belongs to the next run.
export function beginSegment(state, rider, time, gateEnergy) {
  if (rider.segment) return rider.segment;
  const segment = timingOf(state);
  if (!segment || time < 0) return null;
  const target = bestSegmentTime(state, time);
  const from = Math.min(segment.end, Math.max(segment.start, rider.position));
  const chase = rider.chasesSegment && target
    ? planChase(state, rider, target.seconds,
        { position:from, energy:gateEnergy, seconds:0 },
        draftBonus(rider, state.riders))
    : null;
  rider.segment = {
    entryTime: time,
    entryEnergy: gateEnergy,
    target: target?.seconds ?? null,
    targetRider: target?.riderId ?? null,
    chase,
    result: null,
  };
  return rider.segment;
}

// Publish a run the instant the tail gate is crossed.
export function finishSegment(state, rider, time, gateEnergy) {
  const segment = rider.segment;
  if (!segment || segment.result) return null;
  const previousBest = bestSegmentTime(state, time);
  const result = {
    riderId: rider.id,
    name: rider.name,
    seconds: Math.max(0, time - segment.entryTime),
    entryTime: segment.entryTime,
    exitTime: time,
    entryEnergy: segment.entryEnergy,
    exitEnergy: gateEnergy,
    target: segment.target,
    targetRider: segment.targetRider,
    chased: segment.chase !== null,
    chasePace: segment.chase?.pace ?? null,
    record: previousBest === null || time - segment.entryTime < previousBest.seconds,
  };
  state.segmentResults.push(result);
  segment.result = result;
  segment.chase = null;
  logEvent(state, raceMessage(rider, `北坡计时 ${formatClock(result.seconds)}${result.record ? ' · 最快' : ''}`), time);
  return result;
}

// Build this update's gate events with the exact sub-frame time each gate was
// actually reached, so riders crossing inside one visual frame still resolve
// in true chronological order.
export function segmentCrossings(state, plans, elapsed, delta) {
  const segment = timingOf(state);
  if (!segment) return [];
  const events = [];
  for (const { rider, next, crossing } of plans) {
    if (!rider.segment) {
      const enter = crossing(segment.start);
      if (enter === null) continue;
      events.push({ kind:'enter', rider, next, time:enter });
      // A whole run can fit inside a single large update; still record its exit.
      const exit = crossing(segment.end);
      if (exit !== null) events.push({ kind:'exit', rider, next, time:exit });
    } else if (!rider.segment.result) {
      const time = crossing(segment.end);
      if (time !== null) events.push({ kind:'exit', rider, next, time });
    }
  }
  return events.sort((left, right) => left.time - right.time || left.rider.id.localeCompare(right.rider.id));
}

function energyAt(rider, next, elapsed, delta, time) {
  const share = delta > 0 ? Math.min(1, Math.max(0, (time - elapsed) / delta)) : 1;
  return rider.energy + (next.energy - rider.energy) * share;
}

export function applySegmentCrossings(state, events, elapsed, delta) {
  for (const event of events) {
    const gateEnergy = energyAt(event.rider, event.next, elapsed, delta, event.time);
    if (event.kind === 'enter') beginSegment(state, event.rider, event.time, gateEnergy);
    else finishSegment(state, event.rider, event.time, gateEnergy);
  }
}

// Catch a rider who begins the run already sitting on a gate line.
export function syncSegmentState(state) {
  if (!state.running) return;
  const segment = timingOf(state);
  if (!segment) return;
  for (const rider of state.riders) {
    if (rider.finish !== null) continue;
    if (!rider.segment && rider.position >= segment.start && rider.position < segment.end) {
      beginSegment(state, rider, state.elapsed, rider.energy);
    } else if (rider.segment && !rider.segment.result && rider.position >= segment.end) {
      finishSegment(state, rider, state.elapsed, rider.energy);
    }
  }
}
