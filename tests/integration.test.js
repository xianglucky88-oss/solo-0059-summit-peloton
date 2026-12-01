import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, completed } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { raceReport } from '../web/core/report.js';
import { isVisible, lastSighting, computeVisibility as computeVisibilityLocal, recordSightings as recordSightingsLocal } from '../web/core/sight.js';

function runRace(mode) {
  const state = createState(mode);
  state.running = true;
  let guard = 0;
  while (!completed(state)) {
    step(state, 0.08);
    if (++guard > 200000) throw new Error('race did not finish');
  }
  return state;
}

test('普通赛与目视赛都能全员完赛', () => {
  for (const mode of ['normal', 'visual']) {
    const state = runRace(mode);
    assert.equal(completed(state), true);
    assert.equal(state.running, false);
    assert.ok(state.riders.every(r => r.finish !== null && r.finish > 0));
  }
});

test('目视赛进行中其他车手的山口与终点消息被封存，完赛后统一公开', () => {
  const state = createState('visual');
  state.running = true;
  let guard = 0, stashedCount = 0;
  while (guard++ < 200000) {
    if (completed(state)) break;
    step(state, 0.08);
    const leaked = state.events.filter(e => e.riderId && e.riderId !== state.player.id);
    assert.equal(leaked.length, 0);
    if (!completed(state)) stashedCount = state.pendingEvents.length;
  }
  assert.ok(stashedCount > 0, '完赛前应有被封存的其他车手表彰消息');
  // 完赛那一刻封存消息全部公开，并保留真实发生时间
  assert.equal(completed(state), true);
  assert.equal(state.pendingEvents.length, 0);
  const all = state.events.map(e => e.message).join('\n');
  assert.ok(all.includes('北坡峰顶'));
  assert.match(all, /已越线/);
  assert.match(all, /\+\d+ 分/);
  const times = state.events.map(e => e.time);
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
});

test('玩家自己的山口与终点消息在目视赛中即时可见', () => {
  const state = createState('visual');
  state.running = true;
  let guard = 0;
  while (!completed(state) && guard++ < 200000) step(state, 0.08);
  const mine = state.events.filter(e => e.message.startsWith(`${state.player.name} ·`));
  assert.ok(mine.some(e => e.message.includes('越线')));
});

test('普通赛不封存任何赛事消息，也没有目击结构', () => {
  const state = runRace('normal');
  assert.equal(state.pendingEvents.length, 0);
  assert.equal(state.visible.size, 0);
  assert.ok(state.events.some(e => e.message.includes('越线')));
});

test('完赛后下载的成绩按真实过点计算，两种模式结构一致', () => {
  for (const mode of ['normal', 'visual']) {
    const state = runRace(mode);
    const report = raceReport(state);
    assert.equal(report.mode, mode);
    assert.equal(report.finish.length, state.riders.length);
    const times = report.finish.map(r => r.seconds);
    assert.deepEqual(times, [...times].sort((a, b) => a - b)); // 按真实越线时间排名
    assert.ok(report.finish.every(r => typeof r.seconds === 'number'));
    assert.equal(report.checkpoints.length, state.course.summits.length);
    const totalArrivals = report.checkpoints.reduce((n, cp) => n + cp.arrivals.length, 0);
    assert.equal(totalArrivals, state.riders.length * state.course.summits.length);
    const points = report.mountains.reduce((sum, r) => sum + r.points, 0);
    assert.ok(points > 0);
  }
});

test('目视赛中隔峰失联后档案冻结，再次目击才刷新', () => {
  const state = createState('visual');
  state.running = true;
  const target = state.riders[1];
  // 先正常跑过第一段，确保建立过目击档案
  for (let i = 0; i < 50; i++) step(state, 0.08);
  // 强制构造北坡峰顶两侧的隔峰场景（相距 100 米但视线被峰顶碰到）
  state.player.position = 2600;
  target.position = 2700;
  state.visible = computeVisibilityLocal(state);
  recordSightingsLocal(state);
  assert.equal(isVisible(state, state.player.id, target.id), false);
  const frozen = lastSighting(state.sight, state.player.id, target.id);
  assert.ok(frozen);
  const frozenTime = frozen.time, frozenAt = frozen.at;
  // 隐藏目标继续移动若干步，档案不得变化
  for (let i = 0; i < 25; i++) {
    step(state, 0.08);
    if (!isVisible(state, state.player.id, target.id)) {
      const seen = lastSighting(state.sight, state.player.id, target.id);
      assert.equal(seen.time, frozenTime);
      assert.equal(seen.at, frozenAt);
    }
  }
  // 重新进到 120 米内且无遮挡时，档案恢复更新
  state.player.position = target.position - 40;
  state.visible = computeVisibilityLocal(state);
  recordSightingsLocal(state);
  assert.equal(isVisible(state, state.player.id, target.id), true);
  assert.equal(lastSighting(state.sight, state.player.id, target.id).at, target.position);
});

test('目视赛电脑车手确实会因目击追击而上 attack 档', () => {
  const state = createState('visual');
  state.running = true;
  let observedChase = false;
  let guard = 0;
  while (!completed(state) && guard++ < 200000) {
    step(state, 0.08);
    if (state.riders.slice(1).some(r => r.chase.targetId !== null)) {
      observedChase = true;
      const chasing = state.riders.find(r => r.chase.targetId !== null);
      assert.equal(chasing.pace, 'attack');
      assert.ok(state.visible.get(chasing.id).has(chasing.chase.targetId) || chasing.chase.lostAt !== null);
    }
  }
  assert.ok(observedChase, '赛道上应至少触发一次电脑车手追击');
});

test('倍速不影响比赛时间口径：同样步数推进同样 elapsed', () => {
  const a = createState('visual'), b = createState('visual');
  a.running = b.running = true;
  for (let i = 0; i < 25; i++) {
    step(a, 0.08);
    step(b, 0.08);
  }
  assert.equal(a.elapsed, b.elapsed);
  assert.ok(Math.abs(a.elapsed - 2) < 1e-9);
});
