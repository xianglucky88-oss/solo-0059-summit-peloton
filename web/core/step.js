import { completed } from './state.js';
import { planMotion } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { resolveGates } from './gate.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';

// 模拟内部固定子步：无论外部画面更新按多大量子调用，
// 车手决策与关门资格都在同一条 0.08 秒时间轴上结算，因此与播放倍速无关。
const SUBSTEP = .08;

const inRace = rider => rider.finish === null && rider.out === null;

function advance(state, delta) {
  const start = state.elapsed;
  const end = start + delta;
  const plans = state.riders.filter(inRace).map(rider => ({ rider, next:planMotion(rider, state, delta) }));
  const crossings = [], finishers = [];
  for (const { rider, next } of plans) {
    const distance = next.position - rider.position;
    const crossing = at => crossingTime(rider.position, distance, start, delta, at);
    for (const marker of state.course.summits) {
      const time = crossing(marker.at);
      if (time !== null) crossings.push({ rider, marker, time });
    }
    const time = crossing(state.course.length);
    if (time !== null) finishers.push({ rider, time });
  }
  // 关门赛先按过线时刻结算关门门，再决定哪些推进、过点和冲线仍然有效
  const validCrossings = state.mode === 'cutoff'
    ? resolveGates(state, plans, crossings, start, end)
    : crossings;
  const survivors = new Set(plans.filter(({ rider }) => rider.out === null).map(({ rider }) => rider));
  for (const { rider, next } of plans) {
    if (!survivors.has(rider)) continue;
    Object.assign(rider, next);
    if (rider !== state.player && rider.energy < 72) feed(rider, state.course.feed);
  }
  state.elapsed = end;
  awardSummits(state, validCrossings.filter(({ rider }) => rider.out === null));
  classifyFinish(state, finishers.filter(({ rider }) => rider.out === null));
}

export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return;
  let remaining = delta;
  while (remaining > 1e-9 && !completed(state)) {
    const slice = Math.min(SUBSTEP, remaining);
    advance(state, slice);
    remaining -= slice;
  }
  if (completed(state)) state.running = false;
}
