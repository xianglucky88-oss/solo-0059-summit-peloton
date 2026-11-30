import { finishOrder, mountainOrder } from './standings.js';
export function raceReport(state) {
  return { courseMeters:state.course.length,
    finish:finishOrder(state.riders).map(({ id,name,finish }) => ({ id,name,seconds:finish })),
    mountains:mountainOrder(state.riders).map(({ id,points }) => ({ id,points })),
    checkpoints:state.course.summits.map(({ at,name }) => ({
      name,
      arrivals:state.summits.get(at).map((id, index) => ({ place:index + 1, id })),
      bypassed:bypassers(state, at),
    })),
  };
}
function bypassers(state, at) {
  return state.riders.filter(rider => rider.routes?.[at] === 'bypass').map(({ id }) => id);
}
