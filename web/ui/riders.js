import { elevationAt } from '../core/elevation.js';
export function drawRiders(context, state, layout) {
  for (const [index, rider] of state.riders.entries()) {
    const x = layout.x(rider.position);
    const y = layout.y(elevationAt(state.course, rider.position)) - 12 - (index % 4) * 7;
    context.save();
    if (rider.phase === 'failed' || rider.phase === 'retired') context.globalAlpha = .35;
    context.fillStyle = rider.color;
    context.beginPath();
    context.arc(x, y, rider.team === 'player' && rider.id === state.selectedId ? 8 : 5, 0, Math.PI * 2);
    context.fill();
    // 持棒车手环
    const team = state.teams.find(t => t.anchor === rider || t.receiver === rider);
    const holding = team && (team.status === 'handed' ? team.receiver === rider : team.anchor === rider)
      && rider.phase !== 'failed' && rider.phase !== 'retired';
    if (holding) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, 11, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = '#e4ebf0';
    context.font = '11px system-ui';
    context.textAlign = 'center';
    context.fillText(rider.name, x, y - 12);
    context.restore();
  }
}
