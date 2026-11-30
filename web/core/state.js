import { course } from './course.js';
import { createRiders } from './rider.js';
import { teams } from './teams.js';
export function createState() {
  const riders = createRiders();
  return { course, riders, player:riders[0], elapsed:0, running:false, events:[],
    pickup:false, teamworkEnabled:true, awayEngaged:null,
    summits:new Map(course.summits.map(marker => [marker.at, []])),
    teamResults:new Map(teams.map(team => [team.id, null])),
  };
}
export function completed(state) {
  return state.riders.every(rider => rider.finish !== null);
}
