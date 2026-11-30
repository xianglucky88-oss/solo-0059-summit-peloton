import { createState,completed } from './core/state.js';
import { step } from './core/step.js';
import { setPace } from './core/pace.js';
import { feed } from './core/feed.js';
import { logEvent } from './core/event-log.js';
import { raceReport } from './core/report.js';
import { startNeutral, releaseNeutral, neutralStatus, refreshNeutralLimits } from './core/neutral.js';
import { drawCourse } from './ui/course-view.js';
import { metrics } from './ui/metrics.js';
import { leaderboard } from './ui/leaderboard.js';
import { renderEvents } from './ui/events.js';
import { buttons } from './ui/buttons.js';
import { animate } from './ui/animation.js';
import { download } from './ui/download.js';
const elements=Object.fromEntries(['course','metrics','board','events','start','reset','speed','commands','feed','export','status','neutral','release','limit','gapMin','gapMax'].map(id=>[id,document.getElementById(id)]));
function readReferee() {
  const limit=Number(elements.limit.value), gapMin=Number(elements.gapMin.value), gapMax=Number(elements.gapMax.value);
  if (Number.isFinite(limit)) state.referee.limit=Math.max(.5,limit/3.6);
  if (Number.isFinite(gapMin)) state.referee.gapMin=Math.max(0,gapMin);
  if (Number.isFinite(gapMax)) state.referee.gapMax=Math.max(state.referee.gapMin,gapMax);
  refreshNeutralLimits(state);
}
function render() {
  drawCourse(elements.course,state); metrics(elements.metrics,state);
  leaderboard(elements.board,state); renderEvents(elements.events,state.events); buttons(elements,state);
  const status=completed(state) ? '全部车手已完赛。' : neutralStatus(state) ?? (state.running ? '比赛进行中。' : state.elapsed ? '比赛已暂停。' : '车手在起点待命。');
  if (elements.status.textContent!==status) elements.status.textContent=status;
}
elements.start.onclick=()=>{ if (!completed(state)) state.running=!state.running; render(); };
elements.reset.onclick=()=>{ state=createState(); elements.limit.value=Math.round(state.referee.limit*3.6); elements.gapMin.value=state.referee.gapMin; elements.gapMax.value=state.referee.gapMax; render(); };
elements.commands.addEventListener('click',event=>{ if (event.target.dataset.pace) { setPace(state,event.target.dataset.pace); render(); } });
elements.feed.onclick=()=>{ if (state.running && feed(state.player,state.course.feed)) logEvent(state,'你已补给。'); render(); };
elements.neutral.onclick=()=>{ readReferee(); startNeutral(state); render(); };
for (const input of [elements.limit,elements.gapMin,elements.gapMax]) input.addEventListener('input',()=>{ readReferee(); render(); });
elements.release.onclick=()=>{ releaseNeutral(state); render(); };
elements.export.onclick=()=>{ if (completed(state)) download(raceReport(state)); };
render();
animate(delta=>step(state,delta),()=>{ if(state.running || elements.export.disabled && completed(state)) render(); },()=>Number(elements.speed.value));
