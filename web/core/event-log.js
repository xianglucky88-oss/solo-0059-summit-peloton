const limit = 18;
export function logEvent(state, message, time=state.elapsed) {
  state.events.unshift({ time, message });
  state.events.sort((a,b)=>b.time-a.time);
  if (state.events.length > limit) state.events.pop();
}
export function raceMessage(rider, result) {
  return `${rider.name} · ${result}`;
}
