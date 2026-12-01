import { elevationAt } from '../core/elevation.js';
export function drawRiders(context, state, layout) {
  for (const [index,rider] of state.riders.entries()) {
    // Riders start staggered behind the line (negative distance). In the full
    // view they are clamped onto the left edge (the start line); in a local
    // view they are simply outside the shown sector.
    const behindStart = rider.position < 0;
    if (behindStart && layout.start > 0) continue;
    if (!behindStart && (rider.position < layout.start - 1e-6 || rider.position > layout.end + 1e-6)) continue;
    const x = layout.x(rider.position), y = layout.y(elevationAt(state.course,rider.position)) - 12 - (index % 3)*8;
    context.fillStyle = rider.color;
    context.beginPath(); context.arc(x,y,index === 0 ? 8 : 5,0,Math.PI*2); context.fill();
    if (rider === state.player) {
      context.strokeStyle = '#ffffff'; context.lineWidth = 1.5; context.stroke();
    }
  }
}
