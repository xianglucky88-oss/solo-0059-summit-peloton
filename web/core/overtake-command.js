import { ownLane } from './road.js';
import { leaderAhead } from './overtake.js';

// 玩家请求暂借对向车道超车；留在自己车道时只能跟在前车身后
export function requestOvertake(state) {
  const player = state.player;
  if (state.running === false || player.finish !== null || player.overtake) return false;
  const leader = leaderAhead(player, state.riders);
  if (!leader) return false;
  state.overtakeTarget = leader;
  player.overtake = 'waiting';
  player.lane = ownLane(player.leg);
  return true;
}

export function cancelOvertake(state) {
  const player = state.player;
  if (!player.overtake) return false;
  player.overtake = null;
  player.lane = ownLane(player.leg);
  state.overtakeTarget = null;
  return true;
}

export const overtakeStatusText = {
  waiting:'等待对向车道空档',
  pulling:'正在借对向车道超车',
  passing:'已与前车并肩',
  done:'已超完，并回本车道',
};
