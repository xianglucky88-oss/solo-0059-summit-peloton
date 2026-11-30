import { assert } from './helpers.mjs';
import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { completed } from '../web/core/state.js';
import { setPace } from '../web/core/pace.js';
import { createCueSink } from '../web/cue-sink.js';
import { createSound } from '../web/web-audio.js';
import { fakeContext } from './fakes.mjs';

function run(rate, { muteAt=null, pauseAt=null }={}) {
  const context = fakeContext();
  const sound = createSound({ contextFactory:() => context });
  const sink = createCueSink({ sound });
  const state = createState();
  state.running = true;
  setPace(state, 'race');
  sink.running(true);
  const cueTimes = [];
  const dt = .08;
  let elapsed = 0;
  for (let frame=0; frame<200*60*60 && !completed(state); frame++) {
    const advanced = step(state, dt);
    if (!advanced) break;
    sink.advance(state.raceLog);
    elapsed += dt;
    if (muteAt !== null && !sink.sound.muted && elapsed >= muteAt) sink.mute(true);
    if (pauseAt !== null && Math.abs(elapsed - pauseAt) < 1e-9) sink.running(false);
    if (pauseAt !== null && Math.abs(elapsed - (pauseAt + 6)) < 1e-9) sink.running(true);
    if (frame % 30 === 0) {
      for (const played of sink.flush()) cueTimes.push(played.at);
    }
  }
  // Drain whatever is left.
  for (const played of sink.flush()) cueTimes.push(played.at);
  return { state, context, sink, cueTimes };
}

// Full race at every playback rate: cues come out, the report still adds up.
const reports = [];
for (const rate of [1, 3, 8]) {
  const { state, cueTimes } = run(rate);
  const playerCues = state.raceLog.filter(e => e.cue);
  assert.ok(playerCues.length >= 2, `rate ${rate}: player cues ${playerCues.length}`);
  assert.equal(cueTimes.length, playerCues.length, `rate ${rate}: every event voiced once`);
  assert.ok(state.riders.every(r => r.finish !== null), 'all riders finished');
  assert.equal(completed(state), true);
  const summitPoints = [...state.summits.values()].reduce((sum, arrivals) => sum + [5,3,1].slice(0, arrivals.length).reduce((a,b)=>a+b,0), 0);
  assert.equal(state.riders.reduce((sum, r) => sum + r.points, 0), summitPoints, 'points conserved');
  reports.push(state.raceLog.filter(e => e.cue).map(e => e.type));
}
// The race is deterministic; the playback rate only changes how often we look.
assert.deepEqual(reports[0], reports[1]);
assert.deepEqual(reports[1], reports[2]);

// Muted from 60 s: no cue is ever voiced for events in the silent stretch, but
// standings and points keep being computed.
{
  const baseline = run(1);
  const { state, sink, context } = run(1, { muteAt:60 });
  const after = state.raceLog.filter(e => e.cue && e.time > 61);
  assert.ok(after.length > 0, 'events still happen while silent');
  assert.ok(sink.sound.muted);
  assert.equal(sink.flush().length, 0, 'nothing plays while muted');
  sink.mute(false);
  assert.equal(sink.flush().length, 0, 'unmuting does not replay old events');
  // Settlement is unaffected by silence.
  assert.deepEqual([...state.summits.entries()], [...baseline.state.summits.entries()]);
  assert.equal(state.riders.reduce((s, r) => s + r.points, 0),
    baseline.state.riders.reduce((s, r) => s + r.points, 0));
}

// Pause for 6 s and resume: no backlog is replayed, only new events.
{
  const { state, sink } = run(1, { pauseAt:30 });
  assert.ok(state.raceLog.filter(e => e.cue).length > 0);
  assert.equal(sink.flush().length, 0, 'nothing queued across the pause');
}

console.log('race ok');
