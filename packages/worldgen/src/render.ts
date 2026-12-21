/**
 * Renders a world layer to RGBA bytes (w * h * 4). The output drops straight
 * into `new ImageData(rgba, w, h)` in a browser, or into the PNG writer in Node.
 */
import { BIOMES } from "./biomes.ts";
import { FEATURES, NO_FEATURE, type FeatureDef, type PlayerLayer } from "./detail.ts";
import { hash32 } from "./rng.ts";
import type { World } from "./world.ts";

export type Layer = "terrain" | "elevation" | "rainfall" | "regions" | "features";

const RIVER = [0, 0x4f8fc8, 0x3a7ab8, 0x2b66a3];
const FEATURE_COLORS: Record<FeatureDef["kind"], number> = {
  empty: 0x777777,
  gather: 0x7ee07e,
  hunt: 0xe0785a,
  lore: 0xc9a0ff,
  settle: 0xffd25a,
  hazard: 0xff4a6a,
};

export const renderLayer = (world: World, layer: Layer, player?: PlayerLayer): Uint8ClampedArray => {
  const { width: w, height: h } = world.params;
  const out = new Uint8ClampedArray(w * h * 4);
  const { elevation: e } = world;
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const y = (i - x) / w;
    // Hillshade from the north-west, on land only.
    const ex = e[y * w + Math.min(w - 1, x + 1)]! - e[y * w + Math.max(0, x - 1)]!;
    const ey = e[Math.min(h - 1, y + 1) * w + x]! - e[Math.max(0, y - 1) * w + x]!;
    const shade = world.ocean[i] ? 1 : Math.min(1.3, Math.max(0.6, 1 - (ex + ey) * 6));
    let c: number;
    switch (layer) {
      case "elevation": {
        const v = Math.round(e[i]! * 255);
        c = world.ocean[i] ? (20 << 16) | (40 << 8) | Math.min(255, 60 + v) : (v << 16) | (v << 8) | v;
        break;
      }
      case "rainfall": {
        const v = world.rainfall[i]!;
        c = world.ocean[i] ? 0x223344 : (Math.round(220 - v * 180) << 16) | (Math.round(200 - v * 60) << 8) | Math.round(120 + v * 120);
        break;
      }
      case "regions": {
        const r = world.regionId[i]!;
        c = r < 0 ? 0x1e2a36 : hash32(r + 7) & 0xffffff | 0x404040;
        if (r >= 0) {
          const right = x + 1 < w ? world.regionId[i + 1]! : r;
          const down = y + 1 < h ? world.regionId[i + w]! : r;
          if (right !== r || down !== r) c = 0x111111;
        }
        break;
      }
      case "features": {
        const f = player?.feature[i] ?? NO_FEATURE;
        const base = BIOMES[world.biome[i]!]!.color;
        c = f === NO_FEATURE || FEATURES[f]!.key === "open" ? dim(base) : FEATURE_COLORS[FEATURES[f]!.kind];
        break;
      }
      default:
        c = BIOMES[world.biome[i]!]!.color;
    }
    if (world.river[i] && layer !== "features") c = RIVER[world.river[i]!]!;
    const s = layer === "terrain" || layer === "features" ? shade : 1;
    out[i * 4] = ((c >> 16) & 255) * s;
    out[i * 4 + 1] = ((c >> 8) & 255) * s;
    out[i * 4 + 2] = (c & 255) * s;
    out[i * 4 + 3] = 255;
  }
  return out;
};

const dim = (c: number) => {
  const f = (v: number) => Math.round(v * 0.6 + 20);
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
