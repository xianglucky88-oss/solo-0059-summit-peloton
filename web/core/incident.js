import { gradeAt } from './grade.js';
import { planMotion } from './step-motion.js';
import { logEvent, raceMessage } from './event-log.js';

export const REPAIR_SECONDS = 12;
const ROLLING = .42;
const DRAG = .018;
const GRAVITY = 9.81;
const EPS = 1e-9;

export function armPuncture(state, rider, at) {
  const meters = Math.round(Number(at));
  if (state.elapsed > 0 || !Number.isFinite(meters)) return false;
  if (meters <= 0 || meters > state.course.length) return false;
  rider.punctureAt = meters;
  return true;
}

function nextGradeStart(course, position) {
  const segment = course.grades.find(([start]) => start > position);
  return segment ? segment[0] : Infinity;
}

export function coast(course, start, initialSpeed, delta) {
  let position = start, speed = initialSpeed, remaining = delta, moving = 0;
  while (remaining > EPS && speed > 0) {
    const boundary = nextGradeStart(course, position);
    let dt = remaining;
    if (isFinite(boundary)) {
      const toBoundary = (boundary - position) / speed;
      if (toBoundary > 0 && toBoundary < dt) dt = toBoundary;
    }
    const grade = gradeAt(course, position);
    const decel = ROLLING + DRAG * speed * speed + GRAVITY * grade;
    if (decel <= 0) {
      const next = speed - decel * dt;
      position += (speed + next) * .5 * dt;
      speed = next;
    } else {
      const dtStop = speed / decel;
      if (dtStop >= dt) {
        const next = speed - decel * dt;
        position += (speed + next) * .5 * dt;
        speed = next;
      } else {
        position += speed * .5 * dtStop;
        speed = 0;
        moving += dtStop;
        remaining -= dtStop;
        break;
      }
    }
    if (isFinite(boundary) && boundary - position <= 1e-7) position = boundary;
    moving += dt;
    remaining -= dt;
  }
  return { position, speed, moving };
}

function handleStop(rider, state, stopAt) {
  const incident = rider.incident;
  if (rider !== state.player && !incident.applied) {
    incident.applied = true;
    logEvent(state, raceMessage(rider, '已停稳，自动申请换车'), stopAt);
  } else if (incident.applied) {
    logEvent(state, raceMessage(rider, '已停稳，开始换车'), stopAt);
  } else {
    logEvent(state, raceMessage(rider, '已停稳，原地等待换车'), stopAt);
  }
  if (incident.applied) incident.repairUntil = stopAt + REPAIR_SECONDS;
}

function planIncident(rider, state, delta) {
  const incident = rider.incident;
  const now = state.elapsed;

  if (incident.repairUntil !== null) {
    if (now + delta >= incident.repairUntil) {
      const used = delta - (incident.repairUntil - now);
      logEvent(state, raceMessage(rider, '换车完成，继续比赛'), incident.repairUntil);
      const patch = planMotion(rider, state, used);
      patch.incident = null;
      patch.draft = 0;
      return patch;
    }
    return { speed:0, draft:0, position:rider.position };
  }

  if (rider.speed <= 0) {
    handleStop(rider, state, now);
    return { speed:0, draft:0, position:rider.position };
  }

  const glide = coast(state.course, rider.position, rider.speed, delta);
  const patch = { speed:glide.speed, draft:0, position:glide.position };
  if (glide.speed === 0 && glide.position < state.course.length) {
    handleStop(rider, state, now + glide.moving);
  }
  return patch;
}

export function planRider(rider, state, delta) {
  const armed = rider.punctureAt;
  if (armed !== null) {
    if (rider.position >= armed) {
      rider.punctureAt = null;
      rider.incident = { applied:false, repairUntil:null };
      logEvent(state, raceMessage(rider, `在 ${armed} m 处爆胎，失去动力滑行`), state.elapsed);
      const glide = coast(state.course, rider.position, rider.speed, delta);
      const patch = { speed:glide.speed, draft:0, position:glide.position };
      if (glide.speed === 0 && glide.position < state.course.length) {
        handleStop(rider, state, state.elapsed + glide.moving);
      }
      return patch;
    }
    const normal = planMotion(rider, state, delta);
    if (normal.position >= armed) {
      const distance = normal.position - rider.position;
      const punctureTime = state.elapsed + delta * (armed - rider.position) / distance;
      rider.punctureAt = null;
      rider.incident = { applied:false, repairUntil:null };
      logEvent(state, raceMessage(rider, `在 ${armed} m 处爆胎，失去动力滑行`), punctureTime);
      const glide = coast(state.course, armed, normal.speed, state.elapsed + delta - punctureTime);
      const patch = { speed:glide.speed, draft:0, position:glide.position };
      if (glide.speed === 0 && glide.position < state.course.length) {
        handleStop(rider, state, punctureTime + glide.moving);
      }
      return patch;
    }
    return normal;
  }
  if (rider.incident !== null) return planIncident(rider, state, delta);
  return planMotion(rider, state, delta);
}

export function requestRepair(state, rider) {
  if (rider.incident === null || rider.incident.applied || rider.dnf || rider.finish !== null) return false;
  rider.incident.applied = true;
  if (rider.speed <= 0) {
    rider.incident.repairUntil = state.elapsed + REPAIR_SECONDS;
    logEvent(state, raceMessage(rider, '已申请换车，开始计时'));
  } else {
    logEvent(state, raceMessage(rider, '已申请换车，停稳后开始计时'));
  }
  return true;
}

export function withdraw(state, rider) {
  if (rider.dnf || rider.finish !== null) return false;
  rider.dnf = true;
  rider.speed = 0;
  rider.incident = null;
  rider.punctureAt = null;
  logEvent(state, raceMessage(rider, '退赛'));
  return true;
}

export function incidentLabel(rider) {
  if (rider.dnf) return '退赛';
  if (rider.finish !== null) return '';
  const incident = rider.incident;
  if (!incident) return '';
  if (rider.speed > 0) return '爆胎滑行中';
  if (incident.repairUntil !== null) return '换车中';
  return incident.applied ? '等待换车' : '原地等待';
}
