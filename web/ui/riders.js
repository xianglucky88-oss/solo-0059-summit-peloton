import { elevationAt } from '../core/elevation.js';
import { riderState } from '../core/lane.js';
export function drawRiders(context, state, layout) {
  for (const [index,rider] of state.riders.entries()) {
    const x = layout.x(rider.position), y = layout.y(elevationAt(state.course,rider.position)) - 12 - (index % 3)*8;
    const status = riderState(state, rider);
    context.fillStyle = rider.color;
    context.beginPath(); context.arc(x,y,index === 0 ? 8 : 5,0,Math.PI*2); context.fill();
    if (status.kind === 'waiting' || status.kind === 'bypass') {
      context.save();
      context.strokeStyle = rider.color; context.lineWidth = 2;
      context.beginPath(); context.arc(x,y,index === 0 ? 12 : 9,0,Math.PI*2); context.stroke();
      context.restore();
    }
  }
}
