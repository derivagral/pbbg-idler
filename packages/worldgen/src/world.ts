/**
 * The pipeline: (seed, params) => World. Pure and deterministic, no game state.
 *
 *   height -> ocean -> climate -> hydrology -> biomes -> regions
 *
 * Bump GENERATOR_VERSION whenever output for an existing seed changes, so
 * stored worlds can tell they were made by an older generator.
 */
import { buildBiomes } from "./biomes.ts";
import { buildClimate } from "./climate.ts";
import { buildHeight, buildOcean } from "./height.ts";
import { buildHydrology, type Lake } from "./hydrology.ts";
import { resolveParams, type WorldParams } from "./params.ts";
import { buildRegions, type Region } from "./regions.ts";
import { toSeed, type Seed } from "./rng.ts";

export const GENERATOR_VERSION = 1;

export interface World {
  version: number;
  seed: number;
  params: WorldParams;
  seaLevel: number;
  elevation: Float32Array;
  ocean: Uint8Array;
  temperature: Float32Array;
  rainfall: Float32Array;
  moisture: Float32Array;
  receiver: Int32Array;
  flux: Float32Array;
  fillDepth: Float32Array;
  lakeId: Int32Array;
  lakes: Lake[];
  river: Uint8Array;
  biome: Uint8Array;
  regionId: Int32Array;
  regions: Region[];
}

export const generateWorld = (seed: Seed, params: Partial<WorldParams> = {}): World => {
  const s = toSeed(seed);
  const p = resolveParams(params);
  const { elevation, seaLevel } = buildHeight(s, p);
  const ocean = buildOcean(elevation, seaLevel, p.width, p.height);
  const { temperature, rainfall } = buildClimate(s, p, elevation, ocean, seaLevel);
  const hydro = buildHydrology(p, elevation, ocean, rainfall);
  const { moisture, biome } = buildBiomes(p, elevation, seaLevel, ocean, temperature, rainfall, hydro);
  const { regionId, regions } = buildRegions(p, elevation, temperature, moisture, biome, ocean, hydro);
  return {
    version: GENERATOR_VERSION,
    seed: s,
    params: p,
    seaLevel,
    elevation,
    ocean,
    temperature,
    rainfall,
    moisture,
    receiver: hydro.receiver,
    flux: hydro.flux,
    fillDepth: hydro.fillDepth,
    lakeId: hydro.lakeId,
    lakes: hydro.lakes,
    river: hydro.river,
    biome,
    regionId,
    regions,
  };
};

/** FNV-1a over every output array: a cheap fingerprint for determinism checks and cache keys. */
export const worldHash = (world: World): string => {
  let h = 0x811c9dc5;
  const eat = (a: ArrayBufferView) => {
    const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i]!, 0x01000193);
  };
  for (const a of [world.elevation, world.ocean, world.rainfall, world.river, world.lakeId, world.biome, world.regionId]) eat(a);
  return (h >>> 0).toString(16).padStart(8, "0");
};
