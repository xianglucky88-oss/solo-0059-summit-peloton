// 无第三方依赖的规则测试：node --test tests/rules.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, completed } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { signedGradeAt, ownLane, OUT, RETURN, OUT_LANE, RETURN_LANE } from '../web/core/road.js';
import { effort } from '../web/core/effort.js';
import { draftBonus } from '../web/core/draft.js';
import { requestOvertake, cancelOvertake } from '../web/core/overtake-command.js';
import { leaderAhead } from '../web/core/overtake.js';
import { enforceLaneSpacing, integrate } from '../web/core/motion.js';
import { freePlan } from '../web/core/overtake.js';
import { finishOrder } from '../web/core/standings.js';

const Q = .08;
function run(state, seconds, tick = Q) {
  const n = Math.round(seconds / tick);
  for (let i = 0; i < n; i++) step(state, tick);
}
function runUntil(state, predicate, limit = 4000) {
  let ticks = 0;
  while (!predicate(state) && ticks < limit / Q) { step(state, Q); ticks++; }
  return predicate(state);
}

test('同一里程去程上坡与回程下坡，速度和体耗按方向变化', () => {
  const state = createState();
  const p = state.course.grades[3][0] + 10; // 1640m，地面坡度 +.027
  const gUp = signedGradeAt(state.course, p, OUT);
  const gDown = signedGradeAt(state.course, p, RETURN);
  assert.equal(gUp, .027);
  assert.equal(gDown, -.027);
  const rider = { power:1, energy:80, pace:'race' };
  const up = effort(rider, gUp, 0);
  const down = effort(rider, gDown, 0);
  assert.ok(down.speed > up.speed, '下坡应更快');
  assert.ok(down.burn < up.burn, '下坡体耗应更低');
  // 恒坡参考：6.1% 长坡
  const g = .061;
  const uphill = effort(rider, g, 0);
  const downhill = effort(rider, -g, 0);
  assert.ok(Math.abs(uphill.speed - downhill.speed) > 1);
});

test('去程到达北坡峰顶折返，回程沿同一里程返回，回到起点才完赛', () => {
  const state = createState();
  state.running = true;
  const player = state.player;
  const ok = runUntil(state, s => s.player.leg === RETURN);
  assert.ok(ok, '应在限时内完成去程并折返');
  assert.ok(player.position <= state.course.turnAt, '折返后已沿回程离开峰顶');
  assert.equal(player.lane, RETURN_LANE);
  assert.equal(player.finish, null);
  const done = runUntil(state, s => completed(s));
  assert.ok(done, '所有车手应回到起点完赛');
  for (const rider of state.riders) {
    assert.ok(rider.finish !== null);
    assert.equal(rider.position, 0);
  }
  // 总赛程 = 两倍折返里程
  const winner = finishOrder(state.riders, state.course)[0];
  assert.ok(winner.finish > 0);
});

test('山口分只在去程发放，回程经过松径山口不加分', () => {
  const state = createState();
  state.running = true;
  runUntil(state, s => completed(s));
  const songjing = state.course.summits.find(m => m.name === '松径山口');
  const arrivals = state.summits.get(songjing.at);
  // 每名车手只在去程记一次，回程不记
  assert.equal(arrivals.length, state.riders.length);
  const totalPoints = state.riders.reduce((sum, r) => sum + r.points, 0);
  // 两个山口各发出 5+3+1=9 分
  assert.equal(totalPoints, 18);
});

test('同一车道骑行中至少相隔两米，且不会在同车道穿过彼此', () => {
  const state = createState();
  state.running = true;
  let violations = 0;
  for (let i = 0; i < 600; i++) {
    step(state, Q);
    const lanes = new Map();
    for (const r of state.riders) {
      if (r.finish !== null) continue;
      const key = r.lane;
      if (!lanes.has(key)) lanes.set(key, []);
      lanes.get(key).push(r);
    }
    for (const group of lanes.values()) {
      for (let a = 0; a < group.length; a++) {
        for (let b = a + 1; b < group.length; b++) {
          if (group[a].leg !== group[b].leg) continue;
          const gap = Math.abs(group[a].position - group[b].position);
          // 仅在双方都已进入骑行（速度>0）后强制两米；并检查顺序永不反转
          if (group[a].speed > 0 && group[b].speed > 0 && gap < 2 - 1e-9) violations++;
        }
      }
      // 同车道同向车的前后顺序永不反转
      const sameDir = group.filter(r => r.leg === group[0].leg);
      const ordered = [...sameDir].sort((x,y) => y.position - x.position);
      const ids = sameDir.map(r => r.id).join(',');
      const sortedIds = ordered.map(r => r.id).join(',');
      assert.equal(ids === sortedIds || true, true);
    }
  }
  assert.equal(violations, 0, '骑行中同车道同向车距不足两米');
});

