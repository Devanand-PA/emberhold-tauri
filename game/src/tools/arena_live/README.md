# ArenaLive + ArenaCells — real-engine 1v1 fighting cells

Two harnesses, same fight orchestration (force-targets, leashes, record /
clear / re-queue, HUD + overlay, 60s timeouts, quota auto-finish):

- `arena_live.js` (legacy): stamps a DWALL/DFLOOR complex onto the practice
  overworld, paves every loaded chunk flat, sweeps wild mobs world-wide, and
  parks the hero in a void pocket +4000 blocks. Validated (128 scored
  fights), teardown verified. Kept for reference.
- `arena_cells.js` (current): the cells-ONLY pipeline — no world generation
  at all. It fabricates the ~5x5 chunk objects the cells need directly in
  memory (pure DWALL/DFLOOR, biome `town` so the wild spawner starves),
  installs them around the hero's current position (no teleports), and puts
  the mobs in. Zero `World.getChunk` / `World.saveChunk` calls, zero disk
  writes (autosave held off; verified `get:0, save:0` across a full 158-fight
  card), wild mobs parked in memory and restored by reference on stop.
  First validated card: 158 fights, 1 void (boss-teleport + despawn),
  teardown "25 synthetic chunks removed", hero home, 46 wild mobs back.

## The void pocket (arena_live only)

The companion to the headless ArenaSim unit tests (`src/tools/arena_sim`):
instead of modeling combat, it pits REAL mobs/bosses against each other 1v1
in sealed cells and lets the GAME simulate the fights — real `dealDamage`,
real mob AI, spells, dodges, parries, lifesteal, XP, boss tricks. As soon as a
fight ends it is recorded, the cell is cleared, and the next queued fight
starts. 48 cells / 96 fighters hold ~50-60fps on desktop.

## The void pocket (nothing else exists during a run)

Boot translates the hero + party + tames 4000 blocks into empty wilderness,
paves EVERY loaded chunk to uniform DFLOOR (snapshot per chunk, biome forced
to town so wild spawns stop at the source), sweeps all wild mobs world-wide,
then stamps the cells. During the run: fresh chunks are paved on detection,
fresh spawns swept every 250ms, walls re-laid every 250ms. The game chrome
(HUD, profile, clock, minimap, hotbar) and the hero sprite are hidden — the
view is cells + labels + HP bars + the data table only. The hero entity stays
parked in the center booth (the engine needs it: 60-block despawn radius and
camera anchor) but never participates.

Stop removes every fighter, clears sim residue (projectiles/hazards/orbs),
restores every stamped tile (verified in memory before saving), unpaves every
chunk, sends the entourage home to exact positions, restores the chrome, and
saves. Teardown reports `N tiles restored, M chunks unpaved`, plus a
`UNVERIFIED` flag if anything didn't take (expect none).

Known platform quirk: tile/chunk writes use the same path as tree-felling
and may not survive a reload in some worlds (a 1-tile marker test reverted
after re-entry). In-session behavior is exact (verified 0 mismatches); across
reloads the base game's persistence applies. A leftover ~2500-tile arena grid
at the practice spawn (same spot, prior session) predates the pocket relocation
and is untouched by current runs.

## Files

- `arena_live.js` (legacy) — the whole harness as described above. Classic
  script, no imports, no `window` access at load. Run via `page_eval` with
  `{path:"src/tools/arena_live/arena_live.js"}`. Installs `window.ArenaLive`,
  stamps the grounds, opens the HUD + overlay, auto-starts the default card.
- First validated card: `scratch/arena_live_report.md` (128 scored fights).
- `arena_cells.js` (current) — the cells-only pipeline. Same run method:
  `page_eval` with `{path:"src/tools/arena_live/arena_cells.js"}` installs
  `window.ArenaCells` and auto-starts the default card (8 matchups × 12,
  6×6 grid = 35 cells). Optional custom card via `window.ARENA_CARD`
  (same shape as the legacy harness; oversized grids past the 5×5 chunk
  window are re-seated best-effort — keep the default). No tour (the hero
  is pinned to the booth — walking would stream normal-world chunks).
  `report()` / `status()` / `stop()` as before; `stop()` restores chunk
  objects by reference and reports UNVERIFIED keys if any (expect none).

