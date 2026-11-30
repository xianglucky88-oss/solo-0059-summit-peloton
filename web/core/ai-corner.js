import { cornerAt, nextCorner, cornerEntrySpeed, cornerBrakeDecel, lateralFraction, cornerAdvice } from './handling.js';

// 对手前瞻：看前方弯道与路面预告，决定入弯前是否收力/刹车，弯势放开后再加速
export function cornerAction(rider, course, surface) {
  const corner = cornerAt(course, rider.position);
  if (corner) {
    const target = cornerEntrySpeed(corner, surface);
    const lateral = lateralFraction(corner, surface, rider.speed);
    // 已接近或超过弯限：只剩抓地余量足够时才轻刹，否则收力滑行，避免自己冲出
    if (rider.speed > target && lateral < .92 && cornerBrakeDecel(corner, surface, rider.speed) > .1) return 'brake';
    if (rider.speed > target * .985) return 'coast';
    return 'pedal'; // 弯势放开后再加速
  }
  const upcoming = nextCorner(course, rider.position);
  if (!upcoming) return 'pedal';
  const advice = cornerAdvice(upcoming, surface, rider.speed);
  if (rider.speed > advice.target) {
    if (rider.position >= advice.brakeAt) return 'brake';
    if (rider.position >= advice.coastAt) return 'coast';
  }
  return 'pedal';
}
