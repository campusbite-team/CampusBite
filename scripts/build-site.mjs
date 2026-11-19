#!/usr/bin/env node
/**
 * Render `site/` into `dist/` with deployment values substituted.
 *
 *   FIGMA_URL    – public Figma file (open access)
 *   BEHANCE_URL  – published Behance case study
 *
 * Values come from the process environment; a local `.env` file is read as a
 * convenience when the variable is not already set. A missing or non-http
 * value leaves the placeholder as "#", and `site/styles.css` hides buttons
 * whose href is "#" so the published page never ships a dead link.
 *
 * Usage: node scripts/build-site.mjs
 */
import { readdir, readFile, writeFile, mkdir, copyFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "site");
const OUT = path.join(ROOT, "dist");

await loadDotEnv(path.join(ROOT, ".env"));

const URL_VARS = ["FIGMA_URL", "BEHANCE_URL"];
const values = Object.create(null);

for (const key of URL_VARS) {
  const raw = (process.env[key] ?? "").trim();
  const ok = /^https?:\/\/\S+$/.test(raw);
  if (!ok) {
    console.warn(`[build] ${key} chưa đặt hoặc không phải URL http(s) — nút tương ứng sẽ báo "đang hoàn thiện".`);
  }
  values[key] = ok ? raw.replace(/&/g, "&amp;") : "#";
}

await rm(OUT, { recursive: true, force: true });
await copyTree(SRC, OUT);
await writeFile(path.join(OUT, ".nojekyll"), "");

console.log("[build] dist/ sẵn sàng");
for (const key of URL_VARS) {
  const shown = values[key] === "#" ? "(chưa đặt)" : values[key].replace(/&amp;/g, "&");
  console.log(`[build]   ${key} = ${shown}`);
}

/* ── helpers ────────────────────────────────────────────────────── */

async function copyTree(from, to) {
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) {
      await copyTree(src, dst);
    } else if (/\.html?$/i.test(entry.name)) {
      const html = await readFile(src, "utf8");
      await writeFile(dst, substitute(html), "utf8");
    } else {
      await copyFile(src, dst);
    }
  }
}

function substitute(html) {
  return html.replace(/\{\{([A-Z0-9_]+)\}\}/g, (match, key) =>
    key in values ? values[key] : match
  );
}

async function loadDotEnv(file) {
  if (!existsSync(file)) return;
  const text = await readFile(file, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trimStart().startsWith("#")) continue;
    const key = m[1];
    const value = m[2].replace(/^(['"])(.*)\1$/, "$2");
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
