import { createState,completed } from './core/state.js';
import { step } from './core/step.js';
import { setPace } from './core/pace.js';
import { feed } from './core/feed.js';
import { logEvent } from './core/event-log.js';
import { raceReport } from './core/report.js';
import { drawCourse } from './ui/course-view.js';
import { metrics } from './ui/metrics.js';
import { leaderboard } from './ui/leaderboard.js';
import { renderEvents } from './ui/events.js';
import { cornerPanel } from './ui/corner-panel.js';
import { buttons } from './ui/buttons.js';
import { animate } from './ui/animation.js';
import { download } from './ui/download.js';
const elements=Object.fromEntries(['course','metrics','board','events','corners','start','reset','speed','commands','feed','export','status','surface','riding'].map(id=>[id,document.getElementById(id)]));
let state=createState(elements.surface.value);
function render() {
  drawCourse(elements.course,state); metrics(elements.metrics,state);
  leaderboard(elements.board,state); renderEvents(elements.events,state); cornerPanel(elements.corners,state);
  buttons(elements,state);
  const status=completed(state) ? '全部车手已完赛。' : state.running ? '比赛进行中。' : state.elapsed ? '比赛已暂停。' : '车手在起点待命。';
  if (elements.status.textContent!==status) elements.status.textContent=status;
}
elements.start.onclick=()=>{ if (!completed(state)) state.running=!state.running; render(); };
elements.reset.onclick=()=>{ clearHolds(); state=createState(elements.surface.value); render(); };
elements.surface.onchange=()=>{ clearHolds(); state=createState(elements.surface.value); render(); };
elements.commands.addEventListener('click',event=>{ if (event.target.dataset.pace) { setPace(state,event.target.dataset.pace); render(); } });
elements.feed.onclick=()=>{ if (state.running && feed(state.player,state.course.feed)) logEvent(state,'你已补给。'); render(); };
elements.export.onclick=()=>{ if (completed(state)) download(raceReport(state)); };
// 收力/刹车：按住生效，松开后回到原来选的配速档
for (const button of elements.riding.querySelectorAll('[data-hold]')) {
  const field=button.dataset.hold;
  const engage=event=>{ event.preventDefault(); if (!button.disabled) { state.player[field]=true; render(); } };
  const release=event=>{ event.preventDefault(); if (state.player[field]) { state.player[field]=false; render(); } };
  button.addEventListener('pointerdown',engage);
  button.addEventListener('pointerup',release);
  button.addEventListener('pointerleave',release);
  button.addEventListener('pointercancel',release);
}
const heldKeys=new Set();
function clearHolds() {
  heldKeys.clear();
  state.player.coasting=false; state.player.braking=false;
}
addEventListener('keydown',event=>{
  const key=event.key.toLowerCase();
  if ((key==='c'||key==='b') && !heldKeys.has(key) && state.player.finish===null && !state.player.off.status) {
    heldKeys.add(key);
    state.player[key==='c' ? 'coasting' : 'braking']=true; render();
  }
});
addEventListener('keyup',event=>{
  const key=event.key.toLowerCase();
  if (key==='c'||key==='b') {
    heldKeys.delete(key);
    state.player[key==='c' ? 'coasting' : 'braking']=false; render();
  }
});
// 冲出骑行线期间输入被忽略，回线后回到原配速档，不残留按住状态
addEventListener('blur',clearHolds);
render();
animate(delta=>{
  const wasOff = state.player.off.status;
  step(state,delta);
  if (!wasOff && state.player.off.status) clearHolds();
},()=>{ if(state.running || elements.export.disabled && completed(state)) render(); },()=>Number(elements.speed.value));
