import { elevationAt } from './elevation.js';

export const SIGHT_RANGE = 120;
export const EYE_HEIGHT = 1.5;

// 两点离地 1.5 米的视线是否被赛道地面碰到。
// 地面由分段直线构成，只需检查落在两点之间的坡度转折点。
export function lineOfSightBlocked(course, posA, posB) {
  const lo = Math.min(posA, posB), hi = Math.max(posA, posB);
  const elevLo = elevationAt(course, lo) + EYE_HEIGHT;
  const elevHi = elevationAt(course, hi) + EYE_HEIGHT;
  const span = hi - lo;
  const lineAt = position => elevLo + (elevHi - elevLo) * ((position - lo) / span);
  for (const [at] of course.grades) {
    if (at <= lo || at >= hi) continue;
    if (elevationAt(course, at) >= lineAt(at)) return true;
  }
  return false;
}

export function canSee(course, a, b) {
  if (a === b) return false;
  if (Math.abs(a.position - b.position) > SIGHT_RANGE) return false;
  return !lineOfSightBlocked(course, a.position, b.position);
}

// 两两判定，几何视线天然对称；返回 Map<observerId, Set<otherId>>。
export function computeVisibility(state) {
  const visible = new Map(state.riders.map(rider => [rider.id, new Set()]));
  for (let i = 0; i < state.riders.length; i++) {
    for (let j = i + 1; j < state.riders.length; j++) {
      const a = state.riders[i], b = state.riders[j];
      if (canSee(state.course, a, b)) {
        visible.get(a.id).add(b.id);
        visible.get(b.id).add(a.id);
      }
    }
  }
  return visible;
}

export function createSight(riders) {
  const sight = new Map();
  for (const rider of riders) sight.set(rider.id, new Map());
  return sight;
}

export function isSeen(sight, observerId, otherId) {
  return sight.get(observerId)?.has(otherId) ?? false;
}

export function isVisible(state, observerId, otherId) {
  return state.visible?.get(observerId)?.has(otherId) ?? false;
}

export function lastSighting(sight, observerId, otherId) {
  return sight.get(observerId)?.get(otherId) ?? null;
}

// 按本步最新的相互可见关系，记录每个车手自己视角下的目击档案。
export function recordSightings(state) {
  const { sight, visible, elapsed, riders, course } = state;
  for (const observer of riders) {
    const observed = sight.get(observer.id);
    for (const other of riders) {
      if (other === observer) continue;
      if (visible.get(observer.id).has(other.id)) {
        observed.set(other.id, {
          at: other.position,
          elevation: elevationAt(course, other.position),
          time: elapsed,
        });
      }
    }
  }
}
