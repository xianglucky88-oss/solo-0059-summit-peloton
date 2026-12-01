export const pace = {
  save: { speed:6.9, burn:-.35 }, race:{ speed:8.9, burn:.29 }, attack:{ speed:12.6, burn:1.35 },
};
export function setPace(state, requested) {
  if (state.player.finish === null && state.player.out === null && Object.hasOwn(pace, requested)) state.player.pace = requested;
}
