import { elevationAt } from '../core/elevation.js';
export function drawTerrain(context, course, layout) {
  const { x,y } = layout;
  context.clearRect(0,0,context.canvas.width,context.canvas.height);
  // Sample every grade boundary inside the view so a local view still shows
  // the real profile of the sector it covers.
  const points = new Set([layout.start, layout.end]);
  for (const [at] of course.grades) if (at > layout.start && at < layout.end) points.add(at);
  const samples = Math.min(220, Math.max(12, Math.ceil((layout.end - layout.start) / 4)));
  for (let index = 0; index <= samples; index++) points.add(layout.start + (layout.end - layout.start) * index / samples);
  const ordered = [...points].sort((a,b) => a-b);
  const floor = layout.bottom + 24;
  context.beginPath();
  context.moveTo(x(ordered[0]),floor);
  for (const point of ordered) context.lineTo(x(point),y(elevationAt(course,point)));
  context.lineTo(x(layout.end),floor);
  context.closePath();
  context.fillStyle = '#283b48'; context.fill();
  context.strokeStyle = '#648294'; context.stroke();
}
