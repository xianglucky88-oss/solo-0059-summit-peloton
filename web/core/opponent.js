import { OUT } from './road.js';
export function choosePace(rider, course, elapsed) {
  if (rider.energy < 16) return 'save';
  // 距本方向终点的剩余里程：去程到折返点，回程到起点
  const remaining = rider.leg === OUT ? course.turnAt - rider.position : rider.position;
  const summit = course.summits.find(marker => rider.leg === OUT && marker.at > rider.position);
  const approaching = summit && summit.at - rider.position < 190;
  if (remaining < 250 || (approaching && rider.energy > 65)) return 'attack';
  if (rider.draft > .55 && rider.energy < 45 && Math.floor(elapsed / 8) % 3 === 1) return 'save';
  return 'race';
}
