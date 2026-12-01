// Widths and lanes are in metres. A rider occupies riderWidth of road; two
// riders can run abreast only when their centres are at least riderWidth
// apart. Lanes step by laneSpacing when steering.
export const riderWidth = 1.2;
export const laneSpacing = 1.2;
export const laneChangeSpeed = 3.2;
export const roadDefaultWidth = 6.4;
// A narrowing is announced this many metres early: riders in the queue must
// be single file by the time they reach it, so nobody has to be clamped into
// somebody else's lane at the entrance.
export const widthWarning = 30;
// Two riders are trying to share one gap when they are within this distance
// along the road; an echelon's diagonal stagger is beyond it and is legal.
export const sameGapLength = .7;
// A rider refused a gap holds at least this far behind its owner, so the two
// never end up physically abreast in one lane.
export const queueGap = 1.1;

function zonesOf(course) {
  return course.road ?? [];
}
export function roadWidthAt(course, position) {
  let width = course.width ?? roadDefaultWidth;
  for (const zone of zonesOf(course)) {
    const end = zone.end ?? Infinity;
    if (position >= zone.start && position < end) width = zone.width;
  }
  return width;
}
// True when the road from `position` onwards is narrower than two riders.
export function narrowingAhead(course, position) {
  const here = roadWidthAt(course, position);
  for (const zone of zonesOf(course)) {
    if (zone.start <= position || zone.start > position + widthWarning) continue;
    if (zone.width < here && zone.width < riderWidth * 2) return zone.start - position;
  }
  return null;
}
export function laneBounds(course, position) {
  const width = roadWidthAt(course, position);
  const half = Math.max(riderWidth, width) / 2 - riderWidth / 2;
  // Riders merge into single file across the warning zone rather than being
  // clamped onto each other at the entrance.
  const distance = narrowingAhead(course, position);
  if (distance === null) return [-half, half];
  const squeeze = half * Math.min(1, distance / widthWarning);
  return [-squeeze, squeeze];
}
export function clampLane(course, position, lane) {
  const [low, high] = laneBounds(course, position);
  return Math.max(low, Math.min(high, lane));
}
export function laneName(lane, bounds) {
  if (!bounds) return '—';
  const [low, high] = bounds;
  const width = high - low;
  if (width < 1e-6) return '单列';
  const threshold = width * .18;
  if (lane <= low + threshold) return '靠左';
  if (lane >= high - threshold) return '靠右';
  return '居中';
}
