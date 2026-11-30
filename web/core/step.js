import { completed } from './state.js';
import { planMotion } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';
import { chooseRoute, resolveLane } from './lane.js';
export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return;
  const active = state.riders.filter(rider => rider.finish === null);
  const motions = new Map(active.map(rider => [rider, planMotion(rider, state, delta)]));
  for (const rider of active) chooseRoute(state, rider);
  const summits = [], finishers = [];
  for (const marker of state.course.summits) summits.push(...resolveLane(state, marker, motions, state.elapsed, delta));
  for (const [rider, motion] of motions) {
    const time = crossingTime(motion.from, motion.to - motion.from, state.elapsed, delta, state.course.length);
    if (time !== null) finishers.push({ rider, time });
  }
  for (const [rider, motion] of motions) {
    rider.position = motion.to;
    rider.pace = motion.pace;
    rider.speed = motion.speed;
    rider.draft = motion.draft;
    rider.energy = motion.energy;
    if (rider !== state.player && rider.energy < 72) feed(rider, state.course.feed);
  }
  state.elapsed += delta;
  awardSummits(state, summits);
  classifyFinish(state, finishers);
  if (completed(state)) state.running = false;
}
