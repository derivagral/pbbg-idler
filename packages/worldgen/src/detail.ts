/**
 * Stage 6: per-player detail.
 *
 * The macro world (height, water, biomes, regions) is shared by everyone for a
 * given world seed. Each player gets their own feature layer on top: what is
 * actually *on* each tile (a grove, a ruin, an ore seam). Same rivers and
 * regions for everybody, different discovery journey.
 *
 * Features are dealt from a shuffle bag per (region, terrain) rather than
 * rolled per tile. A bag holds features in exact proportion to their weights,
 * so every region shows its full spread of features instead of clumping or
 * whiffing on a rare one, which is what makes an early map feel diverse.
 */
import { Biome, type BiomeId } from "./biomes.ts";
import { derive, hash32, prng, shuffle, toSeed, type Seed } from "./rng.ts";
import type { World } from "./world.ts";

export interface FeatureDef {
  id: number;
  key: string;
  name: string;
  /** Rough intent: what kind of activity this tile invites. Draft. */
  kind: "empty" | "gather" | "hunt" | "lore" | "settle" | "hazard";
}

// GUESS: a first-pass vocabulary for feel. Content should own this eventually.
const FEATURE_KEYS: [string, string, FeatureDef["kind"]][] = [
  ["open", "Open ground", "empty"],
  ["grove", "Grove", "gather"],
  ["deadfall", "Deadfall", "gather"],
  ["herb-patch", "Herb patch", "gather"],
  ["game-trail", "Game trail", "hunt"],
  ["den", "Den", "hunt"],
  ["ruin", "Ruin", "lore"],
  ["cairn", "Cairn", "lore"],
  ["ore-seam", "Ore seam", "gather"],
  ["quarry", "Quarry stone", "gather"],
  ["cave", "Cave mouth", "hunt"],
  ["hot-spring", "Hot spring", "lore"],
  ["reed-bed", "Reed bed", "gather"],
  ["bog-iron", "Bog iron", "gather"],
  ["sinkhole", "Sinkhole", "hazard"],
  ["ford", "Ford", "settle"],
  ["fishing-hole", "Fishing hole", "gather"],
  ["mill-site", "Mill site", "settle"],
  ["oasis", "Oasis", "settle"],
  ["dune-field", "Dune field", "hazard"],
  ["tidepool", "Tidepools", "gather"],
  ["wreck", "Wreck", "lore"],
  ["homestead", "Abandoned homestead", "settle"],
  ["ice-cave", "Ice cave", "hunt"],
];
export const FEATURES: readonly FeatureDef[] = FEATURE_KEYS.map(([key, name, kind], id) => ({ id, key, name, kind }));
const F = Object.fromEntries(FEATURES.map((f) => [f.key, f.id])) as Record<string, number>;

type Table = [number, number][];
const t = (...pairs: [string, number][]): Table => pairs.map(([k, w]) => [F[k]!, w]);

const FOREST = t(["open", 10], ["grove", 3], ["deadfall", 2], ["herb-patch", 2], ["game-trail", 2], ["den", 1], ["ruin", 1], ["homestead", 1]);
const PLAINS = t(["open", 12], ["herb-patch", 2], ["game-trail", 3], ["homestead", 2], ["ruin", 1], ["cairn", 1], ["sinkhole", 1]);
const HILLS = t(["open", 9], ["ore-seam", 3], ["quarry", 2], ["cave", 2], ["cairn", 1], ["hot-spring", 1], ["den", 1]);
const COLD = t(["open", 10], ["game-trail", 2], ["cairn", 2], ["ice-cave", 1], ["den", 1], ["ore-seam", 1]);
const DRY = t(["open", 12], ["dune-field", 3], ["ruin", 2], ["oasis", 1], ["sinkhole", 1], ["quarry", 1]);
const WET = t(["open", 10], ["reed-bed", 4], ["bog-iron", 2], ["sinkhole", 2], ["herb-patch", 2], ["ruin", 1]);

const BIOME_TABLES: Partial<Record<BiomeId, Table>> = {
  [Biome.Beach]: t(["open", 8], ["tidepool", 3], ["wreck", 1], ["homestead", 1]),
  [Biome.Marsh]: WET,
  [Biome.Tundra]: COLD,
  [Biome.Snow]: COLD,
  [Biome.Taiga]: FOREST,
  [Biome.TemperateForest]: FOREST,
  [Biome.TemperateRainforest]: FOREST,
  [Biome.TropicalForest]: FOREST,
  [Biome.Rainforest]: FOREST,
  [Biome.Steppe]: PLAINS,
  [Biome.Grassland]: PLAINS,
  [Biome.Savanna]: PLAINS,
  [Biome.Desert]: DRY,
  [Biome.Mountain]: HILLS,
};
/** Pseudo-terrains for river and lakeshore tiles, keyed past the biome ids. */
const RIVER_KEY = 100;
const RIVER_TABLE = t(["open", 6], ["ford", 2], ["fishing-hole", 3], ["mill-site", 1], ["reed-bed", 2]);

/** Splits `count` slots across weights exactly (largest remainder), so a bag is a fair deck. */
const apportion = (table: Table, count: number): number[] => {
  const total = table.reduce((s, [, w]) => s + w, 0);
  const exact = table.map(([, w]) => (w / total) * count);
  const take = exact.map(Math.floor);
  let left = count - take.reduce((s, v) => s + v, 0);
  const order = exact.map((e, k) => [e - Math.floor(e), k] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0; k++, left--) take[order[k % order.length]![1]]!++;
  const out: number[] = [];
  table.forEach(([f], k) => {
    for (let c = 0; c < take[k]!; c++) out.push(f);
  });
  return out;
};

export interface PlayerLayer {
  playerSeed: number;
  /** Feature id per cell; 255 = none (water). */
  feature: Uint8Array;
}

export const NO_FEATURE = 255;

export const generatePlayerLayer = (world: World, playerSeed: Seed): PlayerLayer => {
  const ps = toSeed(playerSeed);
  const { width: w, height: h } = world.params;
  const n = w * h;
  const feature = new Uint8Array(n).fill(NO_FEATURE);

  // Group land cells by (region, terrain) bag key; cell order is deterministic (index order).
  const buckets = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = world.regionId[i]!;
    if (r < 0) continue;
    const b = world.biome[i] as BiomeId;
    const terrain = world.river[i]! ? RIVER_KEY : b;
    const table = terrain === RIVER_KEY ? RIVER_TABLE : BIOME_TABLES[b];
    if (!table) continue;
    const key = r * 128 + terrain;
    let list = buckets.get(key);
    if (!list) buckets.set(key, (list = []));
    list.push(i);
  }
  const bagSeed = derive(ps ^ world.seed, "bags");
  for (const [key, cells] of buckets) {
    const terrain = key % 128;
    const table = terrain === RIVER_KEY ? RIVER_TABLE : BIOME_TABLES[terrain as BiomeId]!;
    const bag = shuffle(apportion(table, cells.length), prng(hash32(bagSeed ^ key)));
    cells.forEach((c, k) => {
      feature[c] = bag[k]!;
    });
  }
  return { playerSeed: ps, feature };
};
