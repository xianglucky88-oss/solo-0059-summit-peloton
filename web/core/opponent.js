import { gradeAt } from './grade.js';
import { effort } from './effort.js';
function gearSpeed(state, rider, name) {
  return effort({ ...rider, pace:name }, gradeAt(state.course, rider.position), 0).speed;
}
// 进区前：让接棒人略早于首棒进区，目标进区时领先约 1m
function beforeZonePace(state, anchor, receiver) {
  const { start } = state.course.relay;
  const anchorEta = Math.max(.5, (start - anchor.position) / Math.max(.1, anchor.speed));
  // 接棒人目标：在首棒进区时刻，自己已领先约 1m，即到达 start+1
  const target = (start + 1 - receiver.position) / anchorEta;
  let best = 'save', bestDiff = Infinity;
  for (const name of ['save', 'race', 'attack']) {
    const diff = Math.abs(gearSpeed(state, receiver, name) - target);
    if (diff < bestDiff) { bestDiff = diff; best = name; }
  }
  return best;
}
// 区内：交棒窗口为接棒人领先 0~2m（gap=anchor-receiver ∈ [-2,0]）。
// 首棒整体较快，差距单向收窄；接棒人节能巡航，把领先维持在窗口内直到请求兑现。
function inZonePace(state, anchor, receiver) {
  const { end } = state.course.relay;
  const saveV = gearSpeed(state, receiver, 'save');
  const anchorV = Math.max(.1, anchor.speed);
  const gap = anchor.position - receiver.position; // 负=接棒人领先
  if (gap <= 0 && gap >= -2) {
    // 已在可交棒窗口：节能，让首棒慢慢追近但不要冲出窗口
    const timeToEnd = (end - receiver.position) / saveV;
    const gapAtEnd = gap + (anchorV - saveV) * timeToEnd;
    // 若预判首棒会在区尾前反超（gap 变正），切巡航咬住
    return gapAtEnd > 0 ? 'race' : 'save';
  }
  if (gap < -2) {
    // 领先过多：节能等首棒追；预判到区尾仍领先超 2m 才提前巡航
    const timeToEnd = (end - receiver.position) / saveV;
    const gapAtEnd = gap + (anchorV - saveV) * timeToEnd;
    return gapAtEnd < -2 ? 'race' : 'save';
  }
  // gap>0：首棒已反超，接棒人巡航咬住，尽量在区尾前回到并排
  return receiver.position > end - 8 ? 'save' : 'race';
}
// 每个分段前调用：电脑队决定起骑时机、接棒人档位与交棒请求
export function controlCpuTeam(state) {
  const team = state.cpuTeam;
  if (team.status !== 'racing') return;
  const { anchor, receiver, zone } = team;
  // 接棒人从 1700 到入口仅 20m 预骑距离，且最慢档位仍有 5+ m/s。
  // 首棒逼近入口时起骑，使接棒人略先进区并领先约 1m。
  if (receiver.phase === 'waiting') {
    const probe = gearSpeed(state, receiver, 'save');
    const receiverEta = (zone.start + 1 - receiver.position) / Math.max(.1, probe);
    const anchorEta = (zone.start - anchor.position) / Math.max(.1, anchor.speed);
    if (anchor.position >= zone.start - 24 && anchorEta <= receiverEta + 1.2) {
      receiver.phase = 'riding';
      team.requested = true;
    }
  }
  if (receiver.phase === 'riding') {
    receiver.pace = receiver.position < zone.start
      ? beforeZonePace(state, anchor, receiver)
      : inZonePace(state, anchor, receiver);
  }
}
export function chooseAnchorPace(rider, course, elapsed) {
  if (rider.energy < 16) return 'save';
  const summit = course.summits.find(marker => marker.at > rider.position);
  const approaching = summit && summit.at > rider.position && summit.at - rider.position < 190;
  if (course.length - rider.position < 250 || (approaching && rider.energy > 65)) return 'attack';
  if (rider.draft > .55 && rider.energy < 45 && Math.floor(elapsed / 8) % 3 === 1) return 'save';
  return 'race';
}
