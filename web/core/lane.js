import { crossingTime } from './crossing.js';
import { logEvent } from './event-log.js';

const eps = 1e-9;

export function createLanes(course) {
  return new Map(course.summits.map(marker => [marker.at, {
    entry: marker.entry, queue: [], inside: null, bypassCrossed: new Set(),
  }]));
}

export function laneAt(state, marker) {
  return state.lanes.get(marker.at);
}

export function routeAt(rider, marker) {
  return rider.routes?.[marker.at] ?? 'lane';
}

export function insideLane(state, rider) {
  for (const marker of state.course.summits) {
    if (laneAt(state, marker).inside === rider.id) return marker;
  }
  return null;
}

export function waitingLane(state, rider) {
  for (const marker of state.course.summits) {
    if (laneAt(state, marker).queue.some(entry => entry.id === rider.id)) return marker;
  }
  return null;
}

export function nextSummit(state, rider) {
  return insideLane(state, rider) ?? waitingLane(state, rider)
    ?? state.course.summits.find(marker => marker.at > rider.position) ?? null;
}

export function riderState(state, rider) {
  const inside = insideLane(state, rider);
  if (inside) return { kind:'lane', marker:inside, label:`${inside.name}窄道中` };
  const waiting = waitingLane(state, rider);
  if (waiting) {
    const place = laneAt(state, waiting).queue.findIndex(entry => entry.id === rider.id) + 1;
    return { kind:'waiting', marker:waiting, place, label:`${waiting.name}口子等待${place > 1 ? `·第${place}位` : ''}` };
  }
  for (const marker of state.course.summits) {
    if (routeAt(rider, marker) !== 'bypass') continue;
    if (rider.position < marker.entry - 140 || rider.position > marker.at + 150) continue;
    return { kind:'bypass', marker, label: rider.position < marker.at ? `${marker.name}绕行中` : `${marker.name}绕行回主路` };
  }
  return { kind:'', marker:null, label:'' };
}

export function setRoute(state, rider, route, marker = nextSummit(state, rider)) {
  if (!marker || rider.finish !== null || !['lane','bypass'].includes(route)) return false;
  const lane = laneAt(state, marker);
  if (routeAt(rider, marker) === route) return true;
  if (route === 'bypass' && lane.inside === rider.id) {
    if (rider === state.player) logEvent(state, `${rider.name}已进入${marker.name}抢分窄道，只能沿窄道跑出终点。`);
    return false;
  }
  if (route === 'lane' && rider.position >= marker.entry) {
    if (rider === state.player) logEvent(state, `${rider.name}已越过${marker.name}窄道入口，只能继续绕行。`);
    return false;
  }
  rider.routes = { ...rider.routes, [marker.at]: route };
  const index = lane.queue.findIndex(entry => entry.id === rider.id);
  if (route === 'bypass') {
    if (index >= 0) {
      lane.queue.splice(index, 1);
      logEvent(state, `${rider.name}改走${marker.name}绕行，让出口子等待位置。`);
    } else if (rider === state.player) {
      logEvent(state, `${rider.name}选择${marker.name}绕行，本趟不取该山口积分。`);
    }
  } else if (index < 0 && lane.inside !== rider.id && rider === state.player) {
    logEvent(state, `${rider.name}选择${marker.name}抢分窄道。`);
  }
  return true;
}

export function chooseRoute(state, rider) {
  if (rider === state.player || rider.finish !== null) return;
  const marker = state.course.summits.find(candidate => {
    const ahead = candidate.entry - rider.position;
    return ahead > 0 && ahead <= 150;
  });
  if (!marker || laneAt(state, marker).inside === rider.id) return;
  if (routeAt(rider, marker) === 'bypass') return;
  const crowded = laneAt(state, marker).queue.some(entry => entry.id !== rider.id);
  if (rider.energy < 34 || (crowded && rider.energy < 58)) setRoute(state, rider, 'bypass', marker);
}

function passCrossing(crossings, rider, marker, time) {
  if (rider.summitPassed.has(marker.at)) return;
  rider.summitPassed.add(marker.at);
  crossings.push({ rider, marker, time });
}

function holdAtEntry(motion, rider, entry) {
  motion.to = Math.max(rider.position, Math.min(motion.to, entry));
  motion.speed = 0;
}

