import { groundGradeAt } from './road.js';
// 地面坡度（与方向无关）；车手实际面对的坡度请用 road.js 的 signedGradeAt
export function gradeAt(course, position) {
  return groundGradeAt(course, position);
}
