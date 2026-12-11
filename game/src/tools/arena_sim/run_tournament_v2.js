/* run_tournament_v2.js — TEMPLATE for v2 race-arena runs.
 *
 * HOW TO RUN: paste this file's ENTIRE body as the `js` argument of one
 * execute_js call (it has no path parameter). It loads arena_sim_v2.js,
 * runs the full 8-race round-robin (mirrors included) and writes markdown.
 * Edit CONFIG below for experiments (shootouts via KIT_OVERRIDE, rank tweaks
 * via RANKS_OVERRIDE, melee-unlock timing is fixed at 2.0s in the engine).
 *
 * CONFIG RECIPES:
 *   - Full ladder (default): 4 levels x 36 cells x N=100, seed fixed.
 *   - Faster smoke: N=20, LEVELS=[{lv:30,band:'steel'}].
 *   - Kit shootout: KIT_OVERRIDE e.g. {quansalbar:{a:'ironthread_kasaya'}}
 *     with LEVELS=[{lv:30,band:'steel'}] and compare vs-field totals.
 *   - Alternate seed: change SEED and diff the tables (expect +/- noise).
 */

const CONFIG = {
  LEVELS: [{ lv: 1, band: 'none' }, { lv: 30, band: 'steel' },
            { lv: 70, band: 'dragon' }, { lv: 100, band: 'dawn' }],
  N: 100,
  SEED: 20261129,
  OUT_PATH: 'scratch/arena_tables_v357_races.md',
  TITLE: null,               // null = engine default title
  KIT_OVERRIDE: {},          // e.g. {quansalbar:{a:'ironthread_kasaya'}, shin:{a:'seraph_habit'}}
  RANKS_OVERRIDE: {}         // e.g. {sword:{edge:5,twin:3,execute:3,crescent:3,master:1}}
};

// --- load engine (defines globalThis.ArenaSim2; no window needed) ---
const engineSrc = await fs.readTextFile('src/tools/arena_sim/arena_sim_v2.js');
eval(engineSrc);
const ArenaSim2 = globalThis.ArenaSim2;

// --- run ---
const all = ArenaSim2.tournament(CONFIG.LEVELS, CONFIG.N, {
  seed: CONFIG.SEED, kitOverride: CONFIG.KIT_OVERRIDE, ranksOverride: CONFIG.RANKS_OVERRIDE
});
const md = ArenaSim2.renderMarkdown(all, CONFIG.TITLE);
await fs.writeTextFile(CONFIG.OUT_PATH, md);

// --- one-line verdict ---
const keys = Object.keys(all.levels);
const line = keys.map(function (k) {
  const res = all.levels[k];
  const tot = {};
  for (const a of res.order) { tot[a] = 0; for (const b of res.order) tot[a] += res.table[a][b].w; }
  const rank = res.order.slice().sort(function (x, y) { return tot[y] - tot[x]; });
  return k + ': ' + rank.map(function (x) { return x.slice(0, 4) + tot[x]; }).join(' ');
}).join(' | ');
return ArenaSim2.VERSION + ' N=' + CONFIG.N + ' ' + line + ' -> ' + CONFIG.OUT_PATH;
