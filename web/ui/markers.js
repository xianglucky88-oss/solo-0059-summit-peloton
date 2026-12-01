export function markers(context, course, layout) {
  context.font = '14px system-ui';
  context.textAlign = 'center';
  for (const { at, name } of course.summits) {
    const x = layout.x(at);
    context.fillStyle = '#f6c86a';
    context.fillText(name, x, 34);
    context.fillRect(x, 48, 1, context.canvas.height - 104);
  }
  // 补给区
  context.fillStyle = '#76d7b5';
  context.fillRect(layout.x(course.feed.start), context.canvas.height - 56,
    layout.x(course.feed.end) - layout.x(course.feed.start), 5);
  context.fillText('补给区', layout.x((course.feed.start + course.feed.end) / 2), context.canvas.height - 34);
  // 交棒区 1720–1760（含两端），含 1700 待命线
  const { waitAt, start, end } = course.relay;
  context.fillStyle = 'rgba(223,150,206,.28)';
  context.fillRect(layout.x(start), 52, layout.x(end) - layout.x(start), context.canvas.height - 108);
  context.strokeStyle = '#df96ce';
  context.lineWidth = 1.5;
  for (const at of [waitAt, start, end]) {
    const x = layout.x(at);
    context.beginPath(); context.moveTo(x, 52); context.lineTo(x, context.canvas.height - 56); context.stroke();
  }
  context.fillStyle = '#df96ce';
  context.fillText('交棒区 1720–1760', layout.x((start + end) / 2), context.canvas.height - 34);
  context.fillText('待命 1700', layout.x(waitAt), 70);
}
