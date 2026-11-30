// Deterministic randomness. The same seed always rebuilds the same archipelago.

/** Seeded PRNG: repeatable streams for terrain, trees, clouds and textures. */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable [0,1) hash of a lattice point. */
export function lattice(x, y, seed) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const ease = (t) => t * t * (3 - 2 * t);

/** Bilinear value noise over the integer lattice, eased on both axes. */
export function valueNoise(x, y, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = ease(x - x0);
  const fy = ease(y - y0);

  const v00 = lattice(x0, y0, seed);
  const v10 = lattice(x0 + 1, y0, seed);
  const v01 = lattice(x0, y0 + 1, seed);
  const v11 = lattice(x0 + 1, y0 + 1, seed);

  const bottom = v00 + (v10 - v00) * fx;
  const top = v01 + (v11 - v01) * fx;
  return bottom + (top - bottom) * fy;
}

/** Fractal Brownian motion: octaves of valueNoise, normalised to [0,1]. */
export function fbm(x, y, seed, octaves = 3) {
  let sum = 0;
  let weight = 0;
  let amplitude = 1;
  let frequency = 1;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(x * frequency, y * frequency, seed + o * 1013) * amplitude;
    weight += amplitude;
    amplitude *= 0.5;
    frequency *= 2.07;
  }
  return sum / weight;
}
