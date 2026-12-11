// Regression checks for the generated frontend (run `npm run sync` first).
// In particular: the race/gender button groups must NOT be wrapped in a
// <label>, or WebKit/Chromium forwards a re-rendered button click back to the
// first button and snaps the choice back to Human/Male.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const INDEX = fileURLToPath(new URL("../frontend/index.html", import.meta.url));
const html = readFileSync(INDEX, "utf8");

// Script tags carry a ?v=<game-version> cache-buster, so match the src prefix
// and allow an optional query string.
const scriptAt = (name) =>
  html.search(new RegExp(`<script\\s+src="src/${name}(?:\\?[^"]*)?"`, "i"));
const firstGameScriptAt = html.search(
  /<script\s+src="src\/(?!tauri-bridge\.js|update-check\.js)[^"?]+/i,
);
const bridgeAt = scriptAt("tauri-bridge\\.js");
const updateAt = scriptAt("update-check\\.js");

const checks = {
  // upstream keeps a UTF-8 BOM ahead of the doctype (legacy-charset hosts);
  // sync-frontend.mjs restores the doctype/head wrapper the export drops
  html5_doctype: /^\uFEFF?<!DOCTYPE html>/i.test(html),
  bridge_loaded_first: bridgeAt !== -1 && bridgeAt < firstGameScriptAt,
  update_check_loaded: updateAt !== -1,
  bundled_logo: html.includes('src="assets/logo.jpg"'),
  race_picker_present: html.includes('id="hcRaces"'),
  gender_picker_present: html.includes('id="hcGenders"'),
  // No <label> may contain a .hc-races button group.
  pickers_not_in_label: !/<label\b[^>]*>(?:(?!<\/label>)[\s\S])*class="hc-races"/i.test(html),
};
const ok = Object.values(checks).every(Boolean);
console.log("checks:", JSON.stringify(checks, null, 1));
console.log(ok ? "PASS" : "FAIL");
process.exit(ok ? 0 : 1);
