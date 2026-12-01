export function drawMarkers(context, course, layout) {
  context.font = '12px system-ui';
  context.textAlign = 'center';
  for (const { at,name } of course.summits) {
    if (at < layout.start || at > layout.end) continue;
    const x = layout.x(at);
    context.fillStyle = '#f6c86a'; context.fillText(name,x,layout.top - 8);
    context.fillRect(x,layout.top - 4,1,layout.bottom - layout.top + 4);
  }
  const feedStart = Math.max(course.feed.start, layout.start);
  const feedEnd = Math.min(course.feed.end, layout.end);
  if (feedEnd > feedStart) {
    context.fillStyle = '#76d7b5';
    context.fillRect(layout.x(feedStart),layout.bottom + 12,layout.x(feedEnd)-layout.x(feedStart),5);
    context.fillText('补给区',layout.x((feedStart+feedEnd)/2),layout.bottom + 30);
  }
}
