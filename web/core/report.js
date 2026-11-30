import { finishOrder, mountainOrder } from './standings.js';
import { teams, teamFinishTime } from './teams.js';
export function raceReport(state) {
  return { courseMeters:state.course.length,
    mode:'four-rider-two-team',
    finish:finishOrder(state.riders).map(({ id,name,team,finish }) => ({ id,name,team,seconds:finish })),
    teams:teams.map(team => ({ id:team.id, name:team.name, teamSeconds:teamFinishTime(state, team.id) })),
    teamResults:[...state.teamResults.entries()].map(([team, seconds]) => ({ team, seconds })),
    mountains:mountainOrder(state.riders).map(({ id,points }) => ({ id,points })),
    checkpoints:state.course.summits.map(({ at,name }) => ({ name, arrivals:state.summits.get(at) })),
  };
}
