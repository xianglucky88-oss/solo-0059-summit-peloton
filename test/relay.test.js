import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, completed } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import {
  canHandOffAt, earliestHandoffFraction, zoneEndDecision, RELAY_EPS,
} from '../web/core/relay.js';
import { requestHandoff, startReceiver, setPace } from '../web/core/pace.js';
import { raceReport } from '../web/core/report.js';

const zone = { start: 1720, end: 1760, waitAt: 1700, rendezvous: 1740 };
function teamStub(requested = true) {
  return { requested, zone, anchor: { id: 'a' }, receiver: { id: 'b' } };
}
function maps(ba, bb, pa, pb) {
  return {
    before: new Map([['a', { position: ba, energy: 100 }], ['b', { position: bb, energy: 100 }]]),
    plans: new Map([['a', { position: pa }], ['b', { position: pb }]]),
  };
}
function run(state, frames = 20000, delta = 0.08) {
  state.running = true;
  let n = 0;
  while (!completed(state) && n < frames) { step(state, delta); n++; }
  return state;
}

test('接棒人初始在 1700m 待命，不消耗体力也不移动', () => {
  const state = createState();
  const r = state.playerTeam.receiver;
  assert.equal(r.position, 1700);
  assert.equal(r.phase, 'waiting');
  run(state, 50);
  assert.equal(r.position, 1700);
  assert.equal(r.energy, 100);
  assert.equal(r.speed, 0);
});

test('交棒边界：1720 与 1760 含端点，接棒人领先不超过 2m', () => {
  const t = teamStub();
  const P = (a, b) => new Map([['a', a], ['b', b]]);
  assert.equal(canHandOffAt(t, P(1720, 1720)), true);
  assert.equal(canHandOffAt(t, P(1758, 1760)), true);   // 区尾，接棒人领先 2m
  assert.equal(canHandOffAt(t, P(1730, 1732)), true);   // 领先 2m
  assert.equal(canHandOffAt(t, P(1730, 1732.01)), false);
  assert.equal(canHandOffAt(t, P(1731, 1730)), false);  // 首棒在前不允许
  assert.equal(canHandOffAt(t, P(1760.01, 1760.01)), false);
});

test('未发请求时即使位置满足也不交棒', () => {
  const t = teamStub(false);
  assert.equal(canHandOffAt(t, new Map([['a', 1730], ['b', 1730]])), false);
});

test('解析求解：交棒时刻可落在两次画面更新之间', () => {
  const t = teamStub();
  // 两人均已在区内，接棒人领先 2.1m；首棒 8、接棒人 5.5，差距以 2.5m/s 收窄，
  // 领先量在步长中段进入 [0,2]，交棒时刻严格位于 (0,1)
  const ba = 1730, bb = 1732.1, d = 0.08;
  const { before, plans } = maps(ba, bb, ba + 8 * d, bb + 5.5 * d);
  const f = earliestHandoffFraction(t, before, plans);
  assert.notEqual(f, null);
  assert.ok(f > 0 && f < 1, `f should be strictly inside step, got ${f}`);
  const pa = ba + 8 * d * f;
  const pb = bb + 5.5 * d * f;
  assert.ok(pb - pa >= -RELAY_EPS && pb - pa <= 2 + RELAY_EPS);
  assert.ok(pa >= 1720 - RELAY_EPS && pb >= 1720 - RELAY_EPS);
});

test('解析求解：步长开始已满足条件时返回 0', () => {
  const t = teamStub();
  const { before, plans } = maps(1730, 1731, 1730.6, 1731.5);
  assert.equal(earliestHandoffFraction(t, before, plans), 0);
});

test('区尾判定：先检查能否交棒，再区分谁先到或同时到', () => {
  const t = teamStub();
  // 区尾且满足交棒 -> handoff
  assert.deepEqual(zoneEndDecision(t, new Map([['a', 1758], ['b', 1760]]), 'b'), { type: 'handoff' });
  // 一人到区尾，另一人还在区内 -> 该人先到
  const fail1 = zoneEndDecision(teamStub(false), new Map([['a', 1760], ['b', 1755]]), 'a');
  assert.equal(fail1.type, 'fail');
  assert.equal(fail1.who, 'a');
  // 两人同时在区尾 -> both
  const fail2 = zoneEndDecision(teamStub(false), new Map([['a', 1760], ['b', 1760]]), 'a');
  assert.equal(fail2.type, 'fail');
  assert.equal(fail2.who, 'both');
});

