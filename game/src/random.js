// Far Reach — the seeded random source.
//
// A sector has to be reproducible from its seed (the screenshot runs and
// any shared "try this sector" link depend on it), so the game never calls
// Math.random. Everything draws from one mulberry32 stream, which is tiny,
// fast, and good enough for placing planets and picking log lines.

// Build a generator function from a 32-bit seed. Each call returns the
// next float in [0, 1).
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A float in [lo, hi).
export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

// An integer in [lo, hi], both ends included.
export function rangeInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

// One element of a non-empty array.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// A shuffled copy of the array; the original is left alone.
export function shuffled(rng, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const swap = out[i];
    out[i] = out[j];
    out[j] = swap;
  }
  return out;
}

// True with probability p.
export function chance(rng, p) {
  return rng() < p;
}
