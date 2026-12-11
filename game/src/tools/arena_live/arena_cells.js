/* ArenaCells — cells-ONLY live-engine 1v1 pipeline ("no normal worlds").
 *
 * WHAT THIS IS
 *   The successor to ArenaLive (src/tools/arena_live/arena_live.js): it pits
 *   REAL mobs/bosses against each other 1v1 in sealed cells and lets the GAME
 *   simulate the fights — real dealDamage, real mob AI, spells, dodges,
 *   parries, lifesteal, boss tricks. As soon as a fight ends it is recorded,
 *   the cell is cleared, and the next queued fight starts.
 *
 * WHAT IT DOES NOT DO (the whole point of this file)
 *   - No World.getChunk / World.saveChunk calls. Ever. The normal worldgen
 *     pipeline (worker-thread tile baking, settlement/base/POI rolls, biome
 *     fbm, dungeon rolls, enrichment queue, IndexedDB chunk persistence)
 *     never runs because of us: we fabricate the few chunk objects the cells
 *     need directly in memory and install them into G.chunks.
 *   - No transporting: the hero is NOT moved 4000 blocks. The grounds are
 *     built around the hero's current position (a few tiles' walk at most
 *     into the center booth).
 *   - No paving / sweeping / biome-flipping of the normal world. The wild
 *     spawn pipeline is starved, not fought: every synthetic chunk reports
 *     biome 'town', which spawnMobsForChunk early-returns on, so it musters
 *     nothing. Worker prefetch and AI enrichment are damped (no-op) for the
 *     run, so no background worldgen compute burns either.
 *   - Zero disk writes by design: synthetic chunks are never saved, autosave
 *     is held off (G.lastSave pinned), and stop() restores every in-memory
 *     reference. A mid-run reload simply lands back in the untouched world.
 *
 * HOW IT WORKS
 *   Boot snapshots the overlapped live chunk objects (by reference) and the
 *   whole live G.mobs array (wild mobs are transient by design — nothing
 *   persisted lives in there), parks the hero in the sealed center booth
 *   (godmoded in practice: engine-required anchor for despawn radius +
 *   camera, never a participant — and pinned there, since walking away would
 *   stream normal-world chunks), then installs ~5x5 synthetic chunks holding
 *   a 6x6 DWALL/DFLOOR cell grid (35 cells). The engine's own rules make DWALL
 *   unbreakable, and a guardian re-lays altered wall tiles every 250ms
 *   (in-memory only). Fights run exactly like ArenaLive: force-targets every
 *   250ms, leash clamps (fight + clearing), per-cell add-culling (boss adds /
 *   splits die by engine rules but never join the 1v1), winners removed per
 *   fight, 60s timeouts, quota auto-finish.
 *   Stop discards arena bodies, puts the stashed wild mobs back, swaps the
 *   original chunk objects back in (deleting fabricated-only keys), sends the
 *   hero home, restores the damped functions, and invalidates the ground.
 *
 * RESIDUAL NORMAL-PIPELINE ACTIVITY (left running on purpose — read this
 * before quoting isolation numbers):
 *   - ensureChunks still runs every 0.5s, but with every overlapped chunk
 *     resident and the hero pinned, its missing-set is empty, so it issues
 *     zero getChunk calls. Prefetch (worker tile baking) is damped to no-op.
 *   - refreshNpcCache still rebuilds G.npcs from the NPC store every 0.5s —
 *     villagers near the grounds keep living their lives (G.npcs is never
 *     touched). Party members follow the hero to the booth; they have no
 *     foes here (arena pairs are locked on each other) and stray
 *     retaliation self-corrects at the next force-target refresh.
 *   - enemyBaseTick / marchingArmyTick still run: if the grounds sit on a
 *     holding muster area, garrison bodies may wander nearby. Anything
 *     engine-spawned that steps inside the grounds rect is culled each tick
 *     (counted in status as culled); nothing outside it is touched.
 *   - Run on open ground, not inside a settlement: building exteriors are a
 *     visual overlay and don't affect collision, but they will draw over the
 *     cells if the grounds overlap a footprint.
 *
 * HOW TO RUN (deliberately NOT wired into index.html — zero shipping impact)
 *   1. Enter a practice world (title screen → 🛠️ Practice). Stand on open
 *      ground if you can (see above). In a REAL world it refuses to
 *      auto-start — pass {iKnowThisIsReal:true} to override.
 *   2. page_eval with {path:"src/tools/arena_live/arena_cells.js"}.
 *      Installs window.ArenaCells, builds the grounds + HUD + overlay, and
 *      auto-starts the default card. Optional: set window.ARENA_CARD first
 *      with a custom config (see CARDS below).
 *   3. Watch the chaos (zoom the BROWSER out, Ctrl+-, to see all cells).
 *   4. When done (or it finishes the quota): page_eval
 *        `return window.ArenaCells.report()` with resultPath to save
 *        markdown, then `window.ArenaCells.stop()`.
 *
 * ENGINE REALITY CHECK
 *   - The booth sits dead center and the hero is pinned there, so no cell
 *     ever despawns (60-block engine radius) — expect zero voids.
 *   - Mobs see 9 blocks and the hunt ignores walls — irrelevant, because
 *     force-targets are refreshed every 250ms and every cell's pair is always
 *     locked on each other.
 *   - Winners are REMOVED after every fight, so XP levels earned mid-fight
 *     never accumulate across fights (xpReward is zeroed anyway).
 *   - Timeout 60s: higher HP fraction wins, <2% gap = draw (same as ArenaSim).
 *   - Ghost-bodied kinds (wraith…) can phase walls — the leash clamps them
 *     back inside every 250ms. Aquatic/diver kinds need water and will
 *     flounder on dungeon floor: don't card them (or accept timeout draws).
 *   - RACES are hero-only builds, not mob templates — headless ArenaSim stays
 *     the tool for race-vs-race. This harness is mob/boss-vs-mob/boss with
 *     the live engine.
 */

