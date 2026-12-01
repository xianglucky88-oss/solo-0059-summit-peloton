import { course } from './course.js';
import { createRiders } from './rider.js';
import { createGates } from './gate.js';

export function createState(mode = 'standard') {
  const riders = createRiders();
  return { course, riders, player:riders[0], mode, elapsed:0, running:false, events:[],
    summits:new Map(course.summits.map(marker => [marker.at, []])),
    gates:createGates(course),
  };
}
export function completed(state) {
  return state.riders.every(rider => rider.finish !== null || rider.out !== null);
}
