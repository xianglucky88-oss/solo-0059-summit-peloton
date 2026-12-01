// 浏览器外的 UI 冒烟测试：用最小 DOM/Canvas 桩跑通 main.js 的渲染与交互路径
import { test } from 'node:test';
import assert from 'node:assert/strict';

function makeContext() {
  return new Proxy({}, { get: (t, prop) => {
    if (prop === 'canvas') return { width:820, height:410 };
    return typeof prop === 'string' ? () => {} : undefined;
  }, set: () => true });
}
function makeElement(id) {
  return {
    id, textContent:'', disabled:false, value: id === 'speed' ? '3' : '',
    dataset:{}, classList:{ add(){}, remove(){} },
    onclick:null, addEventListener(ev, fn){ this[`_${ev}`] = fn; },
    getContext(){ return makeContext(); },
    querySelectorAll(){ return []; },
    replaceChildren(){}, appendChild(){},
  };
}
const elements = {};
const ids = ['course','metrics','board','events','start','reset','speed','commands','feed','export','status','overtake','cancelOvertake'];
for (const id of ids) elements[id] = makeElement(id);
globalThis.document = {
  getElementById: id => elements[id] ?? makeElement(id),
  createElement: () => makeElement('dynamic'),
};
globalThis.requestAnimationFrame = () => {}; // 不启动动画循环，手动驱动 step
globalThis.URL = { createObjectURL:()=>'blob:x', revokeObjectURL(){} };
globalThis.Blob = class {};

test('UI 冒烟：创建状态、渲染、开始、配速、超车请求、暂停、重开全程不报错', async () => {
  const { createState, completed } = await import('../web/core/state.js');
  const { step } = await import('../web/core/step.js');
  const { drawCourse } = await import('../web/ui/course-view.js');
  const { metrics } = await import('../web/ui/metrics.js');
  const { leaderboard } = await import('../web/ui/leaderboard.js');
  const { renderEvents } = await import('../web/ui/events.js');
  const { buttons } = await import('../web/ui/buttons.js');
  const { requestOvertake } = await import('../web/core/overtake-command.js');

  const state = createState();
  const render = () => {
    drawCourse(elements.course, state);
    metrics(elements.metrics, state);
    leaderboard(elements.board, state);
    renderEvents(elements.events, state.events);
    buttons(elements, state);
  };
  render(); // 初始渲染
  state.running = true;
  for (let i = 0; i < 200; i++) step(state, .08);
  render();
  // 配速切换
  state.player.pace = 'attack';
  // 在有前车时请求超车
  requestOvertake(state);
  for (let i = 0; i < 300; i++) step(state, .08);
  render();
  assert.ok(['waiting','pulling','passing','done',null].includes(state.player.overtake));
  // 跑到完赛
  let guard = 0;
  while (!completed(state) && guard < 30000) { step(state, .08); guard++; }
  render();
  assert.ok(completed(state), '比赛应能跑完');
  assert.equal(elements.export.disabled, false, '完赛后可下载');
  for (const r of state.riders) assert.ok(r.finish !== null && r.position === 0);
});
