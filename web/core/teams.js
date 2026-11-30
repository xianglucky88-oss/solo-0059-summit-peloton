export const teams = [
  { id:'home', name:'金辉车队', color:'#f6c86a' },
  { id:'away', name:'蓝汐车队', color:'#82b9f2' },
];
export function partnerOf(state, rider) {
  return state.riders.find(candidate => candidate.team === rider.team && candidate !== rider) ?? null;
}
export function teamName(teamId) {
  return teams.find(team => team.id === teamId)?.name ?? teamId;
}
export function teamFinishTime(state, teamId) {
  const members = state.riders.filter(rider => rider.team === teamId);
  if (!members.length || members.some(rider => rider.finish === null)) return null;
  return Math.max(...members.map(rider => rider.finish));
}
