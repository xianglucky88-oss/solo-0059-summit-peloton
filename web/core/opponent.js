import { projectCrossing } from './projection.js';

const RESCUE_ENERGY = 28;

// 关门赛自救判定：关门计时已开始、车手与山口处于同一段坡、前方没有尾流可借，
// 且常规巡航无法在时限内过门，而进攻可以过门并且过门时至少还剩 28 点体力时，实际提档。
function cutoffBailout(rider, state, chosenPace) {
  if (chosenPace !== 'race' || rider.draft > 0) return null;
  const gate = [...state.gates.values()]
    .find(candidate => candidate.open !== null && candidate.marker.at > rider.position);
  if (!gate) return null;
  const summitAt = gate.marker.at;
  const course = state.course;
  if (course.grades.some(([at], index) => {
    const end = course.grades[index + 1]?.[0] ?? course.length;
    return at > rider.position && at < summitAt;
  })) return null;
  const remaining = gate.close - state.elapsed;
  const racing = projectCrossing(rider, course, summitAt, 'race');
  if (!racing || racing.time <= remaining) return null;
  const attacking = projectCrossing(rider, course, summitAt, 'attack');
  if (attacking && attacking.time <= remaining && attacking.energy >= RESCUE_ENERGY) return 'attack';
  return null;
}

export function choosePace(rider, state) {
  let chosen = 'race';
  const course = state.course;
  if (rider.energy < 16) chosen = 'save';
  else {
    const summit = course.summits.find(marker => marker.at > rider.position);
    const approaching = summit && summit.at - rider.position < 190;
    if (course.length - rider.position < 250 || (approaching && rider.energy > 65)) chosen = 'attack';
    else if (rider.draft > .55 && rider.energy < 45 && Math.floor(state.elapsed / 8) % 3 === 1) chosen = 'save';
  }
  if (state.mode === 'cutoff') return cutoffBailout(rider, state, chosen) ?? chosen;
  return chosen;
}
