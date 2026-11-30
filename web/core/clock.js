export function formatClock(seconds) {
  if (seconds === null) return '—';
  const tenths = Math.floor(Math.max(0, seconds) * 10);
  const minutes = Math.floor(tenths / 600);
  return `${minutes}:${String(Math.floor(tenths / 10) % 60).padStart(2,'0')}.${tenths % 10}`;
}

// Same clock, to the millisecond, for the race feed where two events in one
// refresh must still be told apart.
export function formatRaceTime(seconds) {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const rest = total - minutes * 60;
  let whole = Math.floor(rest);
  let milliseconds = Math.round((rest - whole) * 1000);
  if (milliseconds === 1000) { whole += 1; milliseconds = 0; }
  if (whole === 60) return formatRaceTime((minutes + 1) * 60);
  return `${minutes}:${String(whole).padStart(2,'0')}.${String(milliseconds).padStart(3,'0')}`;
}
