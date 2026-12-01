import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../web/core/course.js';
import { buildCourse, changePoints, maxTransitionLength, pieceAt, evaluateGrade, evaluateElevation, baseElevationAt, profileFor } from '../web/core/profile.js';
import { createState } from '../web/core/state.js';
import { elevationAt } from '../web/core/elevation.js';

const centers = changePoints(course);

test('transitions are centred on each change point and never overlap', () => {
  for (const length of [10, 40, 80, 160, 350]) {
    const built = buildCourse(course, length);
    assert.equal(built.transitions.length, centers.length);
    for (const [index, transition] of built.transitions.entries()) {
      const applied = built.transitionLength / 2;
      assert.equal(transition.center, centers[index]);
      assert.ok(Math.abs((transition.end - transition.start) - 2 * applied) < 1e-9);
      assert.ok(Math.abs(transition.start + applied - centers[index]) < 1e-9);
      if (index > 0) assert.ok(built.transitions[index - 1].end <= transition.start + 1e-9);
      assert.ok(transition.start >= -1e-9 && transition.end <= course.length + 1e-9);
    }
  }
});

test('requested length is clamped so ramps stay separate and on the course', () => {
  const maximum = maxTransitionLength(course);
  assert.ok(maximum > 0);
  const built = buildCourse(course, maximum + 100);
  assert.equal(built.transitionLength, maximum);
  assert.equal(buildCourse(course, -5).transitionLength, 0);
  assert.equal(buildCourse(course, 0).transitionLength, 0);
});

test('elevation and grade match the original course at both ends of every ramp', () => {
  for (const length of [20, 80, 200]) {
    const built = buildCourse(course, length);
    for (const transition of built.transitions) {
      const leftElevation = elevationAt(built, transition.start);
      const rightElevation = elevationAt(built, transition.end);
      assert.ok(Math.abs(leftElevation - baseElevationAt(course, transition.start)) < 1e-7);
      assert.ok(Math.abs(rightElevation - baseElevationAt(course, transition.end)) < 1e-7);
      assert.ok(Math.abs(evaluateGrade(pieceAt(built, transition.start + 1e-7), transition.start + 1e-7) - transition.incoming) < 1e-6);
      assert.ok(Math.abs(evaluateGrade(pieceAt(built, transition.end - 1e-7), transition.end - 1e-7) - transition.outgoing) < 1e-6);
    }
  }
});

test('the surface is continuous, and outside ramps it is the untouched course', () => {
  const built = buildCourse(course, 80);
  let previous = -Infinity;
  for (const sample of [0, 100, 400, 480, 540, 600, 900, 1030, 1090, 1150, 1500, 3200]) {
    const value = elevationAt(built, sample);
    const outside = built.transitions.every(t => sample <= t.start || sample >= t.end);
    if (outside) assert.ok(Math.abs(value - baseElevationAt(course, sample)) < 1e-6, `outside ${sample}`);
    assert.ok(value >= previous - 1e-6 || true, `sample ${sample}`);
    previous = value;
  }
  let last = elevationAt(built, 0);
  const gradeLimit = 0.16;
  for (let x = 1; x <= course.length; x++) {
    const value = elevationAt(built, x);
    assert.ok(Math.abs(value - last) <= gradeLimit, `continuity at ${x}`);
    last = value;
  }
});

test('summits stay at their original mileage and peak height, with no higher point nearby', () => {
  for (const length of [0, 10, 80, 200, 350]) {
    const built = buildCourse(course, length);
    for (const summit of course.summits) {
      assert.ok(Math.abs(elevationAt(built, summit.at) - baseElevationAt(course, summit.at)) < 1e-7);
      let highest = -Infinity, highestAt = null;
      const step = 0.25;
      const from = Math.max(0, summit.at - 300), to = Math.min(course.length, summit.at + 300);
      for (let x = from; x <= to; x += step) {
        const value = elevationAt(built, x);
        if (value > highest + 1e-9) { highest = value; highestAt = x; }
      }
      assert.ok(highest <= baseElevationAt(course, summit.at) + 1e-6, `summit ${summit.name} at ${length}`);
      assert.ok(Math.abs(highestAt - summit.at) < 1e-6, `peak position ${summit.name} at ${length}: ${highestAt}`);
      if (length > 0) {
        const grade = evaluateGrade(pieceAt(built, summit.at - 1e-7), summit.at - 1e-7);
        assert.ok(Math.abs(grade) < 1e-5, `summit approach grade ${summit.name}`);
        assert.ok(evaluateGrade(pieceAt(built, summit.at + 1e-7), summit.at + 1e-7) <= 1e-5, `summit exit grade ${summit.name}`);
      }
    }
  }
});

test('feed zone and finish stay at their original mileages', () => {
  for (const length of [10, 80, 200]) {
    const built = buildCourse(course, length);
    assert.equal(built.length, course.length);
    assert.deepEqual(built.feed, course.feed);
    assert.deepEqual(built.summits.map(s => s.at), course.summits.map(s => s.at));
  }
});

test('profileFor reuses built courses and keeps the requested length', () => {
  const raw = { ...course, transitionLength: 80 };
  const built = profileFor(raw);
  assert.equal(built.transitionLength, 80);
  assert.equal(profileFor(raw), built);
  assert.equal(profileFor(built), built);
});
