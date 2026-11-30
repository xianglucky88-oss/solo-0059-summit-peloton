// 对手个人配速策略。阈值带迟滞，避免体力在临界值附近时逐帧翻转
const SAVE_BELOW = 12;
const ATTACK_ABOVE = 62;
export function choosePace(rider, course, elapsed) {
  const summit = course.summits.find(marker => marker.at > rider.position);
  const approaching = summit && summit.at - rider.position < 190;
  // 体力见底时节能优先，即便临近终点/坡顶也不再强行进攻
  if (rider.energy < SAVE_BELOW) return 'save';
  if (course.length - rider.position < 250 || (approaching && rider.energy > ATTACK_ABOVE)) return 'attack';
  if (rider.draft > .55 && rider.energy < 45 && Math.floor(elapsed / 8) % 3 === 1) return 'save';
  return 'race';
}