'use strict';
// Re-run safety: fully stop any previous session (cells or legacy) before
// installing a new one. stop() is sync here (pure in-memory restore), but
// the legacy harness stops async — await whatever comes back.
try {
  if (window.ArenaCells && window.ArenaCells.stop) {
    const __p = window.ArenaCells.stop(true);
    if (__p && __p.then) await __p;
  }
} catch (e) {}
try {
  if (window.ArenaLive && window.ArenaLive.stop) {
    const __p2 = window.ArenaLive.stop(true);
    if (__p2 && __p2.then) await __p2;
  }
} catch (e2) {}
try { var __old = document.getElementById('arenaCellsHud'); if (__old) __old.remove(); } catch (e3) {}
try { var __oldC = document.getElementById('arenaCellsOverlay'); if (__oldC) __oldC.remove(); } catch (e4) {}

  const TILE = 32;
  const DEFAULTS = {
    // grid 6 (35 cells, span 60) is the largest that always fits the engine's
    // resident 5x5 chunk window: the rect is centered on the hero's chunk
    // center, so its chunks never leave the keep-radius and are never
    // evicted (eviction would blank the walls until the next tick).
    grid: 6, pitch: 10, timeoutS: 60, drawEps: 0.02,
    tickMs: 250, clearDelayMs: 1200, respawnDelayMs: 400,
    // No tour in this pipeline: walking the hero would stream normal-world
    // chunks (worldgen). The hero is pinned to the booth instead.
    card: 'default', fightsPerMatchup: 12, iKnowThisIsReal: false
  };

  // Default card: 8 matchups, land-capable, mixed melee/casters so pinned
  // pairs still throw spells. Levels are mid-game bodies.
  const CARDS = {
    default: [
      { a: { kind: 'goblin', lv: 10 }, b: { kind: 'slime', lv: 10 } },
      { a: { kind: 'wolf', lv: 15 }, b: { kind: 'kobold', lv: 15 } },
      { a: { kind: 'cultist', lv: 20 }, b: { kind: 'skeleton', lv: 20 } },
      { a: { kind: 'goblin_shaman', lv: 25 }, b: { kind: 'orc_shaman', lv: 25 } },
      { a: { kind: 'yuki_onna', lv: 30 }, b: { kind: 'kitsune_trickster', lv: 30 } },
      { a: { kind: 'wraith', lv: 30 }, b: { kind: 'skeleton', lv: 30 } },
      { a: { kind: 'goblin_king', lv: 30 }, b: { kind: 'skeleton_warlord', lv: 30 } },
      { a: { kind: 'minotaur_warlord', lv: 40 }, b: { kind: 'medusa_queen', lv: 40 } }
    ]
  };

  const S = {
    running: false, paused: false, cfg: null, rings: [], queue: [], qpos: 0,
    results: {}, fightsDone: 0, voids: 0, culled: 0, t0: 0, lastVoids: [],
    tickTimer: 0, raf: 0, hud: null, overlay: null, octx: null,
    home: null, wasInvincible: false, sideFlip: false, finished: false,
    // grounds bookkeeping: arena rect + fabricated chunk keys
    x0: 0, y0: 0, span: 0, booth: null, half: 0, cx: 0, cy: 0,
    arenaKeys: null, origChunks: null, synth: null, wallKeys: null, wallRepairs: 0,
    // stashed live sim (restored by reference on stop)
    stashedMobs: null, stashedFx: null,
    // damped module functions (restored on stop)
    origPrefetch: null, origEnrich: null,
    floorColor: null, frames: 0
  };

  function G() { return window.Game && window.Game.G; }
  function alive(e) { return !!(e && e.hp > 0 && !e.corpse); }
  function inMobs(e) {
    try { return !!(e && G() && G().mobs && G().mobs.indexOf(e) >= 0); } catch (err) { return false; }
  }
  function key(a, b) { return specLabel(a) + '  vs  ' + specLabel(b); }
  function specLabel(s) {
    try { if (s && s.hero) return s.hero.race + '@' + s.hero.band + (s.hero.order ? ':' + s.hero.order : ''); } catch (e) {}
    return (s ? s.kind : '?') + '@' + (s ? s.lv : '?');
  }
  function short(k) { return k.length > 18 ? k.slice(0, 17) + '…' : k; }

  function isBossKind(kind) {
    try {
      const T = (window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || null;
      if (T && T.boss) return true;
      return ((window.CFG && window.CFG.BOSS_KINDS) || []).indexOf(kind) >= 0;
    } catch (e) { return false; }
  }

  // ---------- synthetic chunks: the ONLY grounds the sim needs ----------
  // Fabricates plain chunk-shaped objects ({cx, cy, tiles[256], biome…})
  // directly in memory — no genBaseChunk, no worker threads, no settlement /
  // base / POI / dungeon rolls, no enrichment, no IndexedDB. Installed into
  // G.chunks under the standard "cx,cy" keys, so every engine tile lookup
  // (render, walkable, slideMove, projectiles, dealDamage walls) just works.
  function playerDim() {
    try {
      const d = G().player.dim;
      if (d === 'hell' || d === 'heaven' || d === 'surf') return d;
    } catch (e) {}
    return 'surf';
  }

  function buildArenaChunks() {
    const g = G();
    const T = window.CFG.T;
    const DWALL = T.DWALL, DFLOOR = T.DFLOOR;
    let SAVE_V = 0;
    try { SAVE_V = window.CFG.SAVE_VERSION | 0; } catch (e) {}
    const dim = playerDim();
    S.arenaKeys = [];
    S.origChunks = new Map();
    S.synth = new Map();
    S.wallKeys = [];
    S.wallRepairs = 0;
    const n = S.cfg.grid, pitch = S.cfg.pitch;
    const span = (n - 1) * pitch + (pitch - 1) + 1; // wall lines at 0..span
    // center the rect on the hero's CHUNK center (not the hero tile): a span
    // of <=64 then always lands within the resident 5x5 chunk window, so no
    // synthetic chunk is ever evicted (the default span-60 lands at -22..+38
    // tiles of chunk center -> chunks -2..+2, exactly the keep-radius).
    const ccx = Math.floor(g.player.x / 16) * 16 + 8, ccy = Math.floor(g.player.y / 16) * 16 + 8;
    S.x0 = ccx - Math.round(span / 2); S.y0 = ccy - Math.round(span / 2);
    S.span = span;
    S.cx = ccx; S.cy = ccy; S.half = span / 2 + 6;
    S.booth = {
      x: S.x0 + Math.floor(n / 2) * pitch + pitch / 2,
      y: S.y0 + Math.floor(n / 2) * pitch + pitch / 2
    };
    const cx0 = Math.floor(S.x0 / 16), cy0 = Math.floor(S.y0 / 16);
    const cx1 = Math.floor((S.x0 + span) / 16), cy1 = Math.floor((S.y0 + span) / 16);
    function isWall(gx, gy) {
      const ox = gx - S.x0, oy = gy - S.y0;
      // periodic grid continuing past the rect edge (edge chunks are bigger
      // than the rect): exact multiples only, so negative offsets still tile.
      return (ox % pitch === 0) || (oy % pitch === 0);
    }
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const kk = cx + ',' + cy;
        if (!S.origChunks.has(kk)) S.origChunks.set(kk, g.chunks.get(kk) || null);
        const tiles = new Array(256);
        for (let ly = 0; ly < 16; ly++) {
          for (let lx = 0; lx < 16; lx++) {
            const gx = cx * 16 + lx, gy = cy * 16 + ly;
            const wall = isWall(gx, gy);
            tiles[ly * 16 + lx] = wall ? DWALL : DFLOOR;
            if (wall) S.wallKeys.push(gx + ',' + gy);
          }
        }
        const ch = {
          cx: cx, cy: cy, tiles: tiles, pois: [], npcSlots: 0,
          biome: 'town', // starves spawnMobsForChunk AT THE SOURCE (town early-return)
          placeName: null, lore: '', hasDungeon: false,
          settlementType: null, scx: null, scy: null, spawn: false, base: null,
          dim: dim, v: SAVE_V, enriched: true,
          treeHP: {}, wallHP: {}, _doorHeal: true, _arenaChunk: true
        };
        try { ch._slot = String((window.Game && window.Game.currentSlot && window.Game.currentSlot()) || 'P'); } catch (e) {}
        g.chunks.set(kk, ch);
        S.arenaKeys.push(kk);
        try { S.synth.set(kk, ch); } catch (e) {}
      }
    }
    try { window.Game.invalidateGround(); } catch (e2) {}
    return S.arenaKeys.length;
  }

  function removeArenaChunks() {
    const g = G();
    if (!g || !S.arenaKeys) return 0;
    let n = 0;
    try {
      for (const kk of S.arenaKeys) {
        const orig = S.origChunks ? S.origChunks.get(kk) : null;
        if (orig) g.chunks.set(kk, orig);
        else g.chunks.delete(kk);
        n++;
      }
    } catch (e) {}
    // verify by reference: every restored key must hold its original object
    let mism = 0;
    try {
      for (const kk of S.arenaKeys) {
        const orig = S.origChunks ? S.origChunks.get(kk) : null;
        const now = g.chunks.get(kk) || null;
        if (orig ? now !== orig : now) mism++;
      }
    } catch (e) { mism++; }
    S.restoreMismatches = mism;
    S.arenaKeys = null;
    S.origChunks = null;
    S.synth = null;
    try { window.Game.invalidateGround(); } catch (e2) {}
    return n;
  }

  // ---------- spectator chrome (UI-only: hides game panels + hero sprite) --
  var CHROME_IDS = ['hud', 'profileHud', 'clockbox', 'minimapWrap', 'minimap', 'hotbar', 'placebox', 'lootPop'];

  function hideGameChrome() {
    try {
      let st = document.getElementById('arenaCellsChromeHide');
      if (!st) {
        st = document.createElement('style');
        st.id = 'arenaCellsChromeHide';
        try { document.head.appendChild(st); } catch (e) { document.body.appendChild(st); }
      }
      st.textContent = CHROME_IDS.map(function (id) { return '#' + id + '{display:none !important;}'; }).join('\n');
    } catch (e) {}
  }

  function showGameChrome() {
    try { const st = document.getElementById('arenaCellsChromeHide'); if (st) st.remove(); } catch (e) {}
  }

  // ---------- wall guardian: truly unbreakable walls (in-memory only) -----
  // The engine already refuses to damage overworld DWALL (melee smash only
  // targets house walls, damageOverworldWall early-returns DWALL, bomb
  // blasts skip DWALL, projectiles die on solids) — but that is a set of
  // individual refusals, not a guarantee. Every tick re-asserts every wall
  // tile + scrubs HP pools, so no present or future tile-write path can
  // punch a hole and spill a fight into the next cell. No saveChunk here:
  // synthetic chunks are never persisted.
  function guardWalls() {
    if (!S.running || !S.wallKeys || !S.wallKeys.length) return;
    let DWALL = 14;
    try { DWALL = window.CFG.T.DWALL; } catch (e) {}
    let repaired = 0;
    for (let i = 0; i < S.wallKeys.length; i++) {
      const wkey = S.wallKeys[i];
      const ci = wkey.indexOf(',');
      const gx = +wkey.slice(0, ci), gy = +wkey.slice(ci + 1);
      let ch = null;
      try {
        const g = G();
        if (g && g.chunks) ch = g.chunks.get(Math.floor(gx / 16) + ',' + Math.floor(gy / 16)) || null;
      } catch (e) { ch = null; }
      if (!ch || !ch.tiles) continue;
      const lx = gx - ch.cx * 16, ly = gy - ch.cy * 16;
      if (lx < 0 || ly < 0 || lx > 15 || ly > 15) continue;
      const idx = ly * 16 + lx;
      try {
        if (ch.wallHP) delete ch.wallHP[lx + ',' + ly];
        if (ch.treeHP) delete ch.treeHP[lx + ',' + ly];
      } catch (e) {}
      if (ch.tiles[idx] !== DWALL) {
        ch.tiles[idx] = DWALL;
        repaired++;
      }
    }
    if (repaired > 0) {
      S.wallRepairs += repaired;
      try { window.Game.invalidateGround(); } catch (e) {}
    }
  }

  // ---------- fighters ----------
  function spawnFighter(spec, x, y) {
    try { if (spec && spec.hero) return spawnHeroFighter(spec.hero, x, y); } catch (e) { try { console.warn('[ArenaCells] hero spawn failed', e); } catch (e2) {} return null; }
    const g = G();
    let m = null;
    try { m = window.Entities.makeMob(spec.kind, spec.lv, 120, 0); } catch (e) { return null; }
    if (!m) return null;
    m.x = x; m.y = y; m.homeX = x; m.homeY = y;
    m.hp = m.maxHp; m.mp = m.maxMp;
    m._arena = true; m.xpReward = 0;
    m.targetId = null; m.targetRef = null; m.hostileUntil = 0; m.aggro = false;
    if (isBossKind(spec.kind)) {
      m.isBoss = true;
      try { m.bossT = 5; m.bossT2 = 10; } catch (e3) {}
    }
    g.mobs.push(m);
    return m;
  }

  function removeFighter(m) {
    try {
      const g = G();
      g.mobs = g.mobs.filter(function (q) { return q !== m; });
    } catch (e) {}
  }

  function forceFight(a, b) {
    try {
      const now = performance.now();
      if (alive(a) && alive(b) && inMobs(a) && inMobs(b)) {
        a.targetId = b.id; a.targetRef = b; a.hostileUntil = now + 8000; a.aggro = true;
        b.targetId = a.id; b.targetRef = a; b.hostileUntil = now + 8000; b.aggro = true;
      }
    } catch (e) {}
  }

  // walls contain; the leash is the backstop (knockback, ghost-phase).
  function leash(e, ring) {
    try {
      if (!alive(e)) return;
      e.x = Math.max(ring.x0 + 0.6, Math.min(ring.x1 - 0.6, e.x));
      e.y = Math.max(ring.y0 + 0.6, Math.min(ring.y1 - 0.6, e.y));
      e.homeX = ring.ccx; e.homeY = ring.ccy;
    } catch (err) {}
  }

  // per-cell add control: anything the ENGINE spawns mid-run (boss adds,
  // grave-hunger splits, holding musters that wander in) and steps inside
  // the grounds rect is removed, so every cell stays exactly 1v1. This is
  // the only culling in the pipeline — nothing outside the rect is touched.
  function cullRect() {
    const g = G();
    if (!g || !g.mobs) return;
    const x0 = S.x0, y0 = S.y0, x1 = S.x0 + S.span, y1 = S.y0 + S.span;
    let drop = null;
    for (const m of g.mobs) {
      if (!m || m._arena) continue;
      const mx = m.x, my = m.y;
      if (mx == null || my == null) continue;
      if (mx >= x0 && mx <= x1 && my >= y0 && my <= y1) {
        if (!drop) drop = [];
        drop.push(m);
      }
    }
    if (drop && drop.length) {
      const gone = new Set(drop);
      try { g.mobs = g.mobs.filter(function (q) { return !gone.has(q); }); } catch (e) {}
      S.culled += drop.length;
    }
  }

  function recordFight(mu, winner /*0=a,1=b,2=draw*/, durS, voided) {
    const k = key(mu.a, mu.b);
    const r = S.results[k] || (S.results[k] = { a: specLabel(mu.a), b: specLabel(mu.b), w: 0, l: 0, d: 0, v: 0, n: 0, dur: 0 });
    r.n++;
    if (voided) { r.v++; S.voids++; return; }
    r.dur += durS;
    if (winner === 0) r.w++;
    else if (winner === 1) r.l++;
    else r.d++;
    S.fightsDone++;
  }

  function nextMatchup() {
    if (!S.queue.length) return null;
    const mu = S.queue[S.qpos % S.queue.length];
    S.qpos++;
    return mu;
  }

  function startFight(ring) {
    // quota-aware: find the first matchup still under quota (round-robin from
    // qpos so parallel cells spread the card). When every matchup is scored,
    // return false so idle rings stay idle — finishCard() ends the card.
    if (S.finished) return false;
    let m = null;
    for (let i = 0; i < S.queue.length; i++) {
      const cand = S.queue[(S.qpos + i) % S.queue.length];
      const k = key(cand.a, cand.b);
      const r = S.results[k];
      const scored = r ? (r.w + r.l + r.d) : 0;
      if (scored < S.cfg.fightsPerMatchup) { m = cand; S.qpos = (S.qpos + i + 1) % Math.max(1, S.queue.length); break; }
    }
    if (!m) return false;
    const flip = (S.sideFlip = !S.sideFlip);
    const A = flip ? m.b : m.a, B = flip ? m.a : m.b;
    const a = spawnFighter(A, ring.ccx - 2, ring.ccy);
    const b = spawnFighter(B, ring.ccx + 2, ring.ccy);
    if (!a || !b) { if (a) removeFighter(a); if (b) removeFighter(b); return false; }
    ring.a = a; ring.b = b; ring.mu = m; ring.flip = flip;
    ring.state = 'fight'; ring.t0 = performance.now();
    forceFight(a, b);
    return true;
  }

  function endFight(ring, winner, voided) {
    const durS = Math.max(0, (performance.now() - (ring.t0 || performance.now())) / 1000);
    try { if (ring.mu) recordFight(ring.mu, winner, durS, voided); } catch (e) {}
    ring.state = 'clearing';
    ring.clearAt = performance.now() + S.cfg.clearDelayMs;
  }

  function clearRing(ring) {
    try { if (ring.a) removeFighter(ring.a); } catch (e) {}
    try { if (ring.b) removeFighter(ring.b); } catch (e) {}
    ring.a = null; ring.b = null;
  }

  function tick() {
    if (!S.running || S.paused) return;
    const g = G();
    if (!g || !g.player || g.mode !== 'playing') return;
    const now = performance.now();

    // hold off autosave for the run (zero disk writes): the next autosave
    // after stop() persists the restored state naturally.
    try { g.lastSave = Date.now(); } catch (e) {}

    // pin the anchor hero to the booth: walking away would stream
    // normal-world chunks (worldgen). A few tiles' drift is tolerated.
    try {
      if (S.booth && g.player.hp > 0) {
        const dx = g.player.x - S.booth.x, dy = g.player.y - S.booth.y;
        if (dx * dx + dy * dy > 6.25) { g.player.x = S.booth.x; g.player.y = S.booth.y; }
      }
    } catch (e) {}

    // re-seat any synthetic chunk the engine evicted (only possible with
    // oversized custom cards past the 5x5 window): reinstall by reference,
    // no worldgen involved.
    try {
      if (S.synth && S.synth.size) {
        let reseated = 0;
        for (const entry of S.synth.entries()) {
          if (!g.chunks.get(entry[0])) { g.chunks.set(entry[0], entry[1]); reseated++; }
        }
        if (reseated > 0) { try { window.Game.invalidateGround(); } catch (eI) {} }
      }
    } catch (e) {}

    // unbreakable walls before anything can walk through a hole.
    try { guardWalls(); } catch (e) {}

    // cells-only cull: engine-spawned bodies inside the grounds go.
    try { cullRect(); } catch (e) {}

    for (const ring of S.rings) {
      if (ring.state === 'fight') {
        const aGone = !inMobs(ring.a), bGone = !inMobs(ring.b);
        const aDead = !alive(ring.a), bDead = !alive(ring.b);
        if ((aGone && !aDead) || (bGone && !bDead)) {
          clearRing(ring);
          try {
            if (ring.mu) recordFight(ring.mu, 2, 0, true);
            S.lastVoids.push({
              mu: ring.mu ? (specLabel(ring.mu.a) + ' vs ' + specLabel(ring.mu.b)) : '?',
              ageS: +(((now - ring.t0) / 1000).toFixed(1)),
              dist: +Math.hypot(ring.ccx - S.cx, ring.ccy - S.cy).toFixed(1)
            });
            if (S.lastVoids.length > 12) S.lastVoids.shift();
          } catch (e) {}
          ring.state = 'clearing'; ring.clearAt = now + S.cfg.respawnDelayMs;
          continue;
        }
        if (aDead || bDead) {
          let w = 2;
          if (!aDead && bDead) w = ring.flip ? 1 : 0;
          else if (aDead && !bDead) w = ring.flip ? 0 : 1;
          endFight(ring, w, false);
          continue;
        }
        if (now - ring.t0 > S.cfg.timeoutS * 1000) {
          const fa = ring.a.hp / ring.a.maxHp, fb = ring.b.hp / ring.b.maxHp;
          let w = 2;
          if (Math.abs(fa - fb) >= S.cfg.drawEps) w = (fa > fb) !== !!ring.flip ? 0 : 1;
          endFight(ring, w, false);
          continue;
        }
        forceFight(ring.a, ring.b);
        try { if (ring.a && ring.a._hero) heroTick(ring.a, ring.b); } catch (eH) {}
        try { if (ring.b && ring.b._hero) heroTick(ring.b, ring.a); } catch (eH2) {}
        leash(ring.a, ring);
        leash(ring.b, ring);
      } else if (ring.state === 'clearing') {
        // keep the winner caged until removal (no victory laps next door)
        try { if (ring.a) leash(ring.a, ring); } catch (e) {}
        try { if (ring.b) leash(ring.b, ring); } catch (e) {}
        if (now >= ring.clearAt) {
          clearRing(ring);
          ring.state = 'idle';
          ring.clearAt = now + S.cfg.respawnDelayMs;
        }
      } else if (ring.state === 'idle') {
        if (now >= ring.clearAt && !S.finished) startFight(ring);
      }
    }

    // quota check
    try {
      let scored = 0, quota = 0;
      for (const mu of S.queue) {
        const k = key(mu.a, mu.b);
        const r = S.results[k];
        scored += r ? (r.w + r.l + r.d) : 0;
        quota += S.cfg.fightsPerMatchup;
      }
      if (quota > 0 && scored >= quota) { finishCard(); return; }
    } catch (e) {}

    updateHud();
  }

  function finishCard() {
    if (S.finished) return;
    S.finished = true;
    try { window.UI.toast('🏟️ Arena card complete — ' + S.fightsDone + ' fights. report() has the table.', 6000); } catch (e) {}
    updateHud();
  }

  // ---------- HUD + overlay ----------
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function buildHud() {
    const d = document.createElement('div');
    d.id = 'arenaCellsHud';
    d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:60;max-width:340px;max-height:46vh;overflow:auto;background:rgba(8,12,16,.92);border:1px solid #4a6a8a;border-radius:10px;color:#dfe9ff;font:12px/1.45 monospace;padding:8px 10px;pointer-events:auto;';
    d.innerHTML = '<div style="font-weight:900;margin-bottom:4px">🏟️ ARENA CELLS <span id="alState"></span></div>' +
      '<div id="alBody">building grounds…</div>' +
      '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">' +
      '<button id="alPause">⏸ Pause</button>' +
      '<button id="alStop">⏹ Stop + restore</button></div>' +
      '<div style="opacity:.65;margin-top:4px">Cells-only: synthetic chunks, zero worldgen. Hero pinned to booth 📷 (walking would stream the normal world). Zoom out (Ctrl+-) to see more cells. report() → markdown.</div>';
    document.body.appendChild(d);
    S.hud = d;
    d.querySelector('#alPause').onclick = function () {
      S.paused = !S.paused;
      d.querySelector('#alPause').textContent = S.paused ? '▶ Resume' : '⏸ Pause';
      updateHud();
    };
    d.querySelector('#alStop').onclick = function () { api.stop(); };
  }

  function updateHud() {
    if (!S.hud) return;
    try {
      const el = S.hud.querySelector('#alBody');
      const st = S.hud.querySelector('#alState');
      if (st) st.textContent = S.finished ? '— DONE' : (S.paused ? '— PAUSED' : '— ' + S.fightsDone + ' fights');
      let html = '';
      for (const mu of S.queue) {
        const k = key(mu.a, mu.b);
        const r = S.results[k];
        if (!r || !r.n) continue;
        html += '<div>' + esc(short(r.a)) + ' <b>' + r.w + '</b>–<b>' + r.l + '</b>–' + r.d + ' vs ' + esc(short(r.b)) + (r.v ? ' (' + r.v + ' void)' : '') + '</div>';
      }
      let fps = '';
      try { const p = window.Game.perfStats(); if (p) fps = ' · ' + Math.round(p.fps || 0) + 'fps'; } catch (e) {}
      let cells = '';
      try {
        cells = '<div style="opacity:.65">synthetic: ' + (S.arenaKeys ? S.arenaKeys.length : 0) + ' chunks · culled ' + (S.culled || 0) + ' · walls repaired ' + (S.wallRepairs || 0) + '</div>';
      } catch (e) {}
      el.innerHTML = (html || 'warming up…') + '<div style="opacity:.65">voids: ' + S.voids + fps + '</div>' + cells;
    } catch (e) {}
  }

  function buildOverlay() {
    const c = document.createElement('canvas');
    c.id = 'arenaCellsOverlay';
    c.style.cssText = 'position:fixed;inset:0;z-index:15;pointer-events:none;';
    document.body.appendChild(c);
    S.overlay = c;
    S.octx = c.getContext('2d');
  }

  function drawOverlay() {
    if (!S.running) return;
    S.raf = requestAnimationFrame(drawOverlay);
    S.frames = (S.frames || 0) + 1;
    const c = S.overlay, ctx = S.octx;
    if (!c || !ctx) return;
    const g = G();
    if (!g || !g.player) return;
    const W = window.innerWidth, H = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      c.style.width = W + 'px'; c.style.height = H + 'px';
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    let zoom = 2.5;
    try { zoom = window.Game.viewZoom(); } catch (e) {}
    const ts = TILE * zoom;
    const ox = Math.round(W / 2 - g.cam.x), oy = Math.round(H / 2 - g.cam.y);
    const sx = function (wx) { return wx * ts + ox; };
    const sy = function (wy) { return wy * ts + oy; };
    ctx.lineWidth = 2;
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    for (const ring of S.rings) {
      const x0 = sx(ring.x0), y0 = sy(ring.y0), x1 = sx(ring.x1), y1 = sy(ring.y1);
      if (x1 < -40 || y1 < -30 || x0 > W + 40 || y0 > H + 30) continue;
      ctx.strokeStyle = ring.state === 'fight' ? 'rgba(255,217,61,.8)' : 'rgba(120,160,200,.4)';
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      ctx.setLineDash([]);
      if (ring.mu) {
        const label = short(specLabel(ring.mu.a)) + ' vs ' + short(specLabel(ring.mu.b));
        const w = ctx.measureText(label).width + 10;
        const lx = (x0 + x1) / 2, ly = y0 - 8;
        ctx.fillStyle = 'rgba(8,12,16,.8)';
        ctx.fillRect(lx - w / 2, ly - 14, w, 15);
        ctx.fillStyle = '#ffd93d';
        ctx.fillText(label, lx, ly - 2);
      }
      const bar = function (e) {
        try {
          if (!alive(e)) return;
          const ex = sx(e.x), ey = sy(e.y);
          const w = Math.max(26, ts * 0.7), f = Math.max(0, e.hp / e.maxHp);
          ctx.fillStyle = 'rgba(0,0,0,.7)';
          ctx.fillRect(ex - w / 2, ey - ts * 0.75, w, 5);
          ctx.fillStyle = f > 0.5 ? '#5dd68a' : (f > 0.25 ? '#ffd93d' : '#ff5b5b');
          ctx.fillRect(ex - w / 2, ey - ts * 0.75, w * f, 5);
        } catch (err) {}
      };
      bar(ring.a);
      bar(ring.b);
    }
    // booth marker (the anchor hero never renders — its tile is painted over
    // with live floor color, resampled for day/night)
    try {
      const gg = G();
      if (S.booth && gg && gg.player) {
        if (S.frames % 90 === 1 || !S.floorColor) {
          try {
            const cv = document.getElementById('game');
            if (cv) {
              const r = cv.getBoundingClientRect();
              const qx = sx(S.booth.x - 3.5), qy = sy(S.booth.y - 3.5);
              const px = Math.max(0, Math.min(cv.width - 1, Math.round((qx - r.left) * (cv.width / Math.max(1, r.width)))));
              const py = Math.max(0, Math.min(cv.height - 1, Math.round((qy - r.top) * (cv.height / Math.max(1, r.height)))));
              const d = cv.getContext('2d').getImageData(px, py, 1, 1).data;
              S.floorColor = 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')';
            }
          } catch (eS) {}
        }
        if (S.floorColor) {
          try {
            ctx.fillStyle = S.floorColor;
            ctx.fillRect(sx(gg.player.x - 0.55), sy(gg.player.y - 1.25), sx(gg.player.x + 0.55) - sx(gg.player.x - 0.55), sy(gg.player.y + 0.55) - sy(gg.player.y - 1.25));
          } catch (eP) {}
        }
      }
    } catch (e) {}
    try {
      if (S.booth) {
        const bx = sx(S.booth.x), by = sy(S.booth.y);
        ctx.fillStyle = '#9adcff';
        ctx.fillText('📷', bx, by - 6);
      }
    } catch (e) {}
  }

  // ---------- HERO SIM (race-vs-race in the live engine) ----------
  // Lets the cells pit real hero builds against each other: kind="player"
  // entities (so EVERY player-gated formula runs for real — skill trees via
  // spellPerks/weaponPerks, dodge/crit, strM/lukM, agi cooldowns, real costs,
  // kasaya/habitus/armor classes, raceOf racials) with role "mob" (so the
  // mutual targeting, death flow and mob combat brain treat them as fighters,
  // never allies). Builds are pinned v361 data (window.HERO_BUILDS — load
  // hero_builds_v361.js first): stats transfer verbatim, real kit gear is
  // wielded (wield checks + real meleeMult tier/fam + real ringMult), real
  // armor is worn (war-plate bonus subtracted at spawn so combatDef matches,
  // resists real). The live mob AI plays the kit (heals, cataclysms, techs,
  // projectiles, kiting); the bot below only does what AI can't: the scripted
  // t=0 opener order (feint-first vs reflector-first), art/cata openers, the
  // kinna/human/still racial clocks, manual guard windows vs foe channels,
  // and infinite resources (like the headless sim).
  // SAFETY: kind-player death would run the full player-death flow, so
  // G.player._deathDone is pinned true while hero bouts run (restored on
  // stop); hero cards require a practice world (hero is invincible there).
  // DIVERGENCES vs headless tables (canonical): live auto-parry is G.player /
  // wose / boss only (no 17% for all); weapon-tree procs via techniqueStrike-
  // Mult need ===G.player; parry cut always 1/10 + no skilled rebound (wose
  // splinter is real); PHYS triangle + element table apply (sim: 1.0);
  // swing cadence = body AI + weapon CD (agi part lost); quan = legion-as-
  // stats (no live clones); movement/kite/channels are real.
  const HERO_BASE_CANDS = ['gnoll', 'kobold', 'goblin', 'orc_grunt', 'cultist', 'skeleton', 'draugr', 'wolf'];
  const HERO = { base: null };
  function heroBuild(race, band) {
    try {
      const HB = window.HERO_BUILDS;
      if (!HB || !HB.bands || !HB.bands[band] || !HB.bands[band].fighters[race]) return null;
      return HB.bands[band].fighters[race];
    } catch (e) { return null; }
  }
  function pickHeroBase() {
    try {
      if (HERO.base) return HERO.base;
      const T = (window.CFG && window.CFG.MOB_TEMPLATES) || {};
      for (const k of HERO_BASE_CANDS) {
        try {
          const t = T[k];
          if (!t) continue;
          if (t.boss || t.archer || t.bomber || t.hurler || t.smoker || t.docile || t.aquatic || t.diver) continue;
          HERO.base = k;
          return k;
        } catch (e2) {}
      }
    } catch (e) {}
    return null;
  }
  function heroHealId() {
    try {
      const AB = window.CFG.ABILITIES || {};
      for (const id of ['heal', 'greater_heal', 'mend', 'cure']) if (AB[id]) return id;
    } catch (e) {}
    return 'heal';
  }
  function spawnHeroFighter(h, x, y) {
    const g = G();
    const B = heroBuild(h.race, h.band);
    if (!B) { try { console.warn('[ArenaCells] no hero build for', h.race, h.band); } catch (e) {} return null; }
    const base = pickHeroBase();
    if (!base) { try { console.warn('[ArenaCells] no clean hero base kind'); } catch (e) {} return null; }
    const ITEMS = (window.Items && window.Items.ITEMS) || {};
    const AB = window.CFG.ABILITIES || {};
    const healId = heroHealId();
    const wantGear = [B.gear.w, B.gear.a, B.gear.s, B.gear.t, B.hotStaff].filter(Boolean);
    for (const id of wantGear) {
      if (!ITEMS[id]) { try { console.warn('[ArenaCells] missing item', id); } catch (e) {} return null; }
    }
    let m = null;
    try { m = window.Entities.makeMob(base, B.lv, 120, 0); } catch (e) { return null; }
    if (!m) return null;
    // identity: hero formulas, mob targeting/death
    m.kind = 'player';
    m.role = 'mob';
    // pinned sim fighter: keeps legacy focus resolution (hotbar order +
    // wielded) so the pinned numbers never move (see hotbarFocus/focusKind).
    try { m._simFighter = true; } catch (e) {}
    m.race = B.race;
    try { m.appearance = { race: B.race }; } catch (e) {}
    try { m.tint = '#c9a7ff'; } catch (e) {}
    m.name = B.race + '·' + h.band + (h.order ? '·' + h.order : '');
    m.lv = B.lv;
    // stats verbatim (v361 pinned)
    m.maxHp = B.hp; m.hp = B.hp;
    m.atk = B.atk; m.matk = B.matk;
    // war-plate: combatDef/combatSdef add the worn armor's bonus for role-mob,
    // so subtract it here and totals match the pinned block (resists stay real)
    let armorDef = 0, armorSdef = 0;
    try {
      const ai = ITEMS[B.gear.a];
      if (ai && ai.bonus) { armorDef = ai.bonus.def | 0; armorSdef = ai.bonus.sdef | 0; }
    } catch (e) {}
    m.def = Math.max(0, B.def - armorDef);
    m.sdef = Math.max(0, B.sdef - armorSdef);
    try { m.stats = Object.assign({ str: 5, end: 5, agi: 5, int: 5, cha: 5, luk: 5, for: 5 }, B.stats); } catch (e) {}
    m.maxMp = 99999; m.mp = 99999;
    try { m.maxStamina = 99999; m.stamina = 99999; } catch (e) {}
    m.equipment = { weapon: B.gear.w, armor: B.gear.a, trinket: B.gear.t, shield: B.gear.s };
    // hotbar: default slot holds the WIELDED weapon (syncPlayerAttackWeapon
    // authority compares equipment.weapon against this slot — a staff-only
    // bar would rewrite every melee fighter to staff + recalcDerived-clobber
    // the pinned block on the first landed blow). Staff focus scans every
    // slot, so the focus staff rides in slot 1. Slot 2 is occupied (fireball)
    // so ensureProgression never auto-binds eject there. 10 slots like a real
    // hero; default/offhand slots pinned. Inventory carries both copies so
    // countItem checks pass.
    (function () {
      const wItem = B.gear.w ? { kind: 'item', id: B.gear.w } : null;
      const sItem = (B.hotStaff && B.hotStaff !== B.gear.w) ? { kind: 'item', id: B.hotStaff } : null;
      const hb = new Array(10).fill(null);
      hb[0] = wItem;
      if (sItem) hb[1] = sItem;
      hb[2] = { kind: 'ability', id: 'fireball' };
      m.hotbar = hb;
      m.defaultWeaponSlot = 0;
      m.offhandSlot = 3;
      const inv = [];
      if (B.gear.w) inv.push({ id: B.gear.w, n: 1 });
      if (B.hotStaff) inv.push({ id: B.hotStaff, n: 1 });
      m.inventory = inv;
    })();
    try { m.spellPerks = JSON.parse(JSON.stringify(B.spellPerks)); } catch (e) { m.spellPerks = {}; }
    try { m.weaponPerks = JSON.parse(JSON.stringify(B.weaponPerks)); } catch (e) { m.weaponPerks = {}; }
    m.techniques = (B.techniques || []).slice();
    // kit-only movepool (heal id resolved live); quan legion stays as stats
    m.abilities = (B.abilities || []).map(function (a) { return a === 'heal' ? healId : a; })
      .filter(function (a) { return !!AB[a]; });
    // quan legion-as-stats (canonical v361): fold disciples mult into base
    try {
      if (B.disciples) {
        const q = (m.spellPerks && m.spellPerks.shadow_disciples) || {};
        const dm = 0.5 * (1 + 0.15 * (q.potency | 0) + 0.08 * (q.surge | 0));
        const qm = 1 + B.disciples.count * dm;
        m.atk = Math.round(m.atk * qm);
        m.matk = Math.round(m.matk * qm);
        m.abilities = m.abilities.filter(function (a) { return a !== 'shadow_disciples'; });
      }
    } catch (e) {}
    m.cooldowns = {};
    m.x = x; m.y = y; m.homeX = x; m.homeY = y;
    m._arena = true; m.xpReward = 0;
    m.targetId = null; m.targetRef = null; m.hostileUntil = 0; m.aggro = false;
    m._warGearFitted = true; m._warPlateFitted = true; // keep kit steel
    m.xp = -1e9; // never level: gainXp can't reach threshold (recalcDerived would clobber pinned stats)
    m._hero = {
      race: B.race, band: h.band, order: h.order || 'feint',
      art: B.art, cata: B.cata, feintDashes: (B.feint && B.feint.dashes) || 0,
      reflector: !!B.reflector, openerDone: false, artDone: false, cataDone: false,
      bornAt: performance.now(),
      pin: { lv: B.lv, hp: B.hp, atk: m.atk, matk: m.matk, def: m.def, sdef: m.sdef }
    };
    g.mobs.push(m);
    return m;
  }
  function heroFeintChain(f) {
    const n = (f._hero && f._hero.feintDashes) || 0;
    for (let i = 0; i < n; i++) {
      try { window.Game.castAbility(f, 'feint_attack'); } catch (e) { break; }
      if (!alive(f)) break;
    }
  }
  function heroTick(f, foe) {
    if (!f || !f._hero || !alive(f)) return;
    try { f.mp = f.maxMp; f.stamina = f.maxStamina; } catch (e) {}
    try { if (f.xp > -1e8) f.xp = -1e9; } catch (e) {}
    // repin: heal any recalcDerived/level clobber of the pinned v361 block
    try {
      const P = f._hero.pin;
      // old pins predate MATK/SDEF: backfill once (the old fallback values)
      try { if (P && typeof P.matk !== "number" && typeof P.atk === "number") P.matk = P.atk; } catch (e2) {}
      try { if (P && typeof P.sdef !== "number" && typeof P.def === "number") P.sdef = P.def; } catch (e2) {}
      if (P && (f.lv !== P.lv || f.maxHp !== P.hp || f.atk !== P.atk || f.matk !== P.matk || f.def !== P.def || f.sdef !== P.sdef)) {
        f.lv = P.lv; f.maxHp = P.hp; f.atk = P.atk; f.matk = P.matk; f.def = P.def; f.sdef = P.sdef;
        if (f.hp > f.maxHp) f.hp = f.maxHp;
      }
    } catch (e) {}
    try { if (window.Races && window.Races.tickPartyMember) window.Races.tickPartyMember(f); } catch (e) {}
    if (!alive(foe)) return;
    const now = performance.now(), age = (now - f._hero.bornAt) / 1000;
    const G_ = window.Game;
    const td = Math.hypot(((foe.x ?? foe.gx) || 0) - ((f.x ?? f.gx) || 0), ((foe.y ?? foe.gy) || 0) - ((f.y ?? f.gy) || 0));
    // scripted t=0 opener order (the headless ordering experiment, live)
    if (!f._hero.openerDone && age > 0.3 && td < 14) {
      f._hero.openerDone = true;
      try {
        if ((f._hero.order || 'feint') === 'reflect') {
          if (f._hero.reflector) { try { G_.castAbility(f, 'stalwart_reflector'); } catch (e2) {} }
          heroFeintChain(f);
        } else {
          heroFeintChain(f);
          if (f._hero.reflector) { try { G_.castAbility(f, 'stalwart_reflector'); } catch (e2) {} }
        }
      } catch (e) {}
    }
    // deep-art opener, once, in reach (live range-checked anyway)
    if (!f._hero.artDone && f._hero.art && age > 1 && td < 3.6) {
      try { if (G_.castAbility(f, f._hero.art)) f._hero.artDone = true; } catch (e) {}
    }
    // cataclysm opener, once (live AI may add more later — real behavior)
    if (!f._hero.cataDone && f._hero.cata && age > 1.2) {
      try { if (G_.castAbility(f, f._hero.cata)) f._hero.cataDone = true; } catch (e) {}
    }
    // player-style guard: meet a foe channel with an open guard
    try {
      if (foe.techFocus && (f.parryCdUntil || 0) < now / 1000) { try { G_.tryParry(f); } catch (e2) {} }
    } catch (e) {}
  }
  function heroMatch(raceA, bandA, orderA, raceB, bandB, orderB) {
    return {
      a: { hero: { race: raceA, band: bandA, order: orderA || null } },
      b: { hero: { race: raceB, band: bandB, order: orderB || null } }
    };
  }
  // v361 showcase card: the ordering experiment live + canaries (3 bouts each)
  const HERO_CARD_V361 = [
    heroMatch('werewolf', 'dragon', 'feint', 'wose', 'dragon', null),
    heroMatch('werewolf', 'dragon', 'reflect', 'wose', 'dragon', null),
    heroMatch('werewolf', 'dawn', 'feint', 'wose', 'dawn', null),
    heroMatch('werewolf', 'dawn', 'reflect', 'wose', 'dawn', null),
    heroMatch('human', 'dragon', null, 'werewolf', 'dragon', 'feint'),
    heroMatch('quansalbar', 'dragon', null, 'wose', 'dragon', null),
    heroMatch('grenouille', 'dragon', null, 'shin', 'dragon', null),
    heroMatch('kinnatma', 'dragon', null, 'usaghito', 'dragon', null)
  ];

  // ---------- public API ----------
  // ---------- HERO GUARDS (kind-player containment) ----------
  // Hero fighters run kind="player" so every player-gated formula is real —
  // but three engine paths would then treat them as the real hero:
  //   (a) noteArmorHit fires for ANY kind-player defender -> noteTreeUse ->
  //       ensureProgression -> syncPlayerAttackWeapon rewrites equipment.weapon
  //       to the hotbar slot + recalcDerived clobbers the pinned v361 block
  //       (first landed blow chunks ~3400 HP and swaps the wielded weapon);
  //   (b) onKill runs the full player-death flow for kind-player victims
  //       (death modal + saveGame + G.player.deaths/lastDeath pollution);
  //   (c) the main loop clears G.player._deathDone every frame, so no pin can
  //       contain (b).
  // The wrappers below make hero fighters stat-immutable and death-quiet
  // while leaving the live damage/race/parry pipelines fully real. Installed
  // at heroMode start, restored on stop. No game-source edits.
  const HG = { on: false, orig: {}, snap: null };
  function heroEnt(p) { try { return !!(p && p._hero && p._arena); } catch (e) { return false; } }
  function installHeroGuards() {
    if (HG.on) return;
    HG.on = true; HG.orig = {}; HG.snap = null;
    try {
      const g = G();
      if (g && g.player) HG.snap = { deaths: g.player.deaths | 0, kills: g.player.kills | 0, lastDeath: g.player.lastDeath || null };
    } catch (e) {}
    try {
      const E = window.Entities;
      if (E && E.recalcDerived && !E.__arenaHeroGuard) {
        E.__arenaHeroGuard = true;
        HG.orig.recalc = E.recalcDerived;
        E.recalcDerived = function (p, keep) { if (heroEnt(p)) return p; return HG.orig.recalc.call(this, p, keep); };
      }
    } catch (e) {}
    try {
      const E = window.Entities;
      if (E && E.ensureProgression && !E.__arenaHeroGuardEP) {
        E.__arenaHeroGuardEP = true;
        HG.orig.ensure = E.ensureProgression;
        E.ensureProgression = function (p) { if (heroEnt(p)) return p; return HG.orig.ensure.call(this, p); };
      }
    } catch (e) {}
    try {
      const E = window.Entities;
      if (E && E.noteArmorHit && !E.__arenaHeroGuardNA) {
        E.__arenaHeroGuardNA = true;
        HG.orig.noteArmor = E.noteArmorHit;
        E.noteArmorHit = function (p) { if (heroEnt(p)) return false; return HG.orig.noteArmor.call(this, p); };
      }
      if (E && E.noteTreeUse && !E.__arenaHeroGuardNT) {
        E.__arenaHeroGuardNT = true;
        HG.orig.noteTree = E.noteTreeUse;
        E.noteTreeUse = function (p, t) { if (heroEnt(p)) return false; return HG.orig.noteTree.call(this, p, t); };
      }
      if (E && E.noteStrikeHit && !E.__arenaHeroGuardNS) {
        E.__arenaHeroGuardNS = true;
        HG.orig.noteStrike = E.noteStrikeHit;
        E.noteStrikeHit = function (p, m) { if (heroEnt(p)) return false; return HG.orig.noteStrike.call(this, p, m); };
      }
    } catch (e) {}
    try {
      const I = window.Items;
      if (I && I.syncPlayerAttackWeapon && !I.__arenaHeroGuardSync) {
        I.__arenaHeroGuardSync = true;
        HG.orig.syncW = I.syncPlayerAttackWeapon;
        I.syncPlayerAttackWeapon = function (p) { if (heroEnt(p)) return; return HG.orig.syncW.call(this, p); };
      }
    } catch (e) {}
    try {
      if (window.UI && window.UI.showDeath && !window.UI.__arenaHeroGuardSD) {
        window.UI.__arenaHeroGuardSD = true;
        HG.orig.showDeath = window.UI.showDeath;
        window.UI.showDeath = function () { if (S.heroMode) return; return HG.orig.showDeath.apply(this, arguments); };
      }
    } catch (e) {}
    try {
      if (window.Game && window.Game.saveGame && !window.Game.__arenaHeroGuardSave) {
        window.Game.__arenaHeroGuardSave = true;
        HG.orig.saveGame = window.Game.saveGame;
        window.Game.saveGame = function () { if (S.heroMode) return; return HG.orig.saveGame.apply(this, arguments); };
      }
    } catch (e) {}
    try {
      if (window.Quests && window.Quests.onKill && !window.Quests.__arenaHeroGuardQ) {
        window.Quests.__arenaHeroGuardQ = true;
        HG.orig.qKill = window.Quests.onKill;
        window.Quests.onKill = function (src, tgt) { if ((src && src._hero) || (tgt && tgt._hero)) return; return HG.orig.qKill.call(this, src, tgt); };
      }
    } catch (e) {}
    try {
      if (window.Guild && window.Guild.onKill && !window.Guild.__arenaHeroGuardG) {
        window.Guild.__arenaHeroGuardG = true;
        HG.orig.gKill = window.Guild.onKill;
        window.Guild.onKill = function (src, tgt) { if ((src && src._hero) || (tgt && tgt._hero)) return; return HG.orig.gKill.call(this, src, tgt); };
      }
    } catch (e) {}
  }
  function removeHeroGuards() {
    if (!HG.on) return;
    HG.on = false;
    try { if (window.Entities && HG.orig.recalc) window.Entities.recalcDerived = HG.orig.recalc; } catch (e) {}
    try { if (window.Entities && HG.orig.ensure) window.Entities.ensureProgression = HG.orig.ensure; } catch (e) {}
    try { if (window.Entities && HG.orig.noteArmor) window.Entities.noteArmorHit = HG.orig.noteArmor; } catch (e) {}
    try { if (window.Entities && HG.orig.noteTree) window.Entities.noteTreeUse = HG.orig.noteTree; } catch (e) {}
    try { if (window.Entities && HG.orig.noteStrike) window.Entities.noteStrikeHit = HG.orig.noteStrike; } catch (e) {}
    try { if (window.Items && HG.orig.syncW) window.Items.syncPlayerAttackWeapon = HG.orig.syncW; } catch (e) {}
    try { if (window.UI && HG.orig.showDeath) window.UI.showDeath = HG.orig.showDeath; } catch (e) {}
    try { if (window.Game && HG.orig.saveGame) window.Game.saveGame = HG.orig.saveGame; } catch (e) {}
    try { if (window.Quests && HG.orig.qKill) window.Quests.onKill = HG.orig.qKill; } catch (e) {}
    try { if (window.Guild && HG.orig.gKill) window.Guild.onKill = HG.orig.gKill; } catch (e) {}
    try {
      const g = G();
      if (g && g.player && HG.snap) {
        g.player.deaths = HG.snap.deaths; g.player.kills = HG.snap.kills; g.player.lastDeath = HG.snap.lastDeath;
      }
    } catch (e) {}
    try { const dm = document.getElementById('deathModal'); if (dm) dm.hidden = true; } catch (e) {}
    try { if (window.Entities) { delete window.Entities.__arenaHeroGuard; delete window.Entities.__arenaHeroGuardEP; delete window.Entities.__arenaHeroGuardNA; delete window.Entities.__arenaHeroGuardNT; delete window.Entities.__arenaHeroGuardNS; } } catch (e) {}
    try { if (window.Items) delete window.Items.__arenaHeroGuardSync; } catch (e) {}
    try { if (window.UI) delete window.UI.__arenaHeroGuardSD; } catch (e) {}
    try { if (window.Game) delete window.Game.__arenaHeroGuardSave; } catch (e) {}
    try { if (window.Quests) delete window.Quests.__arenaHeroGuardQ; } catch (e) {}
    try { if (window.Guild) delete window.Guild.__arenaHeroGuardG; } catch (e) {}
    HG.orig = {}; HG.snap = null;
  }
  const api = {
    start: async function (cfg) {
      cfg = Object.assign({}, DEFAULTS, cfg || {});
      if (window.ARENA_CARD) {
        try {
          const c = window.ARENA_CARD;
          if (Array.isArray(c)) cfg.matchups = c;
          else { if (c.matchups) cfg.matchups = c.matchups; Object.assign(cfg, c); if (c.matchups) cfg.matchups = c.matchups; }
        } catch (e) {}
      }
      const g = G();
      if (!g || !g.player || g.mode !== 'playing') {
        return 'NOT PLAYING — enter a world first (practice recommended), then run this file again.';
      }
      if (g.player.inDungeon) return 'NO DUNGEONS — take the hero outside first (cells need open sky).';
      const practice = !!(g.player && g.player.practice);
      if (!practice && !cfg.iKnowThisIsReal) {
        return 'REAL WORLD — refused to auto-start. Re-run with {iKnowThisIsReal:true} or use a practice world.';
      }
      try { await api.stop(true); } catch (e) {}
      S.cfg = cfg;
      S.running = true; S.paused = false; S.finished = false;
      S.results = {}; S.fightsDone = 0; S.voids = 0; S.culled = 0;
      S.qpos = 0; S.lastVoids = [];
      S.t0 = performance.now();
      const matchups = cfg.matchups || CARDS[cfg.card] || CARDS.default;
      S.queue = matchups.slice();
      // hero cards: practice-only + pinned builds required; pin _deathDone so
      // kind-player fighter deaths early-return instead of running the full
      // player-death flow (restored on stop).
      S.heroMode = false; S.wasDeathDone = false;
      try {
        S.heroMode = S.queue.some(function (mu) { return (mu.a && mu.a.hero) || (mu.b && mu.b.hero); });
      } catch (e) {}
      if (S.heroMode) {
        if (!practice) { S.heroMode = false; return 'HERO CARD — practice world only (kind-player fighters).'; }
        if (!window.HERO_BUILDS) { S.heroMode = false; return 'HERO CARD — load hero_builds_v361.js first (page_eval {path:"src/tools/arena_live/hero_builds_v361.js"}), then run this file again.'; }
        try { S.wasDeathDone = !!(g.player && g.player._deathDone); if (g.player) g.player._deathDone = true; } catch (e) {}
        try { installHeroGuards(); } catch (eG) {}
      }

      // damped background worldgen compute: worker prefetch + AI enrichment
      // become no-ops for the run (restored on stop).
      try {
        if (window.Threads && !S.origPrefetch) S.origPrefetch = window.Threads.prefetch;
        if (window.Threads) window.Threads.prefetch = function () {};
      } catch (e) {}
      try {
        if (window.AIDirector && !S.origEnrich) S.origEnrich = window.AIDirector.enrichChunk;
        if (window.AIDirector) window.AIDirector.enrichChunk = function () {};
      } catch (e) {}

      // stash the live wild sim (transient by design — nothing persisted
      // lives in G.mobs) + in-flight fx; restored by reference on stop.
      // G.npcs is deliberately untouched (villagers keep living their lives).
      try { S.stashedMobs = g.mobs || []; } catch (e) { S.stashedMobs = []; }
      try { S.stashedFx = { pr: g.projectiles || [], hz: g.hazards || [], ob: g.orbs || [] }; } catch (e) { S.stashedFx = null; }
      try { g.mobs = []; } catch (e) {}
      try { g.projectiles = []; g.hazards = []; g.orbs = []; } catch (e) {}

      // the ONLY grounds: synthetic chunks around the hero. No getChunk, no
      // saveChunk, no teleports, no paving, no sweeps.
      const nChunks = buildArenaChunks();

      // rings: grid cells minus the center booth
      const n = cfg.grid, pitch = cfg.pitch;
      S.rings = [];
      for (let iy = 0; iy < n; iy++) {
        for (let ix = 0; ix < n; ix++) {
          if (ix === Math.floor(n / 2) && iy === Math.floor(n / 2)) continue; // booth
          const rx0 = S.x0 + ix * pitch, ry0 = S.y0 + iy * pitch;
          S.rings.push({
            ccx: rx0 + pitch / 2, ccy: ry0 + pitch / 2,
            x0: rx0 + 1, y0: ry0 + 1, x1: rx0 + pitch - 1, y1: ry0 + pitch - 1,
            a: null, b: null, mu: null, state: 'idle',
            clearAt: performance.now(), t0: 0, flip: false
          });
        }
      }

      // park + godmode the anchor hero in the booth (a few tiles, not 4000)
      S.home = { x: g.player.x, y: g.player.y };
      S.wasInvincible = !!g.player.invincible;
      g.player.x = S.booth.x; g.player.y = S.booth.y;
      try { if (practice) g.player.invincible = true; } catch (e) {}

      if (!S.hud) buildHud();
      S.hud.querySelector('#alBody').textContent = 'cells up — first fights starting…';
      hideGameChrome();
      buildOverlay();
      try { const t = document.getElementById('titleScreen'); if (t) t.hidden = true; } catch (e2) {}
      try { const l = document.getElementById('loadingScreen'); if (l) l.hidden = true; } catch (e3) {}
      S.rings.forEach(function (r, i) { r.clearAt = performance.now() + i * 30; });
      S.tickTimer = setInterval(tick, cfg.tickMs);
      S.raf = requestAnimationFrame(drawOverlay);
      updateHud();
      return 'ARENA CELLS — ' + S.rings.length + ' cells in ' + nChunks + ' synthetic chunks (0 worldgen calls, 0 teleports), ' + S.queue.length + ' matchups x' + cfg.fightsPerMatchup + ' (' + (S.stashedMobs ? S.stashedMobs.length : 0) + ' wild mobs parked).';
    },
    stop: function (quiet) {
      S.running = false;
      try { if (G() && G().player && S.heroMode) G().player._deathDone = !!S.wasDeathDone; } catch (eD) {}
      try { removeHeroGuards(); } catch (eG) {}
      S.heroMode = false; S.wasDeathDone = false;
      try { clearInterval(S.tickTimer); } catch (e) {}
      try { cancelAnimationFrame(S.raf); } catch (e) {}
      let nChunks = 0;
      try {
        const g = G();
        if (g) {
          // drop every arena body + run-spawned residue, put the parked wild
          // sim back by reference, restore pre-run fx
          try { if (S.stashedMobs) g.mobs = S.stashedMobs; } catch (eM) {}
          S.stashedMobs = null;
          try {
            if (S.stashedFx) {
              g.projectiles = S.stashedFx.pr;
              g.hazards = S.stashedFx.hz;
              g.orbs = S.stashedFx.ob;
            }
          } catch (eF) {}
          S.stashedFx = null;
          if (g.player && S.home) {
            g.player.x = S.home.x; g.player.y = S.home.y;
            try { g.player.invincible = S.wasInvincible; } catch (e) {}
          }
        }
      } catch (e) {}
      // restore damped module functions
      try { if (window.Threads && S.origPrefetch) window.Threads.prefetch = S.origPrefetch; } catch (e) {}
      try { if (window.AIDirector && S.origEnrich) window.AIDirector.enrichChunk = S.origEnrich; } catch (e) {}
      S.origPrefetch = null; S.origEnrich = null;
      try { showGameChrome(); } catch (eC) {}
      try { nChunks = removeArenaChunks(); } catch (e2) {}
      try { if (S.hud) { S.hud.remove(); S.hud = null; } } catch (e) {}
      try { if (S.overlay) { S.overlay.remove(); S.overlay = null; S.octx = null; } } catch (e) {}
      S.rings = [];
      S.wallKeys = null;
      // let the next autosave persist the restored state promptly (the run
      // itself wrote nothing to disk)
      try { if (G()) G().lastSave = 0; } catch (e3) {}
      const mism = S.restoreMismatches || 0;
      S.restoreMismatches = 0;
      const extra = mism ? ' — ⚠️ ' + mism + ' chunk keys did NOT verify (see console)' : '';
      if (!quiet) {
        try { window.UI.toast('🏟️ Cells torn down — ' + S.fightsDone + ' fights; ' + nChunks + ' synthetic chunks removed.' + extra, 5000); } catch (e4) {}
      }
      return 'stopped after ' + S.fightsDone + ' fights (' + S.voids + ' void, ' + S.culled + ' culled), ' + nChunks + ' synthetic chunks removed' + (mism ? ' (' + mism + ' UNVERIFIED)' : '') + '.';
    },
    pause: function () { S.paused = true; updateHud(); return 'paused'; },
    resume: function () { S.paused = false; updateHud(); return 'resumed'; },
    status: function () {
      const live = S.rings.filter(function (r) { return r.state === 'fight'; }).length;
      return { running: S.running, paused: S.paused, finished: S.finished, cells: S.rings.length, live: live, fights: S.fightsDone, voids: S.voids, culled: S.culled, results: S.results, lastVoids: S.lastVoids.slice(-6), synthChunks: S.arenaKeys ? S.arenaKeys.length : 0, walls: S.wallKeys ? S.wallKeys.length : 0, wallRepairs: S.wallRepairs };
    },
    report: function () {
      let s = '# ArenaCells report (' + S.fightsDone + ' fights, ' + S.voids + ' void, ' + S.culled + ' culled)\n';
      for (const mu of S.queue) {
        const k = key(mu.a, mu.b);
        const r = S.results[k];
        if (!r) { s += '\n## ' + k + '\nno fights\n'; continue; }
        const tot = r.w + r.l + r.d;
        const avg = tot ? (r.dur / tot).toFixed(1) : '–';
        s += '\n## ' + r.a + '  vs  ' + r.b + '\n' + r.w + 'W – ' + r.l + '–' + r.d + 'D' +
          (r.v ? ' (' + r.v + ' void)' : '') + ' in ' + r.n + ' fights, avg ' + avg + 's\n';
      }
      return s;
    }
  };

  window.ArenaCells = api;
  window.HERO_CARD_V361 = HERO_CARD_V361;
  window.heroMatch = heroMatch;
  // auto-boot the default card on file run
  return await api.start({});
