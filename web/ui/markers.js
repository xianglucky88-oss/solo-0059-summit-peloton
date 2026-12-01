export function markers(context, course, layout) {
  context.font = '14px system-ui';
  context.textAlign = 'center';
  for (const { at,name } of course.summits) {
    const x = layout.x(at);
    context.fillStyle = '#f6c86a'; context.fillText(name,x,34);
    context.fillRect(x,48,1,context.canvas.height-104);
  }
  context.fillStyle = '#76d7b5';
  context.fillRect(layout.x(course.feed.start),context.canvas.height-56,layout.x(course.feed.end)-layout.x(course.feed.start),5);
  context.fillText('补给区',layout.x((course.feed.start+course.feed.end)/2),context.canvas.height-34);
  if (course.soloZone) {
    const { start,end } = course.soloZone;
    const left = layout.x(start), width = layout.x(end) - left;
    context.fillStyle = 'rgba(246,200,106,.16)';
    context.fillRect(left,48,width,context.canvas.height-104);
    context.strokeStyle = '#f6c86a'; context.setLineDash([5,4]);
    context.strokeRect(left,48,width,context.canvas.height-104);
    context.setLineDash([]);
    context.fillText('独骑区',left + width/2,48 - 6);
  }
}
