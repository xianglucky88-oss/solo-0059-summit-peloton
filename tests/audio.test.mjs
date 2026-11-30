import { assert } from './helpers.mjs';
import { fakeContext, cueAttacks, cueGroups } from './fakes.mjs';
import { createSound, CUE, START_SPACING } from '../web/web-audio.js';

const engine = () => { const context = fakeContext(); return { context, sound:createSound({ contextFactory:() => context }) }; };

// --- three distinguishable cues ------------------------------------------------
{
  const { context, sound } = engine();
  sound.setActive(true);
  sound.play(['pass','summit','passed']);
  const groups = cueGroups(context);
  const attacks = cueAttacks(context);
  // Each cue starts on its own attack (well over 70 ms apart), 3 attacks.
  assert.equal(attacks.length, 3, `attacks ${JSON.stringify(attacks)}`);
  const openings = groups.map(group => group[0].freq);
  assert.equal(new Set(openings).size, 3, `distinct opening pitches: ${openings}`);
  assert.ok(groups[0][1].freq > groups[0][0].freq, 'pass rises');
  assert.ok(groups[2][1].freq < groups[2][0].freq, 'passed falls');
  assert.notEqual(groups[0][0].type, groups[2][0].type, 'pass and passed use different waveforms');
}

// --- one attack per event; identical timbre and length at every rate ----------
for (const rate of [1, 3, 8]) {
  const { context, sound } = engine();
  sound.setActive(true);
  const played = sound.play(['pass','summit','passed']);
  assert.equal(played.length, 3, 'each event gets exactly one cue');
  const attacks = cueAttacks(context);
  assert.equal(attacks.length, 3, `rate ${rate}: attacks ${JSON.stringify(attacks)}`);
  assert.ok(attacks[0] >= .0 && attacks[0] <= .5);
  assert.ok(attacks[2] - attacks[0] <= .5, 'all attacks inside 500 ms');
  for (let i=1;i<attacks.length;i++) assert.ok(attacks[i] - attacks[i-1] >= .07);
  // Fixed durations, independent of playback rate (engine never receives it).
  const notes = context.events.filter(e => e.op === 'oscStart' || e.op === 'oscStop');
  const starts = notes.filter(e => e.op === 'oscStart').map(e => e.at);
  const stops = notes.filter(e => e.op === 'oscStop').map(e => e.at);
  const span = Math.max(...stops) - Math.min(...starts);
  assert.ok(span > 2 * START_SPACING && span < 2 * START_SPACING + .2, `rate ${rate} span ${span}`);
}

// --- wheel noise follows speed and coexists with cues -------------------------
{
  const { context, sound } = engine();
  sound.setActive(true); sound.prime();
  sound.setWheel(0);
  const slow = context.events.filter(e => e.op === 'target' && e.name === 'gain').at(-1).v;
  sound.setWheel(9);
  const fast = context.events.filter(e => e.op === 'target' && e.name === 'gain').at(-1).v;
  assert.ok(fast > slow, 'wheel noise grows with speed');
  sound.setWheel(0);
  assert.ok(context.events.filter(e => e.op === 'target' && e.name === 'gain').at(-1).v < fast);
  // Cue and wheel share one compressed bus, so the mix is limited, not clipped.
  const threshold = context.events.filter(e => e.op === 'param' && e.name === 'threshold').at(-1);
  assert.ok(threshold, 'a limiter sits on the shared bus');
  assert.ok(threshold.value < 0, 'limiter threshold is below full scale');
  // With cues playing the wheel gain is untouched (it does not duck to zero).
  sound.setWheel(9);
  const before = context.events.length;
  sound.play(['summit']);
  const wheelChanges = context.events.slice(before).filter(e => e.op === 'target' && e.name === 'gain');
  assert.equal(wheelChanges.length, 0, 'cue playback leaves the wheel audible');
}

// --- pause / mute / resume -----------------------------------------------------
{
  const { context, sound } = engine();
  sound.setActive(true);
  sound.play(['pass']);
  const started = context.events.filter(e => e.op === 'oscStart').length;
  assert.equal(started, 2, 'pass is a two-note cue');
  sound.setActive(false);
  for (const oscillator of context.oscillators.filter(o => o.type === 'triangle')) {
    assert.ok(oscillator.stopCalls > 0 || context.events.some(e => e.op === 'oscStop' && e.node === oscillator));
  }
  assert.equal(sound.play(['pass']).length, 0, 'nothing sounds while paused');

  sound.setActive(true);
  assert.equal(sound.play(['pass']).length, 1, 'resumes only for new events');
  sound.setMuted(true);
  assert.equal(sound.play(['summit']).length, 0, 'nothing sounds while muted');
  const gainNow = context.events.filter(e => e.op === 'set' && e.name === 'gain').at(-1);
  assert.equal(gainNow.v, 0, 'wheel is silenced immediately on mute');
  sound.setMuted(false);
  assert.equal(sound.play(['summit']).length, 1);
}

// --- reset clears the old sounds ----------------------------------------------
{
  const { context, sound } = engine();
  sound.setActive(true);
  sound.setWheel(9);
  sound.play(['pass']);
  sound.reset();
  assert.equal(context.events.filter(e => e.op === 'set' && e.name === 'gain').at(-1).v, 0);
  assert.equal(sound.play(['pass']).length, 0, 'reset also leaves the engine inactive');
}

console.log('audio ok');

// --- more than three events in one refresh stay ordered across batches --------
{
  const { context, sound } = engine();
  const { createCueSink } = await import('../web/cue-sink.js');
  const sink = createCueSink({ sound });
  sound.prime();
  sink.running(true);
  const log = [{ cue:'pass' },{ cue:'summit' },{ cue:'passed' },{ cue:'pass' },{ cue:'summit' }];
  sink.advance(log);
  const first = sink.flush();
  assert.deepEqual(first.map(p => p.cue), ['pass','summit','passed'], 'first three voiced now');
  assert.equal(sink.tracker.size, 2, 'the rest wait');
  const second = sink.flush();
  assert.deepEqual(second.map(p => p.cue), ['pass','summit']);
  const groups = [...first, ...second];
  assert.equal(groups.length, 5, 'each event exactly once');
  assert.ok(second[0].at > first[2].at, 'later batch keeps order');
  const attacks = cueAttacks(context);
  for (let i=1;i<attacks.length;i++) assert.ok(attacks[i]-attacks[i-1] >= .07);
}
console.log('burst ok');

// --- a cue's notes all fit before the next attack ------------------------------
{
  const { context, sound } = engine();
  sound.setActive(true);
  sound.play(['summit','summit','summit']);
  const notes = context.events.filter(e => e.op === 'oscStart');
  // Every note belongs to a cue whose last note is due before the next attack.
  const longest = Math.max(...Object.values(CUE).flatMap(spec => spec.notes.map(([,offset]) => offset + spec.duration + .02)));
  assert.ok(longest < START_SPACING, `longest cue ${longest} must fit in ${START_SPACING}`);
  const groups = cueGroups(context);
  assert.equal(groups.length, 3);
  for (const group of groups) assert.equal(group.length, 3, 'three-note bell');
  // Attack spacing holds no matter how many cues queue up.
  const attacks = cueAttacks(context);
  for (let i=1;i<attacks.length;i++) assert.ok(attacks[i]-attacks[i-1] >= .07);
  assert.equal(notes.length, 9);
}
console.log('spacing ok');
