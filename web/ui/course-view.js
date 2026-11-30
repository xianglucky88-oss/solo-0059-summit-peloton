import { plotLayout } from './layout.js';
import { terrain } from './terrain.js';
import { markers } from './markers.js';
import { drawCorners } from './corner-view.js';
import { drawRiders } from './riders.js';
export function drawCourse(canvas,state) {
  const context = canvas.getContext('2d'), layout = plotLayout(canvas,state.course);
  terrain(context,state.course,layout);
  drawCorners(context,state.course,layout,state.surface);
  markers(context,state.course,layout);
  drawRiders(context,state,layout);
}
