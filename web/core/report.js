import { finishOrder, mountainOrder, officialTime } from './standings.js';
export function raceReport(state) {
  return { courseMeters:state.course.length,
    soloZone:state.course.soloZone,
    finish:finishOrder(state.riders).map(({ id,name,finish,penalty },index) => ({
      rank:index + 1, id, name, crossing:finish, penalty, seconds:officialTime({ finish, penalty }) })),
    mountains:mountainOrder(state.riders).map(({ id,points },index) => ({ rank:index + 1, id, points })),
    checkpoints:state.course.summits.map(({ at,name }) => ({ name, arrivals:state.summits.get(at) })),
  };
}
