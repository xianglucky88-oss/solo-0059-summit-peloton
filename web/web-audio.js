/**
 * Synthesised race audio. Three short, clearly different cues plus a continuous
 * tyre roll whose brightness follows the player's speed.
 *
 * Timing is deliberately wall-clock, not race-clock: whatever the playback rate,
 * the cues keep the same timbre and length, and a burst of events observed in a
 * single refresh is spread so every attack is audible on its own.
 */

// Cues from one refresh are staggered so their attacks stay distinct, but the
// whole burst still starts well inside half a second (worst case three cues:
// 0, 0.16, 0.32 s). Every cue finishes inside one slot.
export const START_SPACING = 0.16;
export const CUE = {
  // You overtake: bright rising double blip.
  pass: { notes:[[660,0],[880,.04]], duration:.065, type:'triangle', gain:.20 },
  // You are overtaken: duller falling double blip.
  passed: { notes:[[494,0],[330,.05]], duration:.07, type:'sawtooth', gain:.12 },
  // You score at a summit: three-note bell.
  summit: { notes:[[784,0],[1047,.035],[1319,.07]], duration:.065, type:'sine', gain:.22 },
};

function browserContext() {
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Audio ? new Audio() : null;
}

export function createSound({ contextFactory = browserContext } = {}) {
  let context = null, cueBus = null, wheel = null;
  let muted = false, active = false, speed = 0, nextAt = 0;
  const live = new Set();

  function ensure() {
    if (context) return context;
    context = contextFactory();
    if (!context) return null;
    const compressor = context.createDynamicsCompressor();
    const { threshold, knee, ratio, attack, release } = compressor;
    if (threshold) threshold.value = -18;
    if (knee) knee.value = 12;
    if (ratio) ratio.value = 6;
    if (attack) attack.value = .003;
    if (release) release.value = .2;
    cueBus = context.createGain();
    cueBus.gain.value = 1;
    cueBus.connect(compressor);
    compressor.connect(context.destination);
    startWheel();
    return context;
  }

  function startWheel() {
    if (!context || wheel) return;
    const source = context.createBufferSource();
    const buffer = context.createBuffer(1, Math.max(1, Math.floor(context.sampleRate * 2)), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(cueBus);
    source.start();
    wheel = { source, filter, gain };
  }

  function wheelTarget() {
    return active && !muted ? Math.min(1, speed / 14) * .10 : 0;
  }

  function applyWheel(immediate = false) {
    if (!context || !wheel) return;
    const now = context.currentTime;
    const gain = wheelTarget();
    wheel.gain.gain.setTargetAtTime(gain, now, immediate ? .005 : .04);
    if (gain > 0) wheel.filter.frequency.setTargetAtTime(300 + Math.min(speed, 25) * 42, now, .05);
  }

  function silence() {
    if (context) {
      for (const oscillator of live) {
        try { oscillator.stop(); } catch {}
        try { oscillator.disconnect(); } catch {}
      }
    }
    live.clear();
    if (context && wheel) {
      wheel.gain.gain.cancelScheduledValues(context.currentTime);
      wheel.gain.gain.setValueAtTime(0, context.currentTime);
    }
  }

  function note(type, frequency, at, duration, gain) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(gain, at + .006);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
    oscillator.connect(envelope);
    envelope.connect(cueBus);
    oscillator.start(at);
    oscillator.stop(at + duration + .02);
    live.add(oscillator);
    oscillator.onended = () => { live.delete(oscillator); try { envelope.disconnect(); } catch {} };
  }

  /**
   * Plays a burst of cues. The burst always starts as soon as possible relative
   * to the refresh that produced it, and successive attacks are spaced so none
   * is masked by the one before it; the order of `cues` is the race order.
   */
  function play(cues) {
    if (!cues || !cues.length || muted || !active) return [];
    if (!ensure()) return [];
    if (context.state === 'suspended') context.resume();
    // Always start after anything already scheduled, so an overflow batch from
    // the previous refresh never lands on top of it.
    const origin = Math.max(context.currentTime, nextAt) + .01;
    let latest = origin;
    const played = [];
    cues.forEach((cue, index) => {
      const spec = CUE[cue];
      if (!spec) return;
      const start = origin + index * START_SPACING;
      for (const [frequency, offset] of spec.notes) {
        note(spec.type, frequency, start + offset, spec.duration, spec.gain);
        latest = Math.max(latest, start + offset + spec.duration + .02);
      }
      played.push({ cue, at:start });
    });
    nextAt = latest;
    return played;
  }

  return {
    prime() { if (!muted) { ensure(); if (context?.state === 'suspended') context.resume(); } },
    play,
    setWheel(value) {
      speed = Math.max(0, value || 0);
      applyWheel();
    },
    /**
     * The race running is the single gate for both the cues and the tyre roll.
     * Leaving it (pause, finish, reset) silences everything at once; entering it
     * never replays anything, because cues are scheduled only as they are played.
     */
    setActive(value) {
      const next = Boolean(value);
      if (next === active) return;
      active = next;
      if (!active) silence();
      applyWheel(true);
    },
    setMuted(value) {
      const next = Boolean(value);
      if (next === muted) return;
      muted = next;
      if (muted) silence();
      else { ensure(); if (context?.state === 'suspended') context.resume(); }
      applyWheel(true);
    },
    reset() {
      silence();
      active = false;
      speed = 0;
      nextAt = 0;
      applyWheel(true);
    },
    get muted() { return muted; },
    get active() { return active; },
    get supported() { return Boolean(context); },
    get context() { return context; },
  };
}
