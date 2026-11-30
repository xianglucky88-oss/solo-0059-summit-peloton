import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { setPace } from '../web/core/pace.js';
import { crossingTime } from '../web/core/crossing.js';

const SUMMIT = 2650, FINISH = 3200;
function runPair({ teamwork, frontEnergy, rearEnergy, gap, startPos = 2050 }) {
  const state = createState();
  state.running = true;
  state.teamworkEnabled = teamwork;
  setPace(state, 'race');
  const he = state.riders.find(r => r.id === 'he');
  const lin = state.riders.find(r => r.id === 'lin');
  he.position = startPos; lin.position = startPos - gap;
  he.energy = frontEnergy; lin.energy = rearEnergy;
  he.fed = lin.fed = true;
  state.riders.filter(r => r.team === 'home').forEach(r => { r.position = startPos - 1200; });
  let linDraftMax = 0, waitSeen = false, leadSeen = false;
  let heSpeedWhileWait = [], heSpeedFreeBeforeCatch = [];
  const out = { linSummit:null, heSummit:null, linFinish:null, heFinish:null };
  while (state.elapsed < 600 && (he.finish === null || lin.finish === null)) {
    const hb = he.position, lb = lin.position;
    step(state, 0.08);
    if (he.order === 'wait') { waitSeen = true; heSpeedWhileWait.push(he.speed); }
    if (he.order === 'lead') leadSeen = true;
    linDraftMax = Math.max(linDraftMax, lin.draft);
    for (const [r, b, key] of [[he,hb,'heSummit'],[lin,lb,'linSummit']]) {
      const t = crossingTime(b, r.position-b, state.elapsed-.08, .08, SUMMIT);
      if (t !== null && out[key] === null) out[key] = t;
    }
    for (const [r, b, key] of [[he,hb,'heFinish'],[lin,lb,'linFinish']]) {
      const t = crossingTime(b, r.position-b, state.elapsed-.08, .08, FINISH);
      if (t !== null && out[key] === null) out[key] = t;
    }
  }
  return { ...out, linDraftMax, waitSeen, leadSeen,
    waitSpeed: heSpeedWhileWait.length ? heSpeedWhileWait.reduce((a,b)=>a+b,0)/heSpeedWhileWait.length : null,
    teamFinish: Math.max(out.heFinish, out.linFinish) };
}

const configs = [
  { frontEnergy: 90, rearEnergy: 55, gap: 60 },
  { frontEnergy: 85, rearEnergy: 50, gap: 90 },
  { frontEnergy: 95, rearEnergy: 45, gap: 45 },
];
for (const cfg of configs) {
  const coop = runPair({ teamwork:true, ...cfg });
  const solo = runPair({ teamwork:false, ...cfg });
  console.log('=== cfg', JSON.stringify(cfg));
  console.log('  团队: 等候=', coop.waitSeen, '带骑=', coop.leadSeen, '后车尾流峰值=', coop.linDraftMax.toFixed(2),
    '等候均速=', coop.waitSpeed?.toFixed(2));
  console.log('  后车坡顶  团队=', coop.linSummit.toFixed(2), ' 个人=', solo.linSummit.toFixed(2),
    ' 提前=', (solo.linSummit-coop.linSummit).toFixed(2)+'s');
  console.log('  前车坡顶  团队=', coop.heSummit.toFixed(2), ' 个人=', solo.heSummit.toFixed(2));
  console.log('  队成绩(第二人终点) 团队=', coop.teamFinish.toFixed(2), ' 个人=', solo.teamFinish.toFixed(2),
    ' 提前=', (solo.teamFinish-coop.teamFinish).toFixed(2)+'s');
  console.log('  个人模式后车尾流峰值(应为0)=', solo.linDraftMax.toFixed(2));
}