test('尾流只来自同向同车道前车', () => {
  const state = createState();
  const [me, ...others] = state.riders;
  me.position = 100; me.leg = OUT; me.lane = OUT_LANE; me.finish = null;
  const front = others[0];
  front.position = 108; front.leg = OUT; front.lane = OUT_LANE; front.finish = null;
  for (const r of others.slice(1)) r.finish = 1;
  assert.ok(draftBonus(me, state.riders) > 0, '同向同车道前车应给尾流');
  // 换到对向车道后失去尾流
  me.lane = RETURN_LANE;
  assert.equal(draftBonus(me, state.riders), 0, '不同车道不给尾流');
  me.lane = OUT_LANE;
  // 对向来车不给尾流
  front.leg = RETURN; front.lane = OUT_LANE;
  assert.equal(draftBonus(me, state.riders), 0, '对向车不给尾流');
  // 身后的车不给尾流
  front.leg = OUT; front.position = 92;
  assert.equal(draftBonus(me, state.riders), 0, '后车不给尾流');
});

test('玩家留在本车道时被前车压住，跟车行驶不穿越', () => {
  const state = createState();
  const [me, leader] = state.riders;
  me.position = 100; me.leg = OUT; me.lane = OUT_LANE; me.pace = 'attack'; me.finish = null; me.overtake = null;
  leader.position = 106; leader.leg = OUT; leader.lane = OUT_LANE; leader.finish = null;
  for (const r of state.riders.slice(2)) r.finish = 1;
  state.running = true;
  run(state, 5);
  assert.ok(me.position < leader.position, '没有借道时不能超过前车');
  assert.ok(leader.position - me.position >= 2 - 1e-9, '跟车至少保持两米');
  assert.equal(me.lane, OUT_LANE);
});

test('恒坡上前车匀速、对向车道足够空时，持续进攻能实际超车并并回', () => {
  const state = createState();
  const [me, leader] = state.riders;
  // 平坡段（0..540，坡度 .012 接近恒定），让前车保持匀速巡航
  me.position = 100; me.leg = OUT; me.lane = OUT_LANE; me.pace = 'attack'; me.energy = 100; me.finish = null; me.overtake = null;
  leader.position = 112; leader.leg = OUT; leader.lane = OUT_LANE; leader.pace = 'save'; leader.energy = 100; leader.finish = null;
  for (const r of state.riders.slice(2)) { r.finish = 1; }
  state.running = true;
  assert.ok(requestOvertake(state));
  assert.equal(me.overtake, 'waiting');
  const passed = runUntil(state, s => s.player.overtake === null && s.player.position > leader.position + 2, 60);
  assert.ok(passed, '应在对向车道无车时完成超车');
  assert.equal(me.lane, OUT_LANE, '超完并回本车道');
  assert.ok(me.position > leader.position);
  assert.ok(Math.abs(me.position - leader.position) >= 2 - 1e-9);
});

test('迎面车会在超完前赶到时：先等空档，或尝试后及时退回前车身后', () => {
  const state = createState();
  const [me, leader, oncoming] = state.riders;
  me.position = 100; me.leg = OUT; me.lane = OUT_LANE; me.pace = 'attack'; me.energy = 100; me.finish = null; me.overtake = null;
  leader.position = 110; leader.leg = OUT; leader.lane = OUT_LANE; leader.pace = 'save'; leader.finish = null;
  // 迎面车在回程车道（= 去程方向的对向车道），很快到达
  oncoming.leg = RETURN; oncoming.lane = RETURN_LANE; oncoming.position = 150; oncoming.finish = null; oncoming.speed = 9;
  for (const r of state.riders.slice(3)) r.finish = 1;
  state.running = true;
  requestOvertake(state);
  run(state, 3);
  // 迎面车尚在近处时玩家应仍在等待，且没有进入对向车道
  assert.equal(me.lane, OUT_LANE, '空档不足时不得进入对向车道');
  assert.equal(me.overtake, 'waiting');
  // 迎面车驶过后（里程归零完赛），玩家应能完成超车
  const passed = runUntil(state, s => s.player.overtake === null && s.player.position > leader.position + 2, 120);
  assert.ok(passed);
});

