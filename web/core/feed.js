import { refuel } from './energy.js';
// 去程与回程都会经过补给区，同一车手每场只能领一次
export function canFeed(rider, zone) {
  return !rider.fed && rider.finish === null && rider.position >= zone.start && rider.position < zone.end;
}
export function feed(rider, zone) {
  if (!canFeed(rider, zone)) return false;
  rider.energy = refuel(rider.energy);
  rider.fed = true;
  return true;
}
