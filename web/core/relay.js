// 位置/时间比较容差，处理浮点与“含两端”的边界判定
export const RELAY_EPS = 1e-7;
// 首次满足交棒条件的时刻用线性运动解析求解，可落在两次画面更新之间。
// 条件：请求已发；两人均位于 [1720,1760]（含端点）；接棒人与首棒并排或领先不超过 2 米。
function firstIntervalEntry(lo, hi, before, dist) {
  if (Math.abs(dist) < RELAY_EPS) {
    return lo - RELAY_EPS <= before && before <= hi + RELAY_EPS ? 0 : null;
  }
  // 步长开始时已位于区间内
  if (before >= lo - RELAY_EPS && before <= hi + RELAY_EPS) return 0;
  let frac = null;
  for (const bound of [lo, hi]) {
    const f = (bound - before) / dist;
    if (f >= -RELAY_EPS && f <= 1 + RELAY_EPS) {
      const at = before + dist * f;
      if (at >= lo - RELAY_EPS && at <= hi + RELAY_EPS) {
        frac = frac === null ? f : Math.min(frac, f);
      }
    }
  }
  return frac;
}
function firstFractionAtLeast(bound, before, dist) {
  if (Math.abs(dist) < RELAY_EPS) return before >= bound - RELAY_EPS ? 0 : null;
  const f = (bound - before) / dist;
  return f >= -RELAY_EPS && f <= 1 + RELAY_EPS && before + dist * f >= bound - RELAY_EPS ? f : null;
}
// 差距 gap = anchorPos - receiverPos。
// 规则：接棒人与首棒并排，或接棒人领先不超过 2 米，即 receiverPos - anchorPos ∈ [0,2]，
// 等价于 gap ∈ [-2,0]；并排 gap=0。综合允许窗口 gap ∈ [-2, 0]（含端点）。
function firstGapInWindow(anchorBefore, anchorDist, receiverBefore, receiverDist) {
  const gap0 = anchorBefore - receiverBefore;
  const gapRate = anchorDist - receiverDist;
  const lo = -2, hi = 0;
  const inWindow = g => g >= lo - RELAY_EPS && g <= hi + RELAY_EPS;
  if (inWindow(gap0)) return 0;
  if (Math.abs(gapRate) < RELAY_EPS) return null;
  const toLower = (lo - gap0) / gapRate;
  const toUpper = (hi - gap0) / gapRate;
  const entry = gapRate > 0 ? Math.min(toLower, toUpper) : Math.max(toLower, toUpper);
  if (entry < -RELAY_EPS || entry > 1 + RELAY_EPS) return null;
  const f = Math.min(1, Math.max(0, entry));
  return inWindow(gap0 + gapRate * f) ? f : null;
}
export function canHandOffAt(team, positions) {
  if (!team.requested) return false;
  const a = positions.get(team.anchor.id), b = positions.get(team.receiver.id);
  if (a === undefined || b === undefined) return false;
  const { start, end } = team.zone;
  const inside = p => p >= start - RELAY_EPS && p <= end + RELAY_EPS;
  const gap = a - b; // 正：首棒在前；负：接棒人领先
  // 允许：并排（gap=0）或接棒人领先不超过 2m（gap ∈ [-2,0]）
  return inside(a) && inside(b) && gap >= -2 - RELAY_EPS && gap <= RELAY_EPS;
}
// 返回本步长内最早可兑现请求的归一化时刻 f∈[0,1]，无则 null
// before 与 plans 均以车手 id 为键；before 存 {position, energy}，plans 存步末计划
export function earliestHandoffFraction(team, before, plans) {
  if (!team.requested) return null;
  const a = plans.get(team.anchor.id), b = plans.get(team.receiver.id);
  if (!a || !b) return null;
  const { start, end } = team.zone;
  const aBefore = before.get(team.anchor.id).position, bBefore = before.get(team.receiver.id).position;
  const aDist = a.position - aBefore, bDist = b.position - bBefore;
  const aIn = firstIntervalEntry(start, end, aBefore, aDist);
  const bIn = firstIntervalEntry(start, end, bBefore, bDist);
  if (aIn === null || bIn === null) return null;
  const gapFrac = firstGapInWindow(aBefore, aDist, bBefore, bDist);
  if (gapFrac === null) return null;
  const frac = Math.max(aIn, bIn, gapFrac);
  return frac <= 1 + RELAY_EPS ? Math.min(1, Math.max(0, frac)) : null;
}
// 某车手在本步长内首次抵达区尾 1760 的归一化时刻
export function firstZoneEndFraction(zone, before, dist) {
  return firstFractionAtLeast(zone.end, before, dist);
}
// 区尾时刻判定：交棒前先检查能否交棒；否则区分谁先到、是否同时到达
export function zoneEndDecision(team, positions, atEndId) {
  if (canHandOffAt(team, positions)) return { type:'handoff' };
  const otherId = atEndId === team.anchor.id ? team.receiver.id : team.anchor.id;
  const atEnd = positions.get(atEndId), other = positions.get(otherId);
  const together = Math.abs(other - team.zone.end) <= RELAY_EPS;
  return { type:'fail', who: together ? 'both' : atEndId };
}
export function failTeam(team, who, time) {
  team.status = 'failed';
  team.failure = { who, time };
  for (const rider of [team.anchor, team.receiver]) {
    rider.phase = 'failed';
    rider.speed = 0;
    rider.draft = 0;
  }
}
export function applyHandoff(team, time, positions, energies) {
  const { anchor, receiver } = team;
  team.status = 'handed';
  team.handoff = { time, position: positions.get(receiver.id) };
  anchor.phase = 'retired';
  anchor.speed = 0;
  anchor.draft = 0;
  receiver.phase = 'racing';
  receiver.position = positions.get(receiver.id);
  receiver.energy = energies.get(receiver.id);
  receiver.draft = 0;
}
export function failureLabel(team) {
  if (team.status !== 'failed') return '';
  const who = team.failure?.who;
  if (who === 'both') return '未完成：两人同时到达区尾';
  const rider = who === team.anchor.id ? team.anchor : team.receiver;
  const role = rider.role === 'anchor' ? '首棒' : '接棒人';
  return `未完成：${rider.name}（${role}）先到区尾`;
}
