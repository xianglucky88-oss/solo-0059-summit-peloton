import { updateChase } from './chase.js';

export function choosePace(rider, state) {
  // 目视赛：看到前方可追的慢车就实际提档，目标消失后由追击时限决定还能冲多久。
  if (state.mode === 'visual' && updateChase(rider, state)) return 'attack';
  if (rider.energy < 16) return 'save';
  const summit = state.course.summits.find(marker => marker.at > rider.position);
  const approaching = summit && summit.at - rider.position < 190;
  if (state.course.length - rider.position < 250 || (approaching && rider.energy > 65)) return 'attack';
  if (rider.draft > .55 && rider.energy < 45 && Math.floor(state.elapsed / 8) % 3 === 1) return 'save';
  return 'race';
}
