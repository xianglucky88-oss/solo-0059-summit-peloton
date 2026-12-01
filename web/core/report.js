import { finishOrder, mountainOrder } from './standings.js';
export function raceReport(state) {
  return { courseMeters:state.course.length,
    finish:finishOrder(state.riders).map(({ id,name,finish,finishEnergy }) => ({ id,name,seconds:finish,finishEnergy })),
    mountains:mountainOrder(state.riders).map(({ id,points }) => ({ id,points })),
    checkpoints:state.course.summits.map(({ at,name }) => ({ name, arrivals:state.summits.get(at) })),
    energyLog:state.energyLog.segments.map(({ from,to,distance,deduction,rate }) => ({ from,to,distance,deduction,rate })),
  };
}
