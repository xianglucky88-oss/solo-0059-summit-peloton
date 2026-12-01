const limit = 18;
export function logEvent(state, message, time=state.elapsed) {
  state.events.unshift({ time, message });
  state.events.sort((a,b)=>b.time-a.time);
  if (state.events.length > limit) state.events.pop();
}
// 目视赛中其他车手的山口得分、终点消息先封存，全员完赛后一起公开。
export function logRaceEvent(state, rider, message, time=state.elapsed) {
  const entry = { time, message, riderId:rider.id };
  if (state.mode === 'visual' && rider !== state.player) state.pendingEvents.push(entry);
  else logEvent(state, message, time);
}
export function flushPendingEvents(state) {
  if (state.pendingEvents.length === 0) return;
  const released = state.pendingEvents.map(({ time, message }) => ({ time, message }));
  state.events = [...state.events, ...released]
    .sort((a,b) => b.time - a.time || a.message.localeCompare(b.message));
  state.pendingEvents = [];
}
export function raceMessage(rider, result) {
  return `${rider.name} · ${result}`;
}
