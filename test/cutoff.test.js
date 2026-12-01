import assert from 'node:assert/strict';
import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { GATE_WINDOW, resolveGates } from '../web/core/gate.js';
import { raceReport } from '../web/core/report.js';
import { projectCrossing } from '../web/core/projection.js';
import { choosePace } from '../web/core/opponent.js';

const QUANTUM = .08;
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ok - ${name}`); }
  catch (error) { console.error(`  FAIL - ${name}`); console.error(error); process.exitCode = 1; }
}

function run(state, seconds, quantum = QUANTUM) {
  const steps = Math.round(seconds / quantum);
  state.running = true;
  for (let i = 0; i < steps; i++) step(state, quantum);
}

function fresh(mode = 'cutoff') {
  const state = createState(mode);
  state.running = true;
  return state;
}

function finish(quantum, cap = 20000) {
  const state = createState('cutoff');
  state.running = true;
  let guard = 0;
  while (!state.riders.every(r => r.finish !== null || r.out !== null) && guard++ < cap) step(state, quantum);
  assert.ok(guard < cap, '比赛应在有限步数内结束');
  return state;
}

console.log('关门门开启/关闭窗口');
test('首位实际过线者开表，关门时刻为开表后 8 秒', () => {
  const state = fresh();
  run(state, 300);
  const gate = state.gates.get(1090);
  assert.notEqual(gate.open, null);
  assert.ok(Math.abs(gate.close - (gate.open + GATE_WINDOW)) < 1e-9);
  assert.ok(gate.passed.length >= 1, '应有车手通过首个关门门');
});

test('同一画面两车看似都已过线，只有实际时刻在时限内者继续', () => {
  const state = fresh();
  let closedAt = null;
  for (let i = 0; i < 5000; i++) {
    step(state, QUANTUM);
    const gate = state.gates.get(1090);
    if (gate.open !== null && state.elapsed >= gate.close) { closedAt = gate.close; break; }
  }
  assert.notEqual(closedAt, null);
  const gate = state.gates.get(1090);
  const qualified = new Set(gate.passed);
  assert.ok(qualified.size >= 1 && qualified.size < state.riders.length, '门应同时区分出通过者与淘汰者');
  for (const rider of state.riders) {
    if (qualified.has(rider.id)) {
      assert.equal(rider.out, null, `${rider.id} 应继续比赛`);
    } else if (rider.finish === null) {
      assert.ok(rider.out !== null, `${rider.id} 应在关门时被淘汰`);
      assert.equal(rider.out.summit, gate.marker.name);
      assert.ok(Math.abs(rider.out.time - closedAt) < 1e-9);
      assert.ok(rider.position < 1090, '被淘汰者冻结在关门时刻位置，尚未真正过线');
    }
  }
});

test('被淘汰者退出后续推进、过点与冲线', () => {
  const state = fresh();
  run(state, 400);
  const eliminated = state.riders.filter(r => r.out !== null);
  assert.ok(eliminated.length > 0, '关门赛应产生淘汰');
  for (const rider of eliminated) {
    const frozen = rider.position;
    run(state, 200);
    assert.equal(rider.position, frozen, '淘汰后位置不再变化');
    assert.equal(rider.finish, null, '淘汰者没有终点成绩');
    // 淘汰山口及其之后的过点记录里不应再有该车手
    for (const marker of state.course.summits) {
      if (marker.at >= rider.out.at) assert.ok(!state.summits.get(marker.at).includes(rider.id), `${rider.id} 不应出现在 ${marker.name} 过点记录`);
    }
  }
  const report = raceReport(state);
  for (const row of report.finish) {
    if (row.status === 'eliminated') {
      assert.ok(row.eliminatedAt);
      assert.equal(row.seconds, null);
    }
  }
});

test('北坡峰顶在其首位过线时刻重新独立计时', () => {
  const state = fresh();
  run(state, 600);
  const first = state.gates.get(1090);
  const second = state.gates.get(2650);
  assert.notEqual(first.open, null);
  assert.notEqual(second.open, null);
  assert.ok(second.open > first.close, '北坡门在松径关门之后才开');
  assert.ok(Math.abs(second.close - (second.open + GATE_WINDOW)) < 1e-9);
});

test('暂停不推进关门计时', () => {
  const state = fresh();
  run(state, 200);
  const gate = state.gates.get(1090);
  assert.notEqual(gate.open, null);
  const before = { elapsed:state.elapsed, close:gate.close };
  state.running = false;
  for (let i = 0; i < 100; i++) step(state, QUANTUM);
  assert.equal(state.elapsed, before.elapsed);
  assert.equal(gate.close, before.close);
});

console.log('倍速无关性（固定量子，资格仅由插值过线时刻决定）');
test('不同量子分组下过门资格一致、成绩时刻一致', () => {
  const a = finish(.08), b = finish(.16), c = finish(.04);
  const qualified = s => [...s.gates.values()].map(g => [...g.passed]);
  assert.deepEqual(qualified(a), qualified(b));
  assert.deepEqual(qualified(a), qualified(c));
  for (let i = 0; i < a.riders.length; i++) {
    const ra = a.riders[i], rb = b.riders[i], rc = c.riders[i];
    assert.equal(!!ra.out, !!rb.out);
    assert.equal(!!ra.out, !!rc.out);
    if (ra.out) {
      assert.equal(ra.out.at, rb.out.at);
      assert.equal(ra.out.at, rc.out.at);
    } else {
      assert.ok(Math.abs(ra.finish - rb.finish) < .2);
      assert.ok(Math.abs(ra.finish - rc.finish) < .2);
    }
  }
});

test('恰好关门时刻过线计入有效资格', () => {
  const state = fresh();
  const gate = state.gates.get(1090);
  gate.open = 100;
  gate.close = 108;
  state.elapsed = 100;
  const rider = state.riders[1];
  rider.position = 1080;
  const next = { position:1090, speed:1.25, energy:rider.energy };
  const plans = [{ rider, next }];
  const crossings = [{ rider, marker:state.course.summits[0], time:108 }];
  const valid = resolveGates(state, plans, crossings, 100, 108);
  assert.ok(valid.some(item => item.rider === rider), 'close 时刻过线必须有效');
  assert.ok(gate.passed.includes(rider.id));
  assert.equal(rider.out, null);
});

console.log('电脑自救逻辑');
test('巡航赶不上且进攻可过门并保留至少28体力时提档进攻', () => {
  const state = fresh();
  // 880m 距松径山口 210m，落在既有 190m 接近进攻区之外，基础配速为巡航
  const rider = { ...state.riders[2], position:880, energy:80, draft:0, pace:'race' };
  const gate = state.gates.get(1090);
  gate.open = state.elapsed;
  gate.close = state.elapsed + 25;
  const racing = projectCrossing(rider, state.course, 1090, 'race');
  const attacking = projectCrossing(rider, state.course, 1090, 'attack');
  assert.ok(racing.time > 25, '巡航确实赶不上');
  assert.ok(attacking.time <= 25 && attacking.energy >= 28, '进攻赶得上且体力达标');
  assert.equal(choosePace(rider, state), 'attack');
});

test('原速已经赶得上时不为关门额外冲刺', () => {
  const state = fresh();
  const rider = { ...state.riders[2], position:880, energy:80, draft:0, pace:'race' };
  const gate = state.gates.get(1090);
  gate.open = state.elapsed;
  gate.close = state.elapsed + 35;
  const racing = projectCrossing(rider, state.course, 1090, 'race');
  assert.ok(racing.time <= 35, '巡航本身赶得上');
  assert.equal(choosePace(rider, state), 'race');
});

test('有尾流可借时不触发自救提档', () => {
  const state = fresh();
  const rider = { ...state.riders[2], position:880, energy:80, draft:.8, pace:'race' };
  const gate = state.gates.get(1090);
  gate.open = state.elapsed; gate.close = state.elapsed + 25;
  assert.equal(choosePace(rider, state), 'race');
});

test('进攻后剩余体力不足28时不盲目提档', () => {
  const state = fresh();
  const rider = { ...state.riders[2], position:880, energy:30, draft:0, pace:'race' };
  const gate = state.gates.get(1090);
  gate.open = state.elapsed; gate.close = state.elapsed + 25;
  const attacking = projectCrossing(rider, state.course, 1090, 'attack');
  assert.ok(attacking.energy < 28, '前置条件：进攻后体力跌破28');
  assert.equal(choosePace(rider, state), 'race');
});

test('倒数未开始时不触发自救', () => {
  const state = fresh();
  const rider = { ...state.riders[2], position:880, energy:80, draft:0, pace:'race' };
  assert.equal(state.gates.get(1090).open, null);
  assert.equal(choosePace(rider, state), 'race');
});

test('到山口前不是同一段坡时不触发自救', () => {
  const state = fresh();
  // 松径山口 1090 本身就是坡段边界，选 1000m 处位于同段；改成北坡门并放在跨坡段位置
  const rider = { ...state.riders[1], position:2100, energy:80, draft:0, pace:'race' };
  const gate = state.gates.get(2650);
  gate.open = state.elapsed; gate.close = state.elapsed + 4;
  // 2150 处坡段变化，位于 2100 与 2650 之间
  assert.ok(state.course.grades.some(([at]) => at > rider.position && at < 2650));
  assert.equal(choosePace(rider, state), 'race');
});

console.log('常规赛回归与报告');
test('常规赛不设关门门、无人被淘汰', () => {
  const state = fresh('standard');
  run(state, 700);
  for (const gate of state.gates.values()) assert.equal(gate.open, null);
  assert.ok(state.riders.every(r => r.out === null));
  assert.ok(state.riders.some(r => r.finish !== null));
});

test('完赛后可生成含完赛/淘汰信息的报告', () => {
  const state = finish(QUANTUM);
  const report = raceReport(state);
  assert.equal(report.mode, 'cutoff');
  for (const row of report.finish) {
    assert.ok(['finished', 'eliminated', 'racing'].includes(row.status));
    if (row.status === 'finished') assert.equal(typeof row.seconds, 'number');
    if (row.status === 'eliminated') assert.ok(row.eliminatedAt);
  }
  for (const cp of report.checkpoints) {
    assert.ok('gateOpen' in cp && 'gateClose' in cp && 'qualified' in cp);
  }
});

test('有效过线者继续争夺终点名次', () => {
  const state = finish(QUANTUM);
  const survivors = state.riders.filter(r => r.out === null);
  assert.ok(survivors.length >= 1);
  for (const rider of survivors) assert.notEqual(rider.finish, null, '未被淘汰者都应有终点成绩');
});

console.log(`\n${passed} 项测试通过`);
