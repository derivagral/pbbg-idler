/**
 * Stage 1: elevation. Warped fBm for the broad land shape, ridged noise for
 * mountain chains gated by a low-frequency "orogeny" mask, then an edge or
 * radial falloff. Sea level comes from a quantile, so the ocean fraction is
 * a parameter rather than a roll of the dice.
 */
import { fbm, ridged, smoothstep } from "./noise.ts";
import { derive } from "./rng.ts";
import { quantile } from "./grid.ts";
import type { WorldParams } from "./params.ts";

export interface HeightField {
  elevation: Float32Array;
  seaLevel: number;
}

export const buildHeight = (seed: number, p: WorldParams): HeightField => {
  const { width: w, height: h } = p;
  const sWarpX = derive(seed, "warp-x");
  const sWarpY = derive(seed, "warp-y");
  const sBase = derive(seed, "base");
  const sBelt = derive(seed, "belt");
  const sRidge = derive(seed, "ridge");
  const scale = 1 / Math.max(w, h);
  const elevation = new Float32Array(w * h);
  let min = Infinity;
  let max = -Infinity;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = x * scale;
      const ny = y * scale;
      const wx = nx + p.warp * fbm(sWarpX, nx * 2, ny * 2, 3) * 0.25;
      const wy = ny + p.warp * fbm(sWarpY, nx * 2, ny * 2, 3) * 0.25;
      const f = p.frequency;

      const base = fbm(sBase, wx * f, wy * f, 5);
      // Mountain belts: ridged noise only where a slow mask is high, so ranges form chains, not speckle.
      const belt = smoothstep(-0.05, 0.45, fbm(sBelt, wx * f * 0.5, wy * f * 0.5, 2));
      const ridge = ridged(sRidge, wx * f * 1.6, wy * f * 1.6, 5);
      let e = base * 0.55 + ridge * belt * p.mountains * 0.9 + belt * 0.1;

      if (p.shape !== "open") {
        // Falloff measured in warped space so coastlines wander instead of tracing the map edge.
        const dx = (wx / (w * scale)) * 2 - 1;
        const dy = (wy / (h * scale)) * 2 - 1;
        const round = Math.sqrt(dx * dx + dy * dy);
        if (p.shape === "island") e -= 0.55 * round * round;
        else e -= 1.1 * smoothstep(0.5, 1.05, 0.5 * Math.max(Math.abs(dx), Math.abs(dy)) + 0.5 * round * Math.SQRT1_2 + 0.15);
      }
      elevation[y * w + x] = e;
      if (e < min) min = e;
      if (e > max) max = e;
    }
  }
  const span = max - min || 1;
  for (let i = 0; i < elevation.length; i++) elevation[i] = (elevation[i]! - min) / span;
  const seaLevel = quantile(elevation, p.oceanFraction);
  // Redistribute land heights towards a cubic so lowlands are broad and peaks are rare, as on real
  // coasts. Polynomial rather than Math.pow, which isn't guaranteed bit-identical across engines.
  const land = 1 - seaLevel;
  for (let i = 0; i < elevation.length; i++) {
    const e = elevation[i]!;
    if (e <= seaLevel) continue;
    const t = (e - seaLevel) / land;
    elevation[i] = seaLevel + land * (t + p.relief * (t * t * t - t));
  }
  return { elevation, seaLevel };
};

/**
 * Ocean = below sea level AND connected to the map edge. Below-sea basins
 * that are enclosed by land are left to hydrology, which turns them into lakes.
 */
export const buildOcean = (elevation: Float32Array, seaLevel: number, w: number, h: number): Uint8Array => {
  const ocean = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (i: number) => {
    if (!ocean[i] && elevation[i]! < seaLevel) {
      ocean[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x);
    seed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    seed(y * w);
    seed(y * w + w - 1);
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) seed(i - 1);
    if (x < w - 1) seed(i + 1);
    if (y > 0) seed(i - w);
    if (y < h - 1) seed(i + w);
  }
  return ocean;
};
