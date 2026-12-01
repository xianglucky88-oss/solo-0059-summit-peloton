import { finishOrder, mountainOrder } from './standings.js';
export function raceReport(state) {
  return { courseMeters:state.course.length,
    turnAt:state.course.turnAt,
    finish:finishOrder(state.riders, state.course).map(({ id,name,finish }) => ({ id,name,seconds:finish })),
    mountains:mountainOrder(state.riders).map(({ id,points }) => ({ id,points })),
    checkpoints:state.course.summits.map(({ at,name }) => ({ name, at, outboundOnly:true, arrivals:state.summits.get(at) })),
  };
}
