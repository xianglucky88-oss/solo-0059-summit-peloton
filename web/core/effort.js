import { pace } from './pace.js';
// grade 为车手实际面对的坡度（回程取反号），因此同档同坡在上坡、回程下坡时速度与体耗自然不同
export function effort(rider, grade, draft) {
  const profile = pace[rider.pace];
  const fatigue = .64 + .36 * Math.min(1, rider.energy / 28);
  const speed = Math.max(2.1, profile.speed * rider.power * fatigue - grade * 40 + draft * .55);
  const burn = profile.burn + Math.max(0, grade) * 4.7 - draft * .47;
  return { speed, burn };
}
