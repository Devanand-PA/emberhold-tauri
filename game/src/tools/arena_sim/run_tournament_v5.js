/* run_tournament_v5.js — DAGGER/FEINT/DISCIPLES arena runs (v360.0).
 *
 * HOW TO RUN: paste this file's ENTIRE body as the `js` argument of one
 * execute_js call. It loads arena_sim_v5.js, runs the full 8-race round-robin
 * (mirrors included) and writes markdown. Edit CONFIG for experiments.
 *
 * V5 vs V4: Were light-garb + dagger (steel/dragon) -> sword + light-garb at
 * dawn (agi cap); Daggers tree (fang/backstab/fleet/venom/assassin); Feint
 * gap-closer at dragon (4 dashes x 8x, t=0, closes distance; fizzles with
 * sword so dawn goes without); Quan Disciples legion at dragon/dawn
 * (4 clones, ~full dmg each, 3x HP pool); venom poison 3%/s. LV1 unchanged.
 */

const CONFIG = {
  LEVELS: [{ lv: 1, band: 'none' }, { lv: 30, band: 'steel' },
            { lv: 70, band: 'dragon' }, { lv: 100, band: 'dawn' }],
  N: 100,
  SEED: 20261129,
  OUT_PATH: 'scratch/arena_tables_v360_dagger.md',
  TITLE: 'Race 1v1 DAGGER/FEINT/DISCIPLES BUILDS (user-spec) — N=100 per pairing incl. mirrors (ArenaSim5 v360.0)',
};

// --- load engine (defines globalThis.ArenaSim5) ---
const engineSrc = await fs.readTextFile('src/tools/arena_sim/arena_sim_v5.js');
eval(engineSrc);
const ArenaSim5 = globalThis.ArenaSim5;

// --- run ---
const all = ArenaSim5.tournament(CONFIG.LEVELS, CONFIG.N, { seed: CONFIG.SEED });
const md = ArenaSim5.renderMarkdown(all, CONFIG.TITLE);
await fs.writeTextFile(CONFIG.OUT_PATH, md);
await fs.writeTextFile('src/tools/arena_sim/tables_v360_dagger.md', md);

// --- one-line verdict ---
const keys = Object.keys(all.levels);
const line = keys.map(function (k) {
  const res = all.levels[k];
  const tot = {};
  for (const a of res.order) { tot[a] = 0; for (const b of res.order) tot[a] += res.table[a][b].w; }
  const rank = res.order.slice().sort(function (x, y) { return tot[y] - tot[x]; });
  return k + ': ' + rank.map(function (x) { return x.slice(0, 4) + tot[x]; }).join(' ');
}).join(' | ');
return ArenaSim5.VERSION + ' N=' + CONFIG.N + ' ' + line + ' -> ' + CONFIG.OUT_PATH;
