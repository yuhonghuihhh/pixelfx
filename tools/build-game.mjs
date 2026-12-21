#!/usr/bin/env node
// Bundle the side-view game into dist/ for static hosting.

import { mkdir, copyFile, writeFile, cp } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "dist");

await mkdir(OUT, { recursive: true });
await esbuild.build({
  entryPoints: [join(ROOT, "game/app.js")],
  bundle: true,
  format: "esm",
  target: "es2020",
  minify: true,
  outfile: join(OUT, "app.js"),
});
await copyFile(join(ROOT, "game/index.html"), join(OUT, "index.html"));
await copyFile(join(ROOT, "game/style.css"), join(OUT, "style.css"));
await cp(join(ROOT, "game/assets"), join(OUT, "assets"), { recursive: true });
await writeFile(
  join(OUT, "README.txt"),
  "像素对决静态包\n把本目录上传到任意静态托管即可（Nginx / Pages / OSS）。\n入口：index.html\n",
);

console.log(`built → ${OUT}`);
console.log("files: index.html  style.css  app.js  assets/");
