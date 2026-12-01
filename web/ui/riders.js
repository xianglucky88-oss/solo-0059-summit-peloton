import { elevationAt } from '../core/elevation.js';
import { isVisible, lastSighting } from '../core/sight.js';

function dot(context, x, y, radius, color, ghost = false) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  if (ghost) {
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    context.stroke();
  } else {
    context.fillStyle = color;
    context.fill();
  }
}

export function drawRiders(context, state, layout) {
  const visual = state.mode === 'visual';
  const done = state.riders.every(rider => rider.finish !== null);
  for (const [index, rider] of state.riders.entries()) {
    const offsetY = 12 + (index % 3) * 8;
    const radius = rider === state.player ? 8 : 5;
    if (!visual || done || rider === state.player || isVisible(state, state.player.id, rider.id)) {
      const x = layout.x(rider.position);
      const y = layout.y(elevationAt(state.course, rider.position)) - offsetY;
      dot(context, x, y, radius, rider.color);
      continue;
    }
    // 隐藏车手不画真实位置；曾目击过的，只在最后目击处留虚影。
    const seen = lastSighting(state.sight, state.player.id, rider.id);
    if (seen) {
      const x = layout.x(seen.at);
      const y = layout.y(seen.elevation) - offsetY;
      dot(context, x, y, radius, rider.color, true);
    }
  }
  if (visual && !done) {
    context.font = '12px system-ui';
    context.textAlign = 'left';
    context.fillStyle = '#b5c2ce';
    context.fillText('● 看得见的车手   ○ 最后目击位置', layout.pad, context.canvas.height - 8);
  }
}
