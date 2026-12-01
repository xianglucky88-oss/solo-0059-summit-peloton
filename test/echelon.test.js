import test from 'node:test';
import assert from 'node:assert/strict';

import { draftDetail, lateralFactor, wakeOffset } from '../web/core/draft.js';
import { effort } from '../web/core/effort.js';
import { windAt } from '../web/core/wind.js';
import { laneBounds, riderWidth } from '../web/core/road.js';
import { resolveFormation } from '../web/core/formation.js';
import { rideStatus } from '../web/core/ride-status.js';
import { createState, completed } from '../web/core/state.js';
import { step } from '../web/core/step.js';

const course = {
  length: 1000,
  summits: [],
  feed: { start: 0, end: 0 },
  wind: [{ start: 0, from: 'left' }, { start: 500, from: 'right' }],
  road: [{ start: 0, width: 6.4 }, { start: 700, width: 2.0 }, { start: 800, width: 6.4 }],
};

function rider(id, position, lane, extra = {}) {
  return { id, name: id, position, lane, targetLane: lane, finish: null, power: 1, energy: 100, pace: 'race', ...extra };
}

test('only the leeward rider at an equal gap gets the main tow', () => {
  const wind = windAt(course, 100);
  const lead = rider('lead', 100, 1.5);
  const lee = rider('lee', 94, lead.lane + wakeOffset);
  const windward = rider('wind', 94, lead.lane - wakeOffset);
  const directly = rider('direct', 94, lead.lane);
  const riders = [lead, lee, windward, directly];

  const main = draftDetail(lee, riders, wind);
  const none = draftDetail(windward, riders, wind);
  const partial = draftDetail(directly, riders, wind);

  assert.ok(main.quality > .9, 'leeward shoulder catches the full wake');
  assert.equal(none.quality, 0, 'windward side is exposed');
  assert.ok(partial.quality > 0 && partial.quality < .6, 'directly behind only gets the edge');
  assert.ok(main.bonus > partial.bonus && main.bonus > none.bonus);
});

test('a rider outside the following range gets nothing', () => {
  const wind = windAt(course, 500);
  const lead = rider('lead', 100, 0);
  const far = rider('far', 80, wakeOffset);
  assert.equal(draftDetail(far, [lead, far], wind).bonus, 0);
});

test('the tow changes riding speed and energy burn', () => {
  const wind = windAt(course, 100);
  const lead = rider('lead', 100, 0);
  const lee = rider('lee', 94, wakeOffset);
  const exposed = rider('open', 94, -wakeOffset);
  const sheltered = effort({ ...lee }, 0, draftDetail(lee, [lead, lee], wind).bonus);
  const open = effort({ ...exposed }, 0, draftDetail(exposed, [lead, exposed], wind).bonus);
  assert.ok(sheltered.speed > open.speed, 'sheltered rider goes faster');
  assert.ok(sheltered.burn < open.burn, 'sheltered rider spends less');
});

test('protection follows the actual position across a wind flip', () => {
  const before = windAt(course, 499), after = windAt(course, 501);
  assert.equal(before.from, 'left');
  assert.equal(after.from, 'right');
  assert.ok(lateralFactor(wakeOffset, 0, before) > 0);
  assert.equal(lateralFactor(wakeOffset, 0, after), 0, 'same lane loses protection after the flip');
  assert.ok(lateralFactor(-wakeOffset, 0, after) > 0, 'the other shoulder gains it');
});

test('distance ridden before a flip is still under the old wind', () => {
  const coarse = createState(), fine = createState();
  for (const state of [coarse, fine]) {
    state.riders = [state.player];
    state.running = true;
    state.player.position = 1750;
    state.player.lane = 0;
    state.player.targetLane = 0;
    state.player.pace = 'race';
  }
  for (let i = 0; i < 20; i++) step(coarse, 1);
  for (let i = 0; i < 400; i++) step(fine, .05);
  assert.ok(Math.abs(coarse.player.position - fine.player.position) < 1e-6,
    `coarse ${coarse.player.position} vs fine ${fine.player.position}`);
});

test('a contested gap has one owner, chosen identically on restart', () => {
  const riders = [rider('a', 705.5, 0), rider('b', 704.8, 0)];
  const proposals = new Map([['a', 706], ['b', 705.5]]);
  const first = resolveFormation(riders, proposals, course, .08);
  const owners = [...first.values()].filter(entry => !entry.held);
  assert.equal(owners.length, 1, 'only one rider takes the gap');
  assert.equal(first.get('b').held, true);
  assert.ok(first.get('b').position < first.get('a').position, 'the loser slots in behind');

  const replay = resolveFormation(riders.map(value => ({ ...value })), proposals, course, .08);
  assert.deepEqual([...replay.entries()], [...first.entries()], 'same order after restart');
});

test('the narrow road clamps both lanes and bodies', () => {
  const [low, high] = laneBounds(course, 700);
  assert.ok(high - low < riderWidth, 'only one lane fits');
  const riders = [rider('a', 700, high), rider('b', 700, high)];
  const proposals = new Map([['a', 700], ['b', 700]]);
  const placed = resolveFormation(riders, proposals, course, .08);
  const lanes = [...placed.values()].map(entry => entry.lane);
  assert.ok(lanes.every(lane => lane >= low && lane <= high));
});

test('the status tells a completed move from a refused one', () => {
  const lead = rider('lead', 100, 1.8);
  const green = windAt(course, 100);   // wind from left; right shoulder is the lee
  const courseBefore = course;

  const tucked = rideStatus(rider('p', 95, lead.lane + .9), [rider('p', 95, lead.lane + .9), lead], courseBefore);
  assert.equal(tucked.label, '已在背风侧跟车');

  const crossing = rideStatus(rider('p', 95, lead.lane - .5, { targetLane: lead.lane + .9 }), [rider('p', 95, lead.lane - .5, { targetLane: lead.lane + .9 }), lead], courseBefore);
  assert.equal(crossing.label, '正在换向背风侧');

  const refused = rideStatus(rider('p', 95, lead.lane - .9, { laneBlocked: true }), [rider('p', 95, lead.lane - .9, { laneBlocked: true }), lead], courseBefore);
  assert.equal(refused.label, '换位未成 · 仍在顶风', 'a refused move must not read as success');
  assert.ok(green);
});

test('a full race replays identically for the same inputs', () => {
  const run = () => {
    const state = createState();
    state.running = true;
    for (let tick = 0; tick < 12000 && !completed(state); tick++) {
      if (tick === 400) state.player.targetLane = -2;
      step(state, .08);
    }
    return state.riders.map(value => [
      value.id, +value.position.toFixed(6), +value.lane.toFixed(6),
      value.finish === null ? null : +value.finish.toFixed(6), value.points,
    ]);
  };
  assert.deepEqual(run(), run());
});
