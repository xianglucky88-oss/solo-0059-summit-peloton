import { test } from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../web/core/course.js';
import { elevationAt } from '../web/core/elevation.js';
import { lineOfSightBlocked, canSee, computeVisibility, createSight, recordSightings, lastSighting, isVisible, SIGHT_RANGE } from '../web/core/sight.js';
import { createState } from '../web/core/state.js';

const rider = (id, position) => ({ id, position, finish: null, speed: 8 });

test('120 米外不可见', () => {
  const a = rider('a', 0), b = rider('b', SIGHT_RANGE + 0.01);
  assert.equal(canSee(course, a, b), false);
  assert.equal(canSee(course, a, rider('c', SIGHT_RANGE)), true);
});

test('平地上视线不被地面碰到', () => {
  // 起点附近坡度平缓且两人都在同一坡段内，中间无转折点
  const a = rider('a', 100), b = rider('b', 200);
  assert.equal(lineOfSightBlocked(course, a.position, b.position), false);
});

test('隔着北坡峰顶时近距也看不见', () => {
  // 峰顶在 2650 m，两侧各 50 m、相距 100 m，地形峰顶高过离地 1.5 m 的连线
  const before = rider('a', 2600), after = rider('b', 2700);
  assert.equal(Math.abs(before.position - after.position) < SIGHT_RANGE, true);
  assert.equal(lineOfSightBlocked(course, before.position, after.position), true);
  assert.equal(canSee(course, before, after), false);
});

test('视线判定对称', () => {
  const state = createState('visual');
  state.riders[1].position = 2600;
  state.riders[2].position = 2700;
  state.visible = computeVisibility(state);
  const a = state.riders[1].id, b = state.riders[2].id;
  assert.equal(state.visible.get(a).has(b), state.visible.get(b).has(a));
  assert.equal(state.visible.get(a).has(b), false);
});

test('发车前所有人都在彼此视线内并写入目击档案', () => {
  const state = createState('visual');
  for (const observer of state.riders) {
    for (const other of state.riders) {
      if (other === observer) continue;
      assert.equal(isVisible(state, observer.id, other.id), true);
      assert.ok(lastSighting(state.sight, observer.id, other.id));
    }
  }
});

test('失联后保留最后目击里程与赛时，且不再更新', () => {
  const state = createState('visual');
  const me = state.player, target = state.riders[1];
  me.position = 2600; target.position = 2700; // 隔峰顶
  state.elapsed = 42;
  state.visible = computeVisibility(state);
  const sight = createSight(state.riders);
  state.sight = sight;
  // 先在 30 秒时目击一次
  me.position = 100; target.position = 150;
  state.elapsed = 30;
  state.visible = computeVisibility(state);
  recordSightings(state);
  const seen = lastSighting(state.sight, me.id, target.id);
  assert.equal(seen.at, 150);
  assert.equal(seen.time, 30);
  // 目标真实位置再变化（隔峰不可见），目击档案不得更新
  me.position = 2600; target.position = 2900;
  state.elapsed = 60;
  state.visible = computeVisibility(state);
  recordSightings(state);
  const stale = lastSighting(state.sight, me.id, target.id);
  assert.equal(stale.at, 150);
  assert.equal(stale.time, 30);
  assert.equal(isVisible(state, me.id, target.id), false);
  // 再次见到才更新
  me.position = 2880; target.position = 2900;
  state.visible = computeVisibility(state);
  assert.equal(isVisible(state, me.id, target.id), true);
  recordSightings(state);
  const fresh = lastSighting(state.sight, me.id, target.id);
  assert.equal(fresh.at, 2900);
  assert.equal(fresh.time, 60);
});

test('档案里保存的是目击时的离地剖面高度', () => {
  const state = createState('visual');
  const me = state.player, target = state.riders[1];
  me.position = 100; target.position = 160;
  state.elapsed = 5;
  state.visible = computeVisibility(state);
  state.sight = createSight(state.riders);
  recordSightings(state);
  const seen = lastSighting(state.sight, me.id, target.id);
  assert.equal(seen.elevation, elevationAt(course, 160));
});
