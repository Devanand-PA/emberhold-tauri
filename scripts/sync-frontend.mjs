#!/usr/bin/env node
/**
 * Rebuilds `frontend/` (the directory Tauri serves) from the vendored game:
 *
 *   game/  plain tracked files, kept in sync with
 *          https://github.com/Devanand-PA/emberhold
 *
 * Upstream carries the Tauri bridge (src/tauri-bridge.js), the update checker
 * (src/update-check.js) and the unwrapped race/gender pickers, so those need no
 * patching. The Perchance export still drops two things the desktop build
 * needs, which this script restores in the generated index.html:
 *
 *   1. the HTML5 doctype / <head> wrapper, so the webview does not render in
 *      quirks mode (exports start directly at <style>);
 *   2. the title logo pointed at the bundled assets/logo.jpg instead of a
 *      remote upload URL, so the title screen works offline.
 *
 * `frontend/` is generated output and is gitignored — never edit it by hand.
 *
 * Usage:
 *   node scripts/sync-frontend.mjs            copy the committed game files
 *   node scripts/sync-frontend.mjs --latest   replace game/ with upstream master,
 *                                             then copy
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const gameDir = path.join(root, "game");
const outDir = path.join(root, "frontend");
const indexOut = path.join(outDir, "index.html");
const UPSTREAM_URL = "https://github.com/Devanand-PA/emberhold.git";

function die(message) {
  console.error(`sync-frontend: ${message}`);
  process.exit(1);
}

if (!existsSync(path.join(gameDir, "index.html"))) {
  die("game/index.html is missing. Restore the vendored game/ directory first.");
}

let sourceCommit = "unknown";
if (process.argv.includes("--latest")) {
  // The game sources are vendored, so fetch upstream master into a temporary
  // clone and replace game/ with it (the clone's .git directory is skipped).
  const tmpClone = mkdtempSync(path.join(tmpdir(), "emberhold-game-"));
  try {
    console.log("sync-frontend: fetching latest game from upstream...");
    execFileSync("git", ["clone", "--depth", "1", UPSTREAM_URL, tmpClone], {
      stdio: "inherit",
    });
    sourceCommit = execFileSync("git", ["-C", tmpClone, "rev-parse", "--short", "HEAD"], {
      encoding: "utf8",
    }).trim();
    rmSync(gameDir, { recursive: true, force: true });
    cpSync(tmpClone, gameDir, {
      recursive: true,
      filter: (src) => !src.split(path.sep).includes(".git"),
    });
  } finally {
    rmSync(tmpClone, { recursive: true, force: true });
  }
} else {
  try {
    sourceCommit =
      execFileSync("git", ["log", "-1", "--format=%h", "--", "game"], {
        cwd: root,
        encoding: "utf8",
      }).trim() || "unknown";
  } catch {
    // not fatal — a plain copy of the repo still works
  }
}

// Start from a clean directory so removed game files don't linger.
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// The game itself, excluding git metadata.
cpSync(gameDir, outDir, {
  recursive: true,
  filter: (src) => !src.split(path.sep).includes(".git"),
});

// Patch the generated index.html (never the vendored source). Upstream exports
// the Perchance HTML panel, which is a body fragment: no doctype/head wrapper.
let html = readFileSync(indexOut, "utf8");

if (!/^\uFEFF?\s*<!DOCTYPE html>/i.test(html)) {
  html =
    "<!DOCTYPE html>\n" +
    '<html lang="en">\n' +
    "<head>\n" +
    '<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    "<title>Emberhold — Living World Dungeon Crawler</title>\n" +
    "</head>\n<body>\n" +
    html +
    "\n</body>\n</html>\n";
}

// Point the title logo at the bundled copy so the title screen works offline.
// Match the <img> by its class, then swap its src regardless of attribute order.
if (!html.includes('src="assets/logo.jpg"')) {
  const logoTags = html.match(/<img\b[^>]*\bclass="[^"]*\bttl-logo\b[^"]*"[^>]*>/gi);
  if (logoTags && logoTags.length) {
    for (const tag of logoTags) {
      html = html.replace(
        tag,
        tag.replace(/\bsrc="[^"]*"/i, 'src="assets/logo.jpg"'),
      );
    }
  } else {
    console.warn("sync-frontend: title logo <img class=\"ttl-logo\"> not found; logo stays remote");
  }
}

writeFileSync(indexOut, html, "utf8");

console.log(`sync-frontend: frontend/ rebuilt from game/ @ ${sourceCommit}` +
  (process.argv.includes("--latest") ? " (latest)" : ""));
