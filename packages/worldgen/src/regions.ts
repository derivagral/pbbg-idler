/**
 * Stage 5: regions from watersheds.
 *
 * Walking the drainage tree upstream-first, a cell becomes a region root once
 * its not-yet-claimed catchment reaches `regionTargetArea`, and every coastal
 * outlet is a root. Each cell then belongs to the first root downstream of it.
 * The result: region borders run along ridgelines (drainage divides), rivers
 * run through regions rather than along their edges, and every region knows
 * which region its water flows into. That gives a natural "upriver = further,
 * harder, older" progression axis for farm targets.
 *
 * Small coastal fragments merge into the neighbour they share the most border with.
 */
import { forNeighbours } from "./grid.ts";
import type { Hydrology } from "./hydrology.ts";
import { BIOMES, type BiomeId } from "./biomes.ts";
import { areaScale, type WorldParams } from "./params.ts";

export interface Region {
  id: number;
  area: number;
  /** Centroid in cell coordinates. */
  cx: number;
  cy: number;
  meanElevation: number;
  meanTemperature: number;
  meanMoisture: number;
  /** Cell counts per biome id. */
  biomeCounts: number[];
  dominantBiome: BiomeId;
  /** Region this one's main outlet drains into; -1 = the sea. */
  downstream: number;
  /** Cell where the region's main water leaves it. */
  outlet: number;
  /** Largest river size inside the region (0..3). */
  maxRiver: number;
  lakeIds: number[];
  /** Adjacent region ids, ascending. */
  neighbours: number[];
  /** Steps downstream to the sea: 0 for coastal regions. A ready-made "remoteness" axis.
   *  Ids are ordered by depth, so `downstream < id` always holds. */
  depth: number;
}

export interface RegionField {
  regionId: Int32Array;
  regions: Region[];
}

