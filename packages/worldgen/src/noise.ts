/**
 * 2D gradient noise and fractal sums. Uses only +, *, floor and integer
 * hashing (no trig/exp), so results are identical across JS engines.
 */
import { hash2 } from "./rng.ts";

const D = Math.SQRT1_2;
const GX = new Float64Array([1, -1, 0, 0, D, -D, D, -D]);
const GY = new Float64Array([0, 0, 1, -1, D, D, -D, -D]);

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Gradient noise, roughly in [-1, 1]. Hot path: no closures, no allocation. */
export const noise2 = (seed: number, x: number, y: number): number => {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const h00 = hash2(seed, x0, y0) & 7;
  const h10 = hash2(seed, x0 + 1, y0) & 7;
  const h01 = hash2(seed, x0, y0 + 1) & 7;
  const h11 = hash2(seed, x0 + 1, y0 + 1) & 7;
  const n00 = GX[h00]! * fx + GY[h00]! * fy;
  const n10 = GX[h10]! * (fx - 1) + GY[h10]! * fy;
  const n01 = GX[h01]! * fx + GY[h01]! * (fy - 1);
  const n11 = GX[h11]! * (fx - 1) + GY[h11]! * (fy - 1);
  const u = fade(fx);
  const v = fade(fy);
  const a = n00 + u * (n10 - n00);
  const b = n01 + u * (n11 - n01);
  return (a + v * (b - a)) * 1.4142;
};

/** Fractal Brownian motion, normalised to roughly [-1, 1]. */
export const fbm = (seed: number, x: number, y: number, octaves: number, gain = 0.5, lacunarity = 2): number => {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise2(seed + o * 1013, x, y);
    norm += amp;
    amp *= gain;
    x *= lacunarity;
    y *= lacunarity;
  }
  return sum / norm;
};

/** Ridged multifractal in [0, 1]: sharp crests where noise crosses zero. Good for mountain chains. */
export const ridged = (seed: number, x: number, y: number, octaves: number, gain = 0.5, lacunarity = 2): number => {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let weight = 1;
  for (let o = 0; o < octaves; o++) {
    let n = 1 - Math.abs(noise2(seed + o * 7919, x, y));
    n *= n * weight;
    weight = Math.min(1, n * 2);
    sum += amp * n;
    norm += amp;
    amp *= gain;
    x *= lacunarity;
    y *= lacunarity;
  }
  return sum / norm;
};

export const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
