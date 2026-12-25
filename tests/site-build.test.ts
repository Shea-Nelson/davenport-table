import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

function list(dir: string, base = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const rel = base ? base + "/" + entry.name : entry.name;
    if (entry.isSymbolicLink()) return [rel];
    return entry.isDirectory() ? list(path.join(dir, entry.name), rel) : [rel];
  });
}

test("the published site holds the pages and leaves out tests, Worker source and package files", () => {
  const out = mkdtempSync(path.join(tmpdir(), "davenport-site-"));
  try {
    execFileSync(process.execPath, [path.join(root, "scripts/build-site.mjs"), out], { stdio: "pipe" });
    for (const file of ["index.html", "404.html", "retreat-config.js", "games-board.js", "v2/site-v2.css", "collections/owned.json", ".nojekyll"]) {
      assert.ok(existsSync(path.join(out, file)), file + " is published");
    }
    const files = list(out);
    for (const file of files) {
      assert.doesNotMatch(file, /^(tests|worker|lib|schema|types|deploy|scripts|node_modules|\.github|\.git)\//, file + " stays out of the site");
      assert.doesNotMatch(file, /^(package\.json|package-lock\.json|wrangler\.toml|README\.md)$/, file + " stays out of the site");
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("preview/ is generated: every site file is mirrored, tracked preview files win, media is linked", () => {
  const out = mkdtempSync(path.join(tmpdir(), "davenport-site-"));
  try {
    execFileSync(process.execPath, [path.join(root, "scripts/build-site.mjs"), out], { stdio: "pipe" });
    // Files that are byte-identical to the root copy are not stored in git; the build still publishes them.
    for (const file of ["_next/static/media/poppins-latin-400.woff2", "v2/die.svg", "icons/icon-192.png", "collections/owned.json"]) {
      assert.ok(existsSync(path.join(out, "preview", file)), "preview/" + file + " is generated");
      assert.ok(!existsSync(path.join(root, "preview", file)), "preview/" + file + " is not stored in git");
    }
    // Rebased pages come from the tracked preview/ folder and keep the preview base path.
    const home = readFileSync(path.join(out, "preview/index.html"), "utf8");
    assert.match(home, /\/davenport-table\/preview\//);
    assert.equal(home, readFileSync(path.join(root, "preview/index.html"), "utf8"));
    const media = path.join(out, "preview/media");
    assert.ok(lstatSync(media).isSymbolicLink());
    assert.equal(readlinkSync(media), "../media");
    assert.ok(statSync(path.join(media, "games")).isDirectory());
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("house notes from Grease are on the house and fine-print pages", () => {
  const out = mkdtempSync(path.join(tmpdir(), "davenport-site-"));
  try {
    execFileSync(process.execPath, [path.join(root, "scripts/build-site.mjs"), out], { stdio: "pipe" });
    const pages = [
      "index.html",
      "practical/index.html",
      "preview/index.html",
      "preview/practical/index.html",
    ];
    for (const file of pages) {
      const html = readFileSync(path.join(out, file), "utf8");
      assert.match(html, /id="house-notes"/, file + " has house notes");
      assert.match(html, /December 23, 2026/, file + " dates Grease's note");
      assert.match(html, /\$10/, file + " lists the extra-car fee");
      assert.match(html, /\$40/, file + " lists pool and spa heat");
      assert.match(html, /\$25/, file + " lists spa-only heat");
      assert.match(html, /\$100/, file + " lists the BBQ rental");
      assert.match(html, /Evans/, file + " keeps the overflow parking example");
    }
    const home = readFileSync(path.join(out, "index.html"), "utf8");
    assert.match(home, /before we arrive/);
    assert.match(home, /card-grid three/);
    const fine = readFileSync(path.join(out, "practical/index.html"), "utf8");
    assert.match(fine, /4 vehicles are included/);
    assert.match(fine, /cannot be changed once the group is there/);
    for (const file of ["practical/index.txt", "preview/practical/index.txt", "index.txt", "preview/index.txt"]) {
      for (const line of readFileSync(path.join(out, file), "utf8").split("\n")) {
        const cut = line.indexOf(":");
        if (cut < 1) continue;
        const rest = line.slice(cut + 1);
        if (rest.startsWith("[") || rest.startsWith("{")) JSON.parse(rest);
      }
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("site images stay web sized", () => {
  const limit = 600 * 1024;
  const dir = path.join(root, "media");
  for (const file of list(dir)) {
    if (!/\.(jpe?g|png|webp)$/i.test(file)) continue;
    const size = statSync(path.join(dir, file)).size;
    assert.ok(size <= limit, "media/" + file + " is " + Math.round(size / 1024) + " KB; resize and recompress it");
  }
});
