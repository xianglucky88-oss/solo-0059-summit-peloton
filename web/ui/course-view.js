import { plotLayout } from './layout.js';
import { terrain } from './terrain.js';
import { markers } from './markers.js';
import { windBand } from './wind-band.js';
import { drawRiders } from './riders.js';
export function drawCourse(canvas,state) {
  const context = canvas.getContext('2d'), layout = plotLayout(canvas,state.course);
  terrain(context,state.course,layout);
  markers(context,state.course,layout);
  windBand(context,state.course,layout);
  drawRiders(context,state,layout);
}
