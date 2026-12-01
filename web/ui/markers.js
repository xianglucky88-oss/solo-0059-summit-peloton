import { gateStatus } from '../core/gate.js';

export function markers(context, course, layout, state) {
  context.font = '14px system-ui';
  context.textAlign = 'center';
  for (const { at,name } of course.summits) {
    const x = layout.x(at);
    let color = '#f6c86a';
    let label = name;
    if (state?.mode === 'cutoff') {
      const gate = state.gates.get(at);
      const status = gateStatus(gate, state.elapsed);
      if (status === 'open') {
        color = '#76d7b5';
        label = `${name} 关门剩 ${Math.max(0, gate.close - state.elapsed).toFixed(1)}s`;
      } else if (status === 'closed') {
        color = '#e97878';
        label = `${name} 已关门`;
      }
    }
    context.fillStyle = color; context.fillText(label,x,34);
    context.fillRect(x,48,1,context.canvas.height-104);
  }
  context.fillStyle = '#76d7b5';
  context.fillRect(layout.x(course.feed.start),context.canvas.height-56,layout.x(course.feed.end)-layout.x(course.feed.start),5);
  context.fillText('补给区',layout.x((course.feed.start+course.feed.end)/2),context.canvas.height-34);
}