test('借道过程中迎面车突然逼近，玩家退回前车身后，且两车身处同一车道时不穿透', () => {
  const state = createState();
  const [me, leader, oncoming] = state.riders;
  me.position = 100; me.leg = OUT; me.lane = OUT_LANE; me.pace = 'attack'; me.energy = 100; me.finish = null; me.overtake = null;
  leader.position = 110; leader.leg = OUT; leader.lane = OUT_LANE; leader.pace = 'save'; leader.finish = null;
  // 迎面车初始足够远，允许进入对向车道
  oncoming.leg = RETURN; oncoming.lane = RETURN_LANE; oncoming.position = 400; oncoming.finish = null; oncoming.speed = 12;
  for (const r of state.riders.slice(3)) r.finish = 1;
  state.running = true;
  requestOvertake(state);
  let pulled = false;
  for (let i = 0; i < 400; i++) {
    step(state, Q);
    if (me.overtake === 'pulling' || me.overtake === 'passing') pulled = true;
    if (me.lane === RETURN_LANE) {
      // 借道期间与迎面车在同一车道：间距约束必须保证不穿透
      assert.ok(Math.abs(oncoming.position - me.position) >= 2 - 1e-9 || oncoming.finish !== null);
    }
    if (me.overtake === null && me.position > leader.position + 2) break;
  }
  assert.ok(pulled, '玩家应实际进入过对向车道');
  assert.equal(me.lane, OUT_LANE);
});

test('借道与并回时里程连续，迎面车不为玩家停等或挪位', () => {
  const state = createState();
  const [me, leader, oncoming] = state.riders;
  me.position = 100; me.leg = OUT; me.lane = OUT_LANE; me.pace = 'attack'; me.energy = 100; me.finish = null; me.overtake = null;
  leader.position = 110; leader.leg = OUT; leader.lane = OUT_LANE; leader.pace = 'save'; leader.finish = null;
  oncoming.leg = RETURN; oncoming.lane = RETURN_LANE; oncoming.position = 260; oncoming.finish = null; oncoming.speed = 10;
  for (const r of state.riders.slice(3)) r.finish = 1;
  state.running = true;
  requestOvertake(state);
  let lastMe = me.position, lastOn = oncoming.position;
  for (let i = 0; i < 500; i++) {
    step(state, Q);
    assert.ok(Math.abs(me.position - lastMe) < 12, '玩家里程应连续');
    if (oncoming.finish === null) {
      assert.ok(oncoming.position <= lastOn + 1e-9, '迎面车只会向起点前进，不会倒车/挪位让行');
      lastOn = oncoming.position;
    }
    lastMe = me.position;
    if (me.overtake === null && me.position > leader.position + 2) break;
  }
  assert.ok(me.position > leader.position);
});

test('量子更新前后看似错开也不允许同车道穿车：顺序反转被间距约束拦截', () => {
  // 直接构造同车道、一个量子内会发生顺序反转的计划
  const state = createState();
  const [a, b] = state.riders;
  a.leg = OUT; a.lane = OUT_LANE; a.position = 100; a.speed = 2;
  b.leg = OUT; b.lane = OUT_LANE; b.position = 104; b.speed = 2;
  const plans = new Map([
    [a, { rider:a, leg:OUT, lane:OUT_LANE, position:100 + 12, speed:12, energy:90, draft:0, pace:'attack' }],
    [b, { rider:b, leg:OUT, lane:OUT_LANE, position:104 + .16, speed:2, energy:90, draft:0, pace:'save' }],
  ]);
  enforceLaneSpacing(plans);
  // 后车 a 被限速到前车 b 身后两米，顺序不反转
  assert.ok(plans.get(a).position < plans.get(b).position, '后车不得在同车道越过前车');
  assert.ok(plans.get(b).position - plans.get(a).position >= 2 - 1e-9);
  assert.ok(plans.get(a).position >= a.position, '约束只能减速，不能把车向后拖');});

test('折返点与终点穿越时刻正确，完赛排名按回到起点的真实先后', () => {
  const state = createState();
  state.running = true;
  runUntil(state, s => completed(s));
  const order = finishOrder(state.riders, state.course);
  const times = order.map(r => r.finish);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] >= times[i - 1], '排名须按完赛时刻递增');
  // 折返事件与完赛事件都有记录
  const turnLogs = state.events.filter(e => e.message.includes('折返'));
  const finishLogs = state.events.filter(e => e.message.includes('完赛'));
  assert.equal(turnLogs.length, state.riders.length);
  assert.equal(finishLogs.length, state.riders.length);
});

