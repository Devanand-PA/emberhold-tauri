/* run_tournament.js — TEMPLATE for headless arena runs.
 *
 * HOW TO RUN: paste this file's ENTIRE body as the `js` argument of one
 * execute_js call (it has no path parameter). It reads the engine + baseline
 * fixture via fs, runs the tournament, writes markdown to scratch/, returns a
 * one-line verdict. Edit CONFIG below for your experiment.
 *
 * CONFIG RECIPES:
 *   - Re-run the standard ladder: leave as-is (levels 1/30/70/100, N=250).
 *   - Test a rebalance: set TUNE_OVERRIDES, e.g. {SHIN_MS: 3000} or
 *     {WOLF_TIERS: [...]} or {critMultPerPt: 0.05}. Only the listed keys change.
 *   - Test a mob/boss: first dump its template — in page_eval, set
 *     window.ARENA_EXTRA_KINDS = ['slime','goblin_king'] then run
 *     dump_live_data.js with {path}; save the result's .mobs/.bulk into
 *     scratch/extra_kinds.json; set EXTRA_PATH below and list EXTRA in the
 *     roster section. MODEL CAVEATS for mobs/bosses are in arena_sim.js header.
 *   - Faster smoke test: N=20, LEVELS=[{lv:30,band:'steel'}].
 */

const CONFIG = {
  DATA_PATH: 'src/tools/arena_sim/data/baseline_v356.json',
  EXTRA_PATH: null,          // e.g. 'scratch/extra_kinds.json' ({mobs, bulk})
  LEVELS: [{ lv: 1, band: 'rust' }, { lv: 30, band: 'steel' }, { lv: 70, band: 'dragon' }, { lv: 100, band: 'dawn' }],
  N: 250,
  SEED: 1234567,             // deterministic tables; change per repeat
  OUT_PATH: 'scratch/arena_out.md',
  TITLE: null,               // markdown title; null = engine default
  TUNE_OVERRIDES: {},        // e.g. {SHIN_MS: 3000}
  DUEL_OPTS: {},             // e.g. {exec:true, humanUptime:0.5, slowedUptime:0.5}
  EXTRA: []                  // e.g. ['slime', 'goblin_king'] (needs EXTRA_PATH)
};

// --- load engine (defines globalThis.ArenaSim; no window needed) ---
const engineSrc = await fs.readTextFile('src/tools/arena_sim/arena_sim.js');
eval(engineSrc);
const ArenaSim = globalThis.ArenaSim;

// --- load data fixture + optional mob/boss dump, merge ---
const D = JSON.parse(await fs.readTextFile(CONFIG.DATA_PATH));
if (CONFIG.EXTRA_PATH) {
  const X = JSON.parse(await fs.readTextFile(CONFIG.EXTRA_PATH));
  D.mobs = Object.assign({}, D.mobs, X.mobs);
  if (X.bulk) D.bulk = X.bulk;
}
const T = ArenaSim.resolveTunables(D, { tunables: CONFIG.TUNE_OVERRIDES });

// --- build roster + run ---
const extraMakers = (CONFIG.EXTRA || []).map(function (kind) { return ArenaSim.mobEntry(kind); });
const all = ArenaSim.raceTournament(CONFIG.LEVELS, CONFIG.N, D, {
  tunables: CONFIG.TUNE_OVERRIDES,
  seed: CONFIG.SEED,
  timeout: undefined, drawEps: undefined,
  exec: CONFIG.DUEL_OPTS.exec, humanUptime: CONFIG.DUEL_OPTS.humanUptime, slowedUptime: CONFIG.DUEL_OPTS.slowedUptime,
  extra: extraMakers
});

const md = ArenaSim.renderMarkdown(all, CONFIG.TITLE);
await fs.writeTextFile(CONFIG.OUT_PATH, md);

// --- one-line verdict ---
const lastKey = Object.keys(all.levels)[Object.keys(all.levels).length - 1];
const last = all.levels[lastKey];
const totals = last.order.map(function (k) {
  let w = 0;
  for (const b of last.order) if (b !== k) w += last.table[k][b].w;
  return k + ':' + w;
}).sort(function (a, b) { return (+b.split(':')[1]) - (+a.split(':')[1]); });
return all.meta.version + ' ' + lastKey + ' N=' + last.N + ' ranking: ' + totals.join(' ') + ' -> ' + CONFIG.OUT_PATH;
