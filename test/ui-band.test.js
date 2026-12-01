import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { setPace } from '../web/core/pace.js';
import { drawCourse } from '../web/ui/course-view.js';
import { computeLayout, localView, FULL_VIEW } from '../web/ui/layout.js';
import { bandModel, bandGeometry, columnColor } from '../web/ui/energy-band.js';
import { energyColor, isHighBurn, HIGH_BURN_RATE, LEGEND_STEP } from '../web/core/energy-log.js';

function fakeCanvas(width = 820, height = 470) {
  const calls = [];
  const context = new Proxy({ canvas:{ width, height } }, {
    get(target, key) {
      if (key in target) return target[key];
      if (['clearRect','fillRect','beginPath','moveTo','lineTo','closePath','fill','stroke','fillText','arc','stroke'].includes(key)) {
        return (...args) => calls.push({ key, args });
      }
      return () => {};
    },
    set(target, key, value) { target[key] = value; return true; },
  });
  return { width, height, getContext: () => context, calls };
}

function simulate(seconds, pace = 'attack') {
  const state = createState();
  state.running = true;
  setPace(state, pace);
  for (let index = 0; index < Math.round(seconds / .08); index++) step(state, .08);
  state.running = false;
  return state;
}

test('drawing the full and local views runs and uses their own spans', () => {
  const state = simulate(120);
  const canvas = fakeCanvas();
  drawCourse(canvas, state, FULL_VIEW);
  assert.ok(canvas.calls.some(call => call.key === 'fillRect'));
  const local = localView(state.course, state.player);
  drawCourse(canvas, state, local);
  // The legend label carries the span the view actually covers.
  const texts = canvas.calls.filter(call => call.key === 'fillText').map(call => String(call.args[0]));
  assert.ok(texts.some(text => text.includes(`${local.start.toFixed(0)}–${local.end.toFixed(0)}`)));
  drawCourse(canvas, state, FULL_VIEW, { showBand:false });
});

test('reading a column colour off the legend gives its average within 0.05', () => {
  for (const pace of ['race', 'attack']) {
    const state = simulate(200, pace);
    const layout = computeLayout({ width:820, height:470 }, state.course, FULL_VIEW);
    const { stats, scale, count } = bandModel(state, layout);
    const rgbOf = css => css.match(/\d+/g).map(Number);
    const swatches = [];
    for (let index = 0; index < count; index++) {
      const value = scale * index / (count - 1);
      swatches.push({ value, rgb: rgbOf(energyColor(value, scale)) });
    }
    const dist = (left, right) => Math.hypot(left[0]-right[0], left[1]-right[1], left[2]-right[2]);
    let ridden = 0;
    for (const stat of stats) {
      if (stat.average === null) continue;
      ridden++;
      const rgb = rgbOf(columnColor({ scale }, stat));
      let best = swatches[0];
      for (const swatch of swatches) if (dist(rgb, swatch.rgb) < dist(rgb, best.rgb)) best = swatch;
      assert.ok(Math.abs(best.value - stat.average) <= LEGEND_STEP + 1e-9,
        `legend ${best.value} vs average ${stat.average}`);
    }
    assert.ok(ridden > 0);
  }
});

test('band marks columns whose sub-pixel stretch reaches the high-burn rate', () => {
  const state = createState();
  state.energyLog.segments.push(
    { from:0, to:300, distance:300, deduction:0, rate:0 },
    { from:300, to:300.2, distance:.2, deduction:.03, rate:1.5 },
  );
  const layout = computeLayout({ width:820, height:470 }, state.course, FULL_VIEW);
  const { stats } = bandModel(state, layout);
  const flagged = stats.filter(stat => isHighBurn(stat.maxRate)).length;
  assert.equal(flagged, 1);
  assert.ok(stats.some(stat => stat.average === null));
});

test('local view stays inside the course and follows the player', () => {
  const state = simulate(240);
  const view = localView(state.course, state.player);
  assert.ok(view.start >= 0 && view.end <= state.course.length);
  assert.ok(view.start <= state.player.position && state.player.position <= view.end);
});

test('each view builds a full-length model over its own span', () => {
  const state = simulate(200, 'race');
  for (const scope of [FULL_VIEW, localView(state.course, state.player)]) {
    const layout = computeLayout({ width:820, height:470 }, state.course, scope);
    const model = bandModel(state, layout);
    const { count } = bandGeometry(layout);
    assert.ok(count > 0);
    assert.equal(model.stats.length, count);
    assert.ok(model.scale >= HIGH_BURN_RATE || model.scale >= 1);
  }
});
