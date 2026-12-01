import { finishOrder, mountainOrder } from './standings.js';
export function raceReport(state) {
  return { courseMeters:state.course.length,
    finish:finishOrder(state.riders).map(({ id,name,finish,dnf }) => dnf
      ? { id,name,status:'DNF' }
      : { id,name,status:'finished', seconds:finish }),
    mountains:mountainOrder(state.riders).map(({ id,points }) => ({ id,points })),
    checkpoints:state.course.summits.map(({ at,name }) => ({ name, arrivals:state.summits.get(at) })),
  };
}