test('接棒人不起骑：首棒先到区尾，队伍失败', () => {
  const state = run(createState());
  const t = state.playerTeam;
  assert.equal(t.status, 'failed');
  assert.equal(t.failure.who, t.anchor.id);
});

test('接棒人早早猛冲：接棒人先到区尾，队伍失败', () => {
  const state = createState();
  state.selectedId = state.playerTeam.receiver.id;
  startReceiver(state);
  state.playerTeam.receiver.pace = 'attack';
  run(state);
  const t = state.playerTeam;
  assert.equal(t.status, 'failed');
  assert.equal(t.failure.who, t.receiver.id);
});

test('玩家合理操作可完成交棒，接棒人入列车后正常跟车并冲线', () => {
  const state = createState();
  let n = 0;
  state.running = true;
  while (!completed(state) && n < 20000) {
    const t = state.playerTeam, r = t.receiver;
    if (r.phase === 'waiting' && t.anchor.position > 1688) {
      state.selectedId = r.id;
      startReceiver(state);
      r.pace = 'save';
      state.selectedId = 'you';
    }
    requestHandoff(state);
    step(state, 0.08);
    n++;
  }
  const t = state.playerTeam;
  assert.equal(t.status, 'handed');
  assert.ok(t.handoff.position >= 1720 - RELAY_EPS && t.handoff.position <= 1760 + RELAY_EPS);
  assert.equal(t.anchor.phase, 'retired');
  assert.equal(t.receiver.phase, 'done');
  assert.ok(t.receiver.finish > t.handoff.time);
  // 队时从首棒出发连续计到接棒人冲线
  assert.ok(t.receiver.finish > 200);
});

test('电脑队依据首棒实际骑行组织会合并完赛', () => {
  const state = run(createState());
  const t = state.cpuTeam;
  assert.equal(t.status, 'handed');
  assert.ok(t.handoff.position >= 1720 - RELAY_EPS && t.handoff.position <= 1760 + RELAY_EPS);
  assert.ok(t.receiver.finish !== null);
});

test('交棒前接棒人与车列互不产生尾流', () => {
  const state = createState();
  state.running = true;
  for (let i = 0; i < 100; i++) step(state, 0.08);
  const r = state.cpuTeam.receiver;
  if (r.phase === 'riding') assert.equal(r.draft, 0);
  assert.equal(state.playerTeam.receiver.draft, 0);
});

test('交棒后接棒人以剩余体力入列车，首棒退出', () => {
  const state = createState();
  let n = 0;
  state.running = true;
  while (state.playerTeam.status !== 'handed' && n < 20000) {
    const t = state.playerTeam, r = t.receiver;
    if (r.phase === 'waiting' && t.anchor.position > 1688) {
      state.selectedId = r.id; startReceiver(state); r.pace = 'save';
      state.selectedId = 'you';
    }
    requestHandoff(state);
    step(state, 0.08); n++;
  }
  const t = state.playerTeam;
  assert.equal(t.anchor.phase, 'retired');
  assert.equal(t.receiver.phase, 'racing');
  // 接棒人带着预骑后的体力（已发生体力变化记录）入列车
  assert.equal(typeof t.receiver.energy, 'number');
  assert.ok(t.receiver.energy > 0 && t.receiver.energy <= 100);
});

test('成绩报告可核对持棒、交棒详情与失败原因', () => {
  const state = run(createState());
  const report = raceReport(state);
  assert.equal(report.teams.length, 2);
  const cpu = report.teams.find(x => x.id === 'cpu');
  assert.equal(cpu.baton, cpu.handoff.to);
  assert.ok(cpu.handoff.atMeters >= 1720 && cpu.handoff.atMeters <= 1760);
  assert.ok(cpu.teamTime > 0);
  const player = report.teams.find(x => x.id === 'player');
  assert.equal(player.status, 'failed');
  assert.match(player.failure.reason, /未完成/);
});

test('setPace 只作用于当前选中的我方在赛车手', () => {
  const state = createState();
  state.selectedId = 'you';
  setPace(state, 'attack');
  assert.equal(state.playerTeam.anchor.pace, 'attack');
  state.selectedId = 'lin';
  setPace(state, 'save');
  assert.equal(state.playerTeam.receiver.pace, 'save');
});