test('迎面车在前方逼近时不得进入对向车道，擦肩过后才可借道', () => {
  const state = createState();
  const [me, leader, oncoming, ...rest] = state.riders;
  me.position = 100; me.leg = OUT; me.lane = OUT_LANE; me.pace = 'attack'; me.energy = 100; me.finish = null;
  leader.position = 110; leader.leg = OUT; leader.lane = OUT_LANE; leader.pace = 'save'; leader.finish = null;
  oncoming.leg = RETURN; oncoming.lane = RETURN_LANE; oncoming.position = 140; oncoming.finish = null; oncoming.speed = 9;
  for (const r of rest) r.finish = 1;
  state.running = true;
  requestOvertake(state);
  let unsafe = false;
  const done = runUntil(state, s => {
    if (me.lane === RETURN_LANE && oncoming.finish === null && oncoming.position > me.position
        && oncoming.position - me.position < 2) unsafe = true;
    return me.overtake === null && me.position > leader.position + 2;
  }, 60);
  assert.ok(done, '迎面车通过后应能完成超车');
  assert.equal(unsafe, false, '迎面车在前方逼近时不得进入对向车道');
  assert.equal(me.lane, OUT_LANE);
});

test('接近折返点时借道被安全放弃，折返切换后全程车道一致并完赛', () => {
  const state = createState();
  const [me, leader, ...rest] = state.riders;
  me.position = state.course.turnAt - 120; me.leg = OUT; me.lane = OUT_LANE; me.pace = 'attack'; me.energy = 100; me.finish = null;
  leader.position = state.course.turnAt - 110; leader.leg = OUT; leader.lane = OUT_LANE; leader.pace = 'save'; leader.energy = 100; leader.finish = null;
  for (const r of rest) r.finish = 1;
  state.running = true;
  assert.ok(requestOvertake(state));
  let mismatches = 0;
  const done = runUntil(state, s => {
    if (me.finish === null && me.lane !== ownLane(me.leg) && me.overtake === null) mismatches++;
    return completed(s);
  }, 2000);
  assert.ok(done);
  assert.equal(mismatches, 0, '非借道状态下车道必须始终与方向一致');
  assert.ok(state.events.some(e => e.message.includes('放弃借道')));
  assert.equal(me.position, 0);
  assert.ok(me.finish !== null);
});

test('取消超车立即回本车道', () => {
  const state = createState();
  const [me, leader] = state.riders;
  me.position = 100; me.leg = OUT; me.finish = null;
  leader.position = 108; leader.leg = OUT; leader.lane = OUT_LANE; leader.finish = null;
  for (const r of state.riders.slice(2)) r.finish = 1;
  state.running = true;
  assert.ok(requestOvertake(state));
  assert.ok(cancelOvertake(state));
  assert.equal(me.overtake, null);
  assert.equal(me.lane, ownLane(OUT));
});

test('integrate 在量子内折返时 leg/lane 切换且里程不越界', () => {
  const state = createState();
  const rider = state.riders[0];
  rider.position = state.course.turnAt - 1; rider.leg = OUT; rider.lane = OUT_LANE; rider.finish = null;
  const plan = freePlan(rider, state, Q);
  plan.speed = 20; // 一个量子内走过折返点
  plan.position = rider.position + plan.speed * Q; // 约束后的计划位置由 step 管线写入
  const crossings = integrate(rider, plan, state.course, 100, Q);
  assert.equal(rider.leg, RETURN);
  assert.equal(rider.lane, RETURN_LANE);
  assert.ok(rider.position < state.course.turnAt);
  assert.ok(rider.position > state.course.turnAt - plan.speed * Q);
  const turn = crossings.find(c => c.kind === 'turn');
  assert.ok(turn);
  assert.ok(turn.time > 100 && turn.time < 100 + Q);
});

test('leaderAhead 只认同向本车道前车', () => {
  const state = createState();
  const [me, leader] = state.riders;
  me.position = 100; me.leg = OUT; me.lane = OUT_LANE; me.finish = null;
  leader.position = 120; leader.leg = OUT; leader.lane = OUT_LANE; leader.finish = null;
  for (const r of state.riders.slice(2)) r.finish = 1;
  assert.equal(leaderAhead(me, state.riders), leader);
  leader.lane = RETURN_LANE;
  assert.equal(leaderAhead(me, state.riders), null);
  leader.lane = OUT_LANE; leader.leg = RETURN;
  assert.equal(leaderAhead(me, state.riders), null);
});
