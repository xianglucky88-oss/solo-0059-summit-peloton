import { course } from './course.js';
import { createRiders } from './rider.js';
import { surfaces } from './handling.js';
export function createState(surfaceId='dry') {
  const riders = createRiders();
  return { course, riders, player:riders[0], elapsed:0, running:false, events:[],
    surfaceId, surface:surfaces[surfaceId] ?? surfaces.dry,
    summits:new Map(course.summits.map(marker => [marker.at, []])),
  };
}
export function completed(state) {
  return state.riders.every(rider => rider.finish !== null);
}
