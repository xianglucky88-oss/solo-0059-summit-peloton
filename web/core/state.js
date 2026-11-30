import { course } from './course.js';
import { createRiders } from './rider.js';
export function createState() {
  const riders = createRiders();
  return { course, riders, player:riders[0], elapsed:0, running:false, events:[],
    summits:new Map(course.summits.map(marker => [marker.at, []])),
    stage:1, phase:'stage1', stage1:null, qualifiers:[], prepInterval:null,
    stage2Setup:null, stage2:null, overall:null,
  };
}
export function completed(state) {
  return state.phase === 'finished';
}
