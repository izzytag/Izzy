// Build-time image compression (cleaner-faster audit 2026-12-16).
//
// Demo/guide photos in public/examples + public/guides are camera-size
// (mostly 1920px / 2.5 megapixel, 300-842 KB) but shown at 170-360 px
// on phone. GitHub snapshot pushes are text-only, so the compressed
// files cannot be committed as binaries; instead every build
// generates an 800 px WebP (quality 75) beside each original with a
// NEW "-800" filename, and the code references the -800 files.
// New filenames also beat the 1-year immutable cache on
// /examples/* and /guides/* (nitro.config.ts): returning visitors
// fetch the small file instead of keeping the heavy cached one.
//
// On Vercel/CI the originals (and 3 unreferenced images) are pruned
// from the build workspace after generation, so only the -800 files
// deploy. Locally nothing is deleted; run `bun run images` once so
// `vite dev` can serve the -800 files (they are gitignored).
import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const DIRS = ["public/examples", "public/guides"];
// Referenced nowhere in code (audit 2026-12-16) — never generated,
// pruned from deploys.
const DEAD = new Set(["face-serum.webp", "priya-consultation.webp", "tote-bag.webp"]);
const prune = process.env.VERCEL === "1" || process.env.CI === "true";

let before = 0;
let after = 0;
let count = 0;

for (const dir of DIRS) {
  for (const name of await readdir(dir)) {
    if (!name.endsWith(".webp") || name.endsWith("-800.webp")) continue;
    const src = path.join(dir, name);
    if (DEAD.has(name)) {
      if (prune) await unlink(src);
      continue;
    }
    const out = path.join(dir, name.replace(/\.webp$/, "-800.webp"));
    await sharp(src)
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 75 })
      .toFile(out);
    before += (await stat(src)).size;
    after += (await stat(out)).size;
    count += 1;
    if (prune) await unlink(src);
  }
}

const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;
console.log(
  `compress-public-images: ${count} images ${mb(before)} -> ${mb(after)}` +
    (prune ? " (originals pruned for deploy)" : " (originals kept locally)"),
);
