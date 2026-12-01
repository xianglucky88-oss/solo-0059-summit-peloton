import { refuel } from './energy.js';
export function canFeed(rider, zone) {
  return !rider.fed && !rider.dnf && rider.incident === null && rider.finish === null && rider.position >= zone.start && rider.position < zone.end;
}
export function feed(rider, zone) {
  if (!canFeed(rider, zone)) return false;
  rider.energy = refuel(rider.energy);
  rider.fed = true;
  return true;
}
