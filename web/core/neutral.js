import { draftBonus } from './draft.js';
import { gradeAt } from './grade.js';
import { spend } from './energy.js';
import { logEvent } from './event-log.js';

// 相邻车距的容差：判收拢时允许一点点浮点误差。
const rangeEpsilon = .02;

export function createReferee() {
  return { limit:30 / 3.6, gapMin:1, gapMax:10 };
}

// 中立车群的成员名单在挥旗时定格；中途越线的人自动离队。
export function activeNeutralRiders(state) {
  if (!state.neutral) return [];
  return state.neutral.order
    .map(id => state.riders.find(rider => rider.id === id))
    .filter(rider => rider && rider.finish === null);
}

export function startNeutral(state) {
  if (state.riders.every(rider => rider.finish !== null)) return { started:false, reason:'比赛已结束。' };
  if (!state.running) return { started:false, reason:'比赛未在进行。' };
  if (state.neutral) return { started:false, reason:'车群已在中立。' };
  const active = state.riders.filter(rider => rider.finish === null);
  if (active.length < 2) return { started:false, reason:'不足两名车手可组成中立车群。' };
  const order = [...active]
    .sort((left, right) => right.position - left.position || left.id.localeCompare(right.id))
    .map(rider => rider.id);
  for (const rider of active) {
    rider.neutral = true;
    // 记下挥旗时有效的配速意图，放行时再恢复；玩家在中立途中改的档会覆盖它。
    rider.intent = rider.pace;
  }
  state.neutral = { order, startedAt:state.elapsed, ...neutralLimits(state) };
  logEvent(state, `裁判挥旗：车群进入中立，限速 ${(state.neutral.limit * 3.6).toFixed(0)} km/h，相邻车距 ${state.neutral.gapMin}–${state.neutral.gapMax} m。`);
  return { started:true };
}

function neutralLimits(state) {
  const gapMin = Math.max(0, state.referee.gapMin);
  const gapMax = Math.max(gapMin, state.referee.gapMax);
  const limit = Math.max(.5, state.referee.limit);
  return { gapMin, gapMax, limit };
}

// 裁判可在中立途中改限速和车距范围，下一步立即生效。
export function refreshNeutralLimits(state) {
  if (state.neutral) Object.assign(state.neutral, neutralLimits(state));
}

function blockerMessage(blocker, neutral) {
  return `${blocker.rider.name} 与前车 ${blocker.gap.toFixed(1)} m（需 ${neutral.gapMin}–${neutral.gapMax} m）`;
}

// 所有仍在车群里的相邻车距都进入 [gapMin, gapMax] 才算收拢。
export function gatherBlockers(state) {
  const neutral = state.neutral;
  const active = activeNeutralRiders(state);
  const blockers = [];
  for (let index = 1; index < active.length; index++) {
    const ahead = active[index - 1], rider = active[index];
    const gap = ahead.position - rider.position;
    if (gap > neutral.gapMax + rangeEpsilon) blockers.push({ rider, ahead, gap, kind:'far' });
    else if (gap < neutral.gapMin - rangeEpsilon) blockers.push({ rider, ahead, gap, kind:'close' });
  }
  return blockers;
}

export function gathered(state) {
  return !state.neutral || gatherBlockers(state).length === 0;
}

export function releaseNeutral(state) {
  if (!state.neutral) return { released:false, reason:'当前没有中立车群。' };
  const blockers = gatherBlockers(state);
  if (blockers.length) {
    // 放行过早：明确列出还在等谁，任何车手都不先恢复比赛。
    const waiting = blockers.map(blocker => blocker.rider.name).join('、');
    logEvent(state, `放行未通过：车群尚未收拢，仍在等待 ${waiting}。`);
    return { released:false, waiting:blockers, reason:`仍在等待 ${waiting}。` };
  }
  const active = activeNeutralRiders(state);
  for (const rider of active) {
    rider.neutral = false;
    rider.pace = rider.intent ?? rider.pace;
  }
  state.neutral = null;
  logEvent(state, '裁判放行：车群收拢完毕，恢复比赛。');
  return { released:true, waiting:[] };
}

export function neutralStatus(state) {
  const neutral = state.neutral;
  if (!neutral) return null;
  const head = `中立中 · 限速 ${(neutral.limit * 3.6).toFixed(0)} km/h · 相邻车距 ${neutral.gapMin}–${neutral.gapMax} m`;
  const blockers = gatherBlockers(state);
  if (!blockers.length) return `${head} · 已收拢，可放行`;
  return `${head} · 未收拢：${blockers.map(blocker => blockerMessage(blocker, neutral)).join('；')}`;
}

// 中立时的体力按实际骑行强度与尾流结算，不再沿用车手原本的竞赛档消耗。
export function neutralBurn(grade, draft, speed) {
  const intensity = speed / 8.9;
  const effort = (.30 + Math.max(0, grade) * 3.1) * intensity * intensity;
  const wheel = draft * .60 * Math.min(1, intensity * 2);
  return effort - wheel;
}

// 领骑者按限速行进；落后车可以加速缩短车距，但不能越过原本在前的车手。
function neutralSpeed(rider, ahead, aheadPlan, neutral) {
  if (!ahead) return neutral.limit;
  const gap = ahead.position - rider.position;
  if (gap > neutral.gapMax) {
    const excess = gap - neutral.gapMax;
    return Math.min(neutral.limit * 1.35, neutral.limit + Math.min(2.6, .8 + excess * .05));
  }
  const aheadSpeed = aheadPlan ? aheadPlan.speed : neutral.limit;
  if (gap < neutral.gapMin) {
    const tight = neutral.gapMin - gap;
    return Math.max(0, aheadSpeed - Math.min(3, .6 + tight * .35));
  }
  return aheadSpeed;
}

export function planNeutralMotion(state, delta) {
  const neutral = state.neutral;
  const active = activeNeutralRiders(state);
  const plans = new Map();
  const result = [];
  for (const [index, rider] of active.entries()) {
    const ahead = index > 0 ? active[index - 1] : null;
    const aheadPlan = ahead ? plans.get(ahead.id) : null;
    const draft = draftBonus(rider, state.riders);
    const grade = gradeAt(state.course, rider.position);
    const intended = neutralSpeed(rider, ahead, aheadPlan, neutral);
    let position = rider.position + intended * delta;
    if (aheadPlan) {
      // 底线：不得追到前车之前，最多贴到相邻车距下限。
      const floor = Math.max(0, neutral.gapMin);
      position = Math.min(position, Math.max(rider.position, aheadPlan.position - floor));
    }
    const speed = Math.max(0, (position - rider.position) / delta);
    const energy = spend(rider.energy, neutralBurn(grade, draft, speed), delta);
    const plan = { pace:rider.pace, speed, draft, energy, position };
    plans.set(rider.id, plan);
    result.push({ rider, next:plan });
  }
  return result;
}
