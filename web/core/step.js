import { completed } from './state.js';
import { planStep } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';
import { controlCpuTeam } from './opponent.js';
import { logEvent, raceMessage } from './event-log.js';
import {
  RELAY_EPS, earliestHandoffFraction, firstZoneEndFraction,
  zoneEndDecision, failTeam, applyHandoff, failureLabel,
} from './relay.js';

const MAX_EVENTS = 64;

function activeRiders(state) {
  return state.riders.filter(rider => rider.phase === 'racing' || rider.phase === 'riding');
}
// 将所有活动车手推进到当前分段的 f 处（线性插值，保证事件时刻的位置/体力精确）
function advanceToFraction(state, plans, before, f) {
  for (const rider of activeRiders(state)) {
    const plan = plans.get(rider.id);
    const b = before.get(rider.id);
    rider.position = b.position + (plan.position - b.position) * f;
    rider.energy = b.energy + (plan.energy - b.energy) * f;
    rider.speed = plan.speed;
    rider.draft = plan.draft;
    rider.pace = plan.pace;
    if (rider.phase === 'racing' && rider.team === 'cpu' && rider.energy < 72) {
      feed(rider, state.course.feed);
    }
  }
}
function positionsAt(plans, before, f) {
  const map = new Map();
  for (const [id, plan] of plans) {
    const b = before.get(id);
    map.set(id, b.position + (plan.position - b.position) * f);
  }
  return map;
}
function energiesAt(plans, before, f) {
  const map = new Map();
  for (const [id, plan] of plans) {
    const b = before.get(id);
    map.set(id, b.energy + (plan.energy - b.energy) * f);
  }
  return map;
}
function processEvent(state, event, plans, before, f, time) {
  const team = event.team;
  const positions = positionsAt(plans, before, f);
  const energies = energiesAt(plans, before, f);
  if (event.kind === 'handoff') {
    advanceToFraction(state, plans, before, f);
    applyHandoff(team, time, positions, energies);
    logEvent(state, `${team.name} · 在 ${positions.get(team.receiver.id).toFixed(1)} m 完成交棒，持棒：${team.receiver.name}`, time);
    return true;
  }
  // zoneEnd：先检查这一刻能否交棒，仍未交棒才判失败
  const decision = zoneEndDecision(team, positions, event.riderId);
  if (decision.type === 'handoff') {
    advanceToFraction(state, plans, before, f);
    applyHandoff(team, time, positions, energies);
    logEvent(state, `${team.name} · 区尾一刻在 ${positions.get(team.receiver.id).toFixed(1)} m 完成交棒，持棒：${team.receiver.name}`, time);
    return true;
  }
  advanceToFraction(state, plans, before, f);
  failTeam(team, decision.who, time);
  logEvent(state, `${team.name} · ${failureLabel(team)}（${time.toFixed(1)}s）`, time);
  return true;
}

export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return;
  let remaining = delta;
  let guard = 0;
  const summitEvents = [], finishEvents = [];

  while (remaining > RELAY_EPS && guard++ < MAX_EVENTS) {
    const segStart = state.elapsed;
    const segDelta = remaining;
    controlCpuTeam(state);

    const riders = activeRiders(state);
    const before = new Map(riders.map(rider => [rider.id, { position:rider.position, energy:rider.energy }]));
    const plans = new Map();
    for (const rider of riders) {
      const plan = planStep(rider, state, segDelta);
      if (plan) plans.set(rider.id, plan);
    }

    // 山顶与终点的越线时刻（在整个分段上收集，交棒/失败事件会把分段切短后重新规划）
    for (const rider of riders) {
      const plan = plans.get(rider.id);
      if (!plan) continue;
      const dist = plan.position - rider.position;
      for (const marker of state.course.summits) {
        const time = crossingTime(rider.position, dist, segStart, segDelta, marker.at);
        if (time !== null) summitEvents.push({ rider, marker, time });
      }
      const time = crossingTime(rider.position, dist, segStart, segDelta, state.course.length);
      if (time !== null) finishEvents.push({ rider, time });
    }

    // 接力事件：交棒请求的最早兑现时刻、任何车手抵达区尾的时刻
    const events = [];
    for (const team of state.teams) {
      if (team.status !== 'racing') continue;
      const handoffF = earliestHandoffFraction(team, before, plans);
      if (handoffF !== null) events.push({ kind:'handoff', team, f:handoffF });
      for (const rider of [team.anchor, team.receiver]) {
        const plan = plans.get(rider.id);
        if (!plan) continue;
        const b = before.get(rider.id).position;
        const zf = firstZoneEndFraction(team.zone, b, plan.position - b);
        if (zf !== null) events.push({ kind:'zoneEnd', team, riderId:rider.id, f:zf });
      }
    }
    events.sort((a, b) => a.f - b.f || (a.kind === 'handoff' ? -1 : 1));

    if (events.length === 0 || events[0].f >= 1 - RELAY_EPS) {
      advanceToFraction(state, plans, before, 1);
      state.elapsed = segStart + segDelta;
      remaining = 0;
      break;
    }

    const event = events[0];
    const f = Math.max(0, Math.min(1, event.f));
    const eventTime = segStart + segDelta * f;
    processEvent(state, event, plans, before, f, eventTime);
    state.elapsed = eventTime;
    remaining = segStart + segDelta - eventTime;
  }

  awardSummits(state, summitEvents);
  classifyFinish(state, finishEvents);
  if (completed(state)) state.running = false;
}
