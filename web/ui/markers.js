export function markers(context, course, layout) {
  context.font = '14px system-ui';
  context.textAlign = 'center';
  for (const { at,name } of course.summits) {
    const x = layout.x(at);
    context.fillStyle = '#f6c86a'; context.fillText(name,x,20);
    context.fillRect(x,96,1,context.canvas.height-152);
  }
  context.fillStyle = '#76d7b5';
  context.fillRect(layout.x(course.feed.start),context.canvas.height-56,layout.x(course.feed.end)-layout.x(course.feed.start),5);
  context.fillText('补给区',layout.x((course.feed.start+course.feed.end)/2),context.canvas.height-34);
}
