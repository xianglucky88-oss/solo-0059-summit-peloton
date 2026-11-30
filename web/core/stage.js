import { finishOrder } from './standings.js';

export const prepInterval = 12;

export function riderById(state, id) {
  return state.riders.find(rider => rider.id === id) ?? null;
}

export function stageField(state) {
  if (state.stage === 2) return state.riders.filter(rider => rider.inField !== false);
  if (state.phase === 'prep' || state.phase === 'stage2-ready') {
    return state.riders.filter(rider => state.qualifiers.includes(rider.id));
  }
  return state.riders;
}

export function stageComplete(state) {
  const field = stageField(state);
  return field.length > 0 && field.every(rider => rider.finish !== null);
}

function mountainSnapshot(state) {
  return state.course.summits.map(({ at, name }) => ({ at, name, arrivals: [...(state.summits.get(at) ?? [])] }));
}

export function finishStage1(state) {
  const order = finishOrder(state.riders);
  state.stage1 = {
    results: order.map((rider, index) => ({
      id: rider.id, name: rider.name, rank: index + 1,
      seconds: rider.finish, points: rider.points,
    })),
    order: order.map(rider => rider.id),
    qualifiers: order.slice(0, 4).map(rider => rider.id),
    mountains: mountainSnapshot(state),
  };
  state.qualifiers = [...state.stage1.qualifiers];
  for (const rider of state.riders) {
    const row = state.stage1.results.find(result => result.id === rider.id);
    rider.stage1Rank = row.rank;
    rider.stage1Seconds = row.seconds;
    rider.stage1Points = row.points;
  }
  state.prepInterval = prepInterval;
  state.phase = 'stage1-results';
  state.running = false;
}

export function validInterval(value) {
  return Number.isInteger(value) && value >= 1 && value <= 600;
}

export function startArrangement(state, interval = state.prepInterval ?? prepInterval) {
  const quals = state.qualifiers;
  const gaps = Math.max(1, quals.length - 1);
  return quals.map((id, index) => {
    const rider = riderById(state, id);
    const offset = quals.length > 1 ? Math.round(interval * index * 100 / gaps) / 100 : 0;
    return {
      id, name: rider?.name ?? id, rank: index + 1,
      stage1Seconds: rider?.stage1Seconds ?? null,
      offset,
    };
  });
}

export function pendingStage2(state) {
  const confirmed = state.stage2Setup?.confirmed === true;
  return {
    interval: confirmed ? state.stage2Setup.interval : (state.prepInterval ?? prepInterval),
    starts: confirmed ? state.stage2Setup.starts : startArrangement(state, state.prepInterval ?? prepInterval),
    confirmed,
  };
}

export function confirmStage2(state, interval) {
  if (!validInterval(interval)) return false;
  state.prepInterval = interval;
  state.stage2Setup = { interval, starts: startArrangement(state, interval), confirmed: true };
  state.phase = 'stage2-ready';
  return true;
}

export function beginStage2(state) {
  if (state.stage2Setup?.confirmed !== true) return false;
  const starts = new Map(state.stage2Setup.starts.map(start => [start.id, start.offset]));
  state.stage = 2;
  state.phase = 'stage2';
  state.elapsed = 0;
  state.running = false;
  state.events = [];
  state.summits = new Map(state.course.summits.map(marker => [marker.at, []]));
  for (const rider of state.riders) {
    rider.finish = null;
    rider.crossing = null;
    rider.speed = 0;
    rider.draft = 0;
    rider.points = 0;
    rider.started = false;
    rider.startedAt = null;
    rider.startOffset = 0;
    rider.fed = false;
    rider.energy = 100;
    rider.position = 0;
    rider.inField = starts.has(rider.id);
    if (rider.inField) {
      rider.startOffset = starts.get(rider.id);
      if (rider.id !== state.player.id) rider.pace = 'race';
    }
  }
  return true;
}

export function computeOverall(state) {
  if (!state.stage1) return [];
  const rows = state.stage1.qualifiers.map(id => {
    const rider = riderById(state, id);
    const stage1Row = state.stage1.results.find(result => result.id === id);
    const start = state.stage2Setup?.starts.find(entry => entry.id === id);
    const stage2Seconds = rider && rider.finish !== null ? rider.finish : null;
    const total = stage2Seconds === null || stage1Row?.seconds == null
      ? null : stage1Row.seconds + stage2Seconds;
    return {
      id, name: rider?.name ?? id,
      stage1Rank: stage1Row?.rank ?? null,
      stage1Seconds: stage1Row?.seconds ?? null,
      stage2Start: start?.offset ?? null,
      stage2Crossing: rider?.crossing ?? null,
      stage2Seconds,
      totalSeconds: total,
    };
  });
  rows.sort((a, b) => {
    if (a.totalSeconds === null && b.totalSeconds === null) return a.stage1Rank - b.stage1Rank;
    if (a.totalSeconds === null) return 1;
    if (b.totalSeconds === null) return -1;
    return a.totalSeconds - b.totalSeconds || a.stage1Rank - b.stage1Rank;
  });
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

export function finishStage2(state) {
  const field = stageField(state);
  const order = finishOrder(field);
  state.stage2 = {
    intervalSeconds: state.stage2Setup?.interval ?? null,
    starts: (state.stage2Setup?.starts ?? []).map(({ id, name, rank, offset }) => ({ id, name, stage1Rank: rank, startAt: offset })),
    results: order.map((rider, index) => ({
      id: rider.id, name: rider.name, rank: index + 1,
      startAt: rider.startOffset, crossingAt: rider.crossing,
      netSeconds: rider.finish, points: rider.points,
    })),
    mountains: mountainSnapshot(state),
  };
  state.overall = computeOverall(state);
  state.phase = 'finished';
  state.running = false;
}
