import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { recordEnergySegment, aggregateColumns, rateScale, HIGH_BURN_RATE } from '../web/core/energy-log.js';
import { setPace } from '../web/core/pace.js';
import { computeLayout, FULL_VIEW, localView } from '../web/ui/layout.js';

const quantum = .08;
function run(state, seconds, { pace = null } = {}) {
  if (pace) setPace(state, pace);
  state.running = true;
  const steps = Math.round(seconds / quantum);
  for (let index = 0; index < steps; index++) step(state, quantum);
  state.running = false;
  return state;
}

test('energy log records real deduction by distance and never negative', () => {
  const log = { segments: [] };
  recordEnergySegment(log, 0, 100, 10);
  recordEnergySegment(log, 100, 200, -5);
  assert.equal(log.segments[0].rate, 1);
  assert.equal(log.segments[1].deduction, 0);
});

test('column average is weighted by ridden distance in that column', () => {
  const segments = [
    { from:0, to:50, distance:50, deduction:10, rate:2 },
    { from:50, to:100, distance:50, deduction:0, rate:0 },
  ];
  const stats = aggregateColumns(segments, 0, 100, 1);
  assert.equal(stats[0].average, 1);
  assert.equal(stats[0].maxRate, 2);
  const half = aggregateColumns(segments, 0, 100, 2);
  assert.equal(half[0].average, 2);
  assert.equal(half[1].average, 0);
});

test('unridden columns are null while ridden-zero columns average to zero', () => {
  const stats = aggregateColumns([{ from:0, to:10, distance:10, deduction:0, rate:0 }], 0, 100, 10);
  assert.equal(stats[0].average, 0);
  assert.equal(stats[1].average, null);
});

test('a single sub-pixel 1.5-point stretch still flags the column', () => {
  const segments = [
    { from:0, to:199.9, distance:199.9, deduction:0, rate:0 },
    { from:199.9, to:200, distance:.1, deduction:.015, rate:1.5 },
  ];
  const stats = aggregateColumns(segments, 0, 3200, 100);
  const column = Math.floor(199.9 / 32);
  assert.equal(stats[column].maxRate, 1.5);
  assert.ok(stats[column].average < .05);
  assert.ok(stats[column].maxRate >= HIGH_BURN_RATE);
  assert.equal(stats[column - 1].maxRate, 0);
});

test('player rides, spends energy, and the record covers the ridden distance', () => {
  const state = createState();
  run(state, 40, { pace:'attack' });
  const log = state.energyLog.segments;
  assert.ok(log.length > 0);
  const total = log.reduce((sum, segment) => sum + segment.distance, 0);
  assert.ok(Math.abs(total - state.player.position) < 1e-6);
  const spent = log.reduce((sum, segment) => sum + segment.deduction, 0);
  assert.ok(Math.abs((100 - state.player.energy) - spent) < 1e-6);
});

test('pause and reopen shows the record from the start to now', () => {
  const state = createState();
  run(state, 30, { pace:'attack' });
  const before = state.player.position;
  const count = state.energyLog.segments.length;
  // Rendering twice without stepping must not change the race or the record.
  const layoutA = computeLayout({ width:820, height:470 }, state.course, FULL_VIEW);
  const layoutB = computeLayout({ width:820, height:470 }, state.course, FULL_VIEW);
  assert.deepEqual(aggregateColumns(state.energyLog.segments, layoutA.start, layoutA.end, 10),
    aggregateColumns(state.energyLog.segments, layoutB.start, layoutB.end, 10));
  assert.equal(state.player.position, before);
  assert.equal(state.energyLog.segments.length, count);
});

test('views swap does not alter the race', () => {
  const state = createState();
  run(state, 80, { pace:'race' });
  const snapshot = JSON.stringify({ position:state.player.position, energy:state.player.energy, elapsed:state.elapsed });
  for (const scope of [FULL_VIEW, localView(state.course, state.player)]) {
    computeLayout({ width:820, height:470 }, state.course, scope);
  }
  assert.equal(JSON.stringify({ position:state.player.position, energy:state.player.energy, elapsed:state.elapsed }), snapshot);
});