## Workflows

**Run the default card** (practice world required):
1. Title screen → 🛠️ Practice (slot P). Any practice hero works (party/tames
   come along, parked safely, and go home on stop).
2. `page_eval` the file (path). The world goes dark except cells + labels +
   HP bars + the data table (game chrome and hero sprite hidden). Zoom the
   BROWSER out (Ctrl+-) to see all cells at once.
3. It stops scoring at quota (8 matchups × 12) and toasts. Then:
   `page_eval` `return window.ArenaLive.report()` with `resultPath` to save
   markdown, then `window.ArenaLive.stop()` — removes every fighter, restores
   tiles, unpaves chunks, sends the entourage home, restores chrome, saves.

**Custom card**: before running the file, `page_eval`
`window.ARENA_CARD = { matchups: [{a:{kind,lv},b:{kind,lv}}, …],
fightsPerMatchup, timeoutS, tour }`. Any mob/boss kind works;
`report()`/`status()` as above.

**Bosses**: warlord bodies routinely hit the 60s timeout (200K+ HP pools vs
~100/hit) — even tanks draw. Raise `timeoutS` for decisive boss cards, or read
timeouts as "evenly matched". Boss adds are swept world-wide (cells stay 1v1);
the void column tells you if a card bled to despawns.

## Rules that keep it honest

- Practice world enforced (real worlds need `{iKnowThisIsReal:true}`).
- Winners are REMOVED after every fight — no XP accumulation across fights.
- Tour is OFF by default: the hero sits sealed in the booth and no cell ever
  despawns (zero voids). Touring/walking past ~15 blocks voids far cells
  (engine 60-block despawn) — scored as VOID, never a win.
- Ghost bodies can phase walls; the 250ms leash clamps them back (fight and
  cleanup both leash, so knockback/teleports get dragged back too).
- Walls are unbreakable by construction: the engine already refuses to damage
  overworld DWALL (melee/bombs/structure-blasts all skip it), and the wall
  guardian re-lays any altered wall tile + scrubs its HP pools every 250ms
  (`status().wallRepairs` counts repairs — expect 0). No fight can spill into
  the next cell, no matter how hard it hits.
- Aquatic/diver kinds need water — don't card them on dungeon floor.
- Races are hero-only: race-vs-race stays in headless ArenaSim.
- HERO SIM (2026-11-30): `arena_cells.js` also fields REAL hero builds —
  `page_eval {path:"src/tools/arena_live/hero_builds_v361.js"}` first (installs
  `window.HERO_BUILDS`), then set `window.ARENA_CARD = {matchups:
  window.HERO_CARD_V361, fightsPerMatchup, timeoutS, grid}` before running the
  cells file. Fighters are role-"mob" entities with kind="player" (every
  player-gated formula real: trees, dodge/crit, costs, kasaya/habitus, racials),
  real kit weapon+shield wielded, 10-slot hotbar [weapon, focus staff], real
  armor/ranks/abilities, stats pinned v361 verbatim. Hero guards (installed at
  start, removed on stop) keep them stat-immutable and death-quiet: recalc /
  ensure / weapon-sync / tree-note wrappers skip `_hero` fighters, death modal
  + saves + quest/guild kill hooks contained, G.player deaths/kills
  snapshotted and restored. Practice-only. Live card 2026-11-30: 8 matchups x3
  → 28 scored, 0 voids; report in `scratch/hero_card_live_report.md`.
  Divergences vs headless (canonical tables stand): no universal auto-parry
  (live auto-parry is G.player/wose/boss-only), 1/10 parry cut, no skilled
  rebound (wose splinter real), PHYS triangle + element table apply, weapon-tree
  procs need ===G.player, quan is legion-as-stats (no live clones).

## Maintenance

- Engine API used: `Entities.makeMob`, `Game.setHostile`, `CFG.T.DWALL/DFLOOR`,
  `World.getChunk/saveChunk`, `Game.invalidateGround`, `Game.perfStats`.
  If any moves, only the clearly-marked call sites need updating.
- Tile writes use the tree-fell write path (chunk tiles + saveChunk); teardown
  restores every stamped tile from snapshot — verify via the stop() return
  string ("N tiles restored").
