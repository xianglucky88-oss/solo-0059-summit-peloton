export const pace = {
  save: { speed:6.9, burn:-.35 }, race:{ speed:8.9, burn:.29 }, attack:{ speed:12.6, burn:1.35 },
};
export function setPace(state, requested) {
  const rider = state.riders.find(item => item.id === state.selectedId);
  if (!rider || !controllable(state, rider) || !Object.hasOwn(pace, requested)) return;
  rider.pace = requested;
}
// 待命的接棒人可决定起骑时刻；起骑后按实际坡度与档位消耗/恢复体力
export function startReceiver(state) {
  const rider = state.riders.find(item => item.id === state.selectedId);
  if (!rider || rider.role !== 'receiver' || rider.phase !== 'waiting') return false;
  rider.phase = 'riding';
  return true;
}
// 提前请求交棒：请求持续有效，首次满足条件即兑现
export function requestHandoff(state) {
  const team = state.playerTeam;
  if (team.status !== 'racing' || team.requested) return false;
  team.requested = true;
  return true;
}
export function controllable(state, rider) {
  if (rider.team !== 'player') return false;
  return rider.phase === 'racing' || rider.phase === 'riding' || rider.phase === 'waiting';
}
export function canSelect(state, rider) {
  return rider.team === 'player' && rider.phase !== 'failed' && rider.phase !== 'retired';
}
export function canRequest(state) {
  const team = state.playerTeam;
  return team.status === 'racing' && !team.requested;
}
export function canStartRiding(state) {
  const rider = state.riders.find(item => item.id === state.selectedId);
  return Boolean(rider) && rider.team === 'player' && rider.role === 'receiver' && rider.phase === 'waiting';
}
