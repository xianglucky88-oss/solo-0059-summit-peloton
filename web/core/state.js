import { course } from './course.js';
import { createRiders } from './rider.js';
export function createState() {
  const riders = createRiders();
  return { course, riders, player:riders[0], elapsed:0, running:false, events:[], raceLog:[],
    summits:new Map(course.summits.map(marker => [marker.at, []])), raceLead:new Map(),
  };
}
export function completed(state) {
  return state.riders.every(rider => rider.finish !== null);
}
