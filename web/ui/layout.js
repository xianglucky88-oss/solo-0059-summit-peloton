// 剖面只画 0..turnAt 这段地面：去程与回程共享同一条剖面
export function plotLayout(canvas, course) {
  const pad = 38;
  return { x:meters => pad + Math.max(0,meters) * (canvas.width - 2 * pad) / course.turnAt,
    y:elevation => canvas.height - 95 - elevation * 2.6, pad };
}
