import { chronological } from './crossing.js';
import { logEvent, raceMessage } from './event-log.js';
import { partnerOf, teamName } from './teams.js';
export function classifyFinish(state, finishers) {
  for (const { rider, time } of finishers.sort(chronological)) {
    rider.finish = time;
    rider.position = state.course.length;
    rider.speed = 0;
    rider.order = null;
    const partner = partnerOf(state, rider);
    const teamPending = partner && partner.finish === null;
    logEvent(state, raceMessage(rider, `已越线，个人时间 ${time.toFixed(1)} 秒${teamPending ? `（${teamName(rider.team)}队成绩待队友越线）` : ''}`), time);
  }
  for (const teamId of state.teamResults.keys()) {
    if (state.teamResults.get(teamId) !== null) continue;
    const members = state.riders.filter(rider => rider.team === teamId);
    if (members.every(rider => rider.finish !== null)) {
      const result = Math.max(...members.map(rider => rider.finish));
      state.teamResults.set(teamId, result);
      logEvent(state, `${teamName(teamId)} · 队成绩确定（第二人越线）：${result.toFixed(1)} 秒`, result);
    }
  }
}
