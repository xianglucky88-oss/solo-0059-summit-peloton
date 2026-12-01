import { createState,completed } from './core/state.js';
import { step } from './core/step.js';
import { setPace } from './core/pace.js';
import { feed } from './core/feed.js';
import { logEvent } from './core/event-log.js';
import { raceReport } from './core/report.js';
import { course } from './core/course.js';
import { maxTransitionLength } from './core/profile.js';
import { drawCourse } from './ui/course-view.js';
import { metrics } from './ui/metrics.js';
import { leaderboard } from './ui/leaderboard.js';
import { renderEvents } from './ui/events.js';
import { buttons } from './ui/buttons.js';
import { animate } from './ui/animation.js';
import { download } from './ui/download.js';
const ids=['course','metrics','board','events','start','reset','speed','transition','transitionNote','commands','feed','export','status'];
const elements=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
const limit=maxTransitionLength(course);
elements.transition.max=String(limit);
function requestedTransition() { return Math.max(0, Number(elements.transition.value) || 0); }
let state=createState(requestedTransition());
function render() {
  drawCourse(elements.course,state); metrics(elements.metrics,state);
  leaderboard(elements.board,state); renderEvents(elements.events,state.events); buttons(elements,state);
  const requested=requestedTransition(), applied=state.course.transitionLength;
  const note=applied<requested ? `已限为 ${applied} 米（上限 ${limit} 米）` : `每段 ${applied} 米`;
  if (elements.transitionNote.textContent!==note) elements.transitionNote.textContent=note;
  const status=completed(state) ? '全部车手已完赛。' : state.running ? '比赛进行中。' : state.elapsed ? '比赛已暂停。' : '车手在起点待命。';
  if (elements.status.textContent!==status) elements.status.textContent=status;
}
elements.start.onclick=()=>{ if (!completed(state)) state.running=!state.running; render(); };
elements.reset.onclick=()=>{ state=createState(requestedTransition()); render(); };
elements.transition.onchange=()=>{ if (!state.elapsed) { state=createState(requestedTransition()); render(); } };
elements.commands.addEventListener('click',event=>{ if (event.target.dataset.pace) { setPace(state,event.target.dataset.pace); render(); } });
elements.feed.onclick=()=>{ if (state.running && feed(state.player,state.course.feed)) logEvent(state,'你已补给。'); render(); };
elements.export.onclick=()=>{ if (completed(state)) download(raceReport(state)); };
render();
animate(delta=>step(state,delta),()=>render(),()=>Number(elements.speed.value));
