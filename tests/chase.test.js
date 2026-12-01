import { test } from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../web/core/course.js';
import { updateChase, CHASE_GRACE, CHASE_MIN_GAP, CHASE_MIN_ENERGY } from '../web/core/chase.js';

function makeState(pairs, { elapsed = 0, visibleIds = null } = {}) {
  const riders = pairs.map(([id, position, speed = 8, energy = 80, finish = null]) =>
    ({ id, name: id, position, speed, energy, finish, chase: { targetId: null, lostAt: null } }));
  const visible = new Map(riders.map(r => [r.id, new Set()]));
  const seen = visibleIds ?? riders.slice(1).map(r => r.id); // 默认除自己外都可见
  for (const r of riders) for (const id of seen) if (id !== r.id) visible.get(r.id).add(id);
  return { course, riders, player: riders[0], elapsed, visible };
}

test('看到前方十几米较慢且追得上的车手时提档追击', () => {
  const state = makeState([['me', 0, 9], ['slow', 30, 7]]);
  const me = state.riders[0];
  assert.equal(updateChase(me, state), true);
  assert.equal(me.chase.targetId, 'slow');
});

test('前方车手更快（追不上）时不发起追击', () => {
  const state = makeState([['me', 0, 7], ['fast', 30, 9]]);
  const me = state.riders[0];
  assert.equal(updateChase(me, state), false);
  assert.equal(me.chase.targetId, null);
});

test('体力不足时不发起追击', () => {
  const state = makeState([['me', 0, 9, CHASE_MIN_ENERGY - 1], ['slow', 30, 7]]);
  const me = state.riders[0];
  assert.equal(updateChase(me, state), false);
});

test('距离不足十几米不追击；超过 120 米也不追击', () => {
  const close = makeState([['me', 0, 9], ['slow', CHASE_MIN_GAP - 0.5, 7]]);
  assert.equal(updateChase(close.riders[0], close), false);
  const far = makeState([['me', 0, 9], ['slow', 119.9, 7]]);
  assert.equal(updateChase(far.riders[0], far), true);
  const outOfRange = makeState([['me', 0, 9], ['slow', 120.1, 7]]);
  assert.equal(updateChase(outOfRange.riders[0], outOfRange), false);
});

test('看不见的车手不会触发追击', () => {
  const state = makeState([['me', 0, 9], ['hidden', 30, 7]], { visibleIds: [] });
  const me = state.riders[0];
  assert.equal(updateChase(me, state), false);
  assert.equal(me.chase.targetId, null);
});

test('目标消失后最多再冲两秒比赛时间，隐藏移动不延长追击', () => {
  const state = makeState([['me', 0, 9], ['slow', 30, 7]]);
  const me = state.riders[0];
  assert.equal(updateChase(me, state), true);
  // 目标进入遮挡：从可见集合移除，但目标实际位置仍在变化
  state.visible.get('me').delete('slow');
  state.elapsed = 10;
  assert.equal(updateChase(me, state), true); // 刚失联，进入两秒宽限
  assert.equal(me.chase.lostAt, 10);
  state.riders[1].position = 60; // 隐藏中的真实移动
  state.elapsed = 11;
  assert.equal(updateChase(me, state), true); // 宽限未过
  state.elapsed = 10 + CHASE_GRACE - 0.08;
  assert.equal(updateChase(me, state), true);
  state.elapsed = 10 + CHASE_GRACE;
  assert.equal(updateChase(me, state), false); // 两秒一到立刻结束
  assert.equal(me.chase.targetId, null);
  assert.equal(me.chase.lostAt, null);
});

test('同样自身情况下，隐藏车手位置变化既不触发也不延长追击', () => {
  const state = makeState([['me', 0, 9], ['hidden', 30, 7]], { visibleIds: [] });
  const me = state.riders[0];
  for (let t = 0; t < 5; t += 0.08) {
    state.elapsed = t;
    state.riders[1].position = 30 + t * 8; // 始终隐藏、持续移动
    assert.equal(updateChase(me, state), false);
  }
  assert.equal(me.chase.targetId, null);
});

test('宽限期内重新见到目标则恢复目击并刷新计时', () => {
  const state = makeState([['me', 0, 9], ['slow', 30, 7]]);
  const me = state.riders[0];
  updateChase(me, state);
  state.visible.get('me').delete('slow');
  state.elapsed = 10;
  updateChase(me, state);
  assert.equal(me.chase.lostAt, 10);
  state.elapsed = 11.2;
  state.visible.get('me').add('slow'); // 重新见到
  assert.equal(updateChase(me, state), true);
  assert.equal(me.chase.lostAt, null);
  // 再失联时计时重新开始
  state.visible.get('me').delete('slow');
  state.elapsed = 12;
  updateChase(me, state);
  assert.equal(me.chase.lostAt, 12);
  state.elapsed = 12 + CHASE_GRACE;
  assert.equal(updateChase(me, state), false);
});

test('宽限期结束后按当前目击改追其他可追车手', () => {
  const state = makeState([['me', 0, 9], ['lost', 30, 7], ['other', 40, 6]]);
  const me = state.riders[0];
  updateChase(me, state);
  assert.equal(me.chase.targetId, 'lost');
  state.visible.get('me').delete('lost');
  state.elapsed = 10;
  updateChase(me, state); // 宽限中仍追 lost，不被 other 抢走
  assert.equal(me.chase.targetId, 'lost');
  assert.equal(me.chase.lostAt, 10);
  state.elapsed = 11;
  assert.equal(updateChase(me, state), true);
  assert.equal(me.chase.targetId, 'lost');
  // 两秒宽限一到，本次追击结束；other 始终在视线内且可追，立刻成为新目标
  state.elapsed = 10 + CHASE_GRACE;
  assert.equal(updateChase(me, state), true);
  assert.equal(me.chase.targetId, 'other');
  assert.equal(me.chase.lostAt, null);
});

test('追上目标（间距小于十几米）后结束本次追击', () => {
  const state = makeState([['me', 0, 9], ['slow', 30, 7]]);
  const me = state.riders[0];
  updateChase(me, state);
  state.riders[1].position = 9; // 已追到 9 米
  assert.equal(updateChase(me, state), false);
  assert.equal(me.chase.targetId, null);
});

test('追击途中体力跌破阈值立即结束', () => {
  const state = makeState([['me', 0, 9, 80], ['slow', 30, 7]]);
  const me = state.riders[0];
  updateChase(me, state);
  me.energy = CHASE_MIN_ENERGY - 1;
  assert.equal(updateChase(me, state), false);
});

test('已完赛车手不会成为追击目标', () => {
  const state = makeState([['me', 0, 9], ['done', 30, 7, 80, 123]]);
  assert.equal(updateChase(state.riders[0], state), false);
});
