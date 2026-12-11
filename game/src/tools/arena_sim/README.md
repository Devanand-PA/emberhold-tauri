# ArenaSim — headless power-scaling harness

"Unit tests" for combat balance. Replays the 8-race round-robin arena (and any
mob / boss / custom stat block) without the game loop, so a rebalance can be
measured in seconds instead of by feel.

## Files

- `arena_sim.js` — the engine. Dependency-free classic script, no imports, no
  `window` access at load time. Versioned (`ArenaSim.VERSION`, currently v356.1).
  Read its header comment FIRST: it lists exactly what it mirrors, every
  simplification, and every known divergence from the live game.
- `arena_sim_v2.js` — second-generation engine (`ArenaSim2.VERSION`, v357.0).
- `arena_sim_v3.js` — proper-builds engine (`ArenaSim3.VERSION`, v358.0).
  V2 + live gren frostbite rotation (fireball + frostbite 1.8x, 20% freeze
  0.5s -> slow; slowed foes take +50% gren / +20% human on ALL direct hits),
  whip/palm stuns set slow, human cleanse clears all statuses. LV1 unchanged
  (no tomes).
- `arena_sim_v4.js` — optimal-builds engine (`ArenaSim4.VERSION`, v359.0).
  User-spec optimal kits/splits for all 8 races (Were hammer+kasaya,
  Quan unarmed+kasaya palm-lock, Wose whip+light-garb tank, Gren rime ring,
  Shin END+heals, Usag heals, Hum/Kin mixed); palm/tree/concuss stuns no ICD,
  hammer sunder/shatter, active Heal Shin/Usag. LV1 unchanged.
- `arena_sim_v5.js` — dagger/feint/disciples engine (`ArenaSim5.VERSION`, v360.0).
  User-directed: Were light-garb + dagger (steel/dragon) then sword + light-garb
  at dawn (agi cap); Daggers tree (fang/backstab/fleet/venom/assassin) + venom
  poison 3%/s; Feint gap-closer at dragon (4 dashes x 8x at t=0, closes distance;
  fizzles with sword so dawn goes without); Quan Disciples legion at dragon/dawn
  (4 clones, cloneDmgMult ~1.0 each, 3x HP pool). LV1 unchanged. Prefer this for
  all new race-vs-race work; v4 stays for back-comparison.
- `arena_sim_v6.js` — FULL-ARSENAL engine (`ArenaSim6.VERSION`, v361.0).
  User-spec v6: Were pure dagger ALL bands (incl. dawn) so Feint works
  everywhere (4 dashes x 8x at t=0); Quan iron_palm (12x + 3s stun) + Disciples
  legion; Wose stalwart_reflector (t=0, 3s mirror: incoming direct -> 0, half
  hurled back through attacker dodge+parry) + thundering_crack (5x + para +
  +30% buff); mixed get one deep + one cataclysm + shallow + instant mids
  (Hum holy_sword 60x + raging_volcano 6 + glancing_arc 2.5x + lightning 2.6;
  Kin cinder_edge 10x + meteorfall 6 + faux_chop 3x bleed + venom 1.7;
  Usag thundering_crack + blood_hole 6 + wrist_snap 2.5x stun + water_jet 1.9);
  casters get cataclysm + mids (Gren crystal_prison 6 + freeze + channeled
  icicle_line 2.2x, Shin void_hole 8 + blind + tamisra 3.0). Blind/para,
  dodge/parry/rebound on EVERY direct hit incl. arts + cataclysms. Cataclysm /
  icicle channels (1.1s / 0.825s, attacks held, release even if stunned) DO
  complete here. Steel predates all arts (deed-gated). LV1 unchanged. Prefer
  this for all new race-vs-race work; v5 stays for back-comparison.
- `arena_sim_v10.js` — GEAR-LADDER engine (`VERSION` v383.0-gear-ladder, still exported as
  `root.ArenaSim9`). Generated from v9 via 13 assertion-checked patches (script in chat history):
  full 8-band live gear ladder (rusty/iron/steel/silver/mythril/dragonbone/oblivion/dawnstone, exact
  items.js formulas), new LEVELS LV1/10/20/30/40/55/70/85/100; ranks keep current breakpoints
  (ZERO none/rust/iron, partial steel/silver/mythril, MAXED dragon/oblivion/dawn); arts gating
  extended to oblivion; work x3.5 dragon/oblivion/dawn. LV30/70/100 verified bit-identical to v9.
  `Items` / `RACE_BONUS` / `Races` tunables / `CFG` boss tables / `mobGrowth`
  rates into the JSON object the engine consumes. Set
  `window.ARENA_EXTRA_KINDS = [...]` in a prior eval to include mob/boss kinds.
