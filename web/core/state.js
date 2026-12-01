import { course } from './course.js';
import { createRiders } from './rider.js';
export function createState() {
  const riders = createRiders();
  const byId = Object.fromEntries(riders.map(rider => [rider.id, rider]));
  const makeTeam = (id, name, anchorId, receiverId) => ({
    id, name,
    anchor: byId[anchorId], receiver: byId[receiverId],
    zone: course.relay,
    requested: false, status: 'racing', handoff: null, failure: null,
  });
  const teams = [
    makeTeam('player', '我方', 'you', 'lin'),
    makeTeam('cpu', '电脑队', 'he', 'yu'),
  ];
  return {
    course, riders, teams,
    player: byId.you, playerTeam: teams[0], cpuTeam: teams[1],
    selectedId: 'you',
    elapsed: 0, running: false, events: [],
    summits: new Map(course.summits.map(marker => [marker.at, []])),
    seenMarkers: new Set(),
  };
}
export function completed(state) {
  return state.teams.every(team => team.status === 'handed'
    ? team.receiver.finish !== null
    : team.status === 'failed');
}
