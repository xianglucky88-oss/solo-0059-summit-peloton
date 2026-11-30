import { formatClock } from '../core/clock.js';

function point(at) { return at === null || at === undefined ? '—' : `${Math.round(at)}m`; }

export function cornerPanel(target, state) {
  const corner = state.course.corners[0];
  if (!corner) { target.replaceChildren(); return; }
  const index = state.course.corners.indexOf(corner);
  const rows = state.riders
    .map(rider => ({ rider, log:rider.cornerLog.get(index) }))
    .filter(({ log }) => log)
    .sort((a, b) => (a.log.entryTime ?? Infinity) - (b.log.entryTime ?? Infinity));
  target.replaceChildren(...rows.map(({ rider, log }) => {
    const item = document.createElement('li');
    const action = log.brakeAt !== null ? `制动 ${point(log.brakeAt)}` : log.coastAt !== null ? `收力 ${point(log.coastAt)}` : '未减速';
    const entry = log.entrySpeed === null ? '未入弯' : `入弯 ${(log.entrySpeed * 3.6).toFixed(1)}km/h`;
    const exit = log.exitTime === null || log.exitTime === undefined ? '弯尾 —' : `弯尾 ${formatClock(log.exitTime)}`;
    const runoff = log.runoff ? ` · ${log.runoff === 'turn-brake' ? '弯中重刹冲出' : '过快冲出'}（已回线）` : '';
    item.textContent = `${rider.name} · ${action} · ${entry} · ${exit}${runoff}`;
    if (log.runoff) item.style.color = '#ff9d92';
    return item;
  }));
}
