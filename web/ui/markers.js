export function markers(context, course, layout) {
  context.font = '14px system-ui';
  context.textAlign = 'center';
  for (const { at,name } of course.summits) {
    const x = layout.x(at);
    context.fillStyle = name === '北坡峰顶' ? '#df96ce' : '#f6c86a';
    context.fillText(at === course.turnAt ? `${name}（折返点）` : `${name}（仅去程计分）`,x,34);
    context.fillRect(x,48,1,context.canvas.height-104);
  }
  context.fillStyle = '#76d7b5';
  context.fillRect(layout.x(course.feed.start),context.canvas.height-56,layout.x(course.feed.end)-layout.x(course.feed.start),5);
  context.fillText('补给区（去/回程均可，每场一次）',layout.x((course.feed.start+course.feed.end)/2),context.canvas.height-34);
  // 起终点为同一处
  context.fillStyle = '#e4ebf0';
  context.fillText('起点 / 终点',layout.x(0),context.canvas.height-34);
}
