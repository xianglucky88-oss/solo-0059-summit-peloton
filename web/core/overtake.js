import { OUT, signedGradeAt, ownLane, oppositeLane, direction } from './road.js';
import { draftBonus } from './draft.js';
import { effort } from './effort.js';
import { spend } from './energy.js';
import { choosePace } from './opponent.js';

const MIN_GAP = 2;          // 同一车道里骑行中至少相隔两米
const LOOK_AHEAD = 30;      // 可请求超车的前车范围
const END_GUARD = 40;       // 距折返点/起点 40m 内不再发起或继续借道
const ONCOMING_MARGIN = 1.2;

// 同向、指定车道、骑行方向上最近的前车
export function leaderAhead(rider, riders, lane = rider.lane) {
  const way = direction(rider.leg);
  let leader = null, best = Infinity;
  for (const other of riders) {
    if (other === rider || other.finish !== null) continue;
    if (other.leg !== rider.leg || other.lane !== lane) continue;
    const gap = (other.position - rider.position) * way;
    if (gap > 0 && gap < best) { best = gap; leader = other; }
  }
  return best <= LOOK_AHEAD ? leader : null;
}

// 借用对向车道时，迎面车是否会在超完前赶到（迎面车不会停等或挪位）
function conflictInLane(rider, riders, lane, passTime, plans) {
  const way = direction(rider.leg);
  for (const other of riders) {
    if (other === rider || other.finish !== null) continue;
    const plan = plans.get(other);
    if ((plan ? plan.lane : other.lane) !== lane) continue;
    if (direction(other.leg) === way) continue; // 同向车由同车道间距规则处理
    const otherPos = plan ? plan.position : other.position;
    const otherSpeed = plan ? plan.speed : other.speed;
    const meetTime = Math.abs(otherPos - rider.position) / Math.max(.1, otherSpeed + rider.speed);
    if (meetTime <= passTime + ONCOMING_MARGIN) return true;
  }
  return false;
}

// 玩家借道超车状态机：waiting=等空档，pulling=借道追赶，passing=已并肩，done=已超完并回。
// 超车目标记录在 overtakeTarget 上，整个过程持续锁定，直到拉开两米并回。
export function updateOvertake(state, plans) {
  const player = state.player;
  if (player.finish !== null || !player.overtake) return;
  const course = state.course;
  const way = direction(player.leg);
  const remaining = player.leg === OUT ? course.turnAt - player.position : player.position;
  const phase = player.overtake;

  // 接近折返点/起点：结束借道，退回本车道
  if (remaining < END_GUARD) {
    if (phase !== 'waiting') log(state, '你 · 接近端点，放弃借道，退回本车道');
    endOvertake(player);
    state.overtakeTarget = null;
    return;
  }

  // 锁定目标：等待阶段在本方车道前方找；之后沿用已记录的目标
  let target = state.overtakeTarget;
  if (!target || target.finish !== null) {
    target = leaderAhead(player, state.riders, ownLane(player.leg));
    state.overtakeTarget = target;
  }
  if (!target) {
    endOvertake(player);
    state.overtakeTarget = null;
    return;
  }

  const grade = signedGradeAt(course, player.position, player.leg);
  const ownSpeed = effort({ ...player, pace:player.pace }, grade, 0).speed;
  const leaderSpeed = plans.get(target)?.speed ?? target.speed;
  const rel = ownSpeed - leaderSpeed;
  const gap = (target.position - player.position) * way; // 正=目标还在前方

  if (phase === 'waiting') {
    if (rel <= .05) return; // 速度不足以超车，继续等在本车道
    const passTime = (gap + 6) / rel;
    if (!conflictInLane({ ...player, speed:ownSpeed }, state.riders, oppositeLane(player.leg), passTime, plans)) {
      player.lane = oppositeLane(player.leg);
      player.overtake = 'pulling';
      log(state, '你 · 对向车道有空，开始借道超车');
    }
    return;
  }

  if (phase === 'pulling') {
    // 借道途中迎面车赶到、且还没追上前车：及时退回前车身后
    const passTime = Math.max(.4, (gap + 6) / Math.max(.1, rel));
    if (gap > MIN_GAP + .5 && conflictInLane({ ...player, speed:ownSpeed }, state.riders, player.lane, passTime, plans)) {
      player.lane = ownLane(player.leg);
      player.overtake = 'waiting';
      log(state, '你 · 迎面车赶到，退回前车身后再等空档');
      return;
    }
    if (gap <= 0) {
      player.overtake = 'passing';
      log(state, '你 · 已与前车并肩，继续借道越过');
    }
  }

  if (player.overtake === 'pulling' || player.overtake === 'passing') {
    if (gap <= -MIN_GAP) {
      // 已超过前车并拉开两米，确认本车道并回位置安全后并回
      const targetLane = ownLane(player.leg);
      const safeMerge = state.riders.every(other => {
        if (other === player || other.finish !== null) return true;
        const plan = plans.get(other);
        if ((plan ? plan.lane : other.lane) !== targetLane) return true;
        const pos = plan ? plan.position : other.position;
        const d = (pos - player.position) * way;
        return d < -MIN_GAP || d > MIN_GAP;
      });
      if (safeMerge) {
        player.lane = targetLane;
        player.overtake = 'done';
        log(state, '你 · 超车完成，并回本车道');
      }
    }
  } else if (phase === 'done') {
    endOvertake(player);
    state.overtakeTarget = null;
  }
}

function endOvertake(player) {
  player.overtake = null;
  player.lane = ownLane(player.leg);
}

function log(state, message) {
  state.events.unshift({ time:state.elapsed, message });
}

// 恒坡下的本征运动（不含车道间距约束）；回程坡度取反号，速度与体耗按实际方向变化
export function freePlan(rider, state, delta) {
  const draft = draftBonus(rider, state.riders);
  const pace = rider === state.player ? rider.pace
    : choosePace({ ...rider, draft }, state.course, state.elapsed);
  const grade = signedGradeAt(state.course, rider.position, rider.leg);
  const { speed, burn } = effort({ ...rider, pace }, grade, draft);
  return {
    rider, pace, speed, draft,
    energy: spend(rider.energy, burn, delta),
    lane: rider.lane,
    position: rider.position,
    leg: rider.leg,
  };
}

export { MIN_GAP };
