/**
 * Seeded randomness. Every clip owns its own generator (seeded from its name), so re-running the
 * synth reproduces byte-identical WAVs and tweaking one clip never reshuffles another.
 */

/** mulberry32: tiny, fast, good-enough 32-bit PRNG. Returns floats in [0, 1). */
export const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** FNV-1a over a string: stable 32-bit seed from a clip name. */
export const seedFrom = (text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

export class Rng {
  constructor(seed) {
    this.next = mulberry32(typeof seed === "string" ? seedFrom(seed) : seed);
    this.spare = null;
  }

  /** Uniform [0, 1). */
  uni() {
    return this.next();
  }

  /** Uniform [a, b). */
  range(a, b) {
    return a + (b - a) * this.next();
  }

  /** Uniform [-1, 1). */
  bi() {
    return this.next() * 2 - 1;
  }

  /** Standard normal (Box-Muller, cached pair). */
  gauss() {
    if (this.spare !== null) {
      const s = this.spare;
      this.spare = null;
      return s;
    }
    let u = 0;
    while (u <= 1e-12) u = this.next();
    const v = this.next();
    const r = Math.sqrt(-2 * Math.log(u));
    this.spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  }

  /** value * (1 + spread * U[-1, 1)): "vary each one slightly". */
  vary(value, spread) {
    return value * (1 + spread * this.bi());
  }

  /** A child generator with an independent stream (e.g. one per layer). */
  fork(label) {
    return new Rng((Math.floor(this.next() * 4294967296) ^ seedFrom(String(label))) >>> 0);
  }
}