- `data/baseline_v356.json` — pinned fixture for the V1 engine: live gear +
  bonus + tunables at game v356 (tunables verified live 2026-11-29). Tournaments run against this so
  results are reproducible; refresh it with the dump script after game changes.
  (V2 needs no fixture: gear/formulas are pinned as constants in the engine.)
- `run_tournament.js` — headless runner TEMPLATE. Its entire body runs verbatim
  as one `execute_js` call's `js` argument (execute_js has no path param, so
  copy-paste). Edit `CONFIG` at the top for the experiment.
- `run_tournament_v2.js` — same idea for the v2 engine (`ArenaSim2`): full
  ladder incl. mirrors, kit/rank overrides for shootouts.
- `run_tournament_v6.js` — same idea for the v6 engine (`ArenaSim6`): full
  ladder incl. mirrors, N=100, seed 20261129 (see file header for how to run).
- `data/baseline_v356.json` — pinned fixture for the V1 engine: live gear +

## Workflows

**Re-run the standard ladder** (e.g. after a race rebalance):
1. `page_eval` the dump script if gear/tunables changed; save result over
   `data/baseline_<ver>.json` (update `DATA_PATH` in the runner).
   If only tunables changed, skip the dump and use `TUNE_OVERRIDES` instead.
2. Paste `run_tournament.js` into `execute_js` (tune `N`/`SEED`/`TITLE`).
3. Read `scratch/arena_out.md`. Compare against `scratch/arena_tables_v356.md`.

**Test a rebalance without editing the game**: set `TUNE_OVERRIDES`, e.g.
`{SHIN_MS: 3000}`, `{critMultPerPt: 0.05}`, `{WOLF_TIERS: [...]}`,
`{KINNA_FRAC: 0.2}`. Only listed keys change; everything else stays pinned.

**Test a mob or boss** (e.g. "can a lv60 Medusa Queen stand in at lv70?"):
1. `page_eval`: `window.ARENA_EXTRA_KINDS = ['medusa_queen', ...]` then run
   `dump_live_data.js` via `{path}` with `resultPath: 'scratch/extra_kinds.json'`.
2. Runner: `EXTRA_PATH: 'scratch/extra_kinds.json'`, `EXTRA: ['medusa_queen']`.
3. The mob fights every race at each level. Caveats (stat bodies only — no
   tricks, no weakness element, SPD-approximated swing timer) are in the engine
   header. Bosses above the level curve will stomp; that is the point — it
   tells you BY HOW MUCH.

**Test a custom stat block**: `buildCustomFighter({key, maxHp, atk, ...})` +
`openTournament([...], N, T, {seed})`, all inside one `execute_js` script.

## Interpreting results

- Direction over gospel: TTK runs short here (no movement/range/mana), so
  speed/dodge/first-strike are overvalued vs live play. A race that drops from
  1st to last headless deserves a live look, not an instant revert — shin in v4
  is the worked example (face-tank harness vs ranged kiting reality).
- Keep `N >= 100` for real comparisons (`N=250`, `SEED` fixed is the standard);
  `N=20` is for smoke tests only.
- Always record the fixture + seed + overrides alongside any table you quote.

## Maintenance (when the game changes)

- Gear/race-bonus/tunables changed → re-dump, save a new `baseline_<ver>.json`.
- `entities.js` damage formula changed → update `mit()` + the SRC comment.
- `mobGrowth`/`mobScaledStat`/`mobLevelFactor` changed → update the copies in
  `buildMobFighter` + SRC comments (rates themselves come from the dump, so
  rate-only tuning needs NO engine edit).
- Racial rework → update the corresponding duel branch + `TUNABLE_DEFAULTS`.
- Bump `ArenaSim.VERSION` (`v<game><n>`) with every engine change.
