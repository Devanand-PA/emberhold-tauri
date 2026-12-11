/* run_tournament_v6.js — FULL-ARSENAL arena runs (v361.0).
 *
 * HOW TO RUN: paste this file's ENTIRE body as the `js` argument of one
 * execute_js call. It loads arena_sim_v6.js, runs the full 8-race round-robin
 * (mirrors included) and writes markdown. Edit CONFIG for experiments.
 *
 * V6 vs V5: deep arts for all physicals (Were feint pure-dagger all bands,
 * Quan iron_palm + disciples, Wose reflector + thundering_crack), mixed get
 * one deep + one cataclysm + shallow + instant mids (Hum holy/volcano/glancing/
 * lightning, Kin cinder/meteor/faux/venom, Usag thunder/blood/wrist/water),
 * casters get cataclysm + mids (Gren prison + channeled icicle, Shin void +
 * tamisra). Blind/para Dodge/parry on every direct hit; reflector mirrors.
 * LV1 unchanged (no gear/tomes). Steel predates all arts (deed-gated).
 */

const CONFIG = {
  LEVELS: [{ lv: 1, band: 'none' }, { lv: 30, band: 'steel' },
            { lv: 70, band: 'dragon' }, { lv: 100, band: 'dawn' }],
  N: 100,
  SEED: 20261129,
  OUT_PATH: 'scratch/arena_tables_v361_full.md',
  TITLE: 'Race 1v1 FULL ARSENAL (arts+cataclysms, user-spec) — N=100 per pairing incl. mirrors (ArenaSim6 v361.0)',
};

// --- load engine (defines globalThis.ArenaSim6) ---
const engineSrc = await fs.readTextFile('src/tools/arena_sim/arena_sim_v6.js');
eval(engineSrc);
const ArenaSim6 = globalThis.ArenaSim6;

// --- run ---
const all = ArenaSim6.tournament(CONFIG.LEVELS, CONFIG.N, { seed: CONFIG.SEED });
const md = ArenaSim6.renderMarkdown(all, CONFIG.TITLE);
await fs.writeTextFile(CONFIG.OUT_PATH, md);
await fs.writeTextFile('src/tools/arena_sim/tables_v361_full.md', md);

// --- one-line verdict ---
const keys = Object.keys(all.levels);
const line = keys.map(function (k) {
  const res = all.levels[k];
  const tot = {};
  for (const a of res.order) { tot[a] = 0; for (const b of res.order) tot[a] += res.table[a][b].w; }
  const rank = res.order.slice().sort(function (x, y) { return tot[y] - tot[x]; });
  return k + ': ' + rank.map(function (x) { return x.slice(0, 4) + tot[x]; }).join(' ');
}).join(' | ');
return ArenaSim6.VERSION + ' N=' + CONFIG.N + ' ' + line + ' -> ' + CONFIG.OUT_PATH;
