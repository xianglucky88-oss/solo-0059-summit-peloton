import { elevationAt } from '../core/elevation.js';

// The profile can show the whole course or a sector of it. The full view
// covers the entire course; a local view covers a window around the player.
// Switching views only changes what is drawn, never the race.
export const FULL_VIEW = Object.freeze({ start: 0, end: null });

export function viewRange(course, scope = FULL_VIEW) {
  const start = Math.min(course.length, Math.max(0, scope.start ?? 0));
  const end = Math.min(course.length, Math.max(start, scope.end ?? course.length));
  return { start, end };
}

// A local window of `span` metres around the player, leaning slightly ahead.
// It depends only on the player position and never mutates race state.
export function localView(course, player, span = 640) {
  const width = Math.min(course.length, Math.max(200, span));
  let start = Math.max(0, player.position + 110 - width / 2);
  let end = start + width;
  if (end > course.length) { end = course.length; start = Math.max(0, end - width); }
  return { start, end };
}

export const PLOT = { bandTop: 50, bandHeight: 18, top: 100, bottom: 306 };

export function elevationRange(course, start, end) {
  const points = new Set([start, end]);
  for (const [at] of course.grades) if (at > start && at < end) points.add(at);
  const samples = Math.min(120, Math.max(8, Math.ceil((end - start) / 10)));
  for (let index = 0; index <= samples; index++) points.add(start + (end - start) * index / samples);
  let low = Infinity, high = -Infinity;
  for (const point of points) {
    const elevation = elevationAt(course, point);
    low = Math.min(low, elevation); high = Math.max(high, elevation);
  }
  if (!Number.isFinite(low) || !Number.isFinite(high)) return { low:0, high:1 };
  const span = Math.max(12, high - low);
  const mid = (low + high) / 2;
  return { low: mid - span / 2, high: mid + span / 2 };
}

export function computeLayout(canvas, course, scope = FULL_VIEW) {
  const pad = 38;
  const { start, end } = viewRange(course, scope);
  const left = pad, right = canvas.width - pad;
  const span = Math.max(1e-6, end - start);
  const range = elevationRange(course, start, end);
  const top = PLOT.top, bottom = PLOT.bottom;
  return {
    start, end, pad, left, right, span, top, bottom,
    bandTop: PLOT.bandTop, bandHeight: PLOT.bandHeight,
    x: meters => left + (Math.max(start, Math.min(end, meters)) - start) * (right - left) / span,
    y: elevation => bottom - (elevation - range.low) / (range.high - range.low) * (bottom - top),
    elevationAt: position => elevationAt(course, position),
  };
}
