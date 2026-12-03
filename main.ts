// entrypoint: validate entry.png against the gate's hard limits, then copy it to /output.
// Runs offline with no clock and no randomness, so two runs must agree byte for byte.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = here; // main.ts sits at the repository root
const src = join(root, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const fail = (why) => {
  console.error(`entry.png rejected: ${why}`);
  process.exit(1);
};

const blob = readFileSync(src);

// hard cap on payload size
if (blob.length > 1_048_576) fail(`file is ${blob.length} bytes, cap is 1048576`);

// PNG signature must sit at the very front of the stream
const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
for (let i = 0; i < 8; i++) {
  if (blob[i] !== sig[i]) fail(`byte ${i} of the signature is 0x${blob[i].toString(16)}`);
}

// first chunk: a 13-byte IHDR carrying width and height
const chunkLen = blob.readUInt32BE(8);
const chunkType = blob.toString("latin1", 12, 16);
if (chunkLen !== 13 || chunkType !== "IHDR") {
  fail(`first chunk is ${chunkType} (${chunkLen} bytes), expected a 13-byte IHDR`);
}

const w = blob.readUInt32BE(16);
const h = blob.readUInt32BE(20);
if (w > 1024 || h > 1024) fail(`canvas ${w}x${h} exceeds the 1024x1024 limit`);

// copy, unchanged, into the output directory as the only file there
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), blob);

console.log(`entry.png ${w}x${h}, ${blob.length} bytes -> ${outDir}/entry.png`);
