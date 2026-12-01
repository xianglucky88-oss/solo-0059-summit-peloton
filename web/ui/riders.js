import { elevationAt } from '../core/elevation.js';
export function drawRiders(context, state, layout) {
  for (const [index,rider] of state.riders.entries()) {
    const x = layout.x(rider.position), y = layout.y(elevationAt(state.course,rider.position)) - 12 - (index % 3)*8;
    context.globalAlpha = rider.out !== null ? .3 : 1;
    context.fillStyle = rider.color;
    context.beginPath(); context.arc(x,y,index === 0 ? 8 : 5,0,Math.PI*2); context.fill();
    context.globalAlpha = 1;
  }
}
