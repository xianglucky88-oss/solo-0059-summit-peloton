import { finishOrder, mountainOrder } from './standings.js';
export function raceReport(state) {
  return { courseMeters:state.course.length,
    surface:state.surfaceId,
    finish:finishOrder(state.riders).map(({ id,name,finish }) => ({ id,name,seconds:finish })),
    mountains:mountainOrder(state.riders).map(({ id,points }) => ({ id,points })),
    checkpoints:state.course.summits.map(({ at,name }) => ({ name, arrivals:state.summits.get(at) })),
    corners:state.course.corners.map((corner,index) => ({
      name:corner.name, at:corner.at, length:corner.length,
      riders:state.riders.map(({ id,name,cornerLog }) => ({ id,name,...cornerLog.get(index) })),
    })),
  };
}
