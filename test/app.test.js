import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal DOM stub so the browser wiring in main.js can be exercised in Node.
class Element {
  constructor(tag = 'div', id = '') {
    this.tagName = tag; this.id = id; this.children = [];
    this.textContent = ''; this.disabled = false; this.checked = true;
    this.value = ''; this.dataset = {}; this.attributes = {};
    this.listeners = {};
    this.width = 820; this.height = 470;
  }
  addEventListener(type, handler) { (this.listeners[type] ??= []).push(handler); }
  dispatch(type, event = {}) { for (const handler of this.listeners[type] ?? []) handler(event); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(name, value) { this.attributes[name] = value; }
  querySelectorAll(selector) {
    if (selector === '[data-pace]') return this.paceButtons ?? [];
    return [];
  }
  getContext() {
    const store = { canvas:{ width: this.width, height: this.height } };
    return new Proxy(store, {
      get(target, key) {
        if (key in target) return target[key];
        return () => {};
      },
      set(target, key, value) { target[key] = value; return true; },
    });
  }
}

const ids = ['course','metrics','board','events','start','reset','speed','view','band','commands','feed','export','status'];
const elements = Object.fromEntries(ids.map(id => [id, new Element(id === 'course' ? 'canvas' : 'div', id)]));
elements.speed.value = '3';
elements.view.value = 'full';
elements.band.checked = true;
const paceButtons = ['save','race','attack'].map(pace => {
  const button = new Element('button');
  button.dataset.pace = pace;
  return button;
});
elements.commands.paceButtons = paceButtons;
elements.commands.addEventListener('click', event => {
  // Mirror the delegated listener in main.js for data-pace buttons.
  void event;
});

let frameCallback = null;
globalThis.requestAnimationFrame = callback => { frameCallback = callback; return 1; };
globalThis.document = {
  getElementById: id => elements[id],
  createElement: tag => new Element(tag),
};
globalThis.URL = { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} };
globalThis.Blob = class { constructor(parts) { this.parts = parts; } };
globalThis.setTimeout = globalThis.setTimeout ?? ((fn) => fn());

await import('../web/main.js');

function frames(count, milliseconds = 100) {
  let now = 0;
  for (let index = 0; index < count; index++) {
    now += milliseconds;
    const callback = frameCallback;
    frameCallback = null;
    assert.ok(callback, 'animation should keep scheduling frames');
    callback(now);
  }
}

test('starting the race advances it and reset clears the record', () => {
  frames(2);
  assert.equal(elements.status.textContent, '车手在起点待命。');
  elements.start.onclick();
  assert.equal(elements.status.textContent, '比赛进行中。');
  frames(40);
  // Pausing leaves the race time where it was.
  elements.start.onclick();
  assert.equal(elements.status.textContent, '比赛已暂停。');
  const pausedStatus = elements.status.textContent;
  frames(5);
  assert.equal(elements.status.textContent, pausedStatus);
  elements.reset.onclick();
  assert.equal(elements.status.textContent, '车手在起点待命。');
});

test('view and band switches while paused do not disturb the race', () => {
  elements.start.onclick();
  frames(60);
  elements.start.onclick();
  const board = () => elements.board.children.map(item => item.textContent);
  const before = board();
  elements.view.value = 'local'; elements.view.onchange();
  elements.band.checked = false; elements.band.onchange();
  elements.band.checked = true; elements.band.onchange();
  elements.view.value = 'full'; elements.view.onchange();
  assert.deepEqual(board(), before);
  assert.equal(elements.status.textContent, '比赛已暂停。');
});

test('pace buttons drive the player and feed is gated to the zone', () => {
  elements.reset.onclick();
  elements.start.onclick();
  const race = paceButtons.find(button => button.dataset.pace === 'attack');
  elements.commands.dispatch('click', { target: race });
  frames(100);
  assert.equal(race.getAttribute?.('aria-pressed') ?? race.attributes['aria-pressed'], 'true');
  // The feed button stays disabled outside the feed zone.
  assert.equal(elements.feed.disabled, true);
});
