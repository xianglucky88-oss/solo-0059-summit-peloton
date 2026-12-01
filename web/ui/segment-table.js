import { segmentResults, segmentResultFor } from '../core/segment.js';
import { formatClock } from '../core/clock.js';
export function segmentTable(target,state) {
  if (!target) return;
  const timing = state.course.timing;
  if (!timing) { target.hidden = true; return; }
  target.hidden = false;
  const results = segmentResults(state);
  const heading = document.createElement('li');
  heading.textContent = `${timing.name} · 净用时排行`;
  const rows = results.map((result,index) => {
    const item = document.createElement('li');
    const chased = result.chased ? ` · 追 ${formatClock(result.target)}` : '';
    const record = result.record ? ' · 最快' : '';
    item.textContent = `${index + 1}. ${result.name} · ${formatClock(result.seconds)} · 出段体力 ${Math.round(result.exitEnergy)}${chased}${record}`;
    return item;
  });
  // Riders currently inside the segment, so the table shows the run in progress.
  const running = state.riders
    .filter(rider => rider.segment && !segmentResultFor(rider) && rider.finish === null)
    .sort((left,right) => right.position - left.position);
  const live = running.map(rider => {
    const segment = rider.segment;
    const target = segment.target === null ? '' : ` / 目标 ${formatClock(segment.target)}`;
    const item = document.createElement('li');
    item.textContent = `${rider.name} · 计时中 ${formatClock(state.elapsed - segment.entryTime)}${target}`;
    return item;
  });
  target.replaceChildren(heading,...rows,...live);
}
