import { createState } from './core/state.js';
import { step } from './core/step.js';
import { setPace } from './core/pace.js';
import { feed } from './core/feed.js';
import { logEvent } from './core/event-log.js';
import { raceReport } from './core/report.js';
import { confirmStage2, beginStage2, pendingStage2, validInterval } from './core/stage.js';
import { saveState, loadState, clearState } from './core/persist.js';
import { drawCourse } from './ui/course-view.js';
import { metrics } from './ui/metrics.js';
import { leaderboard } from './ui/leaderboard.js';
import { renderEvents } from './ui/events.js';
import { buttons } from './ui/buttons.js';
import { stagePanel } from './ui/stage-panel.js';
import { animate } from './ui/animation.js';
import { download } from './ui/download.js';

const ids = ['course','metrics','board','events','start','reset','speed','commands','feed','export','status',
  'setup','interval','advance','back','confirm','next','panelTitle','panelNote','panelList'];
const elements = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
let state = loadState() ?? createState();

function persist() { saveState(state); }

function statusText() {
  if (state.phase === 'stage1-results') return '第一站已结束，可进入第二站准备。';
  if (state.phase === 'prep') return '正在安排第二站发车，确认后保留。';
  if (state.phase === 'stage2-ready') return '发车安排已确认，可开始第二站。';
  if (state.phase === 'finished') return '两站均已结束，可下载总成绩。';
  if (state.phase === 'stage2' && state.player.inField === false) {
    return state.running ? '你未入围第二站，正在观赛。' : '观赛已暂停。';
  }
  if (state.running) return '比赛进行中。';
  if (state.elapsed) return '比赛已暂停。';
  return '车手在起点待命。';
}

function render() {
  drawCourse(elements.course, state);
  metrics(elements.metrics, state);
  leaderboard(elements.board, state);
  stagePanel(elements, state);
  renderEvents(elements.events, state.events);
  buttons(elements, state);
  const status = statusText();
  if (elements.status.textContent !== status) elements.status.textContent = status;
}

function advanceToPrep() {
  if (state.phase !== 'stage1-results') return;
  state.phase = 'prep';
  for (const rider of state.riders) rider.inField = state.qualifiers.includes(rider.id);
  persist(); render();
}

function backToResults() {
  if (state.phase !== 'prep' && state.phase !== 'stage2-ready') return;
  state.phase = 'stage1-results';
  persist(); render();
}

function confirmArrangement() {
  if (state.phase !== 'prep' && state.phase !== 'stage2-ready') return;
  const value = Number(elements.interval.value);
  if (!validInterval(value)) { logEvent(state, '发车间隔须为 1–600 的整数秒。'); render(); return; }
  confirmStage2(state, value);
  persist(); render();
}

function startStage2() {
  const pending = pendingStage2(state);
  if (!pending.confirmed) return;
  if (!beginStage2(state)) return;
  persist(); render();
}

elements.start.onclick = () => {
  if (state.phase !== 'stage1' && state.phase !== 'stage2') return;
  state.running = !state.running;
  persist(); render();
};
elements.reset.onclick = () => { clearState(); state = createState(); render(); };
elements.commands.addEventListener('click', event => {
  if (event.target.dataset.pace) { setPace(state, event.target.dataset.pace); persist(); render(); }
});
elements.feed.onclick = () => {
  if (!state.running) return;
  const eligible = state.player.inField !== false && state.player.started;
  if (eligible && feed(state.player, state.course.feed)) logEvent(state, '你已补给。');
  persist(); render();
};
elements.export.onclick = () => { if (state.phase === 'finished') download(raceReport(state)); };
elements.advance.onclick = advanceToPrep;
elements.back.onclick = backToResults;
elements.confirm.onclick = confirmArrangement;
elements.next.onclick = startStage2;
elements.interval.oninput = () => {
  if (state.phase !== 'prep' && state.phase !== 'stage2-ready') return;
  state.stage2Setup = null;
  const value = Number(elements.interval.value);
  state.prepInterval = validInterval(value) ? value : (state.prepInterval ?? 12);
  if (state.phase === 'stage2-ready') state.phase = 'prep';
  persist(); render();
};

window.addEventListener('pagehide', persist);
window.addEventListener('beforeunload', persist);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });

render();
animate(delta => step(state, delta), render, () => Number(elements.speed.value));
setInterval(persist, 2000);
