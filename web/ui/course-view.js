import { computeLayout } from './layout.js';
import { drawTerrain } from './terrain.js';
import { drawMarkers } from './markers.js';
import { drawRiders } from './riders.js';
import { bandModel, drawEnergyBand, drawLegend } from './energy-band.js';
export function drawCourse(canvas,state,scope,options = {}) {
  const context = canvas.getContext('2d'), layout = computeLayout(canvas,state.course,scope);
  drawTerrain(context,state.course,layout);
  drawMarkers(context,state.course,layout);
  drawRiders(context,state,layout);
  if (options.showBand === false) return;
  // The stats are computed once and reused for the stripe and its legend, so
  // the two can never disagree about scale or threshold.
  const model = bandModel(state, layout);
  drawEnergyBand(context, model, layout);
  drawLegend(context, model, layout);
}
