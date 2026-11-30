import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { setPace } from '../web/core/pace.js';
import { crossingTime } from '../web/core/crossing.js';
import { requestPickup, canRequestPickup, DRAFT_RANGE } from '../web/core/teamwork.js';
import { raceReport } from '../web/core/report.js';
import { teamFinishTime } from '../web/core/teams.js';

const SUMMIT = 2650, FINISH = 3200, DT = 0.08;
const find = (state, id) => state.riders.find(r => r.id === id);
const run = (state, seconds) => { for (let i = 0; i < Math.round(seconds / DT) && state.running; i++) step(state, DT); };

test('四名车手分两队，每队两人，队成绩取本队第二人越线时间', () => {
  const state = createState();
  assert.equal(state.riders.length, 4);
  const home = state.riders.filter(r => r.team === 'home');
  const away = state.riders.filter(r => r.team === 'away');
  assert.equal(home.length, 2); assert.equal(away.length, 2);
  state.running = true; setPace(state, 'race');
  run(state, 2000);
  assert.ok(state.riders.every(r => r.finish !== null));
  for (const teamId of ['home', 'away']) {
    const expected = Math.max(...state.riders.filter(r => r.team === teamId).map(r => r.finish));
    assert.equal(teamFinishTime(state, teamId), expected);
    assert.equal(state.teamResults.get(teamId), expected);
  }
});

test('成绩区与下载仍保留每名车手的个人原始越线时间', () => {
  const state = createState();
  state.running = true; setPace(state, 'race');
  run(state, 2000);
  const report = raceReport(state);
  assert.equal(report.finish.length, 4);
  for (const row of report.finish) {
    assert.equal(typeof row.seconds, 'number');
    assert.equal(row.seconds, find(state, row.id).finish); // 与车手原始越线时间一致
    assert.ok(['home', 'away'].includes(row.team));
  }
  assert.equal(report.teams.length, 2);
  for (const t of report.teams) assert.equal(typeof t.teamSeconds, 'number');
});

test('玩家叫接应：前车降速、玩家实际借到尾流，取消后队友恢复自由节奏', () => {
  const state = createState();
  state.running = true; setPace(state, 'race');
  const me = state.player, yu = find(state, 'yu');
  yu.position = 400; me.position = 320;
  assert.equal(canRequestPickup(state), true);
  assert.equal(requestPickup(state), true);
  assert.equal(state.pickup, true);
  let waitSeen = false, leadSeen = false, draftMax = 0, minGap = Infinity;
  let waitSpeed = null, freeSpeed = null;
  for (let i = 0; i < 3000 && yu.finish === null; i++) {
    if (yu.order === 'wait' && waitSpeed === null) waitSpeed = yu.speed;
    step(state, DT);
    if (yu.order === 'wait') waitSeen = true;
    if (yu.order === 'lead') leadSeen = true;
    draftMax = Math.max(draftMax, me.draft);
    minGap = Math.min(minGap, yu.position - me.position);
  }
  assert.ok(waitSeen, '队友应进入等候（降速）');
  assert.ok(leadSeen, '接上后队友应带骑');
  assert.ok(draftMax > 0.8, `玩家应实际借到尾流，峰值=${draftMax}`);
  assert.ok(minGap <= DRAFT_RANGE, '车距应收敛到尾流范围');
  // 等候时的速度低于其正常巡航速度，体现降速
  assert.ok(waitSpeed !== null && waitSpeed < 7.5, `等候均速应明显放慢，=${waitSpeed}`);
  // 取消接应
  assert.equal(requestPickup(state), true);
  step(state, DT);
  assert.equal(state.pickup, false);
  assert.equal(yu.finish === null ? yu.order : null, yu.finish === null ? null : null);
});

test('已经越线的车手不能再接人', () => {
  const state = createState();
  state.player.finish = 100;
  assert.equal(canRequestPickup(state), false);
  assert.equal(requestPickup(state), false);
  const s2 = createState();
  find(s2, 'yu').finish = 100;
  assert.equal(canRequestPickup(s2), false);
  assert.equal(requestPickup(s2), false);
});

