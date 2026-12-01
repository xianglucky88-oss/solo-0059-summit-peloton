import {
  aggregateColumns, energyColor, legendValue, rateScale, isHighBurn, HIGH_BURN_RATE,
  LEGEND_STEP, UNRIDDEN_COLOR, ZERO_BURN_COLOR,
} from '../core/energy-log.js';

// The band spans the pixels of the current view. Each pixel column is coloured
// by the distance-weighted average deduction of the player's ridden metres in
// that column (points per 10 m). Unridden columns keep a distinct dark hatch so
// they stay unmistakable next to ridden columns that averaged zero. A red cap
// and a triangle mark any column containing a stretch of at least 1.5 points
// per 10 m, even when that stretch is thinner than a pixel and the column
// average is almost invisible.
const HIGH_MARK_COLOR = '#ff3b30';
const HATCH_COLOR = '#2c3a47';

export function bandGeometry(layout) {
  const left = Math.round(layout.left);
  const right = Math.round(layout.right);
  return { left, right, count: Math.max(1, right - left) };
}

export function bandModel(state, layout) {
  const { left, right, count } = bandGeometry(layout);
  const stats = aggregateColumns(state.energyLog?.segments ?? [], layout.start, layout.end, count);
  return { left, right, count, stats, scale: rateScale(stats) };
}

// Every column and every legend swatch takes its colour from the same 0.05
// grid, so a column's colour is exactly one of the legend swatch colours and
// the swatch value paired with it is at most 0.025 from the column average.
export function columnColor(model, stat) {
  if (stat.average === null) return null;
  return energyColor(legendValue(stat.average, model.scale), model.scale);
}

export function drawEnergyBand(context, model, layout) {
  const { left, count, stats } = model;
  const top = layout.bandTop, height = layout.bandHeight;
  for (let column = 0; column < count; column++) {
    const stat = stats[column];
    const x = left + column;
    if (stat.average === null) {
      context.fillStyle = UNRIDDEN_COLOR;
      context.fillRect(x, top, 1, height);
      if (column % 6 === 0) {
        context.fillStyle = HATCH_COLOR;
        context.fillRect(x, top, 1, height);
      }
    } else {
      context.fillStyle = columnColor(model, stat);
      context.fillRect(x, top, 1, height);
    }
  }
  for (let column = 0; column < count; column++) {
    if (!isHighBurn(stats[column].maxRate)) continue;
    const x = left + column;
    context.fillStyle = HIGH_MARK_COLOR;
    context.fillRect(x, top - 4, 1, 4);
    const previousHigh = column > 0 && isHighBurn(stats[column - 1].maxRate);
    if (!previousHigh) drawHighMark(context, x, top - 4);
  }
  context.fillStyle = '#0e141a';
  context.fillRect(left, top + height, count, 1);
}

function drawHighMark(context, x, top) {
  context.fillStyle = HIGH_MARK_COLOR;
  context.beginPath();
  context.moveTo(x - 1, top - 2);
  context.lineTo(x + 3.5, top - 11);
  context.lineTo(x + 8, top - 2);
  context.closePath();
  context.fill();
  context.fillStyle = '#ffffff';
  context.fillRect(x + 1, top - 8, 1.5, 5);
}

export function drawLegend(context, model, layout) {
  const { left, right, count, scale } = model;
  const top = context.canvas.height - 56;
  // The bar is the band's own colour function laid out against distance from
  // 0 to `scale`, so the value at any colour on the bar is exactly that
  // colour's rate. Columns snap to the 0.05 grid before colouring, so the
  // value read at a column's colour differs from its average by at most half
  // a step (0.025), well inside the 0.05 requirement.
  const width = Math.max(1, count - 1);
  for (let index = 0; index <= width; index++) {
    context.fillStyle = energyColor(scale * index / width, scale);
    context.fillRect(left + index, top, 1, 10);
  }
  // Hairlines every 0.05 make the grid readable without shifting any value.
  context.fillStyle = '#1a232d';
  const steps = Math.max(1, Math.round(scale / LEGEND_STEP));
  for (let index = 0; index <= steps; index++) {
    context.fillRect(Math.round(left + width * index / steps), top, 1, 4);
  }
  context.font = '11px system-ui';
  context.textAlign = 'left';
  context.fillStyle = '#9fb0bf';
  context.fillText('体耗 · 每十米点数', left, top - 6);
  context.textAlign = 'right';
  context.fillText(`${layout.start.toFixed(0)}–${layout.end.toFixed(0)} m`, right, top - 6);
  context.textAlign = 'center';
  const tick = scale >= 2 ? .5 : .25;
  for (let value = 0; value <= scale + 1e-9; value += tick) {
    const isThreshold = Math.abs(value - HIGH_BURN_RATE) < 1e-9;
    context.fillStyle = isThreshold ? HIGH_MARK_COLOR : '#9fb0bf';
    context.fillText(value.toFixed(1), left + width * value / scale, top + 20);
  }
  context.textAlign = 'left';
  const keyY = top + 30;
  context.fillStyle = UNRIDDEN_COLOR; context.fillRect(left, keyY, 10, 9);
  context.fillStyle = HATCH_COLOR; context.fillRect(left + 4, keyY, 1, 9);
  context.fillStyle = '#9fb0bf'; context.fillText('未骑过', left + 14, keyY + 9);
  context.fillStyle = ZERO_BURN_COLOR; context.fillRect(left + 74, keyY, 10, 9);
  context.fillStyle = '#9fb0bf'; context.fillText('骑过无扣减', left + 88, keyY + 9);
  context.fillStyle = HIGH_MARK_COLOR;
  context.beginPath();
  context.moveTo(left + 166, keyY + 9);
  context.lineTo(left + 171, keyY);
  context.lineTo(left + 176, keyY + 9);
  context.closePath(); context.fill();
  context.fillStyle = '#9fb0bf'; context.fillText('≥1.5 高耗', left + 181, keyY + 9);
  // When the scale reaches the threshold, mark the 1.5 step on the bar.
  if (scale >= HIGH_BURN_RATE) {
    context.fillStyle = HIGH_MARK_COLOR;
    context.fillRect(Math.round(left + width * HIGH_BURN_RATE / scale), top - 3, 1, 10);
  }
}
