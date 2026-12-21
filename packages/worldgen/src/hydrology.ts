/**
 * Stage 3: drainage. This is the backbone that keeps the world coherent.
 *
 * 1. Priority-flood (Barnes et al. 2014, epsilon variant) from the ocean
 *    inward. Every depression is raised to its spill height plus a tiny
 *    gradient, so every land cell has a strictly lower neighbour and water
 *    always reaches the sea.
 * 2. Each land cell drains to its steepest-descent D8 neighbour on the filled
 *    surface. That is a tree rooted at the coast.
 * 3. Flux = rainfall summed over each cell's catchment. Because the flood pops
 *    cells in non-decreasing filled height, its reverse pop order is an
 *    upstream-first topological order, so accumulation is one linear pass.
 * 4. Rivers are cells whose flux passes a threshold. Lakes are the filled
 *    depressions deep and wide enough to keep; they spill into their outlet
 *    river. So rivers start in wet mountains and end in lakes or the sea, by
 *    construction, never as a random tile.
 */
import { DIST, forNeighbours } from "./grid.ts";
import { MinHeap } from "./heap.ts";
import { areaScale, type WorldParams } from "./params.ts";

const EPS = 1e-7;

export interface Lake {
  id: number;
  area: number;
  /** Water surface elevation. */
  level: number;
  /** Cell the lake spills out of (its outlet river starts at this cell's receiver). */
  outlet: number;
  /** Total flux leaving the lake. */
  outflow: number;
}

export interface Hydrology {
  /** Index of the cell each land cell drains into; -1 for ocean and outlets. */
  receiver: Int32Array;
  /** Land cells in upstream-first order (every cell appears before its receiver). */
  upstreamOrder: Int32Array;
  /** Accumulated rainfall, in cells-of-average-rain at this resolution. */
  flux: Float32Array;
  /** Water depth if the depression were filled to its spill point (0 = not in a depression). */
  fillDepth: Float32Array;
  /** Lake id per cell, -1 if none. */
  lakeId: Int32Array;
  lakes: Lake[];
  /** River size per cell: 0 none, 1 stream, 2 river, 3 great river. Never set on lake/ocean cells. */
  river: Uint8Array;
}

export const buildHydrology = (
  p: WorldParams,
  elevation: Float32Array,
  ocean: Uint8Array,
  rainfall: Float32Array,
): Hydrology => {
  const { width: w, height: h } = p;
  const n = w * h;
  const filled = new Float64Array(n);
  const visited = new Uint8Array(n);
  const heap = new MinHeap(n);
  const popOrder = new Int32Array(n);
  let landCount = 0;

  // Seed the flood with ocean cells that touch land. With no ocean at all, the map edge drains.
  let anyOcean = false;
  for (let i = 0; i < n; i++) {
    if (!ocean[i]) continue;
    anyOcean = true;
    visited[i] = 1;
    filled[i] = elevation[i]!;
    let coastal = false;
    forNeighbours(w, h, i, (j) => {
      if (!ocean[j]) coastal = true;
    });
    if (coastal) heap.push(i, elevation[i]!);
  }
  if (!anyOcean) {
    for (let i = 0; i < n; i++) {
      const x = i % w;
      const y = (i - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        visited[i] = 1;
        filled[i] = elevation[i]!;
        heap.push(i, elevation[i]!);
      }
    }
  }

  while (heap.size) {
    const c = heap.pop();
    if (!ocean[c]) popOrder[landCount++] = c;
    const fc = filled[c]!;
    forNeighbours(w, h, c, (j) => {
      if (visited[j]) return;
      visited[j] = 1;
      filled[j] = Math.max(elevation[j]!, fc + EPS);
      heap.push(j, filled[j]!);
    });
  }

  // Steepest descent on the filled surface.
  const receiver = new Int32Array(n).fill(-1);
  for (let k = 0; k < landCount; k++) {
    const i = popOrder[k]!;
    let best = -1;
    let bestDrop = 0;
    const fi = filled[i]!;
    forNeighbours(w, h, i, (j, d) => {
      const drop = (fi - filled[j]!) / DIST[d]!;
      if (drop > bestDrop) {
        bestDrop = drop;
        best = j;
      }
    });
    receiver[i] = best;
  }

  const upstreamOrder = new Int32Array(landCount);
  for (let k = 0; k < landCount; k++) upstreamOrder[k] = popOrder[landCount - 1 - k]!;

  // Flux, normalised so 1.0 = one cell of average land rain.
  let rainSum = 0;
  for (let k = 0; k < landCount; k++) rainSum += rainfall[upstreamOrder[k]!]!;
  const unit = landCount && rainSum ? landCount / rainSum : 1;
  const flux = new Float32Array(n);
  for (let k = 0; k < landCount; k++) {
    const i = upstreamOrder[k]!;
    flux[i] += rainfall[i]! * unit;
    const r = receiver[i]!;
    if (r >= 0 && !ocean[r]) flux[r] += flux[i]!;
  }

  // Lakes: connected filled depressions that are deep and big enough.
  const fillDepth = new Float32Array(n);
  for (let i = 0; i < n; i++) if (!ocean[i]) fillDepth[i] = Math.max(0, filled[i]! - elevation[i]!);
  const lakeId = new Int32Array(n).fill(-1);
  const lakes: Lake[] = [];
  const candidate = (i: number) => !ocean[i] && fillDepth[i]! > EPS * 1e3;
  const stack: number[] = [];
  const comp: number[] = [];
  const seen = new Uint8Array(n);
  for (let k = 0; k < landCount; k++) {
    const s = popOrder[k]!;
    if (seen[s] || !candidate(s)) continue;
    // A basin is the connected set of raised cells; keep it if its deepest point clears lakeMinDepth.
    comp.length = 0;
    stack.push(s);
    seen[s] = 1;
    let maxDepth = 0;
    while (stack.length) {
      const c = stack.pop()!;
      comp.push(c);
      if (fillDepth[c]! > maxDepth) maxDepth = fillDepth[c]!;
      forNeighbours(w, h, c, (j) => {
        if (!seen[j] && candidate(j)) {
          seen[j] = 1;
          stack.push(j);
        }
      });
    }
    if (maxDepth < p.lakeMinDepth) continue;
    // Water sits on cells actually below the spill level, not on the epsilon ramp around it.
    const wet = comp.filter((c) => fillDepth[c]! > p.lakeMinDepth * 0.25);
    if (wet.length < p.lakeMinArea * areaScale(p)) continue;
    const id = lakes.length;
    let outlet = wet[0]!;
    let level = 0;
    for (const c of wet) {
      lakeId[c] = id;
      if (filled[c]! > level) level = filled[c]!;
    }
    // Outlet: the lake cell with the highest flux whose receiver leaves the lake.
    for (const c of wet) {
      const r = receiver[c]!;
      if ((r < 0 || lakeId[r] !== id) && flux[c]! >= flux[outlet]!) outlet = c;
    }
    lakes.push({ id, area: wet.length, level, outlet, outflow: flux[outlet]! });
  }

  const river = new Uint8Array(n);
  const t = p.riverThreshold * areaScale(p);
  for (let k = 0; k < landCount; k++) {
    const i = upstreamOrder[k]!;
    if (lakeId[i]! >= 0) continue;
    const f = flux[i]!;
    river[i] = f >= t * 16 ? 3 : f >= t * 4 ? 2 : f >= t ? 1 : 0;
  }

  return { receiver, upstreamOrder, flux, fillDepth, lakeId, lakes, river };
};
