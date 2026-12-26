// Build the published site into _site/ (or the folder given as the first argument).
//
//   node scripts/build-site.mjs [outDir]
//
// Published: the static site at the repo root (pages, _next, collections, media, ...).
// Not published: tests, the Worker source and its shared code (worker/, lib/, schema/, types/),
// the built Worker (deploy/), package files, wrangler.toml, README, scripts, CI config.
//
// preview/ is generated here, not stored whole in git. The preview copy of the site is every
// published root file under preview/, with /davenport-table links rebased to
// /davenport-table/preview. Tracked files in the repo's preview/ folder overlay that copy
// when a preview page still differs after the rebase. preview/media is a link to ../media.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.resolve(process.argv[2] || path.join(root, "_site"));

const EXCLUDE_TOP = new Set([
  ".git", ".github", ".wrangler", "node_modules", "_site",
  "tests", "worker", "lib", "schema", "types", "deploy", "scripts", "preview",
  "README.md", "package.json", "package-lock.json", "wrangler.toml", ".gitignore",
]);

const TEXT_EXT = new Set([".html", ".txt", ".js", ".css", ".json", ".webmanifest", ".svg", ".xml"]);

if (outDir === root || root.startsWith(outDir + path.sep)) throw new Error("Refusing to write into the repo root");
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

function copyTree(from, to, skip = () => false) {
  cpSync(from, to, { recursive: true, filter: (src) => !skip(path.relative(from, src)) });
}

function rebasePreviewLinks(text) {
  // Keep the Worker origin and any path that is already under /preview.
  return text.replace(/\/davenport-table(?!\/preview)(?!-[A-Za-z0-9])/g, "/davenport-table/preview");
}

function rebaseTree(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      rebaseTree(full);
      continue;
    }
    if (!TEXT_EXT.has(path.extname(entry.name).toLowerCase())) continue;
    const before = readFileSync(full, "utf8");
    const after = rebasePreviewLinks(before);
    if (after !== before) writeFileSync(full, after);
  }
}

const siteEntries = readdirSync(root).filter((name) => !EXCLUDE_TOP.has(name)).sort();
for (const name of siteEntries) copyTree(path.join(root, name), path.join(outDir, name));

// preview/: mirror the site (except media), rebase live base paths, then overlay tracked preview files.
const previewOut = path.join(outDir, "preview");
mkdirSync(previewOut, { recursive: true });
for (const name of siteEntries) {
  if (name === "media" || name === ".nojekyll") continue;
  copyTree(path.join(root, name), path.join(previewOut, name));
}
rebaseTree(previewOut);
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
