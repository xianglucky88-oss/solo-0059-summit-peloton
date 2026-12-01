import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { raceReport } from '../web/core/report.js';
import { segmentResults, bestSegmentTime, ENERGY_FLOOR } from '../web/core/segment.js';

const ENTRY = 2250;
const EXIT = 2470;

function race() {
  const state = createState();
  state.running = true;
  return state;
}

function finishRace(state) {
  let guard = 0;
  while (!state.riders.every(rider => rider.finish !== null) && guard++ < 20000) step(state, .08);
  return state;
}

// Place 何川 alone just before the opening gate, with every rival parked far
// behind so he rides without a draft, exactly the comparison the chase plan
// is meant to handle.
function heSolo(energy, targets = []) {
  const state = race();
  for (const rider of state.riders) { rider.position = -600; rider.energy = 100; rider.pace = 'race'; }
  const he = state.riders.find(rider => rider.id === 'he');
  he.position = ENTRY - .01;
  he.energy = energy;
  for (const seconds of targets) {
    state.segmentResults.push({ riderId:'ghost', name:'基准', seconds, entryTime:-200, exitTime:-100, entryEnergy:80, exitEnergy:50 });
  }
  return { state, he };
}

function rideHe(energy, targets) {
  const { state, he } = heSolo(energy, targets);
  let guard = 0;
  while (!he.segment?.result && guard++ < 20000) step(state, .08);
  return he.segment.result;
}

test('timing gates sit at 2250 m and 2470 m and net time starts at the first gate', () => {
  const state = finishRace(race());
  assert.equal(state.course.timing.start, ENTRY);
  assert.equal(state.course.timing.end, EXIT);
  assert.equal(state.segmentResults.length, state.riders.length);
  for (const result of state.segmentResults) {
    assert.ok(Math.abs(result.seconds - (result.exitTime - result.entryTime)) < 1e-9);
    assert.ok(result.entryTime > 0 && result.exitTime > result.entryTime);
  }
});

test('a run is published the moment the tail gate is crossed', () => {
  const state = race();
  for (const rider of state.riders) rider.position = -600;
  const he = state.riders.find(rider => rider.id === 'he');
  he.position = ENTRY - .01;
  let guard = 0;
  while (!he.segment?.result && guard++ < 20000) {
    step(state, .08);
    if (he.segment && !he.segment.result) assert.equal(state.segmentResults.length, 0);
  }
  assert.equal(state.segmentResults.length, 1);
});

test('two riders crossing the tail gate in one update are ordered by their true times', () => {
  const state = race();
  for (const rider of state.riders) rider.position = -600;
  const fast = state.riders.find(rider => rider.id === 'he');
  const slow = state.riders.find(rider => rider.id === 'lin');
  for (const [rider, position, entry] of [[fast, EXIT - .1, 100], [slow, EXIT - .25, 101]]) {
    rider.position = position;
    rider.pace = 'race';
    rider.segment = { entryTime:entry, entryEnergy:70, target:null, targetRider:null, chase:null, result:null };
  }
  step(state, .08);
  assert.equal(state.segmentResults.length, 2);
  const [first, second] = state.segmentResults;
  assert.ok(first.exitTime < second.exitTime);
  assert.equal(first.riderId, 'he');
  assert.equal(second.riderId, 'lin');
});

test('a later starter can beat an earlier result and climb the table', () => {
  const state = race();
  for (const rider of state.riders) rider.position = -600;
  const lin = state.riders.find(rider => rider.id === 'lin');
  const he = state.riders.find(rider => rider.id === 'he');
  lin.position = EXIT - .15;
  lin.pace = 'save';
  lin.segment = { entryTime:99, entryEnergy:70, target:null, targetRider:null, chase:null, result:null };
  he.position = EXIT - .03;
  he.pace = 'attack';
  he.segment = { entryTime:100, entryEnergy:70, target:null, targetRider:null, chase:null, result:null };
  step(state, .08);
  assert.equal(state.segmentResults.length, 2);
  const order = segmentResults(state);
  assert.equal(order.length, 2);
  // Net time decides, not who reached the gate first.
  assert.ok(order[0].seconds <= order[1].seconds);
  assert.equal(order[0].riderId, 'he');
});

test('何川 chases a completed target and the run changes with the target', () => {
  const slower = rideHe(70, [60]);
  const faster = rideHe(70, [48]);
  assert.ok(slower.chased && faster.chased);
  assert.equal(slower.target, 60);
  assert.equal(faster.target, 48);
  assert.ok(slower.seconds <= 60 && faster.seconds <= 48);
  assert.notEqual(slower.seconds.toFixed(2), faster.seconds.toFixed(2));
  assert.notEqual(slower.exitEnergy.toFixed(2), faster.exitEnergy.toFixed(2));
  assert.ok(slower.exitEnergy >= ENERGY_FLOOR && faster.exitEnergy >= ENERGY_FLOOR);
  // A slower target is met with a gentler ride that leaves more energy.
  assert.ok(slower.exitEnergy > faster.exitEnergy);
});

test('何川 only chases the best time completed before he enters', () => {
  const state = race();
  for (const rider of state.riders) rider.position = -600;
  const he = state.riders.find(rider => rider.id === 'he');
  he.position = ENTRY - .01;
  state.segmentResults.push({ riderId:'lin', name:'林越', seconds:60, entryTime:-200, exitTime:-100, entryEnergy:80, exitEnergy:50 });
  let guard = 0;
  while (!he.segment && guard++ < 20000) step(state, .08);
  assert.equal(he.segment.target, 60);
  // A faster result posted after entry belongs to the next run.
  state.segmentResults.push({ riderId:'yu', name:'余青', seconds:30, entryTime:-1, exitTime:state.elapsed + 1, entryEnergy:80, exitEnergy:50 });
  while (!he.segment.result && guard++ < 20000) step(state, .08);
  assert.equal(he.segment.result.target, 60);
  assert.equal(bestSegmentTime(state).seconds, 30);
});

test('何川 rides his normal plan with no target or when the target cannot be held', () => {
  const none = rideHe(70, []);
  assert.equal(none.chased, false);
  assert.equal(none.chasePace, null);
  const unreachable = rideHe(70, [20]);
  assert.equal(unreachable.chased, false);
  // The energy floor is never broken by a chase.
  const low = rideHe(52, [45]);
  if (low.chased) assert.ok(low.exitEnergy >= ENERGY_FLOOR);
  else assert.ok(low.exitEnergy < ENERGY_FLOOR || low.seconds >= 45);
});

test('the race report and download include the timing segment net times', () => {
  const state = finishRace(race());
  const report = raceReport(state);
  assert.equal(report.timing.name, state.course.timing.name);
  assert.equal(report.timing.results.length, state.riders.length);
  for (const result of report.timing.results) {
    assert.ok(result.seconds > 0);
    assert.ok('exitEnergy' in result && 'entryTime' in result && 'exitTime' in result);
  }
});
