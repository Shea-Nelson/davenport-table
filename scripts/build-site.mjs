// Build the published site into _site/ (or the folder given as the first argument).
//
//   node scripts/build-site.mjs [outDir]
//
// Published: the static site at the repo root (pages, _next, collections, media, ...).
// Not published: tests, the Worker source and its shared code (worker/, lib/, schema/, types/),
// the built Worker (deploy/), package files, wrangler.toml, README, scripts, CI config.
//
// preview/ is generated here, not stored whole in git. The preview copy of the site is every
// published root file under preview/, overlaid with the files tracked in the repo's preview/
// folder (the pages whose /davenport-table links are rebased to /davenport-table/preview, and
// anything staged only for the preview). preview/media is a link to ../media, as before.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.resolve(process.argv[2] || path.join(root, "_site"));

const EXCLUDE_TOP = new Set([
  ".git", ".github", ".wrangler", "node_modules", "_site",
  "tests", "worker", "lib", "schema", "types", "deploy", "scripts", "preview",
  "README.md", "package.json", "package-lock.json", "wrangler.toml", ".gitignore",
]);

if (outDir === root || root.startsWith(outDir + path.sep)) throw new Error("Refusing to write into the repo root");
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

function copyTree(from, to, skip = () => false) {
  cpSync(from, to, { recursive: true, filter: (src) => !skip(path.relative(from, src)) });
}

const siteEntries = readdirSync(root).filter((name) => !EXCLUDE_TOP.has(name)).sort();
for (const name of siteEntries) copyTree(path.join(root, name), path.join(outDir, name));

// preview/: mirror the site (except media), then overlay the tracked preview files.
const previewOut = path.join(outDir, "preview");
mkdirSync(previewOut, { recursive: true });
for (const name of siteEntries) {
  if (name === "media" || name === ".nojekyll") continue;
  copyTree(path.join(root, name), path.join(previewOut, name));
}
const previewSrc = path.join(root, "preview");
if (existsSync(previewSrc)) {
  copyTree(previewSrc, previewOut, (rel) => rel === "media" || rel === ".gitignore");
}
symlinkSync("../media", path.join(previewOut, "media"));

let files = 0;
(function count(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = lstatSync(full);
    if (stat.isDirectory()) count(full);
    else files += 1;
  }
})(outDir);
console.log("Built " + path.relative(process.cwd(), outDir) + " (" + files + " files)");
