import { crossingTime } from './crossing.js';
import { awardSummit } from './sprint.js';
import { classifyFinish } from './finish.js';
import { overtakeMoments } from './overtake.js';

/**
 * Turns one physics step into an ordered race log. Every entry carries the race
 * time it happened at (not the time it was observed at), so a single refresh can
 * hold several entries whose order is still the real one. The log is what the
 * audio cues and the on-screen race feed read, so both agree after muting.
 */
export function stepRace(state, plans, delta) {
  const moments = overtakeMoments(state, plans, delta);
  const summits = [], finishers = [];
  for (const { rider, before, next } of plans) {
    const crossing = at => crossingTime(before, next.position - before, state.elapsed, delta, at);
    for (const marker of state.course.summits) {
      const time = crossing(marker.at);
      if (time !== null) summits.push({ rider, marker, time });
    }
    const time = crossing(state.course.length);
    if (time !== null) finishers.push({ rider, time });
  }
  const timeline = [
    ...moments.map(moment => ({ time:moment.time, entry:() => overtakeEntry(state, moment) })),
    ...summits.map(summit => ({ time:summit.time, entry:() => summitEntry(state, summit) })),
    ...finishers.map(finisher => ({ time:finisher.time, entry:() => finishEntry(state, finisher) })),
  ].sort((a, b) => a.time - b.time);
  for (const item of timeline) {
    const entry = item.entry();
    if (entry) state.raceLog.push(entry);
  }
}

function overtakeEntry(state, { other, time, passed }) {
  return passed
    ? { type:'pass', cue:'pass', other, time, message:`你超过了${other.name}。` }
    : { type:'passed', cue:'passed', other, time, message:`你被${other.name}超过。` };
}

function summitEntry(state, { rider, marker, time }) {
  const points = awardSummit(state, rider, marker, time);
  if (!points) return null;
  return { type:'summit', cue:rider === state.player ? 'summit' : null, rider, points, marker, time,
    message:`${rider.name} · ${marker.name} +${points} 分` };
}

function finishEntry(state, { rider, time }) {
  classifyFinish(state, { rider, time });
  return { type:'finish', rider, time, message:`${rider.name} · 已越线` };
}
