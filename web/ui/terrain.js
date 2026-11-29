import { elevationAt } from '../core/elevation.js';
export function terrain(context, course, layout) {
  const { x,y } = layout;
  context.clearRect(0,0,context.canvas.width,context.canvas.height);
  const points = [...course.grades.map(([at]) => at),course.length];
  context.beginPath();
  context.moveTo(x(0),y(0));
  for (const point of points) context.lineTo(x(point),y(elevationAt(course,point)));
  context.lineTo(x(course.length),context.canvas.height - 34);
  context.lineTo(x(0),context.canvas.height - 34);
  context.closePath();
  context.fillStyle = '#283b48'; context.fill();
  context.strokeStyle = '#648294'; context.stroke();
}
