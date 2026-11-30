// 路面与弯道抓地模型：转向与制动共享同一个摩擦圆（力的平方和不超过抓地极限）
export const surfaces = {
  dry: { id:'dry', label:'干地', grip:1, cornerFactor:1, brakeDecel:4.2, color:'#82b9f2' },
  wet: { id:'wet', label:'湿滑', grip:.62, cornerFactor:.84, brakeDecel:2.6, color:'#6fb7d1' },
};

export function cornerAt(course, position) {
  return course.corners.find(corner => position >= corner.at && position < corner.at + corner.length) || null;
}

export function nextCorner(course, position) {
  return course.corners.find(corner => corner.at > position) || null;
}

// 当前路面下，该弯道允许的最高入弯/弯中速度（超过即无法贴住正常骑行线）
export function cornerEntrySpeed(corner, surface) {
  return corner.entrySpeed * surface.cornerFactor;
}

// 速度 v 下转向占用的抓地比例（侧向力按 v² 关系增长）
export function lateralFraction(corner, surface, speed) {
  const limit = cornerEntrySpeed(corner, surface);
  return (speed * speed) / (limit * limit);
}

// 弯中剩余抓地可支持的最大制动减速度（摩擦圆：纵向力² + 侧向力² ≤ 抓地²）
export function cornerBrakeDecel(corner, surface, speed) {
  const lateral = lateralFraction(corner, surface, speed);
  const remaining = Math.max(0, surface.grip * surface.grip - lateral * lateral);
  return surface.brakeDecel * Math.sqrt(remaining) / surface.grip;
}

// 弯中重刹判据：转向已占用绝大部分抓地（侧向 ≥92%），剩余摩擦圆无法支撑有意义的
// 减速（可用制动力不足全力制动的 8%），此时重刹只会突破摩擦圆、锁死并冲出骑行线
export function hardBrakeInTurn(corner, surface, speed) {
  const lateral = lateralFraction(corner, surface, speed);
  if (lateral < .92) return false;
  return cornerBrakeDecel(corner, surface, speed) < surface.brakeDecel * .08;
}

export const LATERAL_RUNOFF = 1.03;

// 给定接近速度，达到入弯目标速度所需的制动距离
function brakingDistance(speed, target, surface) {
  const delta = speed - target;
  if (delta <= 0) return 0;
  return delta * (speed + target) / (2 * surface.brakeDecel);
}

// 路面预告：建议开始制动 / 收力（滑行）的位置与目标入弯速度，供车手与地图使用
export function cornerAdvice(corner, surface, approachSpeed) {
  const target = cornerEntrySpeed(corner, surface) * .92;
  return {
    target,
    brakeAt: corner.at - brakingDistance(approachSpeed, target, surface) - 6,
    coastAt: corner.at - brakingDistance(approachSpeed, target, surface) * 1.45 - 22,
  };
}

// 干地仍可保持原档滑行通过的代表性接近速度（地图预告标注用）
export const advisoryApproachSpeed = 10.8;
