import { createState, completed } from './core/state.js';
import { step } from './core/step.js';
import { setPace } from './core/pace.js';
import { feed } from './core/feed.js';
import { logEvent } from './core/event-log.js';
import { raceReport } from './core/report.js';
import { drawCourse } from './ui/course-view.js';
import { localView, FULL_VIEW } from './ui/layout.js';
import { metrics } from './ui/metrics.js';
import { leaderboard } from './ui/leaderboard.js';
import { renderEvents } from './ui/events.js';
import { buttons } from './ui/buttons.js';
import { animate } from './ui/animation.js';
import { download } from './ui/download.js';

const elements = Object.fromEntries(['course','metrics','board','events','start','reset','speed','view','band','commands','feed','export','status'].map(id => [id, document.getElementById(id)]));

let state = createState();
let viewMode = 'full';

function currentScope() {
  return viewMode === 'local' ? localView(state.course, state.player) : FULL_VIEW;
}

function render() {
  drawCourse(elements.course, state, currentScope(), { showBand: elements.band.checked });
  metrics(elements.metrics, state);
  leaderboard(elements.board, state);
  renderEvents(elements.events, state.events);
  buttons(elements, state);
  const status = completed(state) ? '全部车手已完赛。' : state.running ? '比赛进行中。' : state.elapsed ? '比赛已暂停。' : '车手在起点待命。';
  if (elements.status.textContent !== status) elements.status.textContent = status;
}

elements.start.onclick = () => { if (!completed(state)) state.running = !state.running; render(); };

elements.reset.onclick = () => {
  state = createState();
  viewMode = 'full';
  elements.view.value = 'full';
  render();
};

elements.commands.addEventListener('click', event => {
  if (event.target.dataset.pace) { setPace(state, event.target.dataset.pace); render(); }
});

elements.feed.onclick = () => {
  if (state.running && feed(state.player, state.course.feed)) logEvent(state, '你已补给。');
  render();
};

elements.export.onclick = () => { if (completed(state)) download(raceReport(state)); };

elements.view.onchange = () => { viewMode = elements.view.value === 'local' ? 'local' : 'full'; render(); };

elements.band.onchange = () => render();

render();
animate(delta => step(state, delta), () => render(), () => Number(elements.speed.value));
