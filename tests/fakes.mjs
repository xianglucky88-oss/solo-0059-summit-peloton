import { START_SPACING } from '../web/web-audio.js';

// A tiny fake AudioContext that records exactly what the engine schedules, so
// cue timing can be asserted without a browser.
export function fakeContext() {
  const events = [];
  let time = 0;
  const param = (value, name) => {
    const p = {
      value, _name:name,
      setValueAtTime(v, at) { events.push({ op:'set', name, v, at }); p.value=v; return p; },
      linearRampToValueAtTime(v, at) { events.push({ op:'ramp', name, v, at }); p.value=v; return p; },
      exponentialRampToValueAtTime(v, at) { events.push({ op:'ramp', name, v, at }); p.value=v; return p; },
      setTargetAtTime(v, at) { events.push({ op:'target', name, v, at }); p.value=v; return p; },
      cancelScheduledValues(at) { events.push({ op:'cancel', name, at }); return p; },
    };
    return p;
  };
  const node = (type) => ({
    type, _calls:0,
    connect() { return this; }, disconnect() { this.disconnected = true; },
  });
  const context = {
    currentTime: 0,
    sampleRate: 48000,
    state: 'running',
    destination: node('destination'),
    events,
    oscillators: [],
    createGain() { const n = node('gain'); n.gain = param(1, 'gain'); return n; },
    createBiquadFilter() { const n = node('filter'); n.frequency = param(350,'frequency'); return n; },
    createDynamicsCompressor() {
      const n = node('compressor');
      for (const field of ['threshold','knee','ratio','attack','release']) {
        let level = 0;
        Object.defineProperty(n, field, {
          get() { return { get value() { return level; }, set value(v) { level = v; events.push({ op:'param', node:'compressor', name:field, value:v }); } }; },
        });
      }
      return n;
    },
    createOscillator() {
      const n = node('oscillator');
      n.frequency = param(440,'oscFrequency');
      n.start = (at=0) => events.push({ op:'oscStart', type:n.type, at, freq:n.frequency.value, node:n });
      n.stop = (at=0) => events.push({ op:'oscStop', type:n.type, at, node:n });
      n.onended = null;
      context.oscillators.push(n);
      return n;
    },
    createBuffer(channels, length) {
      const data = new Float32Array(length);
      return { length, sampleRate: context.sampleRate, getChannelData:() => data };
    },
    createBufferSource() {
      const n = node('bufferSource');
      n.start = () => events.push({ op:'wheelStart' });
      n.stop = () => {};
      return n;
    },
    resume() { context.state = 'running'; return Promise.resolve(); },
    suspend() { context.state = 'suspended'; return Promise.resolve(); },
  };
  Object.defineProperty(context, 'currentTime', { get:() => time });
  context.advanceTime = seconds => { time += seconds; };
  return context;
}

export function cueGroups(context) {
  const notes = context.events.filter(e => e.op === 'oscStart').sort((a,b)=>a.at-b.at);
  if (!notes.length) return [];
  const origin = notes[0].at;
  const groups = [];
  for (const note of notes) {
    const slot = Math.floor((note.at - origin) / START_SPACING + 1e-6);
    (groups[slot] ??= []).push({ freq:Math.round(note.freq), type:note.type });
  }
  return groups;
}

// Cue attacks from the fake context: notes belong to the attack whose slot they
// fall in. Each cue's first note is on the attack, later notes follow inside the
// same slot.
export function cueAttacks(context) {
  const starts = context.events.filter(e => e.op === 'oscStart').map(e => e.at).sort((a,b)=>a-b);
  if (!starts.length) return [];
  const origin = starts[0];
  const attacks = [];
  for (const at of starts) {
    const slot = origin + Math.floor((at - origin) / START_SPACING + 1e-6) * START_SPACING;
    if (!attacks.some(a => Math.abs(a - slot) < 1e-6)) attacks.push(slot);
  }
  return attacks;
}
