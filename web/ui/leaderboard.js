import { formatClock } from '../core/clock.js';
import { pendingStage2, stageField } from '../core/stage.js';
import { formatOffset } from './stage-panel.js';

function elapsedFor(rider, state) {
  if (rider.finish !== null) return rider.finish;
  if (!rider.started) return null;
  return Math.max(0, state.elapsed - (rider.startedAt ?? rider.startOffset ?? 0));
}

export function leaderboard(target, state) {
  let riders, boardStarts = null;
  if (state.phase === 'stage1') riders = state.riders;
  else if (state.phase === 'stage1-results') {
    riders = [...state.riders].sort((a, b) => a.stage1Rank - b.stage1Rank);
  } else if (state.phase === 'prep' || state.phase === 'stage2-ready') {
    riders = pendingStage2(state).starts
      .map(entry => state.riders.find(rider => rider.id === entry.id)).filter(Boolean);
    boardStarts = new Map(pendingStage2(state).starts.map(entry => [entry.id, entry]));
  } else if (state.phase === 'stage2') {
    riders = [...stageField(state)].sort((a, b) => (a.startOffset ?? 0) - (b.startOffset ?? 0));
  } else if (state.phase === 'finished') {
    const order = state.overall ?? [];
    riders = order.map(row => state.riders.find(rider => rider.id === row.id)).filter(Boolean);
  } else riders = state.riders;

  target.replaceChildren(...riders.map(rider => {
    const item = document.createElement('li');
    if (state.phase === 'prep' || state.phase === 'stage2-ready') {
      const start = boardStarts?.get(rider.id);
      const rank = start?.rank ?? state.qualifiers.indexOf(rider.id) + 1;
      item.textContent = `${rider.name} · 第一站第 ${rank} 名 · T+${formatOffset(start?.offset ?? 0)} 秒发车`;
    } else if (state.phase === 'stage2') {
      if (rider.finish !== null) {
        item.textContent = `${rider.name} · 净 ${formatClock(rider.finish)} · 山顶 ${rider.points} 分`;
      } else if (!rider.started) {
        item.textContent = `${rider.name} · T+${formatOffset(rider.startOffset ?? 0)} 秒待发`;
      } else {
        const net = elapsedFor(rider, state);
        item.textContent = `${rider.name} · ${Math.max(0, rider.position).toFixed(0)} m · 净 ${formatClock(net)} · 山顶 ${rider.points} 分`;
      }
    } else if (state.phase === 'finished') {
      const row = state.overall.find(entry => entry.id === rider.id);
      item.textContent = `${row.rank}. ${rider.name} · 累计 ${formatClock(row.totalSeconds)}`;
    } else {
      const position = rider.finish === null ? `${Math.max(0, Math.round(rider.position))} m` : formatClock(rider.finish);
      item.textContent = `${rider.name} · ${position} · ${rider.points} 分`;
    }
    return item;
  }));
}
