import { createState,completed } from './core/state.js';
import { step } from './core/step.js';
import { setPace } from './core/pace.js';
import { feed } from './core/feed.js';
import { logEvent } from './core/event-log.js';
import { raceReport } from './core/report.js';
import { steer } from './core/formation.js';
import { drawCourse } from './ui/course-view.js';
import { metrics } from './ui/metrics.js';
import { leaderboard } from './ui/leaderboard.js';
import { renderEvents } from './ui/events.js';
import { buttons } from './ui/buttons.js';
import { animate } from './ui/animation.js';
import { download } from './ui/download.js';
const ids=['course','metrics','board','events','start','reset','speed','commands','feed','export','status','left','right','center'];
const elements=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
let state=createState();
function render() {
  drawCourse(elements.course,state); metrics(elements.metrics,state);
  leaderboard(elements.board,state); renderEvents(elements.events,state.events); buttons(elements,state);
  const status=completed(state) ? '全部车手已完赛。' : state.running ? '比赛进行中。' : state.elapsed ? '比赛已暂停。' : '车手在起点待命。';
  if (elements.status.textContent!==status) elements.status.textContent=status;
}
elements.start.onclick=()=>{ if (!completed(state)) state.running=!state.running; render(); };
elements.reset.onclick=()=>{ state=createState(); render(); };
elements.commands.addEventListener('click',event=>{ if (event.target.dataset.pace) { setPace(state,event.target.dataset.pace); render(); } });
elements.feed.onclick=()=>{ if (state.running && feed(state.player,state.course.feed)) logEvent(state,'你已补给。'); render(); };
const lateral=(direction)=>{ if (steer(state.player,direction)) render(); };
elements.left.onclick=()=>lateral(-1);
elements.right.onclick=()=>lateral(1);
elements.center.onclick=()=>lateral(0);
document.addEventListener('keydown',event=>{
  if (event.target.matches('button,select,input')) return;
  if (event.key==='ArrowLeft'||event.key==='a') { lateral(-1); event.preventDefault(); }
  if (event.key==='ArrowRight'||event.key==='d') { lateral(1); event.preventDefault(); }
  if (event.key==='c') { lateral(0); event.preventDefault(); }
});
elements.export.onclick=()=>{ if (completed(state)) download(raceReport(state)); };
render();
animate(delta=>step(state,delta),()=>{ if(state.running || elements.export.disabled && completed(state)) render(); },()=>Number(elements.speed.value));
