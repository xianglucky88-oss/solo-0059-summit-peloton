import { finishOrder, mountainOrder } from './standings.js';
import { segmentResults, timingOf } from './segment.js';
export function raceReport(state) {
  const timing = timingOf(state);
  return { courseMeters:state.course.length,
    finish:finishOrder(state.riders).map(({ id,name,finish }) => ({ id,name,seconds:finish })),
    mountains:mountainOrder(state.riders).map(({ id,points }) => ({ id,points })),
    checkpoints:state.course.summits.map(({ at,name }) => ({ name, arrivals:state.summits.get(at) })),
    timing:timing ? { name:timing.name, start:timing.start, end:timing.end,
      results:segmentResults(state).map(({ riderId,name,seconds,entryTime,exitTime,entryEnergy,exitEnergy,target,targetRider,chased,chasePace,record }) =>
        ({ id:riderId,name,seconds,entryTime,exitTime,entryEnergy,exitEnergy,target,targetRider,chased,chasePace,record })) } : null,
  };
}
