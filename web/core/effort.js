import { pace } from './pace.js';
export function effort(rider, grade, draft, capSpeed = null) {
  const profile = pace[rider.pace];
  const fatigue = .64 + .36 * Math.min(1, rider.energy / 28);
  const natural = Math.max(2.1, profile.speed * rider.power * fatigue - grade * 40 + draft * .55);
  const capped = capSpeed !== null && capSpeed < natural;
  const speed = capped ? Math.max(2.1, capSpeed) : natural;
  // 被车队指令压住速度时，按实际出力比例降低体耗，领骑/等候都反映在速度与体力上
  const burn = (profile.burn + Math.max(0, grade) * 4.7 - draft * .47) * (capped ? speed / natural : 1);
  return { speed, burn };
}
