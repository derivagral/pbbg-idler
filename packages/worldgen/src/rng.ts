/**
 * Integer hashing and seeded randomness.
 *
 * Everything in worldgen derives from these, and they use only 32-bit integer
 * ops, so a seed produces bit-identical worlds in Node and every browser.
 */

/** Avalanching 32-bit integer hash (lowbias32). */
export const hash32 = (a: number): number => {
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return (a ^ (a >>> 16)) >>> 0;
};

/** Hash of (seed, x, y). */
export const hash2 = (seed: number, x: number, y: number): number =>
  hash32(seed ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul((y | 0) + 0x9e3779b9, 0x165667b1));

/** FNV-1a over a string, for turning labels or text seeds into numbers. */
export const fnv1a = (s: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
};

export type Seed = number | string;
export const toSeed = (s: Seed): number => (typeof s === "number" ? s >>> 0 : fnv1a(s));

/** Independent sub-seed per pipeline stage, so tweaking one stage never reshuffles another. */
export const derive = (seed: number, label: string): number => hash32(seed ^ fnv1a(label));

/** mulberry32: small, fast, good-enough PRNG returning floats in [0, 1). */
export const prng = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** In-place Fisher-Yates shuffle. */
export const shuffle = <T>(arr: T[], rand: () => number): T[] => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = t;
  }
  return arr;
};
