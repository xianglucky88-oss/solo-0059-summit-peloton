import { teamOrder, mountainOrder } from './standings.js';
import { failureLabel } from './relay.js';
function riderRow(rider) {
  return {
    id:rider.id, name:rider.name, role:rider.role, phase:rider.phase,
    position:Number(rider.position.toFixed(2)),
    energy:Number(rider.energy.toFixed(1)),
    pace:rider.pace, points:rider.points,
    finish:rider.finish === null ? null : Number(rider.finish.toFixed(2)),
  };
}
export function raceReport(state) {
  return {
    courseMeters: state.course.length,
    relayZone: state.course.relay,
    teams: teamOrder(state.teams).map(team => ({
      id: team.id,
      name: team.name,
      status: team.status,
      baton: team.status === 'handed' ? team.receiver.id : team.anchor.id,
      teamTime: team.status === 'handed' ? Number(team.receiver.finish.toFixed(2)) : null,
      handoff: team.handoff && {
        atMeters: Number(team.handoff.position.toFixed(2)),
        atSeconds: Number(team.handoff.time.toFixed(2)),
        from: team.anchor.id, to: team.receiver.id,
      },
      failure: team.failure && { reason: failureLabel(team), ...team.failure,
        who: team.failure.who === 'both' ? 'both' : team.failure.who,
        time: Number(team.failure.time.toFixed(2)) },
      riders: [team.anchor, team.receiver].map(riderRow),
    })),
    mountains: mountainOrder(state.teams).map(team => ({
      id: team.id, name: team.name, points: team.anchor.points + team.receiver.points,
    })),
    checkpoints: state.course.summits.map(({ at, name }) => ({
      name, at, arrivals: state.summits.get(at),
    })),
  };
}
