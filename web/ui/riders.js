import { elevationAt } from '../core/elevation.js';
import { DRAFT_RANGE } from '../core/teamwork.js';

const ringColor = { wait:'#ffd166', lead:'#7ae0ff' };

export function drawRiders(context, state, layout) {
  // 同队且在接应/带骑距离内的两名车手之间画连线，直观展示车组
  for (const teamId of ['home', 'away']) {
    const pair = state.riders.filter(r => r.team === teamId && r.finish === null);
    if (pair.length < 2) continue;
    const [a, b] = pair;
    const gap = Math.abs(a.position - b.position);
    if (gap > DRAFT_RANGE + 6) continue;
    const ax = layout.x(a.position), ay = layout.y(elevationAt(state.course, a.position)) - 14;
    const bx = layout.x(b.position), by = layout.y(elevationAt(state.course, b.position)) - 14;
    context.save();
    context.strokeStyle = a.color; context.globalAlpha = .55; context.lineWidth = 2;
    context.setLineDash([5, 4]);
    context.beginPath(); context.moveTo(ax, ay); context.lineTo(bx, by); context.stroke();
    context.restore();
  }
  for (const [index, rider] of state.riders.entries()) {
    const x = layout.x(rider.position), y = layout.y(elevationAt(state.course, rider.position)) - 12 - (index % 3) * 8;
    context.fillStyle = rider.color;
    context.beginPath(); context.arc(x, y, rider === state.player ? 8 : 5, 0, Math.PI * 2); context.fill();
    if (rider.order) {
      context.strokeStyle = ringColor[rider.order]; context.lineWidth = 2.5;
      context.beginPath(); context.arc(x, y, (rider === state.player ? 8 : 5) + 4, 0, Math.PI * 2); context.stroke();
    }
  }
}
