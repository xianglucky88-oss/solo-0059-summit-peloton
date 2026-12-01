export function finishOrder(riders) {
  return [...riders].sort((a,b) => {
    if (a.finish === null && b.finish === null) {
      if (a.dnf !== b.dnf) return a.dnf ? 1 : -1;
      return b.position - a.position || a.id.localeCompare(b.id);
    }
    if (a.finish === null || b.finish === null) return a.finish === null ? 1 : -1;
    return a.finish - b.finish || a.id.localeCompare(b.id);
  });
}
export function mountainOrder(riders) {
  return [...riders].sort((a,b) =>
    b.points - a.points
    || (a.dnf === b.dnf ? 0 : a.dnf ? 1 : -1)
    || (a.finish ?? Infinity) - (b.finish ?? Infinity)
    || a.id.localeCompare(b.id));
}
