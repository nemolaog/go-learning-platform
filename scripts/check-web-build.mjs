import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dist = new URL("../apps/web/dist/", import.meta.url);
const html = readFileSync(new URL("index.html", dist), "utf8");
if (!statSync(new URL("assets/", dist)).isDirectory()) {
  throw new Error("Expected apps/web/dist/assets to be a directory");
}

// Resolve Vite's generated URLs as a browser at the site root would.
const base = new URL("https://preview.invalid/");
const assets = new Set();
for (const [, ref] of html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
  const url = new URL(ref, base);
  if (url.origin !== base.origin || ref.startsWith("#")) continue;
  const file = new URL("." + url.pathname, dist);
  if (!statSync(file).isFile()) {
    throw new Error("Expected an asset file at " + fileURLToPath(file));
  }
  if (url.pathname.startsWith("/assets/")) assets.add(url.pathname);
}
if (!assets.size) throw new Error("No local assets referenced by index.html");
console.log(`Verified apps/web/dist/index.html and ${assets.size} bundled assets`);