test('接应中队友越线后自动取消接应', () => {
  const state = createState();
  state.running = true; setPace(state, 'race');
  find(state, 'yu').position = state.course.length - 5;
  requestPickup(state);
  assert.equal(state.pickup, true);
  run(state, 60);
  assert.equal(find(state, 'yu').finish !== null, true);
  assert.equal(state.pickup, false);
});

function pairRun({ teamwork, frontEnergy, rearEnergy, gap, startPos = 2050 }) {
  const state = createState();
  state.running = true;
  state.teamworkEnabled = teamwork;
  setPace(state, 'race');
  const he = find(state, 'he'), lin = find(state, 'lin');
  he.position = startPos; lin.position = startPos - gap;
  he.energy = frontEnergy; lin.energy = rearEnergy;
  he.fed = lin.fed = true;
  state.riders.filter(r => r.team === 'home').forEach(r => { r.position = startPos - 1200; });
  const out = { linSummit:null, linFinish:null, heFinish:null, draftMax:0, waitSeen:false, leadSeen:false, waitSpeeds:[] };
  while (state.elapsed < 600 && (he.finish === null || lin.finish === null)) {
    const hb = he.position, lb = lin.position;
    step(state, DT);
    if (he.order === 'wait') { out.waitSeen = true; out.waitSpeeds.push(he.speed); }
    if (he.order === 'lead') out.leadSeen = true;
    out.draftMax = Math.max(out.draftMax, lin.draft);
    const st = crossingTime(lb, lin.position - lb, state.elapsed - DT, DT, SUMMIT);
    if (st !== null && out.linSummit === null) out.linSummit = st;
    const lf = crossingTime(lb, lin.position - lb, state.elapsed - DT, DT, FINISH);
    if (lf !== null && out.linFinish === null) out.linFinish = lf;
    const hf = crossingTime(hb, he.position - hb, state.elapsed - DT, DT, FINISH);
    if (hf !== null && out.heFinish === null) out.heFinish = hf;
  }
  out.teamFinish = Math.max(out.heFinish, out.linFinish);
  out.waitAvg = out.waitSpeeds.length ? out.waitSpeeds.reduce((a, b) => a + b, 0) / out.waitSpeeds.length : null;
  return out;
}

test('最后长坡：对手前车主动放慢、后车实际借到尾流，并比个人策略更早到坡顶', () => {
  const cfg = { frontEnergy: 90, rearEnergy: 55, gap: 60 };
  const coop = pairRun({ teamwork: true, ...cfg });
  const solo = pairRun({ teamwork: false, ...cfg });
  assert.ok(coop.waitSeen, '对手前车应主动放慢等候');
  assert.ok(coop.leadSeen, '接上后应进入带骑');
  assert.ok(coop.draftMax > 0.8, `后车应实际借到尾流，峰值=${coop.draftMax}`);
  assert.equal(solo.draftMax, 0, '个人策略对照下后车吃不到尾流');
  assert.ok(coop.waitAvg < 5.5, `等候时前车速度应明显放慢，均速=${coop.waitAvg}`);
  assert.ok(coop.linSummit < solo.linSummit, '团队战术下后车应更早到坡顶');
  assert.ok(solo.linSummit - coop.linSummit > 30, `坡顶提前应显著，=${solo.linSummit - coop.linSummit}`);
  assert.ok(coop.teamFinish < solo.teamFinish, '队成绩（第二人到终点）也应更早');
});

test('指令状态稳定，不会在尾流边界逐帧反复跳变', () => {
  const state = createState();
  state.running = true; setPace(state, 'race');
  const flips = [];
  const prev = new Map(state.riders.map(r => [r.id, r.order]));
  for (let i = 0; i < 6000 && state.running; i++) {
    step(state, DT);
    for (const r of state.riders) {
      if (prev.get(r.id) !== r.order) flips.push([r.id, r.order]);
      prev.set(r.id, r.order);
    }
  }
  // 任一车手的指令切换次数都应有限（远小于逐帧抖动会产生的数量）
  const counts = {};
  for (const [id] of flips) counts[id] = (counts[id] ?? 0) + 1;
  for (const id of Object.keys(counts)) assert.ok(counts[id] <= 12, `${id} 指令切换过于频繁: ${counts[id]}`);
});
