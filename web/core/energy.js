export function spend(energy, burn, seconds) {
  return Math.max(0, Math.min(100, energy - burn * seconds));
}
export function refuel(energy) {
  return Math.min(100, energy + 28);
}