export function resolveLane(state, marker, motions, start, delta) {
  const lane = laneAt(state, marker);
  const end = start + delta;
  const byId = id => state.riders.find(rider => rider.id === id);
  const crossings = [];
  const handled = new Set();
  const wasQueued = new Set(lane.queue.map(entry => entry.id));
  let free = start;

  if (lane.inside !== null) {
    const rider = byId(lane.inside);
    const motion = rider && motions.get(rider);
    if (!rider || rider.finish !== null || !motion || routeAt(rider, marker) !== 'lane') {
      lane.inside = null;
    } else {
      handled.add(rider.id);
      const time = rider.position >= marker.at ? start
        : crossingTime(rider.position, motion.to - rider.position, start, delta, marker.at);
      if (time === null) {
        free = Infinity;
      } else {
        passCrossing(crossings, rider, marker, time);
        lane.inside = null;
        free = time;
        logEvent(state, `${rider.name}通过${marker.name}抢分窄道终点。`, time);
      }
    }
  }

  const candidates = [];
  for (const entry of lane.queue) {
    const rider = byId(entry.id);
    if (!rider || rider.finish !== null || routeAt(rider, marker) !== 'lane') continue;
    if (rider.position > marker.entry + eps) continue;
    candidates.push({ rider, at:start, since:entry.since ?? start });
  }
  const queuedIds = new Set(lane.queue.map(entry => entry.id));
  for (const [rider, motion] of motions) {
    if (handled.has(rider.id) || queuedIds.has(rider.id) || rider.finish !== null) continue;
    if (routeAt(rider, marker) !== 'lane' || rider.position >= marker.at) continue;
    if (rider.position >= marker.entry - eps && rider.position <= marker.entry + eps) {
      candidates.push({ rider, at:start, since:start });
    } else if (rider.position < marker.entry && motion.speed > 0) {
      const reach = start + (marker.entry - rider.position) / motion.speed;
      if (reach <= end + eps) candidates.push({ rider, at:reach, since:reach });
    }
  }
  candidates.sort((left, right) => left.at - right.at || left.since - right.since || left.rider.order - right.rider.order);

  const waiting = [];
  for (const candidate of candidates) {
    const { rider } = candidate;
    if (rider.finish !== null || routeAt(rider, marker) !== 'lane') continue;
    const motion = motions.get(rider);
    if (!motion) continue;
    if (candidate.at > end + eps) continue;
    const enter = Math.max(candidate.at, free);
    if (enter > end + eps || motion.speed <= 0) {
      holdAtEntry(motion, rider, marker.entry);
      waiting.push({ id:rider.id, since:candidate.since });
      continue;
    }
    const travel = motion.speed * (end - enter);
    motion.to = marker.entry + travel;
    motion.entered = enter;
    logEvent(state, `${rider.name}进入${marker.name}抢分窄道。`, enter);
    if (marker.entry + travel >= marker.at - eps) {
      const time = crossingTime(marker.entry, travel, enter, end - enter, marker.at);
      passCrossing(crossings, rider, marker, time ?? end);
      lane.inside = null;
      free = time ?? end;
      motion.cleared = free;
      logEvent(state, `${rider.name}通过${marker.name}抢分窄道终点。`, free);
    } else {
      lane.inside = rider.id;
      free = Infinity;
    }
  }

  lane.queue = waiting;
  for (const entry of waiting) {
    const rider = byId(entry.id);
    if (!wasQueued.has(rider.id)) logEvent(state, `${rider.name}在${marker.name}口子排队等待。`, entry.since);
  }

  for (const [rider, motion] of motions) {
    if (rider.finish !== null || routeAt(rider, marker) !== 'bypass') continue;
    if (lane.bypassCrossed.has(rider.id) || rider.position >= marker.at) continue;
    const alreadyPast = rider.position >= marker.entry;
    if (alreadyPast || motion.to >= marker.entry) {
      const time = alreadyPast ? start
        : crossingTime(rider.position, motion.to - rider.position, start, delta, marker.entry);
      if (time !== null) {
        lane.bypassCrossed.add(rider.id);
        logEvent(state, `${rider.name}在${marker.name}绕行回主路，本趟不取该山口积分。`, time);
      }
    }
  }
  return crossings;
}
