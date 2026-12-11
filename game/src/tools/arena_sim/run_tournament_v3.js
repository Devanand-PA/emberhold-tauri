/* run_tournament_v3.js — TEMPLATE for PROPER-BUILDS race-arena runs (v358.0).
 *
 * HOW TO RUN: paste this file's ENTIRE body as the `js` argument of one
 * execute_js call. It loads arena_sim_v3.js, runs the full 8-race round-robin
 * (mirrors included) and writes markdown. Edit CONFIG for experiments.
 *
 * V3 vs V2: gren runs frostbite+fireball rotation with live slow/freeze
 * (20% freeze 0.5s -> slow; slowed foes take +50% gren, +20% human);
 * whip/palm stuns set slow; human cleanse clears ALL statuses.
 * LV1 unchanged (no tomes -> fireball only, gren slow dormant).
 */

const CONFIG = {
  LEVELS: [{ lv: 1, band: 'none' }, { lv: 30, band: 'steel' },
            { lv: 70, band: 'dragon' }, { lv: 100, band: 'dawn' }],
  N: 100,
  SEED: 20261129,
  OUT_PATH: 'scratch/arena_tables_v358_proper.md',
  TITLE: 'Race 1v1 PROPER BUILDS — N=100 per pairing incl. mirrors (ArenaSim3 v358.0)',
};

// --- load engine (defines globalThis.ArenaSim3) ---
const engineSrc = await fs.readTextFile('src/tools/arena_sim/arena_sim_v3.js');
eval(engineSrc);
const ArenaSim3 = globalThis.ArenaSim3;

// --- run ---
const all = ArenaSim3.tournament(CONFIG.LEVELS, CONFIG.N, { seed: CONFIG.SEED });
const md = ArenaSim3.renderMarkdown(all, CONFIG.TITLE);
await fs.writeTextFile(CONFIG.OUT_PATH, md);
await fs.writeTextFile('src/tools/arena_sim/tables_v358_proper.md', md);

// --- one-line verdict ---
const keys = Object.keys(all.levels);
const line = keys.map(function (k) {
  const res = all.levels[k];
  const tot = {};
  for (const a of res.order) { tot[a] = 0; for (const b of res.order) tot[a] += res.table[a][b].w; }
  const rank = res.order.slice().sort(function (x, y) { return tot[y] - tot[x]; });
  return k + ': ' + rank.map(function (x) { return x.slice(0, 4) + tot[x]; }).join(' ');
}).join(' | ');
return ArenaSim3.VERSION + ' N=' + CONFIG.N + ' ' + line + ' -> ' + CONFIG.OUT_PATH;
