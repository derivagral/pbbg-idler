/** Square grid helpers. Cells are indexed i = y * width + x. 8-connected (D8). */
export const DX = [1, 1, 0, -1, -1, -1, 0, 1] as const;
export const DY = [0, 1, 1, 1, 0, -1, -1, -1] as const;
export const DIST = [1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2] as const;

/**
 * Calls fn(neighbourIndex, direction) for each in-bounds D8 neighbour.
 * Written as a callback rather than an allocation so hot loops stay allocation-free.
 */
export const forNeighbours = (w: number, h: number, i: number, fn: (n: number, d: number) => void): void => {
  const x = i % w;
  const y = (i - x) / w;
  for (let d = 0; d < 8; d++) {
    const nx = x + DX[d]!;
    const ny = y + DY[d]!;
    if (nx >= 0 && ny >= 0 && nx < w && ny < h) fn(ny * w + nx, d);
  }
};

/** Value at quantile q (0..1) of a typed array, without mutating it. */
export const quantile = (arr: Float32Array, q: number): number => {
  const s = Float32Array.from(arr).sort();
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))))]!;
};

/** Separable box blur, radius r, `passes` times (3 passes ≈ gaussian). */
export const boxBlur = (src: Float32Array, w: number, h: number, r: number, passes = 2): Float32Array => {
  let a = Float32Array.from(src);
  let b = new Float32Array(src.length);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        let c = 0;
        for (let k = -r; k <= r; k++) {
          const xx = x + k;
          if (xx >= 0 && xx < w) {
            s += a[y * w + xx]!;
            c++;
          }
        }
        b[y * w + x] = s / c;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        let c = 0;
        for (let k = -r; k <= r; k++) {
          const yy = y + k;
          if (yy >= 0 && yy < h) {
            s += b[yy * w + x]!;
            c++;
          }
        }
        a[y * w + x] = s / c;
      }
    }
  }
  return a;
};
