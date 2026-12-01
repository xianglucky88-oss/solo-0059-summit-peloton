import { elevationAt } from '../core/elevation.js';
export function terrain(context, course, layout) {
  const { x,y } = layout;
  context.clearRect(0,0,context.canvas.width,context.canvas.height);
  const points = [...course.grades.map(([at]) => at),course.turnAt];
  context.beginPath();
  context.moveTo(x(0),y(0));
  for (const point of points) context.lineTo(x(point),y(elevationAt(course,point)));
  context.lineTo(x(course.turnAt),context.canvas.height - 34);
  context.lineTo(x(0),context.canvas.height - 34);
  context.closePath();
  context.fillStyle = '#283b48'; context.fill();
  context.strokeStyle = '#648294'; context.stroke();

  // 车道示意：剖面上方为去程车道，下方为回程车道
  context.setLineDash([7,6]);
  context.lineWidth = 1.5;
  context.strokeStyle = 'rgba(246,200,106,.55)';
  context.beginPath(); context.moveTo(x(0),context.canvas.height-78); context.lineTo(x(course.turnAt),context.canvas.height-78); context.stroke();
  context.strokeStyle = 'rgba(118,215,181,.55)';
  context.beginPath(); context.moveTo(x(0),context.canvas.height-66); context.lineTo(x(course.turnAt),context.canvas.height-66); context.stroke();
  context.setLineDash([]);
  context.lineWidth = 1;
  context.font = '12px system-ui';
  context.textAlign = 'left';
  context.fillStyle = 'rgba(246,200,106,.85)'; context.fillText('去程车道 →', x(0)+6, context.canvas.height-82);
  context.fillStyle = 'rgba(118,215,181,.85)'; context.fillText('← 回程车道', x(course.turnAt)-86, context.canvas.height-70);
}
