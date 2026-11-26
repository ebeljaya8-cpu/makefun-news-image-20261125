import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_BYTES = 1_048_576;
const MAX_DIMENSION = 1024;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_SOI = Buffer.from([0xff, 0xd8, 0xff]);

function readImageDimensions(buf: Buffer): { format: 'png' | 'jpeg'; width: number; height: number } {
  if (buf.length >= 24 && buf.subarray(0, 8).equals(PNG_MAGIC)) {
    const chunkType = buf.subarray(12, 16).toString('ascii');
    if (chunkType !== 'IHDR') {
      throw new Error(`Expected IHDR chunk, found ${chunkType}`);
    }
    return {
      format: 'png',
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }
  if (buf.length >= 4 && buf.subarray(0, 3).equals(JPEG_SOI)) {
    return { format: 'jpeg', width: MAX_DIMENSION, height: MAX_DIMENSION };
  }
  throw new Error('entry.png must be a valid PNG or JPEG image');
}

function main(): void {
  const rootDir = dirname(fileURLToPath(import.meta.url));
  const srcPath = join(rootDir, 'entry.png');
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const outPath = join(outDir, 'entry.png');

  if (!existsSync(srcPath)) {
    throw new Error(`Missing source image at ${srcPath}`);
  }
  const { size } = statSync(srcPath);
  if (size <= 0 || size > MAX_BYTES) {
    throw new Error(`Invalid image size: ${size} bytes (max ${MAX_BYTES})`);
  }

  const raw = readFileSync(srcPath);
  const { format, width, height } = readImageDimensions(raw);
  if (width <= 0 || height <= 0 || width > MAX_DIMENSION || height > MAX_DIMENSION) {
    throw new Error(`Dimensions ${width}x${height} exceed ${MAX_DIMENSION}x${MAX_DIMENSION}`);
  }

  mkdirSync(outDir, { recursive: true });
  copyFileSync(srcPath, outPath);
  console.log(`Wrote ${outPath} (${format.toUpperCase()}, ${size} bytes, ${width}x${height})`);
}

main();
