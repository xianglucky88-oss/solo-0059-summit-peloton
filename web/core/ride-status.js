import { draftDetail } from './draft.js';
import { laneBounds, laneName } from './road.js';
import { leewardSign, windAt } from './wind.js';

export function windLabel(wind) {
  if (!wind) return '无侧风';
  return wind.from === 'left' ? '左侧来风' : '右侧来风';
}

// Plain-language readout used by the metrics panel. The distinction the
// player must be able to make is: tucked in a leader's lee, exposed to the
// cross wind, still crossing the road, or a requested move that was refused.
// "Leeward" is judged against the nearest rider ahead when one exists,
// because that is what decides whether their wake reaches this rider.
export function rideStatus(rider, riders, course) {
  const wind = windAt(course, rider.position);
  const bounds = laneBounds(course, rider.position);
  const detail = draftDetail(rider, riders, wind);
  const side = wind ? leewardSign(wind) : 0;
  // Sitting in the leader's lee shoulder gets the main tow; directly behind
  // only catches the edge of the wake.
  const mainLee = detail.quality >= .6;
  const tucked = detail.quality > 0;
  const target = rider.targetLane ?? rider.lane;
  const travel = target - rider.lane;
  const pending = Math.abs(travel) > .02;
  const wantsLeeward = Boolean(wind) && pending && Math.sign(travel) === side;
  const blocked = Boolean(rider.laneBlocked);
  // The solver reports a clamp every tick, so this clears by itself as soon
  // as the road widens or the request is reached.
  const limited = Boolean(rider.laneLimited);
  const hasLead = Boolean(detail.ahead);
  const reference = hasLead ? detail.ahead.lane ?? 0 : 0;
  const leewardOf = wind ? (rider.lane - reference) * side > .2 : false;
  const windwardOf = wind ? (rider.lane - reference) * side < -.2 : false;
  const edgeLeeward = wind ? rider.lane * side > .2 : false;
  const edgeWindward = wind ? rider.lane * side < -.2 : false;

  let label, tone;
  if (!wind) {
    label = '无侧风'; tone = 'neutral';
  } else if (limited) {
    label = '换位未成 · 路幅不够'; tone = wantsLeeward ? 'bad' : 'warn';
  } else if (blocked) {
    // The requested line could not be taken. Say where the rider ended up:
    // still in the lee, only catching part of the wake, or out in the wind.
    if (mainLee) { label = '换位未成 · 仍在背风'; tone = 'warn'; }
    else if (tucked) { label = '换位未成 · 只余部分尾流'; tone = 'warn'; }
    else if (leewardOf) { label = '换位未成 · 停在背风侧'; tone = 'warn'; }
    else { label = '换位未成 · 仍在顶风'; tone = 'bad'; }
  } else if (mainLee && !pending) {
    label = '已在背风侧跟车'; tone = 'good';
  } else if (mainLee) {
    label = '背风跟车 · 正在换线'; tone = 'good';
  } else if (wantsLeeward) {
    label = '正在换向背风侧'; tone = 'warn';
  } else if (hasLead && tucked) {
    label = '正后方 · 部分尾流'; tone = 'warn';
  } else if (hasLead && windwardOf) {
    label = '顶风跟车 · 尾流不足'; tone = 'bad';
  } else if (hasLead) {
    label = '背风侧 · 尚未贴紧'; tone = 'warn';
  } else if (pending) {
    label = '正在换线'; tone = 'warn';
  } else if (edgeWindward) {
    label = '顶风侧 · 无前车'; tone = 'warn';
  } else if (edgeLeeward) {
    label = '背风侧 · 无前车'; tone = 'neutral';
  } else {
    label = '居中 · 无前车'; tone = 'neutral';
  }

  return {
    label, tone, wind, windLabel: windLabel(wind), lane: laneName(rider.lane, bounds),
    side, mainLee, tucked, blocked, limited, pending, draft: detail.bonus, quality: detail.quality,
    lead: detail.ahead?.id ?? null,
  };
}
