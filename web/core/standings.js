// 队时：交棒队以接棒人有效冲线时间为准（从首棒实际出发连续计时）；失败队排在后面
export function teamOrder(teams) {
  return [...teams].sort((a, b) => {
    const ta = a.status === 'handed' ? a.receiver.finish : Infinity;
    const tb = b.status === 'handed' ? b.receiver.finish : Infinity;
    if (ta !== tb) return ta - tb;
    return a.id.localeCompare(b.id);
  });
}
export function mountainOrder(teams) {
  const points = team => team.anchor.points + team.receiver.points;
  return [...teams].sort((a,b) => points(b) - points(a)
    || ((a.receiver.finish ?? Infinity) - (b.receiver.finish ?? Infinity))
    || a.id.localeCompare(b.id));
}