export const buildRegions = (
  p: WorldParams,
  elevation: Float32Array,
  temperature: Float32Array,
  moisture: Float32Array,
  biome: Uint8Array,
  ocean: Uint8Array,
  hydro: Hydrology,
): RegionField => {
  const { width: w, height: h } = p;
  const n = w * h;
  const { receiver, upstreamOrder: up } = hydro;
  const L = up.length;

  // 1. Cut the drainage tree into sub-catchments.
  // Lakes never split: only a lake's outlet may be a root, so the whole lake lands in one region.
  const scale = areaScale(p);
  const target = p.regionTargetArea * scale;
  const minArea = p.regionMinArea * scale;
  const lakeOutlet = new Uint8Array(n);
  for (const lake of hydro.lakes) lakeOutlet[lake.outlet] = 1;
  const pending = new Float64Array(n);
  const root = new Uint8Array(n);
  for (let k = 0; k < L; k++) {
    const i = up[k]!;
    pending[i]! += 1;
    const r = receiver[i]!;
    const splittable = hydro.lakeId[i]! < 0 || lakeOutlet[i];
    if (r < 0 || ocean[r] || (splittable && pending[i]! >= target)) root[i] = 1;
    else pending[r]! += pending[i]!;
  }

  // 2. Label downstream-first so every receiver is labelled before its donors.
  const raw = new Int32Array(n).fill(-1);
  let count = 0;
  for (let k = L - 1; k >= 0; k--) {
    const i = up[k]!;
    raw[i] = root[i] ? count++ : raw[receiver[i]!]!;
  }

  // 3. Merge fragments with union-find, repeating until stable.
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const find = (a: number): number => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]!]!;
      a = parent[a]!;
    }
    return a;
  };
  for (let pass = 0; pass < 6; pass++) {
    const area = new Int32Array(count);
    for (let k = 0; k < L; k++) area[find(raw[up[k]!]!)]!++;
    const border = new Map<number, Map<number, number>>();
    for (let k = 0; k < L; k++) {
      const i = up[k]!;
      const a = find(raw[i]!);
      if (area[a]! >= minArea) continue;
      forNeighbours(w, h, i, (j) => {
        if (raw[j]! < 0) return;
        const b = find(raw[j]!);
        if (b === a) return;
        let m = border.get(a);
        if (!m) border.set(a, (m = new Map()));
        m.set(b, (m.get(b) ?? 0) + 1);
      });
    }
    if (!border.size) break;
    // Merge smallest first; ties broken by id so the result is order-independent.
    const smalls = [...border.keys()].sort((a, b) => area[a]! - area[b]! || a - b);
    for (const a of smalls) {
      if (find(a) !== a) continue;
      let best = -1;
      let bestCount = -1;
      for (const [b, c] of border.get(a)!) {
        const fb = find(b);
        if (fb === a) continue;
        if (c > bestCount || (c === bestCount && fb < best)) {
          best = fb;
          bestCount = c;
        }
      }
      if (best >= 0) parent[a] = best;
    }
  }

  // 4. Compact ids in downstream-first order, so ids are stable and coastal regions come first.
  const compact = new Int32Array(count).fill(-1);
  let next = 0;
  const regionId = new Int32Array(n).fill(-1);
  for (let k = L - 1; k >= 0; k--) {
    const i = up[k]!;
    const a = find(raw[i]!);
    if (compact[a] === -1) compact[a] = next++;
    regionId[i] = compact[a]!;
  }

  // 5. Stats.
  const regions: Region[] = Array.from({ length: next }, (_, id) => ({
    id,
    area: 0,
    cx: 0,
    cy: 0,
    meanElevation: 0,
    meanTemperature: 0,
    meanMoisture: 0,
    biomeCounts: new Array<number>(BIOMES.length).fill(0),
    dominantBiome: 0 as BiomeId,
    downstream: -1,
    outlet: -1,
    maxRiver: 0,
    lakeIds: [],
    neighbours: [],
    depth: 0,
  }));
  const nbrs = Array.from({ length: next }, () => new Set<number>());
  for (let k = 0; k < L; k++) {
    const i = up[k]!;
    const r = regions[regionId[i]!]!;
    const x = i % w;
    r.area++;
    r.cx += x;
    r.cy += (i - x) / w;
    r.meanElevation += elevation[i]!;
    r.meanTemperature += temperature[i]!;
    r.meanMoisture += moisture[i]!;
    r.biomeCounts[biome[i]!]!++;
    if (hydro.river[i]! > r.maxRiver) r.maxRiver = hydro.river[i]!;
    const lk = hydro.lakeId[i]!;
    if (lk >= 0 && !r.lakeIds.includes(lk)) r.lakeIds.push(lk);
    const rc = receiver[i]!;
    const leaves = rc < 0 || regionId[rc] !== r.id;
    if (leaves && (r.outlet < 0 || hydro.flux[i]! > hydro.flux[r.outlet]!)) {
      r.outlet = i;
      r.downstream = rc < 0 || ocean[rc] ? -1 : regionId[rc]!;
    }
    forNeighbours(w, h, i, (j) => {
      const o = regionId[j]!;
      if (o >= 0 && o !== r.id) nbrs[r.id]!.add(o);
    });
  }
  for (const r of regions) {
    const a = r.area || 1;
    r.cx /= a;
    r.cy /= a;
    r.meanElevation /= a;
    r.meanTemperature /= a;
    r.meanMoisture /= a;
    r.lakeIds.sort((x, y) => x - y);
    r.neighbours = [...nbrs[r.id]!].sort((x, y) => x - y);
    let best = 0;
    r.biomeCounts.forEach((c, b) => {
      if (c > r.biomeCounts[best]!) best = b;
    });
    r.dominantBiome = best as BiomeId;
  }
  // Depth: hops downstream to the sea. Merging can give a region several exits, so guard against
  // the (rare) case where two regions' main outlets point at each other: cut the loop at the sea.
  const state = new Uint8Array(next); // 0 new, 1 on current path, 2 done
  for (const start of regions) {
    const path: Region[] = [];
    let r: Region | undefined = start;
    while (r && state[r.id] === 0) {
      state[r.id] = 1;
      path.push(r);
      r = r.downstream >= 0 ? regions[r.downstream] : undefined;
    }
    if (r && state[r.id] === 1) {
      path[path.length - 1]!.downstream = -1;
      r = undefined;
    }
    let d = r ? r.depth + 1 : 0;
    for (let k = path.length - 1; k >= 0; k--, d++) {
      path[k]!.depth = d;
      state[path[k]!.id] = 2;
    }
  }

  // Final ids: sorted by depth then first-seen order, so coastal regions come first and a
  // region always drains into a lower id. Callers can rely on that for progression.
  const perm = [...regions].sort((a, b) => a.depth - b.depth || a.id - b.id);
  const remap = new Int32Array(next);
  perm.forEach((r, k) => (remap[r.id] = k));
  for (let i = 0; i < n; i++) if (regionId[i]! >= 0) regionId[i] = remap[regionId[i]!]!;
  for (const r of perm) {
    r.id = remap[r.id]!;
    if (r.downstream >= 0) r.downstream = remap[r.downstream]!;
    r.neighbours = r.neighbours.map((x) => remap[x]!).sort((x, y) => x - y);
  }
  return { regionId, regions: perm };
};
