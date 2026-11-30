import { assert } from './helpers.mjs';
import { createState } from '../web/core/state.js';
import { stepRace } from '../web/core/race-log.js';
import { createCueTracker } from '../web/core/cue-tracker.js';
import { createCueSink } from '../web/cue-sink.js';
import { createSound } from '../web/web-audio.js';
import { fakeContext, cueAttacks } from './fakes.mjs';
import { formatRaceTime } from '../web/core/clock.js';

function scene() {
  const state = createState();
  state.running = true;
  state.elapsed = 40;
  const player = state.player;
  const he = state.riders.find(r => r.id === 'he');
  for (const rider of state.riders) if (rider !== player && rider !== he) rider.position = -900;
  return { state, player, he, at:state.course.summits[0].at };
}

function tick(state, targets) {
  const plans = targets.map(({ rider, position }) => ({ rider, before:rider.position, next:{ position, speed:10 } }));
  for (const { rider, next } of plans) Object.assign(rider, next);
  stepRace(state, plans, .08);
  state.elapsed += .08;
}

export function acceptance() {
  const { state, player, he, at } = scene();
  const tracker = createCueTracker();

  // Tick 1 — 何川 comes past before the line, the player crosses second.
  const player1 = at + .1, he1 = at + .2;
  player.position = player1 - .4;
  he.position = player1 - .4;
  state.raceLead.set('he|player', 'player');
  tick(state, [{ rider:player, position:player1 }, { rider:he, position:he1 }]);
  tracker.ingest(state.raceLog);
  assert.deepEqual(tracker.take(), ['passed','summit']);

  const passedEntry = state.raceLog.find(e => e.type === 'passed');
  const summitEntry = state.raceLog.find(e => e.type === 'summit' && e.rider.id === 'player');
  assert.equal(passedEntry.other.id, 'he');
  assert.equal(summitEntry.points, 3, 'player crossed second');
  assert.ok(passedEntry.time < summitEntry.time);

  // Tick 2 — downhill the player re-takes the place.
  tick(state, [{ rider:player, position:at + .75 }, { rider:he, position:at + .65 }]);
  tracker.ingest(state.raceLog);
  assert.deepEqual(tracker.take(), ['pass']);

  const cueEntries = state.raceLog.filter(e => e.cue);
  assert.deepEqual(cueEntries.map(e => e.type), ['passed','summit','pass']);
  const times = cueEntries.map(e => e.time);
  assert.ok(times[0] < times[1] && times[1] < times[2], 'real order preserved');

  // All three heard from a single refresh: three attacks, in order, inside
  // half a second, at least 70 ms apart, each exactly once.
  const context = fakeContext();
  const sound = createSound({ contextFactory:() => context });
  const sink = createCueSink({ sound });
  sink.advance(state.raceLog);
  sink.running(true);
  const played = sink.flush();
  assert.deepEqual(played.map(p => p.cue), ['passed','summit','pass']);
  assert.equal(context.events.filter(e => e.op === 'oscStart').length, 7, 'one cue per event, no repeats');
  const attacks = cueAttacks(context);
  assert.equal(attacks.length, 3, `attacks ${JSON.stringify(attacks)}`);
  assert.ok(attacks[2] - attacks[0] <= .5, 'three attacks within 500 ms');
  for (let i=1;i<attacks.length;i++) assert.ok(attacks[i]-attacks[i-1] >= .07, '>= 70 ms apart');
  // Flushing again must not replay anything.
  assert.deepEqual(sink.flush(), []);

  // The race log still reconciles riders and order with sound off.
  const feed = state.raceLog.map(e => `${e.time.toFixed(3)} ${e.message}`);
  assert.match(feed[0], /^40\.\d{3} 你被何川超过。$/);

  return { state, cueEntries };
}

// Q: three things happen inside one refresh — 何川 passes, the player takes the
// summit points second, the player gets back past him downhill. The leaderboard
// order before and after the refresh is the same, yet all three must be voiced
// in the order they really happened.
export function sameOrderRefresh() {
  const { state, player, he, at } = scene();
  const tracker = createCueTracker();
  const step = (playerTo, heTo) => tick(state, [{ rider:player, position:playerTo }, { rider:he, position:heTo }]);
  const order = () => [player.position, he.position].map((position, index) => ({ position, name:index ? 'he' : 'player' }))
    .sort((a, b) => b.position - a.position).map(r => r.name);

  // Before the refresh: the player is ahead.
  player.position = at - 3; he.position = at - 3.2;
  state.raceLead.set('he|player', 'player');
  const before = order();
  assert.deepEqual(before, ['player','he']);

  // Refresh boundary. Within it:
  step(at - 1.6, at - 1.4);           // 何川 comes alongside and past
  step(at - 0.4, at - 0.2);           // still ahead, approaching the line
  step(at + 0.5, at + 0.55);          // 何川 crosses first, player second
  step(at + 1.6, at + 1.5);           // downhill the player gets back past
  const after = order();
  assert.deepEqual(after, ['player','he'], 'same order before and after the refresh');

  tracker.ingest(state.raceLog);
  const cues = tracker.take();
  assert.deepEqual(cues, ['passed','summit','pass'], `cues ${cues}`);
  const times = state.raceLog.filter(e => e.cue).map(e => e.time);
  assert.ok(times[0] < times[1] && times[1] < times[2], 'real chronological order');
  assert.equal(state.raceLog.find(e => e.type === 'summit' && e.rider.id === 'player').points, 3,
    'player crossed the summit second');

  // All three inside one refresh boundary (the log holds them together).
  const sink = createCueSink({ sound:createSound({ contextFactory:fakeContext }) });
  sink.advance(state.raceLog);
  sink.running(true);
  const played = sink.flush();
  assert.deepEqual(played.map(p => p.cue), ['passed','summit','pass']);
  assert.equal(played.length, 3, 'each cue fires once');
  // The on-screen feed keeps real order and a readable finish time.
  assert.match(formatRaceTime(times[0]), /^\d+:\d{2}\.\d{3}$/);
  return { state, cues };
}

acceptance();
sameOrderRefresh();
console.log('scenario ok');
