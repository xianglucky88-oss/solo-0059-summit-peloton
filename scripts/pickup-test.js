import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { setPace } from '../web/core/pace.js';
import { requestPickup, canRequestPickup } from '../web/core/teamwork.js';

function find(state, id) { return state.riders.find(r => r.id === id); }

// 场景：玩家落后队友一段距离，叫接应
const state = createState();
state.running = true;
setPace(state, 'race');
const me = state.player, yu = find(state, 'yu');
yu.position = 400; me.position = 320; // 玩家落后 80m
console.log('叫接应前 canRequest=', canRequestPickup(state), '余青 order=', yu.order);
console.log('request 1 ->', requestPickup(state), 'pickup=', state.pickup, '余青 order=', yu.order);
let minGap = Infinity, maxDraft = 0, waitSpeedSum = 0, waitN = 0, leadSeen = false;
for (let i = 0; i < 3000 && yu.finish === null; i++) {
  step(state, 0.08);
  minGap = Math.min(minGap, yu.position - me.position);
  maxDraft = Math.max(maxDraft, me.draft);
  if (yu.order === 'wait') { waitSpeedSum += yu.speed; waitN++; }
  if (yu.order === 'lead') leadSeen = true;
}
console.log('接应过程: 最小车距=', minGap.toFixed(1), '玩家尾流峰值=', maxDraft.toFixed(2),
  '余青等候均速=', waitN ? (waitSpeedSum/waitN).toFixed(2) : 'NA', '出现带骑=', leadSeen);
console.log('request 2 (取消) ->', requestPickup(state), 'pickup=', state.pickup);
step(state, 0.08);
console.log('取消并再走一步后 余青 order(应为 null)=', yu.order, ' pace=', yu.pace);

// 越线后不能再接
const s2 = createState();
s2.player.finish = 100;
console.log('玩家越线后 canRequest=', canRequestPickup(s2), 'request=', requestPickup(s2), 'pickup=', s2.pickup);
const s3 = createState();
find(s3, 'yu').finish = 100;
console.log('队友越线后 canRequest=', canRequestPickup(s3), 'request=', requestPickup(s3), 'pickup=', s3.pickup);

// 自动取消：接应中队友越线
const s4 = createState();
s4.running = true;
setPace(s4, 'race');
find(s4,'yu').position = s4.course.length - 5;
requestPickup(s4);
for (let i = 0; i < 200 && s4.running; i++) step(s4, 0.08);
console.log('队友越线后 pickup 自动复位=', s4.pickup, '余青 finish=', find(s4,'yu').finish !== null);
