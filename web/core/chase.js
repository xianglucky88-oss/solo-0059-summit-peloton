import { SIGHT_RANGE } from './sight.js';

export const CHASE_MIN_ENERGY = 40;   // 体力够用才提档追击
export const CHASE_MIN_GAP = 10;      // 前方十几米
export const CHASE_GRACE = 2;         // 失去视线后最多再冲 2 秒比赛时间

// 在当前目视可见的车手中，挑出前方十几米、较慢且确实追得上的目标。
// 只读取本步的目击信息，隐藏车手的位置变化不会参与判断。
function pickTarget(rider, state, seenIds) {
  let best = null;
  for (const other of state.riders) {
    if (other === rider || other.finish !== null) continue;
    if (!seenIds.has(other.id)) continue;
    const gap = other.position - rider.position;
    if (gap < CHASE_MIN_GAP || gap > SIGHT_RANGE) continue;
    if (other.speed >= rider.speed) continue; // 追不上的不追
    if (best === null || gap < best.position - rider.position) best = other;
  }
  return best;
}

// 每个模拟步调用，按比赛时间推进；返回该车手本步是否处于追击（进攻）。
export function updateChase(rider, state) {
  const chase = rider.chase;
  const seenIds = state.visible.get(rider.id);
  const target = chase.targetId ? state.riders.find(other => other.id === chase.targetId) : null;
  const targetInSight = target !== null && target.finish === null && seenIds.has(target.id);

  if (targetInSight) {
    const gap = target.position - rider.position;
    const stillCatchable = gap >= CHASE_MIN_GAP && gap <= SIGHT_RANGE && target.speed < rider.speed;
    if (stillCatchable && rider.energy >= CHASE_MIN_ENERGY) {
      chase.lostAt = null;
      return true;
    }
    // 已追上、追不上或体力不足：本次追击结束，下面按当前目击另找可追目标。
    chase.targetId = null;
    chase.lostAt = null;
  } else if (chase.targetId !== null) {
    // 目标消失：最多再冲两秒，期间隐藏目标的实际移动不会延长时限。
    if (chase.lostAt === null) chase.lostAt = state.elapsed;
    if (rider.energy < CHASE_MIN_ENERGY || state.elapsed - chase.lostAt >= CHASE_GRACE) {
      chase.targetId = null;
      chase.lostAt = null;
    }
  }

  if (chase.targetId === null) {
    const fresh = pickTarget(rider, state, seenIds);
    if (fresh !== null && rider.energy >= CHASE_MIN_ENERGY) {
      chase.targetId = fresh.id;
      chase.lostAt = null;
      return true;
    }
  }
  return chase.targetId !== null;
}
