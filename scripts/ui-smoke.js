// 轻量 DOM 冒烟：不依赖浏览器，验证 UI 模块在真实状态上能跑通渲染与按钮逻辑
import { createState } from '../web/core/state.js';
import { step } from '../web/core/step.js';
import { setPace } from '../web/core/pace.js';
import { requestPickup } from '../web/core/teamwork.js';
import { leaderboard } from '../web/ui/leaderboard.js';
import { metrics } from '../web/ui/metrics.js';
import { buttons } from '../web/ui/buttons.js';
import { raceReport } from '../web/core/report.js';

function makeEl(id) {
  return {
    id, children: [], disabled: false, textContent: '', className: '',
    dataset: {}, attributes: {},
    replaceChildren(...kids) { this.children = kids; },
    append(...kids) { this.children.push(...kids); },
    get firstChildClass() { return this.children.map(c => c.className); },
    querySelectorAll() { return this._paceButtons ?? (this._paceButtons = [
      { dataset: { pace: 'save' }, disabled: false, setAttribute() {} },
      { dataset: { pace: 'race' }, disabled: false, setAttribute() {} },
      { dataset: { pace: 'attack' }, disabled: false, setAttribute() {} },
    ]); },
    setAttribute(k, v) { this.attributes[k] = v; },
    getContext() {
      return new Proxy({}, { get: (t, p) => {
        if (p === 'canvas') return { width: 820, height: 410 };
        return typeof p === 'string' ? () => {} : undefined;
      } });
    },
  };
}
const ids = ['course','metrics','board','events','start','reset','speed','commands','feed','pickup','export','status'];
const el = Object.fromEntries(ids.map(id => [id, makeEl(id)]));
el.speed.value = '3';
globalThis.document = { createElement: tag => makeEl(tag), getElementById: id => el[id] };

import { drawCourse } from '../web/ui/course-view.js';
import { renderEvents } from '../web/ui/events.js';

let state = createState();
function renderAll() {
  drawCourse(el.course, state);
  metrics(el.metrics, state);
  leaderboard(el.board, state);
  renderEvents(el.events, state.events);
  buttons(el, state);
}
renderAll();
state.running = true; setPace(state, 'race');
requestPickup(state);
for (let i = 0; i < 1500 && state.running; i++) step(state, 0.08);
renderAll();
console.log('中途渲染 OK；board 行数=', el.board.children.length, 'metrics 行数=', el.metrics.children.length);
console.log('接应按钮文案=', el.pickup.textContent, 'disabled=', el.pickup.disabled);
for (let i = 0; i < 8000 && state.running; i++) step(state, 0.08);
renderAll();
const report = raceReport(state);
console.log('完赛后 board 行数=', el.board.children.length, 'events=', el.events.children.length);
console.log('下载按钮 disabled(应为 false)=', el.export.disabled);
console.log('报告个人成绩条数=', report.finish.length, '队成绩=', JSON.stringify(report.teams.map(t => [t.id, +t.teamSeconds.toFixed(1)])));
const heads = el.board.children.filter(c => String(c.className || '').includes('team-head')).map(c => c.textContent);
console.log('车队分组标题=', JSON.stringify(heads, null, 0));
console.log('SMOKE OK');
