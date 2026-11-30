import assert from 'node:assert/strict';
export { assert };

// A minimal deterministic PRNG so simulation tests are stable.
export function rng(seed=1){ let s=seed>>>0; return ()=> (s=(s*1664525+1013904223)>>>0)/2**32; }
