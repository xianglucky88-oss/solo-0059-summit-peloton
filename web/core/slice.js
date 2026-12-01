/**
 * The one simulation granularity shared by the whole race.  Playback speed and
 * frame rate only change how many slices run, never what a slice computes.
 */
export const SLICE = 0.001;
export const TICK = 1 / SLICE;
