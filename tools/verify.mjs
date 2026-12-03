// Structural audit of entry.png: re-implements the checks the gate does,
// using nothing outside the Node standard library.
// Usage: node tools/verify.mjs [path-to-png]   (default: entry.png at repo root)
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

const here = dirname(fileURLToPath(import.meta.url));
const arg = process.argv[2];
const target = arg ? resolve(arg) : join(resolve(here, ".."), "entry.png");

const bail = (why) => {
  console.error(`invalid: ${why}`);
  process.exit(1);
};

// --- CRC32 with a computed table (no dependencies) ---
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const png = readFileSync(target);
const seen = { size: png.length };

if (png.length > 1_048_576) bail(`file is ${png.length} bytes, over the 1048576 cap`);
seen.bytes = png.length;

const magic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (!png.subarray(0, 8).equals(magic)) bail("PNG signature missing or corrupted");

// --- walk every chunk, checking length, type and CRC ---
const chunks = [];
let off = 8;
while (off < png.length) {
  if (off + 8 > png.length) bail(`truncated chunk header at offset ${off}`);
  const len = png.readUInt32BE(off);
  const type = png.toString("latin1", off + 4, off + 8);
  // layout: [length 4][type 4][data len][crc 4]
  const data = png.subarray(off + 8, off + 8 + len);
  if (data.length !== len) bail(`chunk ${type} claims ${len} data bytes but file ends early`);
  const stored = png.readUInt32BE(off + 8 + len);
  const actual = crc32(png.subarray(off + 4, off + 8 + len));
  if (stored !== actual) bail(`CRC mismatch in chunk ${type}`);
  chunks.push({ type, data });
  off += 12 + len;
  if (type === "IEND") break;
}
if (chunks[chunks.length - 1].type !== "IEND") bail("no IEND chunk found");
if (off !== png.length) bail(`${png.length - off} stray bytes after IEND`);

// --- IHDR: dimensions, bit depth, colour type ---
const ihdr = chunks.find((c) => c.type === "IHDR");
if (!ihdr || ihdr.data.length !== 13) bail("IHDR absent or wrong size");
const width = ihdr.data.readUInt32BE(0);
const height = ihdr.data.readUInt32BE(4);
const depth = ihdr.data[8];
const color = ihdr.data[9];
if (width > 1024 || height > 1024) bail(`dimensions ${width}x${height} over 1024x1024`);

const channelsFor = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const channels = channelsFor[color];
if (!channels) bail(`colour type ${color} is not a valid PNG colour type`);

// --- inflate the IDAT stream and compare with the raw-scanline size ---
const raw = Buffer.concat(chunks.filter((c) => c.type === "IDAT").map((c) => c.data));
if (raw.length === 0) bail("no IDAT chunks");
const scan = Math.ceil((width * channels * depth) / 8);
const expect = height * (1 + scan);
let pixels;
try {
  pixels = inflateSync(raw);
} catch (e) {
  bail(`IDAT does not inflate: ${e.message}`);
}
if (pixels.length !== expect) {
  bail(`inflated pixel stream is ${pixels.length} bytes, IHDR implies ${expect}`);
}

console.log(
  `valid: 1  ${width}x${height} depth=${depth} color=${color} ` +
    `chunks=${chunks.length} raw=${pixels.length}/${expect} bytes=${png.length}`
);
