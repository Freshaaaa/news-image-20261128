// news-image-20261128 entrypoint (Node 22, standard library only).
// The front page is rendered by build-image.py into entry.png — a
// deterministic PIL drawing of the 40 verified 28-Nov-2026 stories, in
// real DejaVu fonts, in the news-20 layout. This program only verifies
// the bytes and copies them to the output directory.
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PNG_SIGNATURE = "89504e470d0a1a0a";

function die(message: string): never {
  throw new Error(`entry: ${message}`);
}

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");
if (!existsSync(source)) die("entry.png is missing next to main.ts");

const bytes = readFileSync(source);
if (bytes.subarray(0, 8).toString("hex") !== PNG_SIGNATURE) {
  die("entry.png does not start with the PNG signature");
}
const digest = createHash("sha256").update(bytes).digest("hex");

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
const target = join(outDir, "entry.png");
copyFileSync(source, target);
if (statSync(target).size !== bytes.length) {
  die("copied entry.png has the wrong size");
}
console.log(`wrote ${target} (${bytes.length} bytes, sha256 ${digest})`);
