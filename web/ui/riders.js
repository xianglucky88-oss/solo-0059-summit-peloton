import { elevationAt } from '../core/elevation.js';
import { ownLane, direction } from '../core/road.js';

// 同一里程是同一段地面：用纵向偏移区分两条绝对车道，并用箭头标出去/回程方向
export function drawRiders(context, state, layout) {
  const laneOffset = { 0:-16, 1:16 }; // 去程车道在剖面上侧，回程车道在下侧
  const groups = new Map();
  for (const rider of state.riders) {
    const key = `${rider.leg}:${rider.lane}:${Math.round(rider.position)}`;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  const seen = new Map();
  for (const [index,rider] of state.riders.entries()) {
    const x = layout.x(rider.position);
    const baseY = layout.y(elevationAt(state.course,rider.position));
    const y = baseY + laneOffset[rider.lane];
    const key = `${rider.leg}:${rider.lane}:${Math.round(rider.position)}`;
    const nth = seen.get(key) ?? 0;
    seen.set(key, nth + 1);
    const dx = (nth - (groups.get(key) - 1) / 2) * 7;

    const inOwnLane = rider.lane === ownLane(rider.leg);
    context.save();
    context.globalAlpha = inOwnLane ? 1 : .95;
    context.fillStyle = rider.color;
    context.beginPath(); context.arc(x+dx,y,index === 0 ? 8 : 5,0,Math.PI*2); context.fill();
    if (!inOwnLane) {
      context.strokeStyle = '#fff'; context.lineWidth = 2;
      context.beginPath(); context.arc(x+dx,y,index === 0 ? 10 : 7,0,Math.PI*2); context.stroke();
    }
    // 方向箭头：去程向右、回程向左
    context.fillStyle = rider.color;
    const arrow = direction(rider.leg) * 6;
    context.beginPath();
    context.moveTo(x+dx+arrow, y);
    context.lineTo(x+dx-arrow*.55, y-4);
    context.lineTo(x+dx-arrow*.55, y+4);
    context.closePath(); context.fill();
    context.restore();
  }
}
