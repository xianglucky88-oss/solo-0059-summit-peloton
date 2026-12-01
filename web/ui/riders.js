import { elevationAt } from '../core/elevation.js';
import { leewardSign, windAt } from '../core/wind.js';
export function drawRiders(context, state, layout) {
  for (const rider of state.riders) {
    const x = layout.x(rider.position);
    // Lateral position is drawn as a small vertical offset from the road
    // centre line, so riders abreast read as separate marks.
    const y = layout.y(elevationAt(state.course, rider.position)) - 12 - (rider.lane ?? 0) * 7;
    const player = rider === state.player;
    context.fillStyle = rider.color;
    context.globalAlpha = rider.laneBlocked ? .55 : 1;
    context.beginPath(); context.arc(x,y,player ? 8 : 5,0,Math.PI*2); context.fill();
    context.globalAlpha = 1;
    if (rider.tuck) {
      const wind = windAt(state.course, rider.position);
      const side = wind ? leewardSign(wind) : 0;
      // A small arc on the sheltered side marks a rider catching the tow.
      context.strokeStyle = '#76d7b5'; context.lineWidth = 1.5;
      context.beginPath();
      const middle = side > 0 ? 0 : Math.PI;
      context.arc(x, y, player ? 14 : 10, middle - .9, middle + .9);
      context.stroke();
    }
    if (player) {
      context.strokeStyle = rider.laneBlocked ? '#e08282' : '#ffffff';
      context.lineWidth = 1.5;
      context.beginPath(); context.arc(x,y,12,0,Math.PI*2); context.stroke();
    }
  }
}
