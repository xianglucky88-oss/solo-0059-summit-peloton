export const pace = {
  save: { speed:6.9, burn:-.35 }, race:{ speed:8.9, burn:.29 }, attack:{ speed:12.6, burn:1.35 },
};
export function setPace(state, requested) {
  const rider = state.player;
  if (rider.finish === null && !rider.dnf && rider.incident === null && Object.hasOwn(pace, requested)) rider.pace = requested;
}
