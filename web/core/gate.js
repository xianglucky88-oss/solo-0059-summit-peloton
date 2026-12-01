import { chronological } from './crossing.js';
import { logEvent, raceMessage } from './event-log.js';

export const GATE_WINDOW = 8;

export function createGates(course) {
  return new Map(course.summits.map(marker => [marker.at, { marker, open:null, close:null, passed:[] }]));
}

export function gateStatus(gate, elapsed) {
  if (gate.open === null) return 'pending';
  if (elapsed < gate.close) return 'open';
  return 'closed';
}

function freezeAt(rider, next, start, end, time) {
  const ratio = Math.min(1, Math.max(0, (time - start) / (end - start)));
  rider.position = rider.position + (next.position - rider.position) * ratio;
  rider.speed = 0;
}

// 按山口顺序处理关门门：首位有效过线者开表，关门时刻仍未过线者退出比赛。
// 返回获得过门资格的过线记录（关门赛中只有这些车手能拿山顶分并继续比赛）。
export function resolveGates(state, plans, crossings, start, end) {
  const valid = [];
  const byMarker = new Map();
  for (const crossing of crossings) {
    const list = byMarker.get(crossing.marker.at) ?? [];
    list.push(crossing);
    byMarker.set(crossing.marker.at, list);
  }
  for (const marker of state.course.summits) {
    const gate = state.gates.get(marker.at);
    const here = (byMarker.get(marker.at) ?? []).slice().sort(chronological);
    for (const crossing of here) {
      if (gate.open === null) {
        gate.open = crossing.time;
        gate.close = crossing.time + GATE_WINDOW;
        logEvent(state, `${marker.name} 关门计时开始，${GATE_WINDOW} 秒后关门`, crossing.time);
      }
      // 恰好关门时刻过线仍然有效
      if (crossing.time <= gate.close && !gate.passed.includes(crossing.rider.id)) {
        gate.passed.push(crossing.rider.id);
        valid.push(crossing);
      }
    }
    if (gate.open !== null && gate.close <= end) {
      const qualified = new Set(gate.passed);
      for (const plan of plans) {
        const { rider, next } = plan;
        if (rider.out !== null || rider.finish !== null || qualified.has(rider.id)) continue;
        freezeAt(rider, next, start, end, gate.close);
        rider.out = { summit:marker.name, at:marker.at, time:gate.close };
        logEvent(state, raceMessage(rider, `未能在关门时限内通过${marker.name}，退出比赛`), gate.close);
      }
      logEvent(state, `${marker.name} 已关门`, gate.close);
    }
  }
  return valid;
}
