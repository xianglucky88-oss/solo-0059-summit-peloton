import { effort } from './effort.js';
import { choosePace } from './opponent.js';
import { gradeAt } from './grade.js';
import { draftBonus } from './draft.js';
import { partnerOf } from './teams.js';
import { logEvent } from './event-log.js';

// 能借到尾流的最大前后车距（米），与 draft.js 保持一致
export const DRAFT_RANGE = 12;
// 车距在尾流边界附近抖动时，已在带骑/等候的前车放宽这点距离，避免指令反复跳变
const DRAFT_HYSTERESIS = 6;
// 只有最后这段长坡及之后，对手车队才允许主动等候接人
export const WAIT_ZONE_FROM_END = 1100;
const LEAD_ENERGY_HEADROOM = 12;

// gap 为前车位置减后车位置；engaged 表示前车已经处于带骑/等候状态
function inDraftRange(gap, engaged) {
  return gap > .25 && gap <= DRAFT_RANGE + (engaged ? DRAFT_HYSTERESIS : 0);
}

function effectiveSpeed(rider, state, pace) {
  const grade = gradeAt(state.course, rider.position);
  const draft = draftBonus(rider, state.riders);
  return effort({ ...rider, pace }, grade, draft).speed;
}
function freePace(rider, state) {
  const draft = draftBonus(rider, state.riders);
  return choosePace({ ...rider, draft }, state.course, state.elapsed);
}
// 带骑时前车要压住的目标速度：取后车在尾流中能维持的巡航速度，再按车距微调
export function leadTargetSpeed(state, leader) {
  const rear = state.riders
    .filter(r => r.team === leader.team && r.finish === null && r.position < leader.position)
    .sort((a, b) => b.position - a.position)[0];
  if (!rear) return null;
  const grade = gradeAt(state.course, rear.position);
  const draft = draftBonus(rear, state.riders);
  // 后车按自己的自由配速、在当前尾流帮助下可持续的速度
  const sustainable = effort({ ...rear, pace: freePace(rear, state) }, grade, draft).speed;
  const gap = Math.max(0, leader.position - rear.position);
  // 车距偏大时再放慢一点点帮助闭合，贴住时允许回到后车可持续速度
  const gapFactor = 1 - .12 * Math.min(1, gap / DRAFT_RANGE);
  const target = Math.max(2.4, sustainable * gapFactor + .15);
  // 指数平滑，避免后车配速在阈值附近翻转时带得前车速度逐帧震荡
  const previous = leader.leadCap ?? target;
  leader.leadCap = previous + .12 * (target - previous);
  return leader.leadCap;
}
function describe(order) {
  if (order === 'wait') return '等候';
  if (order === 'lead') return '带骑';
  return '自由';
}
function setOrder(state, rider, order) {
  if (rider.order === order) return;
  const from = describe(rider.order);
  rider.order = order;
  if (order !== 'lead') rider.leadCap = null;
  logEvent(state, `${rider.name} · ${from} → ${describe(order)}`);
}

// 玩家请求/取消叫队友接人。已经越线的队友不能再接人。
export function requestPickup(state) {
  const partner = partnerOf(state, state.player);
  if (!partner || state.player.finish !== null || partner.finish !== null) return false;
  state.pickup = !state.pickup;
  logEvent(state, state.pickup ? '你示意余青降速来接。' : '你取消接应，余青恢复自己的节奏。');
  return true;
}
export function canRequestPickup(state) {
  const partner = partnerOf(state, state.player);
  return !!partner && state.player.finish === null && partner.finish === null;
}

// 稳定的前后车排序：位置几乎相同时按 id 决胜，避免并排时身份每步互换
function splitPair(members) {
  const sorted = [...members].sort((a, b) => (b.position - a.position) || a.id.localeCompare(b.id));
  return [sorted[0], sorted[1]];
}
function planHomeTeam(state) {
  const [first, second] = splitPair(state.riders.filter(r => r.team === 'home'));
  const partner = state.player === first ? second : first;
  if (!state.pickup) {
    if (partner.order !== null) setOrder(state, partner, null);
    return;
  }
  const gap = partner.position - state.player.position;
  if (inDraftRange(Math.abs(gap), partner.order === 'lead')) setOrder(state, partner, 'lead');
  else setOrder(state, partner, 'wait');
}

function planAwayTeam(state) {
  const members = state.riders.filter(r => r.team === 'away' && r.finish === null);
  if (members.length < 2) {
    for (const rider of members) setOrder(state, rider, null);
    state.awayEngaged = null;
    return;
  }
  const [front, rear] = splitPair(members);
  const gap = Math.max(0, front.position - rear.position);
  const close = gap <= .25 || inDraftRange(gap, !!state.awayEngaged || front.order === 'lead');
  // 一旦接成车组就锁定带骑者，直到车距真正拉开或该车手越线
  if (state.awayEngaged) {
    const leader = state.riders.find(r => r.id === state.awayEngaged);
    const trailer = members.find(r => r !== leader);
    const lockedGap = Math.abs(leader.position - trailer.position);
    if (leader && leader.finish === null && lockedGap <= DRAFT_RANGE + DRAFT_HYSTERESIS) {
      setOrder(state, leader, 'lead');
      setOrder(state, trailer, null);
      return;
    }
    state.awayEngaged = null;
    for (const rider of members) setOrder(state, rider, null);
  }
  if (close) {
    // 跟得住就直接带骑，双方都体现在速度与体耗上
    state.awayEngaged = front.id;
    setOrder(state, front, 'lead');
    setOrder(state, rear, null);
    return;
  }
  setOrder(state, rear, null);
  const remaining = state.course.length - front.position;
  const waitSpeed = effectiveSpeed(front, state, 'save');
  const rearSpeed = effectiveSpeed(rear, state, freePace(rear, state));
  // 等候一旦开始就保持，直到接上尾流、前车快到终点，或确认后车已经追不上
  if (front.order === 'wait') {
    if (remaining < 60 || rearSpeed - waitSpeed <= .05) setOrder(state, front, null);
    return;
  }
  setOrder(state, front, null);
  const frontSpeed = effectiveSpeed(front, state, freePace(front, state));
  // 最后一段长坡上：前车有余力、后车体力低但还来得及接上时，前车主动放慢
  const frontHasReserve = front.energy - rear.energy > LEAD_ENERGY_HEADROOM && waitSpeed < rearSpeed;
  if (remaining > WAIT_ZONE_FROM_END || !frontHasReserve || frontSpeed <= rearSpeed + .3) return;
  const closing = rearSpeed - waitSpeed;
  if (closing < .35) return;
  const catchSeconds = gap / closing;
  // 追上时前车还没到终点，且等候时间在可控范围内
  if (waitSpeed * catchSeconds < remaining - 40 && catchSeconds < 150) setOrder(state, front, 'wait');
}

// 每步先更新车队指令，再计算各车运动
export function updateTeamOrders(state) {
  if (state.teamworkEnabled === false) {
    for (const rider of state.riders) rider.order = null;
    return;
  }
  const homePartner = partnerOf(state, state.player);
  if (homePartner && (state.player.finish !== null || homePartner.finish !== null) && state.pickup) {
    state.pickup = false;
    logEvent(state, '余青已越线，接应自动取消。');
  }
  planHomeTeam(state);
  planAwayTeam(state);
}

// 非玩家车手在自身个人策略之上服从车队指令
export function teamPace(rider, state) {
  const own = freePace(rider, state);
  if (rider.order === 'wait') return 'save';
  if (rider.order === 'lead') return 'race';
  return own;
}
