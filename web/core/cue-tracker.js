/**
 * Watches the race log and turns newly logged player-relevant entries into a
 * queue of cues. It only ever looks forward, so muting, pausing or restarting
 * cannot replay events that already happened: whatever is logged while silent
 * is marked as seen without being queued.
 */
export function createCueTracker() {
  let seen = 0;
  let queued = [];
  let muted = false;
  let paused = false;
  return {
    ingest(log) {
      for (const entry of log.slice(seen)) {
        if (entry.cue && !muted) queued.push(entry.cue);
      }
      seen = log.length;
    },
    take() {
      if (paused || muted) return [];
      const cues = queued;
      queued = [];
      return cues;
    },
    // Keep cues that were logged but not yet voiced; used when the audio engine
    // is not ready for them.
    unshift(cues) { if (cues.length && !paused && !muted) queued = cues.concat(queued); },
    setMuted(value) {
      muted = Boolean(value);
      if (muted) queued = [];
    },
    setPaused(value) {
      paused = Boolean(value);
      if (paused) queued = [];
    },
    reset(log = []) { seen = log.length; queued = []; },
    get muted() { return muted; },
    get size() { return queued.length; },
  };
}
