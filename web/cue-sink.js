import { createCueTracker } from './core/cue-tracker.js';
import { createSound } from './web-audio.js';

/**
 * Joins the race log to the audio engine. The sink is the only place that
 * decides whether a cue is heard, which keeps "silent means silent" true for
 * pause, mute and reset without the simulation knowing anything about audio.
 */
export function createCueSink({ sound = createSound(), tracker = createCueTracker() } = {}) {
  const sink = {
    advance(log) { tracker.ingest(log); },
    // `running` mirrors the race clock: when paused the engine is stopped and
    // any queued cue is discarded, never replayed on resume.
    running(value) {
      tracker.setPaused(!value);
      sound.setActive(value);
    },
    flush() {
      const burst = tracker.take();
      if (!burst.length) return [];
      if (!sound.active) return [];
      // Never ask the engine for more cues than the half-second window can hold;
      // the overflow stays queued and is voiced in the next refresh, in order.
      const batch = burst.slice(0, 3);
      const played = sound.play(batch);
      const remaining = played.length < batch.length ? burst.slice(played.length) : burst.slice(batch.length);
      if (remaining.length && sound.supported) tracker.unshift(remaining);
      return played;
    },
    mute(value) {
      sound.setMuted(value);
      tracker.setMuted(value);
    },
    reset(log = []) {
      tracker.reset(log);
      sound.reset();
      sound.setActive(false);
    },
    get sound() { return sound; },
    get tracker() { return tracker; },
  };
  return sink;
}
