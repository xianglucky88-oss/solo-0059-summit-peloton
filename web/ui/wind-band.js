import { windZones } from '../core/wind.js';
export function windBand(context, course, layout) {
  const y = 46;
  context.font = '12px system-ui';
  context.textAlign = 'center';
  const zones = windZones(course);
  for (const [index, zone] of zones.entries()) {
    const end = zones[index + 1]?.start ?? course.length;
    const x0 = layout.x(zone.start), x1 = layout.x(end);
    context.fillStyle = zone.from === 'left' ? 'rgba(130,185,242,.22)' : 'rgba(223,150,206,.22)';
    context.fillRect(x0, y, x1 - x0, 14);
    context.fillStyle = zone.from === 'left' ? '#82b9f2' : '#df96ce';
    context.fillText(zone.from === 'left' ? '← 风从左来 · 背风在右' : '风从右来 → · 背风在左', (x0 + x1) / 2, y + 27);
  }
  for (const zone of course.road ?? []) {
    if (zone.start <= 0) continue;
    context.fillStyle = '#e9a894';
    context.fillRect(layout.x(zone.start), y - 8, 1, 22);
    context.fillText(`路宽 ${zone.width} m`, layout.x(zone.start) + 46, y + 11);
  }
}
