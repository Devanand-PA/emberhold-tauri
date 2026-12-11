/* run_tournament_v4.js — TEMPLATE for OPTIMAL-BUILDS arena runs (v359.0).
 *
 * HOW TO RUN: paste this file's ENTIRE body as the `js` argument of one
 * execute_js call. It loads arena_sim_v4.js, runs the full 8-race round-robin
 * (mirrors included) and writes markdown. Edit CONFIG for experiments.
 *
 * V4 vs V3: user-spec optimal kits/splits per race (Were hammer+kasaya,
 * Quan unarmed+kasaya palm-lock, Wose whip+light-garb tank, Gren rime ring,
 * Shin END+heals, Usag heals, Hum/Kin mixed); palm/tree/concuss stuns have
 * no ICD (whip tier keeps 8s), hammer sunder/shatter, active Heal for
 * Shin/Usag. LV1 unchanged (no gear/tomes).
 */

const CONFIG = {
  LEVELS: [{ lv: 1, band: 'none' }, { lv: 30, band: 'steel' },
            { lv: 70, band: 'dragon' }, { lv: 100, band: 'dawn' }],
  N: 100,
  SEED: 20261129,
  OUT_PATH: 'scratch/arena_tables_v359_optimal.md',
  TITLE: 'Race 1v1 OPTIMAL BUILDS (user-spec) — N=100 per pairing incl. mirrors (ArenaSim4 v359.0)',
};

// --- load engine (defines globalThis.ArenaSim4) ---
const engineSrc = await fs.readTextFile('src/tools/arena_sim/arena_sim_v4.js');
eval(engineSrc);
const ArenaSim4 = globalThis.ArenaSim4;

// --- run ---
const all = ArenaSim4.tournament(CONFIG.LEVELS, CONFIG.N, { seed: CONFIG.SEED });
const md = ArenaSim4.renderMarkdown(all, CONFIG.TITLE);
await fs.writeTextFile(CONFIG.OUT_PATH, md);
await fs.writeTextFile('src/tools/arena_sim/tables_v359_optimal.md', md);

// --- one-line verdict ---
const keys = Object.keys(all.levels);
const line = keys.map(function (k) {
  const res = all.levels[k];
  const tot = {};
  for (const a of res.order) { tot[a] = 0; for (const b of res.order) tot[a] += res.table[a][b].w; }
  const rank = res.order.slice().sort(function (x, y) { return tot[y] - tot[x]; });
  return k + ': ' + rank.map(function (x) { return x.slice(0, 4) + tot[x]; }).join(' ');
}).join(' | ');
return ArenaSim4.VERSION + ' N=' + CONFIG.N + ' ' + line + ' -> ' + CONFIG.OUT_PATH;
