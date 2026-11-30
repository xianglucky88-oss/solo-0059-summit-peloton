import { elevationAt } from '../core/elevation.js';
export function drawRiders(context, state, layout) {
  for (const [index,rider] of state.riders.entries()) {
    const x = layout.x(rider.position), y = layout.y(elevationAt(state.course,rider.position)) - 12 - (index % 3)*8;
    if (rider.off.status) {
      context.beginPath(); context.arc(x,y,10,0,Math.PI*2);
      context.strokeStyle = '#ff7a6b'; context.lineWidth = 2; context.stroke(); context.lineWidth = 1;
    }
    context.fillStyle = rider.color;
    context.beginPath(); context.arc(x,y,index === 0 ? 8 : 5,0,Math.PI*2); context.fill();
    if (index === 0 && (rider.braking || rider.coasting)) {
      context.fillStyle = rider.braking ? '#ff7a6b' : '#f6c86a';
      context.font = '11px system-ui'; context.textAlign = 'center';
      context.fillText(rider.braking ? '刹车' : '收力', x, y - 14);
    }
  }
}
