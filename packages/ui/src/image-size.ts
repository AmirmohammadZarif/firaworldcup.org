import { existsSync, openSync, readSync, closeSync } from "node:fs";
import { join } from "node:path";

/**
 * The pixel size of an image under the site's `public/` folder, read from its
 * file header at build time.
 *
 * Posters and covers come in every shape — A-series portrait posters, square
 * social graphics, wide photographs, phone screenshots — and the components
 * that show them lay out differently for each. Knowing the shape before the
 * page renders means the layout is right on first paint, with no script and no
 * jump when the image arrives.
 *
 * Deliberately dependency-free: `sharp` is an optional install that is often
 * absent (and cannot run in every serverless function), while reading the
 * first few kilobytes of a PNG, JPEG, GIF or WebP is a few dozen lines.
 *
 * Returns `undefined` for anything it cannot read — a remote URL, a missing
 * file, an SVG, the TinaCMS live-preview server where `public/` is not on
 * disk. Callers must treat that as "shape unknown" and fall back to a layout
 * that suits any image.
 */

export interface ImageSize {
  width: number;
  height: number;
}

const cache = new Map<string, ImageSize | undefined>();

/** Bytes to read: enough for every JPEG we ship to reach its SOF marker. */
const HEAD = 256 * 1024;

export function imageSize(src: string | undefined, root = process.cwd()): ImageSize | undefined {
  if (!src || !src.startsWith("/") || src.startsWith("//")) return undefined;
  if (cache.has(src)) return cache.get(src);

  let size: ImageSize | undefined;
  try {
    const path = join(root, "public", decodeURIComponent(src.split(/[?#]/)[0]));
    if (existsSync(path)) {
      const fd = openSync(path, "r");
      try {
        const buf = Buffer.alloc(HEAD);
        const read = readSync(fd, buf, 0, HEAD, 0);
        size = parse(buf.subarray(0, read));
      } finally {
        closeSync(fd);
      }
    }
  } catch {
    size = undefined;
  }

  cache.set(src, size);
  return size;
}

function parse(b: Buffer): ImageSize | undefined {
  // PNG: fixed IHDR position.
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47) {
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  }

  // GIF
  if (b.length >= 10 && b.toString("ascii", 0, 3) === "GIF") {
    return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  }

  // WebP: lossy, lossless and extended each keep the size somewhere else.
  if (b.length >= 30 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const chunk = b.toString("ascii", 12, 16);
    if (chunk === "VP8 ") {
      return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === "VP8L") {
      const bits = b.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8X") {
      return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
    }
    return undefined;
  }

  // JPEG: walk the segments to the first start-of-frame marker.
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = b[i + 1];
      // SOF0–SOF15, excluding DHT (C4), JPG (C8) and DAC (CC).
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        const size = { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
        return orient(b, size);
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }

  return undefined;
}

/**
 * Phones save portrait photos as landscape pixels plus an EXIF "rotate 90°"
 * flag, and browsers honour the flag. Swap the axes when it says so, or a
 * portrait photo would be laid out as a landscape one.
 */
function orient(b: Buffer, size: ImageSize): ImageSize {
  const exif = b.indexOf("Exif\0\0", 0, "binary");
  if (exif < 0 || exif > 64 * 1024) return size;
  const tiff = exif + 6;
  if (tiff + 8 > b.length) return size;
  const le = b.toString("ascii", tiff, tiff + 2) === "II";
  const u16 = (o: number) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
  const u32 = (o: number) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
  const ifd = tiff + u32(tiff + 4);
  if (ifd + 2 > b.length) return size;
  const entries = u16(ifd);
  for (let n = 0; n < entries; n++) {
    const entry = ifd + 2 + n * 12;
    if (entry + 12 > b.length) break;
    if (u16(entry) === 0x0112) {
      const value = u16(entry + 8);
      return value >= 5 && value <= 8 ? { width: size.height, height: size.width } : size;
    }
  }
  return size;
}

/**
 * The broad shape of an image, which is what layouts branch on.
 *
 * - `portrait`: taller than 0.9:1 — event posters, flyers, phone screenshots
 * - `square`: roughly square — social-media graphics
 * - `landscape`: wider than 1.2:1 — photographs, banners
 */
export type Shape = "portrait" | "square" | "landscape";

export function shapeOf(size: ImageSize | undefined): Shape | undefined {
  if (!size || !size.width || !size.height) return undefined;
  const ratio = size.width / size.height;
  if (ratio < 0.9) return "portrait";
  if (ratio <= 1.2) return "square";
  return "landscape";
}
