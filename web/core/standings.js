import { teamFinishTime } from './teams.js';
export function finishOrder(riders) {
  return [...riders].sort((a,b) => {
    if (a.finish === null && b.finish === null) return b.position - a.position;
    return (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.id.localeCompare(b.id);
  });
}
export function mountainOrder(riders) {
  return [...riders].sort((a,b) => b.points - a.points || (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.id.localeCompare(b.id));
}
export function teamOrder(state) {
  return [...state.teamResults.keys()]
    .map(id => ({ id, seconds:teamFinishTime(state, id) }))
    .sort((a,b) => (a.seconds ?? Infinity) - (b.seconds ?? Infinity) || a.id.localeCompare(b.id));
}
