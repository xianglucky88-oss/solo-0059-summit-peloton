import { createState, completed } from './core/state.js';
import { step } from './core/step.js';
import { setPace, startReceiver, requestHandoff } from './core/pace.js';
import { feed } from './core/feed.js';
import { logEvent } from './core/event-log.js';
import { raceReport } from './core/report.js';
import { drawCourse } from './ui/course-view.js';
import { metrics } from './ui/metrics.js';
import { leaderboard } from './ui/leaderboard.js';
import { renderEvents } from './ui/events.js';
import { buttons } from './ui/buttons.js';
import { animate } from './ui/animation.js';
import { download } from './ui/download.js';
const elements = Object.fromEntries([
  'course','metrics','board','events','start','reset','speed','commands','feed','export','status',
  'selectrider','startride','requesthandoff',
].map(id => [id, document.getElementById(id)]));
let state = createState();
function render() {
  drawCourse(elements.course, state);
  metrics(elements.metrics, state);
  leaderboard(elements.board, state);
  renderEvents(elements.events, state.events);
  buttons(elements, state);
  const status = completed(state)
    ? '比赛结束。'
    : state.running ? '比赛进行中。' : state.elapsed ? '比赛已暂停。' : '车手在起点待命。';
  if (elements.status.textContent !== status) elements.status.textContent = status;
}
elements.start.onclick = () => { if (!completed(state)) state.running = !state.running; render(); };
elements.reset.onclick = () => { state = createState(); render(); };
elements.commands.addEventListener('click', event => {
  if (event.target.dataset.pace) { setPace(state, event.target.dataset.pace); render(); }
});
elements.selectrider.addEventListener('click', event => {
  const id = event.target.dataset.select;
  if (id) { state.selectedId = id; render(); }
});
elements.feed.onclick = () => {
  const rider = state.riders.find(r => r.id === state.selectedId);
  if (state.running && rider && feed(rider, state.course.feed)) logEvent(state, `${rider.name} 已补给。`);
  render();
};
elements.startride.onclick = () => {
  const rider = state.playerTeam.receiver;
  if (startReceiver(state)) logEvent(state, `${rider.name} 开始预骑。`);
  render();
};
elements.requesthandoff.onclick = () => {
  if (requestHandoff(state)) logEvent(state, '我方已提前请求交棒。');
  render();
};
elements.export.onclick = () => { if (completed(state)) download(raceReport(state)); };
render();
animate(delta => step(state, delta), () => { if (state.running) render(); }, () => Number(elements.speed.value));
