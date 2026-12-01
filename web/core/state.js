import { course } from './course.js';
import { createRiders } from './rider.js';
import { computeVisibility, createSight, recordSightings } from './sight.js';

export function createState(mode = 'normal') {
  const riders = createRiders();
  const state = {
    course, riders, player:riders[0], elapsed:0, running:false, events:[],
    summits:new Map(course.summits.map(marker => [marker.at, []])),
    mode,
    sight: createSight(riders),
    visible: new Map(),
    pendingEvents: [],
  };
  if (mode === 'visual') {
    state.visible = computeVisibility(state);
    recordSightings(state); // 发车前的初始目击，保证列表一开始就分得出看得见的人
  }
  return state;
}

export function completed(state) {
  return state.riders.every(rider => rider.finish !== null);
}
