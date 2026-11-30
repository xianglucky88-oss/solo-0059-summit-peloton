export const pace = {
  save: { speed:6.9, burn:-.35 }, race:{ speed:8.9, burn:.29 }, attack:{ speed:12.6, burn:1.35 },
};
export function setPace(state, requested) {
  const player = state.player;
  if (player.finish !== null || !Object.hasOwn(pace, requested)) return false;
  if (player.neutral) {
    player.intent = requested;
    return true;
  }
  player.pace = requested;
  return true;
}
