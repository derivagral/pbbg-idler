/**
 * Stage 4: biomes. Moisture = rainfall plus nearness to fresh water, then a
 * Whittaker-style temperature x moisture lookup, with overrides for water,
 * peaks, coasts and wetlands. Climate shifts which biomes appear; water
 * placement is already fixed by hydrology and never changes here.
 */
import { forNeighbours } from "./grid.ts";
import type { Hydrology } from "./hydrology.ts";
import type { WorldParams } from "./params.ts";

export const Biome = {
  DeepOcean: 0,
  Ocean: 1,
  Lake: 2,
  Beach: 3,
  Marsh: 4,
  Tundra: 5,
  Taiga: 6,
  Steppe: 7,
  Grassland: 8,
  TemperateForest: 9,
  TemperateRainforest: 10,
  Desert: 11,
  Savanna: 12,
  TropicalForest: 13,
  Rainforest: 14,
  Mountain: 15,
  Snow: 16,
} as const;
export type BiomeId = (typeof Biome)[keyof typeof Biome];

export interface BiomeInfo {
  id: BiomeId;
  key: string;
  name: string;
  /** Preview colour, 0xRRGGBB. */
  color: number;
  water: boolean;
}

const info = (id: BiomeId, key: string, name: string, color: number, water = false): BiomeInfo => ({ id, key, name, color, water });

export const BIOMES: readonly BiomeInfo[] = [
  info(Biome.DeepOcean, "deep-ocean", "Deep ocean", 0x1b3a5c, true),
  info(Biome.Ocean, "ocean", "Ocean", 0x2c5a85, true),
  info(Biome.Lake, "lake", "Lake", 0x3f78a8, true),
  info(Biome.Beach, "beach", "Beach", 0xd9c98f),
  info(Biome.Marsh, "marsh", "Marsh", 0x5f7d5a),
  info(Biome.Tundra, "tundra", "Tundra", 0x9aa38f),
  info(Biome.Taiga, "taiga", "Taiga", 0x4b6b4f),
  info(Biome.Steppe, "steppe", "Steppe", 0xb5ad7a),
  info(Biome.Grassland, "grassland", "Grassland", 0x8fae5b),
  info(Biome.TemperateForest, "temperate-forest", "Temperate forest", 0x4f8a42),
  info(Biome.TemperateRainforest, "temperate-rainforest", "Temperate rainforest", 0x2f6f45),
  info(Biome.Desert, "desert", "Desert", 0xd6b56c),
  info(Biome.Savanna, "savanna", "Savanna", 0xb7a650),
  info(Biome.TropicalForest, "tropical-forest", "Tropical forest", 0x5a9a3a),
  info(Biome.Rainforest, "rainforest", "Rainforest", 0x2d7a3a),
  info(Biome.Mountain, "mountain", "Mountain", 0x8a8074),
  info(Biome.Snow, "snow", "Snowcap", 0xeef2f3),
];

/** Whittaker lookup for ordinary land. t, m in 0..1. */
const whittaker = (t: number, m: number): BiomeId => {
  if (t < 0.18) return Biome.Tundra;
  if (t < 0.42) return m < 0.2 ? Biome.Steppe : m < 0.4 ? Biome.Grassland : Biome.Taiga;
  if (t < 0.68) return m < 0.14 ? Biome.Desert : m < 0.33 ? Biome.Grassland : m < 0.66 ? Biome.TemperateForest : Biome.TemperateRainforest;
  return m < 0.18 ? Biome.Desert : m < 0.42 ? Biome.Savanna : m < 0.7 ? Biome.TropicalForest : Biome.Rainforest;
};

export interface BiomeField {
  moisture: Float32Array;
  biome: Uint8Array;
}

export const buildBiomes = (
  p: WorldParams,
  elevation: Float32Array,
  seaLevel: number,
  ocean: Uint8Array,
  temperature: Float32Array,
  rainfall: Float32Array,
  hydro: Hydrology,
): BiomeField => {
  const { width: w, height: h } = p;
  const n = w * h;

  // BFS distance (in cells) from fresh water: rivers and lakes.
  const dist = new Float32Array(n).fill(Infinity);
  let queue: number[] = [];
  for (let i = 0; i < n; i++) {
    if (hydro.river[i]! || hydro.lakeId[i]! >= 0) {
      dist[i] = 0;
      queue.push(i);
    }
  }
  for (let d = 1; queue.length && d <= 8; d++) {
    const next: number[] = [];
    for (const c of queue) {
      forNeighbours(w, h, c, (j) => {
        if (dist[j] === Infinity) {
          dist[j] = d;
          next.push(j);
        }
      });
    }
    queue = next;
  }

  const moisture = new Float32Array(n);
  const biome = new Uint8Array(n);
  const land = 1 - seaLevel || 1;
  for (let i = 0; i < n; i++) {
    const near = dist[i] === Infinity ? 0 : 1 / (1 + dist[i]!);
    const m = Math.min(1, rainfall[i]! * 0.8 + near * 0.35);
    moisture[i] = m;

    if (ocean[i]) {
      biome[i] = elevation[i]! < seaLevel * 0.7 ? Biome.DeepOcean : Biome.Ocean;
      continue;
    }
    if (hydro.lakeId[i]! >= 0) {
      biome[i] = Biome.Lake;
      continue;
    }
    const alt = (elevation[i]! - seaLevel) / land;
    const t = temperature[i]!;
    if (alt > 0.72) {
      biome[i] = t < 0.3 || alt > 0.88 ? Biome.Snow : Biome.Mountain;
      continue;
    }
    if (alt > 0.55 && m < 0.5) {
      biome[i] = Biome.Mountain;
      continue;
    }
    // Wetlands: shallow undrained hollows, or wet lowland right beside water.
    if ((hydro.fillDepth[i]! > p.lakeMinDepth * 0.4 && alt < 0.35 && m > 0.35) || (alt < 0.08 && m > 0.75 && dist[i]! <= 1)) {
      if (t > 0.15) {
        biome[i] = Biome.Marsh;
        continue;
      }
    }
    if (alt < 0.03) {
      let coast = false;
      forNeighbours(w, h, i, (j) => {
        if (ocean[j]) coast = true;
      });
      if (coast && t > 0.25) {
        biome[i] = Biome.Beach;
        continue;
      }
    }
    biome[i] = whittaker(t, m);
  }
  return { moisture, biome };
};
