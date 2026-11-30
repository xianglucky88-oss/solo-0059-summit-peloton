import { stageComplete, finishStage1, finishStage2 } from './stage.js';
import { planMotion } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';

export function step(state, delta) {
  if (!state.running || delta <= 0) return false;
  if (state.phase !== 'stage1' && state.phase !== 'stage2') return false;
  if (stageComplete(state)) return false;
  const stageRiders = state.stage === 2
    ? state.riders.filter(rider => rider.inField !== false)
    : state.riders;
  const plans = [], summits = [], finishers = [];
  for (const rider of stageRiders) {
    if (rider.finish !== null) continue;
    let motionStart = state.elapsed, motionDelta = delta, departsNow = false;
    if (rider.started === false) {
      motionStart = Math.max(state.elapsed, rider.startOffset ?? 0);
      motionDelta = state.elapsed + delta - motionStart;
      if (motionDelta <= 0) continue;
      departsNow = true;
    }
    // Evaluate with the rider at the start line until its departure moment.
    const current = departsNow ? { ...rider, position: 0, started: true } : rider;
    const next = planMotion(current, state, motionDelta);
    const crossing = at => crossingTime(current.position, next.position - current.position, motionStart, motionDelta, at);
    for (const marker of state.course.summits) {
      const time = crossing(marker.at);
      if (time !== null) summits.push({ rider, marker, time });
    }
    const time = crossing(state.course.length);
    if (time !== null) finishers.push({ rider, time });
    plans.push({ rider, next, departsNow, startAt: rider.startOffset ?? 0 });
  }
  for (const { rider, next, departsNow, startAt } of plans) {
    if (departsNow) {
      rider.started = true;
      rider.startedAt = startAt;
      rider.position = 0;
    }
    Object.assign(rider, next);
    if (rider !== state.player && rider.finish === null && rider.energy < 72) feed(rider, state.course.feed);
  }
  state.elapsed += delta;
  awardSummits(state, summits);
  classifyFinish(state, finishers);
  if (stageComplete(state)) {
    state.running = false;
    if (state.stage === 1) finishStage1(state); else finishStage2(state);
  }
  return true;
}
