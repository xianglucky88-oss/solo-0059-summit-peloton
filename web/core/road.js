// 原路折返赛的地面几何：位置 position 始终是从起点算起的同一段地面里程，
// leg 表示车手当前在去程还是回程；lane 为绝对车道编号（去程道 0、回程道 1）。
export const OUT = 'out';
export const RETURN = 'return';
export const OUT_LANE = 0;
export const RETURN_LANE = 1;

export function ownLane(leg) {
  return leg === OUT ? OUT_LANE : RETURN_LANE;
}

export function oppositeLane(leg) {
  return leg === OUT ? RETURN_LANE : OUT_LANE;
}

export function direction(leg) {
  return leg === OUT ? 1 : -1;
}

// 已完成的赛程里程（去程 0→turnAt，回程 turnAt→2*turnAt）
export function progressAt(rider, course) {
  return rider.leg === OUT ? rider.position : 2 * course.turnAt - rider.position;
}

// 车手面向方向上的等效坡度：去程取地面坡度，回程取反号
export function signedGradeAt(course, position, leg) {
  return groundGradeAt(course, position) * direction(leg);
}

export function groundGradeAt(course, position) {
  for (let index = course.grades.length - 1; index >= 0; index--) {
    const [start, grade] = course.grades[index];
    if (position >= start) return grade;
  }
  return course.grades[0][1];
}
