import { crossingTime } from './crossing.js';

// Riders sitting within a bike length of each other trade the lead with the
// numerical noise of one 80 ms tick. Only a lead that clears this many metres
// counts as an overtake, so the cue means a real pass rather than jitter.
const CLEAR = 0.05;

function finishTime(plan, state, delta) {
  return crossingTime(plan.before, plan.next.position - plan.before, state.elapsed, delta, state.course.length);
}

function pairKey(a, b) {
  return a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
}

/**
 * Position changes between the player and every other rider during one step.
 * Nothing is inferred from before/after snapshots of the leaderboard: each pair
 * is interpolated on its own, so a pass and a counter-pass inside one refresh are
 * still reported in the order they actually happened.
 */
export function overtakeMoments(state, plans, delta) {
  const playerPlan = plans.find(plan => plan.rider === state.player);
  if (!playerPlan) return [];
  const playerFinish = finishTime(playerPlan, state, delta);
  const moments = [];
  for (const otherPlan of plans) {
    const other = otherPlan.rider;
    if (other === state.player) continue;
    const beforeGap = otherPlan.before - playerPlan.before;
    const afterGap = otherPlan.next.position - playerPlan.next.position;
    const key = pairKey(state.player, other);
    const lead = state.raceLead.get(key) ?? (beforeGap >= 0 ? other.id : state.player.id);
    const cleared = lead === other.id ? afterGap <= -CLEAR : afterGap >= CLEAR;
    // Inside the dead band the pair keeps its current leader, so a lead that
    // wobbles by a few centimetres does not turn into a stream of cues.
    if (!cleared) continue;
    state.raceLead.set(key, lead === other.id ? state.player.id : other.id);
    const time = state.elapsed + delta * beforeGap / (beforeGap - afterGap);
    const otherFinish = finishTime(otherPlan, state, delta);
    if (playerFinish !== null && time >= playerFinish) continue;
    if (otherFinish !== null && time >= otherFinish) continue;
    moments.push({ type:'overtake', rider:state.player, other, time, passed:lead === other.id });
  }
  return moments;
}
