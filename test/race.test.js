import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../web/core/course.js';
import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { setPace } from '../web/core/pace.js';
import { planMotion } from '../web/core/step-motion.js';
import { travelledGrade } from '../web/core/travel.js';
import { buildCourse, pieceAt, evaluateGrade, baseElevationAt } from '../web/core/profile.js';
import { effort } from '../web/core/effort.js';
import { spend } from '../web/core/energy.js';
import { elevationAt } from '../web/core/elevation.js';

function runRace(transition, chunk, plan = null, limit = 400000) {
  const state = createState(transition);
  state.running = true;
  if (plan) state.pacePlan = plan;
  let guard = 0;
  while (state.riders.some(rider => rider.finish === null) && guard++ < limit) step(state, chunk);
  return state;
}

function snapshot(state) {
  return {
    elapsed: state.elapsed,
    riders: state.riders.map(rider => ({ id: rider.id, finish: rider.finish, energy: rider.energy, points: rider.points })),
    summits: [...state.summits].map(([at, arrivals]) => ({ at, arrivals })),
  };
}

function assertSameRace(left, right, label) {
  assert.equal(left.elapsed, right.elapsed, `${label}: elapsed`);
  for (const [index, rider] of left.riders.entries()) {
    assert.equal(rider.finish, right.riders[index].finish, `${label}: finish ${rider.id}`);
    assert.equal(rider.energy, right.riders[index].energy, `${label}: energy ${rider.id}`);
    assert.equal(rider.points, right.riders[index].points, `${label}: points ${rider.id}`);
  }
  assert.deepEqual(left.summits, right.summits, `${label}: summit order`);
}

test('autopilot race is bit-for-bit identical at any playback speed', () => {
  for (const transition of [0, 40, 80, 160]) {
    const base = snapshot(runRace(transition, 0.0069));
    for (const chunk of [1 / 60, 0.05, 0.12, 1.0]) {
      assertSameRace(base, snapshot(runRace(transition, chunk)), `transition ${transition}, chunk ${chunk}`);
    }
  }
});

test('the same race-time commands give the same result at different frame rates', () => {
  const plan = state => (state.player === state.riders[0] && state.elapsed > 60 && state.elapsed < 180 ? 'attack' : 'race');
  for (const transition of [40, 120]) {
    const base = snapshot(runRace(transition, 1 / 144, plan));
    for (const [fps, rate] of [[60, 1], [60, 8], [24, 3], [240, 8]]) {
      assertSameRace(base, snapshot(runRace(transition, rate / fps, plan)), `transition ${transition}, ${fps} fps × ${rate}`);
    }
    assertSameRace(base, snapshot(runRace(transition, 0.8, plan)), `transition ${transition}, one long chunk`);
  }
});

test('a push that clears a whole short ramp costs as if it rode the ramp, not its edge', () => {
  const small = buildCourse(course, 6);
  const transition = small.transitions[1];
  assert.equal(transition.center, 1090);
  const whole = travelledGrade(small, transition.start, transition.end);
  const atStart = evaluateGrade(pieceAt(small, transition.start), transition.start);
  assert.ok(Math.abs(whole) < Math.abs(atStart) / 2, `whole ${whole} vs start ${atStart}`);
  const rider = { position: transition.start - 5, energy: 100, power: 1, pace: 'attack', fed: false, finish: null, points: 0, draft: 0, speed: 0, id: 'probe', name: 'probe', color: '#fff' };
  const state = { course: small, riders: [{ ...rider }], player: { ...rider }, elapsed: 0 };
  const push = 1.0;
  const pushed = planMotion(rider, state, push);
  assert.ok(pushed.position > transition.end, 'the push skims the whole ramp');
  const edgeCost = spend(100, effort(rider, atStart, 0).burn, push);
  const realGrade = travelledGrade(small, rider.position, pushed.position);
  const realCost = spend(100, effort(rider, realGrade, 0).burn, push);
  assert.ok(Math.abs(pushed.energy - realCost) < 1e-9, 'cost follows the ground covered');
  assert.notEqual(Math.round(pushed.energy * 1e6), Math.round(edgeCost * 1e6), 'starting grade alone would differ');
});

test('the body cost of a short push inside a ramp uses the stretch actually covered', () => {
  const built = buildCourse(course, 120);
  const transition = built.transitions[1];
  const rider = { position: transition.start - 0.6, energy: 100, power: 1, pace: 'attack', fed: false, finish: null, points: 0, draft: 0, speed: 0, id: 'probe', name: 'probe', color: '#fff' };
  const state = { course: built, riders: [{ ...rider }], player: { ...rider }, elapsed: 0 };
  const next = planMotion(rider, state, 0.001);
  assert.ok(next.position > rider.position);
  assert.ok(next.energy < 100);
  const { SLICE } = { SLICE: 0.001 };
  const used = travelledGrade(built, rider.position, next.position);
  const expected = spend(100, effort(rider, used, 0).burn, SLICE);
  assert.ok(Math.abs(next.energy - expected) < 1e-9, `${next.energy} vs ${expected}`);
});

test('summit crossings inside a transition are still awarded in true order', () => {
  const state = createState(160);
  const summit = course.summits[0].at;
  const ahead = state.riders[1], behind = state.riders[2];
  ahead.position = summit - 1.5;
  behind.position = summit - 3.5;
  ahead.speed = behind.speed = 0;
  state.running = true;
  let guard = 0;
  while (state.summits.get(summit).length < 2 && guard++ < 100000) step(state, 0.01);
  assert.deepEqual(state.summits.get(summit).slice(0, 2), [ahead.id, behind.id]);
  const names = state.events.filter(event => event.message.includes(course.summits[0].name));
  assert.ok(names.length >= 2);
});

test('a slower playback advances the same race time as a faster one over equal totals', () => {
  for (const transition of [0, 80]) {
    const slow = createState(transition); slow.running = true;
    const fast = createState(transition); fast.running = true;
    for (let i = 0; i < 12; i++) step(slow, 0.1);
    for (let i = 0; i < 10; i++) step(fast, 0.12);
    assertSameRace(snapshot(slow), snapshot(fast), `transition ${transition}`);
  }
});

test('ridden surface is what the chart and rider markers use', () => {
  const state = createState(120);
  const built = state.course;
  for (const summit of course.summits) {
    assert.ok(Math.abs(elevationAt(built, summit.at) - baseElevationAt(course, summit.at)) < 1e-7, `summit ${summit.name}`);
  }
  for (const transition of built.transitions) {
    assert.ok(Math.abs(elevationAt(built, transition.start) - baseElevationAt(course, transition.start)) < 1e-7);
    assert.ok(Math.abs(elevationAt(built, transition.end) - baseElevationAt(course, transition.end)) < 1e-7);
  }
});
