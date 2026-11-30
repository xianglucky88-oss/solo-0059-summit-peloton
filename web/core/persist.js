import { course } from './course.js';
import { createState } from './state.js';

const key = 'summit-peloton-state-v2';
const version = 2;

export function serialize(state) {
  return {
    version,
    elapsed: state.elapsed,
    running: state.running,
    events: state.events,
    stage: state.stage,
    phase: state.phase,
    prepInterval: state.prepInterval,
    qualifiers: state.qualifiers,
    stage1: state.stage1,
    stage2Setup: state.stage2Setup,
    stage2: state.stage2,
    overall: state.overall,
    playerIndex: state.riders.indexOf(state.player),
    summits: [...state.summits.entries()],
    riders: state.riders.map(rider => ({ ...rider })),
  };
}

export function restore(raw) {
  if (!raw || raw.version !== version) return null;
  if (!Array.isArray(raw.riders) || raw.riders.length === 0) return null;
  if (!Array.isArray(raw.summits)) return null;
  const state = createState();
  const base = state.riders[0];
  state.riders = raw.riders.map(rider => ({ ...base, ...rider }));
  state.player = state.riders[raw.playerIndex] ?? state.riders[0];
  state.elapsed = Number(raw.elapsed) || 0;
  state.running = raw.running === true;
  state.events = Array.isArray(raw.events) ? raw.events : [];
  state.stage = raw.stage === 2 ? 2 : 1;
  state.phase = typeof raw.phase === 'string' ? raw.phase : 'stage1';
  state.prepInterval = raw.prepInterval ?? null;
  state.qualifiers = Array.isArray(raw.qualifiers) ? raw.qualifiers : [];
  state.stage1 = raw.stage1 ?? null;
  state.stage2Setup = raw.stage2Setup ?? null;
  state.stage2 = raw.stage2 ?? null;
  state.overall = raw.overall ?? null;
  state.summits = new Map(raw.summits);
  state.course = course;
  return state;
}

export function saveState(state, storage = globalThis.localStorage) {
  try {
    if (!storage) return false;
    storage.setItem(key, JSON.stringify(serialize(state)));
    return true;
  } catch { return false; }
}

export function loadState(storage = globalThis.localStorage) {
  try {
    if (!storage) return null;
    return restore(JSON.parse(storage.getItem(key)));
  } catch { return null; }
}

export function clearState(storage = globalThis.localStorage) {
  try { storage?.removeItem(key); } catch { /* ignore */ }
}
