export function plotLayout(canvas, course) {
  const pad = 38;
  return { x:meters => pad + Math.max(0,meters) * (canvas.width - 2 * pad) / course.length,
    y:elevation => canvas.height - 105 - elevation * 2.5, pad };
}
