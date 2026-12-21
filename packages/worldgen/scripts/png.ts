/** Minimal RGBA PNG encoder (Node only): zlib for deflate, table CRC32. No dependencies. */
import { deflateSync } from "node:zlib";

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf: Uint8Array) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]!) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type: string, data: Uint8Array) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  out.set(data, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

export const encodePng = (rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Buffer => {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", new Uint8Array()),
  ]);
};

/** Nearest-neighbour upscale and tile several same-size images into a grid. */
export const sheet = (images: Uint8ClampedArray[], w: number, h: number, cols: number, scale: number, gap = 4) => {
  const rows = Math.ceil(images.length / cols);
  const W = cols * w * scale + (cols - 1) * gap;
  const H = rows * h * scale + (rows - 1) * gap;
  const out = new Uint8ClampedArray(W * H * 4).fill(255);
  images.forEach((img, k) => {
    const ox = (k % cols) * (w * scale + gap);
    const oy = Math.floor(k / cols) * (h * scale + gap);
    for (let y = 0; y < h * scale; y++) {
      for (let x = 0; x < w * scale; x++) {
        const s = ((Math.floor(y / scale) * w + Math.floor(x / scale)) * 4) | 0;
        const d = ((oy + y) * W + ox + x) * 4;
        out[d] = img[s]!;
        out[d + 1] = img[s + 1]!;
        out[d + 2] = img[s + 2]!;
        out[d + 3] = 255;
      }
    }
  });
  return { rgba: out, width: W, height: H };
};
