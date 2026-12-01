import { refuel } from './energy.js';
export function canFeed(rider, zone) {
  const active = rider.phase === 'racing' || rider.phase === 'riding';
  return active && !rider.fed && rider.position >= zone.start && rider.position < zone.end;
}
export function feed(rider, zone) {
  if (!canFeed(rider, zone)) return false;
  rider.energy = refuel(rider.energy);
  rider.fed = true;
  return true;
}
