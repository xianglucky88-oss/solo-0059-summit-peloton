export function finishOrder(riders) {
  return [...riders].sort((a,b) => {
    const aDone = a.finish !== null || a.out !== null;
    const bDone = b.finish !== null || b.out !== null;
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (a.finish !== null || b.finish !== null) {
      return (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.id.localeCompare(b.id);
    }
    if (a.out !== null || b.out !== null) {
      if (a.out && !b.out) return 1;
      if (b.out && !a.out) return -1;
      return (b.out.at - a.out.at) || (b.out.time - a.out.time) || a.id.localeCompare(b.id);
    }
    return b.position - a.position;
  });
}
export function mountainOrder(riders) {
  return [...riders].sort((a,b) => b.points - a.points || (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.id.localeCompare(b.id));
}
