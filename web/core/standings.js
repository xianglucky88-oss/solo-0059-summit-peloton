export function finishOrder(riders) {
  return [...riders].sort((a,b) => {
    if (a.finish === null && b.finish === null) return b.position - a.position;
    return (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.id.localeCompare(b.id);
  });
}
export function mountainOrder(riders) {
  return [...riders].sort((a,b) => b.points - a.points || (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.id.localeCompare(b.id));
}
