import { cornerAdvice, advisoryApproachSpeed } from '../core/handling.js';

export function drawCorners(context, course, layout, surface) {
  for (const corner of course.corners) {
    const x0 = layout.x(corner.at), x1 = layout.x(corner.at + corner.length);
    context.fillStyle = surface.id === 'wet' ? 'rgba(111,183,209,.18)' : 'rgba(130,185,242,.16)';
    context.fillRect(x0, 0, x1 - x0, context.canvas.height);
    context.strokeStyle = surface.color;
    context.setLineDash([5, 5]);
    context.beginPath(); context.moveTo(x0, 48); context.lineTo(x0, context.canvas.height - 70); context.stroke();
    context.beginPath(); context.moveTo(x1, 48); context.lineTo(x1, context.canvas.height - 70); context.stroke();
    context.setLineDash([]);
    context.font = '13px system-ui';
    context.textAlign = 'center';
    context.fillStyle = surface.color;
    context.fillText(`${corner.name} · ${surface.label}`, (x0 + x1) / 2, context.canvas.height - 70);

    // 路面预告：当前路面下建议的收力点与制动点
    const advice = cornerAdvice(corner, surface, advisoryApproachSpeed);
    marker(context, layout.x(advice.coastAt), surface.color, '收力预告');
    marker(context, layout.x(advice.brakeAt), '#e9a894', '制动预告');
  }
}

function marker(context, x, color, label) {
  if (x < 30 || x > context.canvas.width - 30) return;
  context.fillStyle = color;
  context.beginPath(); context.moveTo(x, 50); context.lineTo(x - 5, 40); context.lineTo(x + 5, 40); context.closePath(); context.fill();
  context.font = '11px system-ui';
  context.textAlign = 'center';
  context.fillText(label, x, 34);
}
