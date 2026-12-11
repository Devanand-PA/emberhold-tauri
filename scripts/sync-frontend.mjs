#!/usr/bin/env node
/**
 * Rebuilds `frontend/` (the directory Tauri serves) from the vendored game:
 *
 *   game/  plain tracked files, kept in sync with
 *          https://github.com/Devanand-PA/emberhold
 *
 * Upstream already carries everything the desktop build needs — the Tauri
 * bridge (src/tauri-bridge.js), the update checker (src/update-check.js),
 * the bundled title logo (assets/logo.jpg), the HTML5 head wrapper and the
 * unwrapped race/gender pickers — so this is a plain copy: no overlay, no
 * patches. Keep it that way: desktop-only additions belong upstream in
 * emberhold, guarded to no-op in a plain browser.
 *
 * `frontend/` is generated output and is gitignored — never edit it by hand.
 *
 * Usage:
 *   node scripts/sync-frontend.mjs            copy the committed game files
 *   node scripts/sync-frontend.mjs --latest   replace game/ with upstream master,
 *                                             then copy
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const gameDir = path.join(root, "game");
const outDir = path.join(root, "frontend");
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

console.log(`sync-frontend: frontend/ rebuilt from game/ @ ${sourceCommit}` +
  (process.argv.includes("--latest") ? " (latest)" : ""));
