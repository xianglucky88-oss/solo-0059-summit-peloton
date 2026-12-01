// Distance-weighted record of the player's actual energy spend.
// A segment stores the distance ridden and the energy points actually lost
// while riding it. Rates are points per 10 metres.

export const HIGH_BURN_RATE = 1.5;
export const LEGEND_STEP = 0.05;
export const MIN_RATE_SCALE = 1;
export const UNRIDDEN_COLOR = '#1b2530';
export const ZERO_BURN_COLOR = '#5f7180';

const colorStops = [
  // Stop 0 exactly matches ZERO_BURN_COLOR, so a ridden-but-zero column and
  // its legend key are the same colour.
  [0, [95, 113, 128]],
  [.3, [38, 148, 150]],
  [.55, [86, 198, 133]],
  [.78, [232, 198, 76]],
  [1, [244, 92, 60]],
];

export function createEnergyLog() {
  return { segments: [] };
}

export function recordEnergySegment(log, from, to, deduction, time = null) {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  const distance = end - start;
  if (!(distance > 0)) return null;
  // Recovery and feeding never create negative spend that would offset a
  // past loss: only the points actually lost are recorded.
  const spent = Math.max(0, deduction);
  const segment = { from:start, to:end, distance, deduction:spent, rate:spent / distance * 10 };
  if (time !== null) segment.time = time;
  log.segments.push(segment);
  return segment;
}

// Weight each ridden metre in a pixel column equally, exactly as the band is
// read: average points per 10 m over the ridden distance inside the column.
export function aggregateColumns(segments, start, end, columns) {
  const stats = Array.from({ length: columns }, () => ({
    distance:0, deduction:0, maxRate:0, average:null,
  }));
  const span = end - start;
  if (!(span > 0) || columns <= 0) return stats;
  const metresPerColumn = span / columns;
  for (const segment of segments) {
    const from = Math.max(segment.from, start);
    const to = Math.min(segment.to, end);
    if (!(to > from)) continue;
    const first = Math.max(0, Math.floor((from - start) / metresPerColumn));
    const last = Math.min(columns - 1, Math.floor((to - start) / metresPerColumn));
    for (let column = first; column <= last; column++) {
      const columnStart = start + column * metresPerColumn;
      const overlapStart = Math.max(from, columnStart);
      const overlapEnd = Math.min(to, columnStart + metresPerColumn);
      if (!(overlapEnd > overlapStart)) continue;
      const distance = overlapEnd - overlapStart;
      const stat = stats[column];
      stat.distance += distance;
      stat.deduction += segment.rate * distance / 10;
      if (segment.rate > stat.maxRate) stat.maxRate = segment.rate;
    }
  }
  for (const stat of stats) if (stat.distance > 0) stat.average = stat.deduction / stat.distance * 10;
  return stats;
}

// The legend describes column averages, so scale to the strongest average.
// Fall back to segment rates only when nothing has been averaged yet.
export function rateScale(stats) {
  let observed = 0, fallback = 0;
  for (const stat of stats) {
    if (stat.average !== null && stat.average > observed) observed = stat.average;
    if (stat.maxRate > fallback) fallback = stat.maxRate;
  }
  if (!(observed > 0)) observed = fallback;
  return Math.max(MIN_RATE_SCALE, Math.ceil(observed * 2) / 2);
}

export function energyColor(rate, scale) {
  const ratio = scale > 0 ? Math.min(1, Math.max(0, rate / scale)) : 0;
  let left = colorStops[0], right = colorStops[colorStops.length - 1];
  for (let index = 1; index < colorStops.length; index++) {
    if (ratio <= colorStops[index][0]) { left = colorStops[index - 1]; right = colorStops[index]; break; }
  }
  const width = right[0] - left[0] || 1;
  const mix = Math.min(1, Math.max(0, (ratio - left[0]) / width));
  const channel = index => Math.round(left[1][index] + (right[1][index] - left[1][index]) * mix);
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
}

export function isHighBurn(rate) {
  // Tolerate floating error so an exact 1.5 is not lost to rounding.
  return rate >= HIGH_BURN_RATE - 1e-9;
}

// Nearest legend swatch value on the 0.05 grid (0 through `scale`). Every
// column colour is one of these swatches, so the legend value paired with a
// column differs from its average by at most half a step (0.025), regardless
// of scale.
export function legendValue(rate, scale) {
  const steps = Math.max(1, Math.round(scale / LEGEND_STEP));
  const index = Math.min(steps, Math.max(0, Math.round(rate / LEGEND_STEP)));
  return index * LEGEND_STEP;
}
