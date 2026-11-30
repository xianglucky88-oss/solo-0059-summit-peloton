import { assert } from './helpers.mjs';
import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { setPace } from '../web/core/pace.js';
import { createCueSink } from '../web/cue-sink.js';
import { createSound } from '../web/web-audio.js';
import { fakeContext } from './fakes.mjs';

// Mute toggled mid-race: the cue in flight must stop immediately, and the
// events that happen afterwards must not replay on unmute.
{
  const context = fakeContext();
  const sound = createSound({ contextFactory:() => context });
  const sink = createCueSink({ sound });
  const state = createState();
  state.running = true;
  sink.running(true);
  sound.setActive(true);

  // Drive until the first cue is scheduled.
  for (let i=0; i<4000 && !state.raceLog.some(e => e.cue); i++) {
    step(state, .08);
    sink.advance(state.raceLog);
    sink.flush();
  }
  assert.ok(state.raceLog.some(e => e.cue), 'a cue happened');
  sink.flush();
  sound.play(['summit']);
  const before = context.events.filter(e => e.op === 'oscStop').length;
  sink.mute(true);
  assert.ok(context.events.filter(e => e.op === 'oscStop').length > before, 'in-flight notes stopped on mute');
  const silentAt = state.raceLog.length;

  // Keep riding while muted.
  for (let i=0; i<4000; i++) { step(state, .08); sink.advance(state.raceLog); sink.flush(); }
  const produced = state.raceLog.slice(silentAt).filter(e => e.cue);
  assert.ok(produced.length > 0, 'events still logged while muted');
  sink.mute(false);
  assert.deepEqual(sink.flush(), [], 'nothing replays after unmute');

  // A genuinely new event after unmute does sound.
  state.raceLog.push({ cue:'pass' });
  sink.advance(state.raceLog);
  assert.deepEqual(sink.flush().map(p => p.cue), ['pass']);
}

// Pause and resume: same contract.
{
  const context = fakeContext();
  const sound = createSound({ contextFactory:() => context });
  const sink = createCueSink({ sound });
  sink.running(true);
  sound.setActive(true);
  const log = [{ cue:'pass' }];
  sink.advance(log);
  assert.equal(sink.flush().length, 1);
  // A cue produced just before the pause is dropped, not queued.
  log.push({ cue:'summit' });
  sink.advance(log);
  sink.running(false);
  assert.equal(sink.flush().length, 0);
  sink.running(true);
  assert.equal(sink.flush().length, 0, 'no backlog across a pause');
  log.push({ cue:'passed' });
  sink.advance(log);
  assert.deepEqual(sink.flush().map(p => p.cue), ['passed']);
}

// Reset clears queued cues and silences the engine.
{
  const context = fakeContext();
  const sound = createSound({ contextFactory:() => context });
  const sink = createCueSink({ sound });
  sound.prime();
  sink.running(true);
  const log = [{ cue:'pass' }];
  sink.advance(log);
  sink.reset(log);
  assert.equal(sink.flush().length, 0);
  assert.equal(context.events.filter(e => e.op === 'set' && e.name === 'gain').at(-1).v, 0);
  sink.running(true);
  log.push({ cue:'pass' });
  sink.advance(log);
  assert.deepEqual(sink.flush().map(p => p.cue), ['pass'], 'fresh events still play after reset');
}

console.log('silence ok');
