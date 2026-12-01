import { surfaceSamples } from '../core/profile.js';

/** Chart layout scaled to the ridden surface, including the smoothing ramps. */
export function plotLayout(canvas, course) {
  const pad = 38;
  const baseline = canvas.height - 95;
  let highest = 0;
  for (const [, elevation] of surfaceSamples(course, 4)) highest = Math.max(highest, elevation);
  const scale = Math.min(2.6, Math.max(0.4, (baseline - 60) / Math.max(1, highest)));
  return { x:meters => pad + Math.max(0,meters) * (canvas.width - 2 * pad) / course.length,
    y:elevation => baseline - elevation * scale, pad, baseline };
}
