import { createState,completed } from './core/state.js';
import { step } from './core/step.js';
import { setPace } from './core/pace.js';
import { feed } from './core/feed.js';
import { logEvent } from './core/event-log.js';
import { raceReport } from './core/report.js';
import { setRoute, routeAt, nextSummit, insideLane } from './core/lane.js';
import { drawCourse } from './ui/course-view.js';
import { metrics } from './ui/metrics.js';
import { leaderboard } from './ui/leaderboard.js';
import { renderEvents } from './ui/events.js';
import { buttons } from './ui/buttons.js';
import { animate } from './ui/animation.js';
import { download } from './ui/download.js';
const elements=Object.fromEntries(['course','metrics','board','events','start','reset','speed','commands','feed','export','status','routes','route-hint'].map(id=>[id,document.getElementById(id)]));
let state=createState();
function render() {
  drawCourse(elements.course,state); metrics(elements.metrics,state);
  leaderboard(elements.board,state); renderEvents(elements.events,state.events); buttons(elements,state);
  routeHint();
  const status=completed(state) ? '全部车手已完赛。' : state.running ? '比赛进行中。' : state.elapsed ? '比赛已暂停。' : '车手在起点待命。';
  if (elements.status.textContent!==status) elements.status.textContent=status;
}
function routeHint() {
  const marker = state.player.finish === null ? nextSummit(state,state.player) : null;
  elements['route-hint'].textContent = !marker ? ''
    : insideLane(state,state.player) ? `${marker.name}：已在抢分窄道中，须从窄道终点通过。`
    : `${marker.name}：当前${routeAt(state.player,marker)==='lane'?'抢分窄道':'绕行'}（入口 ${marker.entry} m）。`;
}
elements.start.onclick=()=>{ if (!completed(state)) state.running=!state.running; render(); };
elements.reset.onclick=()=>{ state=createState(); render(); };
elements.commands.addEventListener('click',event=>{ if (event.target.dataset.pace) { setPace(state,event.target.dataset.pace); render(); } });
elements.routes.addEventListener('click',event=>{
  const route=event.target.dataset.route;
  if (!route) return;
  if (setRoute(state,state.player,route)) render();
});
elements.feed.onclick=()=>{ if (state.running && feed(state.player,state.course.feed)) logEvent(state,'你已补给。'); render(); };
elements.export.onclick=()=>{ if (completed(state)) download(raceReport(state)); };
render();
animate(delta=>step(state,delta),()=>{ if(state.running || elements.export.disabled && completed(state)) render(); },()=>Number(elements.speed.value));
