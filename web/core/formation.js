import { laneBounds, laneChangeSpeed, laneSpacing, riderWidth, sameGapLength, queueGap } from './road.js';

const eps = 1e-9;
// Riders keep a little more than body width between centres, so a solver pass
// never leaves two riders than can clip once the next tick's width applies.
const clearance = riderWidth + .25;

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
function overlaps(lane, others) {
  return others.some(other => Math.abs(other.lane - lane) < clearance - eps);
}
// Nearest lane to `target` inside [low, high] that clears every blocked slot.
function freeLane(low, high, blocked, target) {
  const inside = lane => blocked.some(([a, b]) => lane > a + eps && lane < b - eps);
  const candidates = [clamp(target, low, high), low, high];
  for (const [a, b] of blocked) candidates.push(a, b);
  let best = null;
  for (const lane of candidates) {
    if (lane < low - eps || lane > high + eps || inside(lane)) continue;
    if (best === null || Math.abs(lane - target) < Math.abs(best - target) - eps) best = lane;
  }
  return best;
}

// One tick of lateral placement and gap ownership. Riders are placed ahead
// first, and riders level on distance are ordered by id, so when two riders
// reach the same free slot on the same tick the same one always takes it
// after a restart.
//
// Riders share a gap only while their centres are within sameGapLength along
// the road; an echelon's diagonal stagger is further back and is legal. When
// a gap cannot hold both, the loser is held queueGap behind its owner. The
// loser may have to sit up rather than ride through, so progress can be
// capped; braking is always allowed.
export function resolveFormation(riders, proposals, course, delta) {
  // The rider actually ahead holds the gap; a rider who happens to propose
  // the larger step must not overtake through the solver. Level riders break
  // the tie by id, so restart order is stable.
  const order = riders
    .filter(rider => rider.finish === null && proposals.has(rider.id))
    .sort((a, b) => b.position - a.position || a.id.localeCompare(b.id));
  const reach = laneChangeSpeed * delta;
  const placed = [];
  const formation = new Map();
  for (const rider of order) {
    const proposed = proposals.get(rider.id);
    const [low, high] = laneBounds(course, proposed);
    const current = clamp(rider.lane ?? 0, low, high);
    const intent = rider.targetLane ?? current;
    const wanted = clamp(intent, low, high);
    const limited = Math.abs(wanted - intent) > 1e-6;
    const step = clamp(wanted, current - reach, current + reach);
    // Riders within a bike length are contending for the same slot; that
    // window is wider than the queue spacing so nobody chases a moving slot.
    const alongside = placed.filter(other => Math.abs(other.position - proposed) < Math.max(sameGapLength, queueGap));
    const slotOf = alongside.map(other => [other.lane - clearance, other.lane + clearance]);
    const escaping = overlaps(current, alongside);
    // Escaping an existing overlap may need a larger move than the normal
    // per-tick rate; otherwise the rider could never get out of a squeeze.
    const bounds = escaping ? [low, high] : [Math.max(low, current - reach), Math.min(high, current + reach)];
    const lane = freeLane(bounds[0], bounds[1], slotOf, step) ?? current;
    const wantedMove = Math.abs(step - current) > eps;
    const refused = wantedMove && Math.abs(lane - step) > eps;
    // Sharing a lane is allowed, but only with queueGap between centres. A
    // rider who lost the gap sits up and lets the owner in; that is also how
    // riders merge into single file at a narrowing.
    let position = proposed;
    for (const other of placed) {
      if (Math.abs(other.lane - lane) >= clearance) continue;
      position = Math.min(position, other.position - queueGap);
    }
    // Braking is allowed, moving backwards is not: a rider held at the line
    // simply waits for the gap to open ahead.
    position = Math.max(rider.position, position);
    const held = position < proposed - eps;
    formation.set(rider.id, { lane, position, refused, held, limited });
    placed.push({ id: rider.id, position, lane });
  }
  return formation;
}

// Steering records an intent. The request is deliberately kept even when the
// road is too narrow to hold it: the formation solver clamps it every tick and
// reports the clamp, so the readout can say the line does not exist, and the
// rider continues towards it as soon as the road opens.
export function steer(rider, direction) {
  if (rider.finish !== null) return false;
  const from = rider.targetLane ?? rider.lane ?? 0;
  if (direction === 0) rider.targetLane = 0;
  else rider.targetLane = from + Math.sign(direction) * laneSpacing;
  return true;
}
