import { finishOrder, mountainOrder } from './standings.js';
import { windZones } from './wind.js';
import { roadWidthAt } from './road.js';
export function raceReport(state) {
  return { courseMeters:state.course.length,
    winds:windZones(state.course).map(({ start, from }) => ({ fromMeters:start, from })),
    narrowestRoad:Math.min(...Array.from({ length: state.course.length / 10 + 1 }, (_, index) => roadWidthAt(state.course, index * 10))),
    finish:finishOrder(state.riders).map(({ id,name,finish }) => ({ id,name,seconds:finish })),
    mountains:mountainOrder(state.riders).map(({ id,points }) => ({ id,points })),
    checkpoints:state.course.summits.map(({ at,name }) => ({ name, arrivals:state.summits.get(at) })),
  };
}
