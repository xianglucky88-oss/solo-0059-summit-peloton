import { OUT, RETURN, ownLane, direction } from './road.js';
import { MIN_GAP } from './overtake.js';

// 同一车道的间距约束（逐对处理，按各车实际骑行方向判断前车）：
// 1) 同向车只能跟在前车身后（相距至少 MIN_GAP 米），不能在本车道穿过前车；
// 2) 对向车在同一车道相遇时必须减速留出 MIN_GAP 米（安全逻辑正常会阻止玩家进入此局面）。
// 只做减速、不做加速；多轮迭代让约束在车队中级联。
export function enforceLaneSpacing(plans) {
  const byLane = new Map();
  for (const plan of plans.values()) {
    if (plan.rider.finish !== null) continue; // 已完赛停在起点的车不再占车道
    if (!byLane.has(plan.lane)) byLane.set(plan.lane, []);
    byLane.get(plan.lane).push(plan);
  }
  for (const group of byLane.values()) {
    for (let pass = 0; pass < group.length; pass++) {
      let changed = false;
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const a = group[i], b = group[j];
          const constrained = constrainPair(a, b);
          changed = changed || constrained;
        }
      }
      if (!changed) break;
    }
  }
}

// 约束同一车道里的两辆车；返回是否发生了减速
function constrainPair(a, b) {
  const wayA = direction(a.leg), wayB = direction(b.leg);
  if (wayA === wayB) {
    // 同向：当前位置靠后的车是 follower（约束基于约束前的真实位置）
    if (a.rider.position < b.rider.position) return holdBehind(a, b, wayA); // a 在后，跟随 b
    return holdBehind(b, a, wayB);                                          // b 在后，跟随 a
  }
  // 对向：各自朝对方行进，分别把两车限在对方两米外
  let moved = false;
  moved = holdBehind(a, b, wayA) || moved;
  moved = holdBehind(b, a, wayB) || moved;
  return moved;
}

// follower 沿 way 方向跟随 leader，计划位置不得越过 leader 身后两米；只减速不回拉
function holdBehind(follower, leader, way) {
  const limit = leader.position - way * MIN_GAP;
  const overshoots = way === 1 ? follower.position > limit : follower.position < limit;
  if (!overshoots) return false;
  // 顺序反转（计划穿过前车）时至少钉在当前位置；普通逼近时限到两米线，且不回拉
  const inversion = way === 1 ? follower.position > leader.position : follower.position < leader.position;
  const floor = inversion
    ? follower.rider.position
    : (way === 1 ? Math.max(limit, follower.rider.position) : Math.min(limit, follower.rider.position));
  follower.position = way === 1 ? Math.min(follower.position, floor) : Math.max(follower.position, floor);
  return true;
}

// 把约束后的计划位置落地：处理折返点/终点的 leg、lane 切换与穿越标记。
// 里程始终连续——约束只会减少本量子的位移，不会产生跳变。
export function integrate(rider, plan, course, elapsed, delta) {
  const crossings = [];
  const way = direction(rider.leg);
  const start = rider.position;
  const target = rider.leg === OUT ? course.turnAt : 0;
  const distanceToTarget = way * (target - start);
  const plannedDistance = Math.abs(plan.position - start);
  const hit = distanceToTarget >= 0 && plannedDistance >= distanceToTarget;

  if (!hit) {
    rider.position = plan.position;
    for (const summit of course.summits) {
      const lo = Math.min(start, rider.position), hi = Math.max(start, rider.position);
      if (lo < summit.at && summit.at <= hi) {
        crossings.push({
          at:summit.at,
          kind:rider.leg === OUT ? 'summit' : 'summit-return',
          leg:rider.leg,
          time:elapsed + delta * (summit.at - start) / (rider.position - start),
        });
      }
    }
  } else {
    // 本量子内到达端点：按实际位移比例插值出穿越时刻，剩余里程沿新方向继续
    const hitAt = elapsed + delta * distanceToTarget / Math.max(1e-9, plannedDistance);
    const remaining = plannedDistance - distanceToTarget;
    rider.position = target;
    if (rider.leg === OUT) {
      crossings.push({ at:course.turnAt, kind:'turn', leg:OUT, time:hitAt });
      if (course.summits.some(summit => summit.at === course.turnAt)) {
        crossings.push({ at:course.turnAt, kind:'summit', leg:OUT, time:hitAt });
      }
      rider.leg = RETURN;
      rider.lane = ownLane(RETURN);
      rider.position = Math.max(0, target - remaining);
    } else {
      // 回到起点即完赛：多余里程截断，位置锁定在起点
      crossings.push({ at:0, kind:'finish', leg:RETURN, time:hitAt });
      rider.finish = hitAt;
      rider.speed = 0;
      rider.position = 0;
      rider.leg = RETURN;
      rider.lane = ownLane(RETURN);
      rider.energy = plan.energy;
      rider.draft = plan.draft;
      rider.pace = plan.pace;
      return crossings;
    }
  }
  rider.speed = delta > 0 ? Math.abs(plan.position - start) / delta : plan.speed;
  rider.energy = plan.energy;
  rider.draft = plan.draft;
  rider.pace = plan.pace;
  return crossings;
}