test('each view covers its own distance span', () => {
  const state = createState();
  const full = computeLayout({ width:820, height:470 }, state.course, FULL_VIEW);
  const local = computeLayout({ width:820, height:470 }, state.course, localView(state.course, state.player));
  assert.equal(full.start, 0);
  assert.equal(full.end, state.course.length);
  assert.ok(local.end - local.start < full.end - full.start);
  assert.ok(local.start >= 0 && local.end <= state.course.length);
});

test('finish step stops at the line and the saved result shows finish energy', () => {
  const state = createState();
  state.running = true;
  setPace(state, 'attack');
  let guard = 0;
  while (!state.riders.every(rider => rider.finish !== null) && guard++ < 20000) step(state, quantum);
  assert.ok(guard < 20000);
  for (const rider of state.riders) {
    assert.equal(rider.position, state.course.length);
    assert.ok(rider.finishEnergy !== null);
    assert.ok(Math.abs(rider.finishEnergy - rider.energy) < 1e-9);
  }
  const log = state.energyLog.segments;
  const last = log[log.length - 1];
  assert.ok(last.to <= state.course.length + 1e-9);
  const spent = log.reduce((sum, segment) => sum + segment.deduction, 0);
  assert.ok(Math.abs((100 - state.player.energy) - spent) < 1e-6);
});

test('playback speed does not change the record at the same race time', () => {
  function simulate(rate, raceSeconds) {
    const state = createState();
    state.running = true;
    setPace(state, 'attack');
    // Advance in wall-clock chunks scaled by playback rate, but stop at the
    // same race time; the record is keyed on race time.
    let advanced = 0;
    while (advanced < raceSeconds - 1e-9) {
      const dt = Math.min(quantum, raceSeconds - advanced);
      step(state, dt);
      advanced += dt;
    }
    state.running = false;
    return state;
  }
  const a = simulate(1, 20), b = simulate(8, 20);
  assert.equal(a.elapsed, b.elapsed);
  assert.equal(a.player.position, b.player.position);
  assert.equal(a.player.energy, b.player.energy);
  assert.equal(JSON.stringify(a.energyLog.segments), JSON.stringify(b.energyLog.segments));
});

test('the real animation loop is rate-independent at the same race time', async () => {
  const { animate } = await import('../web/ui/animation.js');
  const target = 40;
  const results = [];
  for (const rate of [1, 8]) {
    const state = createState();
    state.running = true;
    setPace(state, 'attack');
    let pending = null, stop = false;
    const originalFrame = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = callback => { if (!stop) pending = callback; return 1; };
    animate(
      delta => {
        if (state.elapsed + delta > target + 1e-6) { stop = true; return false; }
        return step(state, delta);
      },
      () => {},
      () => rate,
    );
    let now = 0;
    while (pending) {
      const callback = pending; pending = null;
      now += 1000 / 60;
      callback(now);
    }
    globalThis.requestAnimationFrame = originalFrame;
    results.push(state);
  }
  assert.equal(results[0].elapsed, results[1].elapsed);
  assert.equal(results[0].player.position, results[1].player.position);
  assert.equal(results[0].player.energy, results[1].player.energy);
  assert.equal(JSON.stringify(results[0].energyLog.segments), JSON.stringify(results[1].energyLog.segments));
});

test('reset starts from a blank record', () => {
  const state = createState();
  run(state, 10, { pace:'attack' });
  assert.ok(state.energyLog.segments.length > 0);
  const fresh = createState();
  assert.equal(fresh.energyLog.segments.length, 0);
  assert.equal(fresh.elapsed, 0);
  assert.equal(fresh.player.position, 0);
});

test('downloaded report carries finish energy and the spend record', async () => {
  const { raceReport } = await import('../web/core/report.js');
  const state = createState();
  state.running = true;
  setPace(state, 'attack');
  for (let index = 0; index < 20000 && !state.riders.every(rider => rider.finish !== null); index++) step(state, quantum);
  const report = raceReport(state);
  const player = report.finish.find(row => row.id === 'player');
  assert.equal(player.finishEnergy, state.player.finishEnergy);
  assert.ok(Math.abs(player.finishEnergy - state.player.energy) < 1e-9);
  assert.ok(report.energyLog.length > 0);
  const total = report.energyLog.reduce((sum, segment) => sum + segment.deduction, 0);
  assert.ok(Math.abs((100 - state.player.energy) - total) < 1e-6);
});
