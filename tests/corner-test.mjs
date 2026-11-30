// 松径弯物理与 AI 行为验证：node tests/corner-test.mjs
import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { cornerAdvice, surfaces, cornerEntrySpeed } from '../web/core/handling.js';

const DELTA = .08;
let failures = 0;
function check(name, condition, detail='') {
  if (condition) console.log(`  ✓ ${name}`);
  else { failures++; console.error(`  ✗ ${name} ${detail}`); }
}

function run(surfaceId, playerStrategy, until=1500) {
  const state = createState(surfaceId);
  const player = state.player;
  state.running = true;
  const corner = state.course.corners[0];
  let entered = false;
  while (state.elapsed < 400 && player.position < until) {
    if (playerStrategy) playerStrategy(player, corner, state.surface);
    step(state, DELTA);
    if (!entered && player.position >= corner.at) entered = true;
  }
  return state;
}

const cornerLog = state => state.player.cornerLog.get(0);

// 策略：直线提前制动到入弯目标（目标速度的 95%），弯中用滞回温和控速
function earlyBrake(player, corner, surface) {
  const target = cornerEntrySpeed(corner, surface);
  if (!player.braking && player.speed > target * .95) player.braking = true;
  if (player.braking && player.speed < target * .9) player.braking = false;
  player.coasting = false;
}
// 策略：急转中才重刹（入弯点之前完全不收不刹，入弯后才重刹）
function lateBrake(player, corner) {
  player.braking = player.position >= corner.at && player.speed > 6;
  player.coasting = false;
}
// 策略：完全不收不刹，原档冲坡
function noBrake() {}

// 干地下坡原档（race 档）冲到松径弯时速度略低于干地弯限，可临界贴住；
// 相同入弯前速度下湿地摩擦圆更小，必然超出
function dryPaceSpeed() {
  const state = createState('dry');
  state.running = true;
  const corner = state.course.corners[0];
  while (state.player.position < corner.at) step(state, DELTA);
  return state.player.speed;
}

console.log('干地：早刹 vs 弯中重刹');
const dryEarly = run('dry', earlyBrake);
const dryLate = run('dry', lateBrake);
const earlyLog = cornerLog(dryEarly), lateLog = cornerLog(dryLate);
check('提前制动者不冲出骑行线', earlyLog.runoff === null, JSON.stringify(earlyLog));
check('急转中重刹者冲出骑行线', lateLog.runoff !== null, JSON.stringify(lateLog));
check('冲出者经历失速回线过程', lateLog.rejoinTime !== undefined && lateLog.runoffAt !== undefined, JSON.stringify(lateLog));
check('两者弯尾到达时刻可比较且差距不大（过弯约 13 秒，差距在 3 秒内）',
  Math.abs(earlyLog.exitTime - lateLog.exitTime) < 3,
  `早刹 ${earlyLog.exitTime.toFixed(2)}s vs 晚刹 ${lateLog.exitTime.toFixed(2)}s`);
check('晚刹并未因冲得快而明显占便宜（弯尾时刻不早于早刹 1.5s 以上）',
  lateLog.exitTime >= earlyLog.exitTime - 1.5);
check('晚刹的时间损失来自真实失速，而非简单固定罚时（回线时刻晚于冲出时刻）',
  lateLog.rejoinTime > lateLog.entryTime && lateLog.runoffAt >= dryLate.course.corners[0].at);

console.log('湿地：相同入弯前速度下抓地余量更小');
const wetNoBrake = run('wet', noBrake);
const dryNoBrake = run('dry', noBrake);
check('干地原档下坡可临界贴住正常骑行线，湿地同样原档会冲出',
  (cornerLog(dryNoBrake).runoff === null) && cornerLog(wetNoBrake).runoff !== null,
  `干 ${JSON.stringify(cornerLog(dryNoBrake).runoff)} 湿 ${JSON.stringify(cornerLog(wetNoBrake).runoff)}`);
{
  const paceEntry = dryPaceSpeed();
  const corner = createState('dry').course.corners[0];
  const dryLateral = (paceEntry * paceEntry) / (cornerEntrySpeed(corner, surfaces.dry) ** 2);
  const wetLateral = (paceEntry * paceEntry) / (cornerEntrySpeed(corner, surfaces.wet) ** 2);
  check('相同入弯前速度下，湿地转向占用的抓地比例明显更高',
    wetLateral > dryLateral * 1.35, `干 ${dryLateral.toFixed(2)} 湿 ${wetLateral.toFixed(2)}`);
  check('干地该速度仍在摩擦圆内，湿地已超出',
    dryLateral <= 1.03 && wetLateral > 1.03);
}
check('湿弯极限速度低于干弯', cornerEntrySpeed(createState('wet').course.corners[0], surfaces.wet)
  < cornerEntrySpeed(createState('dry').course.corners[0], surfaces.dry));

console.log('湿地早刹仍可干净通过');
const wetEarly = run('wet', earlyBrake);
check('湿地提前制动者不冲出', cornerLog(wetEarly).runoff === null, JSON.stringify(cornerLog(wetEarly)));

console.log('收力/刹车松开后回到原配速档');
{
  const state = createState('dry');
  state.player.pace = 'race';
  state.running = true;
  state.player.braking = true;
  step(state, DELTA);
  const brakingSpeed = state.player.speed;
  state.player.braking = false;
  for (let i = 0; i < 60; i++) step(state, DELTA);
  check('刹车时速度下降', brakingSpeed < 11);
  check('松开后配速档仍是巡航', state.player.pace === 'race');
  check('松开后重新加速', state.player.speed > brakingSpeed + 1, `speed=${state.player.speed}`);
}

console.log('对手前瞻：同一车手在湿地比干地更早制动');
{
  function aiBrakePoint(surfaceId) {
    const state = createState(surfaceId);
    state.running = true;
    const ai = state.riders[1];
    let point = null;
    while (state.elapsed < 400 && ai.position < 1360) {
      step(state, DELTA);
      const log = ai.cornerLog.get(0);
      if (log && log.brakeAt !== null && point === null) point = log.brakeAt;
    }
    return point;
  }
  const dryPoint = aiBrakePoint('dry'), wetPoint = aiBrakePoint('wet');
  check('干地与湿地 AI 都会在入弯前制动', dryPoint !== null && wetPoint !== null, `dry=${dryPoint} wet=${wetPoint}`);
  check('湿地制动点早于干地（相同预告速度下）', wetPoint < dryPoint, `dry=${dryPoint} wet=${wetPoint}`);
  const adviceDry = cornerAdvice(createState('dry').course.corners[0], surfaces.dry, 11.4);
  const adviceWet = cornerAdvice(createState('wet').course.corners[0], surfaces.wet, 11.4);
  check('路面预告给出的湿地制动点也更早', adviceWet.brakeAt < adviceDry.brakeAt,
    `dry=${adviceDry.brakeAt.toFixed(1)} wet=${adviceWet.brakeAt.toFixed(1)}`);
}

console.log('对手弯势放开后再加速，且能完赛');
{
  const state = createState('dry');
  state.running = true;
  while (state.elapsed < 900 && !state.riders.every(r => r.finish !== null)) step(state, DELTA);
  const ai = state.riders[1];
  const log = ai.cornerLog.get(0);
  check('AI 有完整入弯/弯尾记录', log.entryTime !== null && log.exitTime !== null, JSON.stringify(log));
  check('全部车手完赛', state.riders.every(r => r.finish !== null));
}

console.log(failures === 0 ? '\n全部通过。' : `\n${failures} 项失败。`);
process.exit(failures === 0 ? 0 : 1);
