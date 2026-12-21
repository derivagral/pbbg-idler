/**
 * Stage 2: climate. Temperature from latitude and altitude. Rainfall from a
 * moisture sweep along the prevailing wind: air picks up water over the ocean,
 * drops a little on every land cell, and drops a lot when forced uphill, so
 * windward slopes are wet and the lee of a range is a rain shadow.
 *
 * Rainfall feeds hydrology, so dry interiors grow fewer, smaller rivers.
 */
import { fbm } from "./noise.ts";
import { derive } from "./rng.ts";
import { boxBlur, quantile } from "./grid.ts";
import type { WorldParams } from "./params.ts";

export interface Climate {
  /** 0 (polar) .. 1 (tropical). */
  temperature: Float32Array;
  /** Rainfall in 0..1, compressed around the land median (median land = ~0.42). */
  rainfall: Float32Array;
}

export const buildClimate = (
  seed: number,
  p: WorldParams,
  elevation: Float32Array,
  ocean: Uint8Array,
  seaLevel: number,
): Climate => {
  const { width: w, height: h } = p;
  const n = w * h;
  const sTemp = derive(seed, "temp");
  const sRain = derive(seed, "rain");
  const temperature = new Float32Array(n);
  const raw = new Float32Array(n);
  const land = 1 - seaLevel || 1;
  // Slope is measured per cell, so scale lift with resolution to keep rain shadows the same size in map terms.
  const lift = p.orographic * (Math.max(w, h) / 128);

  for (let y = 0; y < h; y++) {
    const lat = y / (h - 1);
    let m = 1;
    let prev = seaLevel;
    for (let k = 0; k < w; k++) {
      const x = p.wind === "west" ? k : w - 1 - k;
      const i = y * w + x;
      const alt = Math.max(0, elevation[i]! - seaLevel) / land;
      const t = p.tempNorth + (p.tempSouth - p.tempNorth) * lat - p.lapseRate * alt + 0.06 * fbm(sTemp, x / 24, y / 24, 2);
      temperature[i] = Math.min(1, Math.max(0, t));

      if (ocean[i]) {
        m += (1 - m) * 0.2;
        raw[i] = m * 0.05;
        prev = seaLevel;
        continue;
      }
      const e = Math.max(elevation[i]!, seaLevel);
      const up = Math.max(0, e - prev);
      const r = Math.min(m * 0.8, m * (p.baseRain + up * lift));
      raw[i] = r;
      // Plants and lakes return a little moisture to the air (recycling), so interiors aren't all desert.
      m = m - r + 0.012 * (0.7 - m);
      prev = e;
    }
  }

  // Blur away per-row streaks from the sweep, add texture, normalise on land.
  const blurred = boxBlur(raw, w, h, 2, 2);
  const landVals: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = i % w;
    const y = (i - x) / w;
    blurred[i] = Math.max(0, blurred[i]! * (1 + 0.25 * fbm(sRain, x / 16, y / 16, 3)));
    if (!ocean[i]) landVals.push(blurred[i]!);
  }
  // Raw rain is heavy-tailed (windward coasts get soaked), so compress around the land median
  // with a saturating curve: median land = ~0.42, a fifth of median = ~0.12, seven times = ~0.83.
  const median = landVals.length ? quantile(Float32Array.from(landVals), 0.5) || 1 : 1;
  const rainfall = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = blurred[i]! / median;
    rainfall[i] = r / (r + 1.4);
  }
  return { temperature, rainfall };
};
