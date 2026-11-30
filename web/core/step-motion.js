import { gradeAt } from './grade.js';
import { effort } from './effort.js';
import { spend } from './energy.js';
import { draftBonus } from './draft.js';
import { choosePace } from './opponent.js';
import { cornerAction } from './ai-corner.js';
import { cornerAt, lateralFraction, cornerBrakeDecel, cornerEntrySpeed, hardBrakeInTurn, LATERAL_RUNOFF } from './handling.js';

const ACCEL = .9;           // 踩踏时朝配速目标速度的追赶速率
const COAST_DRAG = .28;     // 收力滑行的基础阻力
const GRAVITY = 10;         // 非踩踏时坡度对应的重力分量（-4.5% 坡约 0.45 m/s²）
const MIN_SPEED = 1.5;
export const OFF_REJOIN_DISTANCE = 30; // 冲出骑行线后实际失速并回到正常骑行线的距离
const OFF_REJOIN_FRACTION = .85;       // 回到正常骑行线时的速度（相对该路面入弯极限）
const OFF_DECEL = 1.0;                 // 冲出后的实际失速减速度
const clampSpeed = speed => Math.max(MIN_SPEED, speed);
const crossingTime = (elapsed, delta, before, after, at) =>
  elapsed + delta * (at - before) / (after - before);

export function planMotion(rider, state, delta) {
  const draft = draftBonus(rider, state.riders);
  const surface = state.surface;
  const grade = gradeAt(state.course, rider.position);
  const flags = {};

  // 冲出正常骑行线：不受车手输入控制，经历实际失速，速度降到可回贴水平后再回到骑行线
  if (rider.off.status) {
    const limit = cornerEntrySpeed(state.course.corners[rider.off.cornerIndex], surface);
    const rejoin = Math.max(rider.off.rejoin - rider.speed * delta, 0);
    let speed = rider.speed;
    if (rejoin > 0) {
      speed = clampSpeed(speed - OFF_DECEL * delta + grade * GRAVITY * delta);
    } else {
      speed = Math.max(limit * OFF_REJOIN_FRACTION, speed);
      flags.rejoin = true;
    }
    const position = rider.position + speed * delta;
    return { draft, pace:rider.pace, burn:0, speed, energy:rider.energy, position,
      coasting:false, braking:false, off:{ ...rider.off, rejoin }, flags };
  }

  // 玩家自己决定何时收力、何时刹车；松开后由配速档接管
  let mode;
  if (rider === state.player) mode = rider.braking ? 'brake' : rider.coasting ? 'coast' : 'pedal';
  else mode = cornerAction(rider, state.course, surface);

  let speed = rider.speed, burn = 0;
  if (mode === 'brake') {
    // 直线可全力制动；弯中制动只能使用转向之后剩余的抓地
    const cornerNow = cornerAt(state.course, rider.position);
    const decel = cornerNow ? cornerBrakeDecel(cornerNow, surface, rider.speed) : surface.brakeDecel;
    speed = clampSpeed(rider.speed - decel * delta + grade * GRAVITY * delta);
  } else if (mode === 'coast') {
    // 收力：停止踩踏，只剩阻力与坡度作用
    speed = clampSpeed(rider.speed - COAST_DRAG * delta + grade * GRAVITY * delta);
  } else {
    const pace = rider === state.player ? rider.pace : choosePace({ ...rider, draft }, state.course, state.elapsed);
    const profile = effort({ ...rider, pace }, grade, draft);
    speed = clampSpeed(rider.speed + Math.max(-ACCEL, Math.min(ACCEL, profile.speed - rider.speed)) * delta);
    burn = profile.burn;
  }

  const position = rider.position + speed * delta;

  // 弯道判定按本步经过的区间计算，入弯/弯尾都取线性插值时刻
  for (const [index, corner] of state.course.corners.entries()) {
    if (rider.position < corner.at && position >= corner.at) {
      flags.entry = { index, corner, time:crossingTime(state.elapsed, delta, rider.position, position, corner.at), speed:rider.speed };
    }
    if (rider.position < corner.at + corner.length && position >= corner.at + corner.length) {
      flags.exit = { index, corner, time:crossingTime(state.elapsed, delta, rider.position, position, corner.at + corner.length), speed };
    }
    const inside = position >= corner.at && rider.position < corner.at + corner.length;
    const alreadyOff = rider.runoffCorners?.has(index);
    if (inside && !alreadyOff) {
      // 取本步前后侧向载荷的较大值：入弯当帧重刹时，请求作用在步前的满载荷状态上
      const lateralNow = lateralFraction(corner, surface, speed);
      const lateralAtRequest = lateralFraction(corner, surface, rider.speed);
      const lateral = Math.max(lateralNow, lateralAtRequest);
      if (lateral > LATERAL_RUNOFF) {
        flags.runoff = 'too-fast';
        flags.offIndex = index;
      } else if (mode === 'brake' && hardBrakeInTurn(corner, surface, rider.speed)) {
        flags.runoff = 'turn-brake';
        flags.offIndex = index;
      }
    }
  }

  return { draft, pace:rider.pace, burn, speed,
    energy:spend(rider.energy, burn, delta), position,
    coasting:rider === state.player ? rider.coasting : false,
    braking:rider === state.player ? rider.braking : false,
    off:rider.off, flags, mode };
}
