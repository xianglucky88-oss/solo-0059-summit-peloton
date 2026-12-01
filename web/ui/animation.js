/**
 * Drives the race from real time.  Each frame's real delta is scaled by the
 * selected playback rate and handed to `advance` as a single chunk; the
 * simulation itself always runs the same fixed slices, so the rate never
 * alters energy cost, summit order or finishing times.
 */
export function animate(advance, render, rate) {
  let previous = null;
  function frame(now) {
    if (previous !== null) {
      const elapsed = Math.min(0.12, (now - previous) / 1000);
      const delta = elapsed * rate();
      if (delta > 0 && advance(delta)) render();
    }
    previous = now;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
