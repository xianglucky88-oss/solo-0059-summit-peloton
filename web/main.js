import { createState, completed } from './core/state.js';
import { step } from './core/step.js';
import { setPace } from './core/pace.js';
import { feed } from './core/feed.js';
import { logEvent } from './core/event-log.js';
import { raceReport } from './core/report.js';
import { drawCourse } from './ui/course-view.js';
import { metrics } from './ui/metrics.js';
import { leaderboard } from './ui/leaderboard.js';
import { renderEvents } from './ui/events.js';
import { raceFeed } from './ui/race-feed.js';
import { buttons } from './ui/buttons.js';
import { animate } from './ui/animation.js';
import { download } from './ui/download.js';
import { createCueSink } from './cue-sink.js';

export function wire(elements, { sink = createCueSink() } = {}) {
  let state = createState();

  function render() {
    drawCourse(elements.course,state); metrics(elements.metrics,state);
    leaderboard(elements.board,state); renderEvents(elements.events,state.events);
    raceFeed(elements.raceFeed,state.raceLog); buttons(elements,state);
    const status=completed(state) ? '全部车手已完赛。' : state.running ? '比赛进行中。' : state.elapsed ? '比赛已暂停。' : '车手在起点待命。';
    if (elements.status.textContent!==status) elements.status.textContent=status;
  }

  function syncAudio() {
    sink.running(state.running);
    sink.sound.setWheel(state.player.speed);
  }

  elements.start.onclick=()=>{
    if (completed(state)) return;
    state.running=!state.running;
    if (state.running) sink.sound.prime();
    syncAudio(); render();
  };
  elements.reset.onclick=()=>{
    state=createState(); sink.reset(state.raceLog); syncAudio(); render();
  };
  elements.mute.onclick=()=>{
    sink.mute(!sink.sound.muted);
    elements.mute.setAttribute('aria-pressed',String(sink.sound.muted));
    elements.mute.textContent=sink.sound.muted ? '开启声音' : '关闭声音';
    syncAudio(); render();
  };
  elements.commands.addEventListener('click',event=>{ if (event.target.dataset.pace) { setPace(state,event.target.dataset.pace); render(); } });
  elements.feedButton.onclick=()=>{ if (state.running && feed(state.player,state.course.feed)) logEvent(state,'你已补给。'); render(); };
  elements.export.onclick=()=>{ if (completed(state)) download(raceReport(state)); };

  render();
  animate(
    delta=>{
      const advanced=step(state,delta);
      if (advanced) sink.advance(state.raceLog);
      return advanced;
    },
    ()=>{ syncAudio(); sink.flush(); render(); },
    ()=>Number(elements.speed.value),
  );

  return { get state() { return state; }, render };
}
