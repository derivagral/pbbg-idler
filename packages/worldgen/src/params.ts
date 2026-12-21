/** Generator parameters. Everything has a default; callers override what they care about. */
export interface WorldParams {
  width: number;
  height: number;

  // ---- height ----
  /** "continent": land mass with ocean along the edges. "island": one central island. "open": no edge falloff. */
  shape: "continent" | "island" | "open";
  /** Fraction of cells below sea level (before lakes). Set by quantile, so it holds for every seed. */
  oceanFraction: number;
  /** Base noise frequency in features per map width. Higher = more, smaller landmasses. */
  frequency: number;
  /** Strength of ridged mountain chains, 0..1+. */
  mountains: number;
  /** Land height redistribution, 0..1: 0 = raw noise, 1 = cubic (broad lowlands, rare peaks). */
  relief: number;
  /** Domain warp strength; bends coasts and ridges so they look less grid-aligned. */
  warp: number;

  // ---- climate ----
  /** Temperature 0..1 at the top and bottom rows (think latitude). */
  tempNorth: number;
  tempSouth: number;
  /** Temperature lost from sea level to the highest peak. */
  lapseRate: number;
  /** Prevailing wind; mountains cast rain shadows downwind. */
  wind: "west" | "east";
  /** Fraction of carried moisture rained out per land cell on flat ground. */
  baseRain: number;
  /** How strongly upslope wind wrings out rain (orographic lift). */
  orographic: number;

  // ---- hydrology (areas in 128x128-map cells; see areaScale) ----
  /** Minimum fill depth (in elevation units, 0..1) for a filled depression to become a lake. */
  lakeMinDepth: number;
  /** Lakes smaller than this (cells) become marsh instead. */
  lakeMinArea: number;
  /** Flux, in "cells of average rainfall", for a cell to count as a river. Width tiers at 4x and 16x. */
  riverThreshold: number;

  // ---- regions (areas in 128x128-map cells; see areaScale) ----
  /** A sub-catchment splits off as its own region once it drains this many cells. */
  regionTargetArea: number;
  /** Regions smaller than this merge into the neighbour they share the longest border with. */
  regionMinArea: number;
}

export const DEFAULT_PARAMS: WorldParams = {
  width: 128,
  height: 128,
  shape: "continent",
  oceanFraction: 0.42,
  frequency: 3,
  mountains: 0.85,
  relief: 0.6,
  warp: 0.35,
  tempNorth: 0.25,
  tempSouth: 0.85,
  lapseRate: 0.55,
  wind: "west",
  baseRain: 0.012,
  orographic: 22,
  lakeMinDepth: 0.006,
  lakeMinArea: 4,
  riverThreshold: 30,
  regionTargetArea: 260,
  regionMinArea: 90,
};

/**
 * Width/height set resolution, not world size: noise frequency is per map width, so a 256 map
 * is the same world as a 128 map in finer detail. Area-like params are written for a 128x128
 * map and scaled by this factor.
 */
export const areaScale = (p: WorldParams): number => (p.width * p.height) / (128 * 128);

export const resolveParams = (p: Partial<WorldParams> = {}): WorldParams => ({ ...DEFAULT_PARAMS, ...p });
