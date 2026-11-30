import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { setPace } from '../web/core/pace.js';

export function runFullRace({ pickup = false, pace = 'race', disableTeamwork = false, maxSeconds = 1200 } = {}) {
  const state = createState();
  if (disableTeamwork) state.teamworkEnabled = false;
  state.running = true;
  setPace(state, pace);
  const trace = [];
  while (state.running && state.elapsed < maxSeconds) {
    if (disableTeamwork) for (const r of state.riders) r.order = null;
    const before = new Map(state.riders.map(r => [r.id, r.order]));
    step(state, 0.08);
    for (const r of state.riders) {
      if (before.get(r.id) !== r.order) {
        trace.push({ t: +state.elapsed.toFixed(2), rider: r.id, order: r.order, pos: Math.round(r.position), energy: Math.round(r.energy) });
      }
    }
  }
  return { state, trace };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { state, trace } = runFullRace();
  console.log('order transitions:');
  for (const row of trace) console.log(JSON.stringify(row));
  console.log('\nfinish:');
  for (const r of state.riders) {
    console.log(r.id, r.team, 'finish=', r.finish && +r.finish.toFixed(2), 'energy=', r.energy.toFixed(1), 'fed=', r.fed);
  }
  console.log('\nteam results:', state.teamResults);
  console.log('events:');
  for (const e of [...state.events].reverse()) console.log(e.time.toFixed(2), e.message);
}
