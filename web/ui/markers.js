export function markers(context, course, layout, state) {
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
  for (const rider of state.riders) {
    if (rider.punctureAt !== null) {
      const x = layout.x(rider.punctureAt);
      context.strokeStyle = '#ff6b6b';
      context.setLineDash([5,4]);
      context.beginPath(); context.moveTo(x,48); context.lineTo(x,context.canvas.height-56); context.stroke();
      context.setLineDash([]);
      context.fillStyle = '#ff6b6b';
      context.fillText(`爆胎·${rider.name}`,x,context.canvas.height-68);
    }
  }
}
