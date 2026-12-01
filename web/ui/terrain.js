import { elevationAt } from '../core/elevation.js';
import { surfaceSamples } from '../core/profile.js';

/** Draw the surface the riders actually ride, including the smoothing transitions. */
export function terrain(context, course, layout) {
  const { x,y } = layout;
  const base = context.canvas.height - 34;
  context.clearRect(0,0,context.canvas.width,context.canvas.height);
  const samples = surfaceSamples(course);
  context.beginPath();
  samples.forEach(([position,elevation], index) => {
    if (index === 0) context.moveTo(x(position),y(elevation));
    else context.lineTo(x(position),y(elevation));
  });
  context.lineTo(x(course.length),base);
  context.lineTo(x(0),base);
  context.closePath();
  context.fillStyle = '#283b48'; context.fill();
  context.strokeStyle = '#648294'; context.stroke();
  context.strokeStyle = 'rgba(246,200,106,.35)';
  context.lineWidth = 2;
  for (const transition of course.transitions) {
    const from = Math.max(0, transition.start), to = Math.min(course.length, transition.end);
    if (!(to > from)) continue;
    context.beginPath();
    context.moveTo(x(from),y(elevationAt(course, from)));
    const stride = Math.max(0.5, (to - from) / 32);
    for (let at = from; at <= to; at += stride) context.lineTo(x(at),y(elevationAt(course, at)));
    context.lineTo(x(to),y(elevationAt(course, to)));
    context.stroke();
  }
  context.lineWidth = 1;
}
