/* ArenaLive — real-engine 1v1 fighting CELLS ("the chaos harness").
 *
 * WHAT THIS IS
 *   The companion to the headless ArenaSim unit tests (src/tools/arena_sim):
 *   instead of modeling combat in a spreadsheet, it pits REAL mobs/bosses
 *   against each other 1v1 in sealed cells and lets the GAME simulate the
 *   fights — real dealDamage, real mob AI, real spells, dodges, parries,
 *   lifesteal, XP levels, boss tricks, the works. As soon as a fight ends it
 *   is recorded, the cell is cleared, and the next queued fight starts.
 *
 * CLEANROOM (no terrain, no wildlife, no player needed)
 *   On boot the harness paves EVERY loaded chunk to uniform DFLOOR (trees,
 *   water, buildings, flowers — all tiled over, originals snapshotted per
 *   chunk and restored on stop) and sweeps every wild mob world-wide, so the
 *   only compute left is the fights. Fresh spawns are swept every 250ms;
 *   newly streamed chunks are paved on detection. Bosses, party, tames,
 *   shadows, remotes and NPCs are never deleted. The hero stays parked,
 *   sealed and invincible in the center booth — the engine needs the entity
 *   (60-block despawn radius + camera anchor), but it never participates:
 *   spectate by zooming the BROWSER out (Ctrl+-) to see all cells at once.
 *
 * THE CELLS (purpose-built, not found world)
 *   On boot the harness stamps a walled complex onto the practice overworld
 *   out of real dungeon tiles: DWALL perimeters (bedrock — the engine
 *   already refuses to damage overworld DWALL, and a guardian re-lays any
 *   altered wall tile every 250ms, so nothing ever breaks out) and DFLOOR
 *   interiors, 7x7 cells at pitch 10 (9x9 interiors),
 *   center cell = camera booth (the spectator's seat — the world outside the
 *   walls is paved flat and empty, so zoom out and watch the whole card).
 *   Originals snapshotted per chunk + per tile, all restored on stop. Every
 *   cell holds exactly its two combatants, force-targeted and leashed inside
 *   (fight + cleanup both clamp, so knockback, ghost-phase and teleports all
 *   get dragged back). Cross-cell contact is physically impossible for melee
 *   and blocked for projectiles (walls are SOLID). The hero sits sealed in
 *   the booth, godmoded (practice invincibility): engine-required anchor
 *   (despawn radius + camera), never a participant. Zoom the BROWSER out
 *   (Ctrl+-) to see all cells at once — that is the spectator view.
 *
 * HOW TO RUN (deliberately NOT wired into index.html — zero shipping impact)
 *   1. Enter a practice world (title screen → 🛠️ Practice). The harness paves
 *      the loaded world flat, sweeps all wild mobs, stamps the cells (~100
 *      fighters), parks the hero in the booth as the camera anchor.
 *      In a REAL world it refuses to auto-start — pass
 *      {iKnowThisIsReal:true} to override (teardown restores every tile).
 *   2. page_eval with {path:"src/tools/arena_live/arena_live.js"}.
 *      The file installs window.ArenaLive, builds the grounds + HUD + overlay,
 *      and auto-starts the default card. Optional: set window.ARENA_CARD first
 *      with a custom config (see CARDS below).
 *   3. Watch the chaos.
 *   4. When done (or it finishes the quota): page_eval
 *        `return window.ArenaLive.report()`  with resultPath to save markdown,
 *      then `window.ArenaLive.stop()` to remove every fighter, restore every
 *      tile, unpave every chunk, and save.
 *
 * ENGINE REALITY CHECK (read before quoting numbers)
 *   - Global mob cap 200, per-bubble cap 150/60r, despawn past 60 blocks from
 *     the hero. Default 48 cells (96 fighters) fits; the booth sits dead
 *     center so no cell ever despawns. Touring far cells voids them (scored
 *     as VOID, never a win) — tour is OFF by default for exactly this reason.
 *   - Mobs see 9 blocks and the hunt ignores walls — irrelevant, because
 *     force-targets are refreshed every 250ms and every cell's pair is always
 *     locked on each other. Between fights a killer may pace at the booth
 *     wall for a second. Harmless (bedrock + invincible hero).
 *   - Winners are REMOVED after every fight (fresh bodies per fight), so XP
 *     levels earned mid-fight never accumulate across fights.
 *   - Boss adds are swept like any other wild body, world-wide, every 250ms.
 *     Read the void column if a boss card looks weird.
 *   - Timeout 60s: higher HP fraction wins, <2% gap = draw (same as ArenaSim).
 *   - Ghost-bodied kinds (wraith…) can phase walls — the leash clamps them
 *     back inside every 250ms. Aquatic/diver kinds need water and will flounder
 *     on dungeon floor: don't card them (or accept timeout draws).
 *   - RACES are hero-only builds, not mob templates — headless ArenaSim stays
 *     the tool for race-vs-race. This harness is mob/boss-vs-mob/boss with the
 *     live engine (plus buildCustom stat blobs).
 */

'use strict';
// Re-run safety: fully stop a previous session (old or new API) before
// installing a new one. AWAITED: stop() is async (tile restore), and the
// file body runs as an async function body, so top-level await works here.
try {
  if (window.ArenaLive && window.ArenaLive.stop) {
    const __p = window.ArenaLive.stop(true);
    if (__p && __p.then) await __p;
  }
} catch (e) {}
try { var __old = document.getElementById('arenaLiveHud'); if (__old) __old.remove(); } catch (e2) {}
try { var __oldC = document.getElementById('arenaLiveOverlay'); if (__oldC) __oldC.remove(); } catch (e3) {}

  const TILE = 32;
  const DEFAULTS = {
    grid: 7, pitch: 10, timeoutS: 60, drawEps: 0.02,
    tickMs: 250, tourMs: 8000, clearDelayMs: 1200, respawnDelayMs: 400,
    // tour OFF by default: leaving the booth lets the engine's 60-block
    // despawn eat far-side cells (scored as void + respawned). Booth = zero
    // voids. Tour/walk manually to look around — the table survives the voids.
    card: 'default', fightsPerMatchup: 12, tour: false, iKnowThisIsReal: false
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
    results: {}, fightsDone: 0, voids: 0, t0: 0, tourIdx: 0, lastVoids: [],
    tickTimer: 0, tourTimer: 0, raf: 0, hud: null, overlay: null, octx: null,
    home: null, wasInvincible: false, sideFlip: false, finished: false,
    // grounds bookkeeping
    tiles: null, x0: 0, y0: 0, span: 0, booth: null, half: 0, cx: 0, cy: 0,
    // every stamped DWALL tile ("gx,gy") — the guardian re-lays any of these
    // the engine (or anything else) alters, so walls are truly unbreakable.
    wallKeys: null, wallRepairs: 0,
    // cleanroom: every flattened chunk ("cx,cy" -> {tiles, biome})
    cleanChunks: null, sweptAmbient: 0,
    // void pocket + spectator chrome
    entourage: null, simDelta: null, chrome: null, frames: 0, floorColor: null
  };

  function G() { return window.Game && window.Game.G; }
  function alive(e) { return !!(e && e.hp > 0 && !e.corpse); }
  function inMobs(e) {
    try { return !!(e && G() && G().mobs && G().mobs.indexOf(e) >= 0); } catch (err) { return false; }
  }
  function key(a, b) { return a.kind + '@' + a.lv + '  vs  ' + b.kind + '@' + b.lv; }
  function short(k) { return k.length > 18 ? k.slice(0, 17) + '…' : k; }

  function isBossKind(kind) {
    try {
      const T = (window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || null;
      if (T && T.boss) return true;
      return ((window.CFG && window.CFG.BOSS_KINDS) || []).indexOf(kind) >= 0;
    } catch (e) { return false; }
  }

  // ---------- grounds: stamp + restore ----------
  // Writes real tiles into live chunks (same write path as tree-felling):
  // ch.tiles[ly*16+lx] = id, then saveChunk. DWALL = bedrock perimeter,
  // DFLOOR = clean interiors. Originals snapshotted per tile for teardown.
  async function stampGrounds(gx0, gy0, span) {
    const T = window.CFG.T;
    const DWALL = T.DWALL, DFLOOR = T.DFLOOR;
    const n = S.cfg.grid, pitch = S.cfg.pitch;
    S.tiles = new Map();
    S.wallKeys = [];
    S.wallRepairs = 0;
    const touchedChunks = new Map();
    function chunkFor(gx, gy) {
      const cx = Math.floor(gx / 16), cy = Math.floor(gy / 16);
      const kk = cx + ',' + cy;
      let ch = touchedChunks.get(kk);
      if (ch) return { ch: ch, lx: gx - cx * 16, ly: gy - cy * 16 };
      ch = G().chunks.get(kk) || null;
      if (!ch) return null; // fetched below in bulk; skip for now
      touchedChunks.set(kk, ch);
      return { ch: ch, lx: gx - cx * 16, ly: gy - cy * 16 };
    }
    // ensure every chunk in the rect is resident (fetch via World if needed)
    const need = new Map();
    for (let gy = gy0; gy <= gy0 + span; gy++) {
      for (let gx = gx0; gx <= gx0 + span; gx++) {
        const cx = Math.floor(gx / 16), cy = Math.floor(gy / 16);
        const kk = cx + ',' + cy;
        if (!G().chunks.get(kk) && !need.has(kk)) need.set(kk, [cx, cy]);
      }
    }
    try {
      const jobs = [];
      for (const kk of need.keys()) {
        const cc = need.get(kk);
        jobs.push(window.World.getChunk(cc[0], cc[1], 'surf').then(function (ch) {
          if (ch) { try { G().chunks.set(kk, ch); } catch (e) {} }
          return ch;
        }).catch(function () { return null; }));
      }
      await Promise.all(jobs);
    } catch (e) {}
    function isWallLine(v) { return ((v - gx0) % pitch) === 0; }
    function isWallLineY(v) { return ((v - gy0) % pitch) === 0; }
    for (let gy = gy0; gy <= gy0 + span; gy++) {
      for (let gx = gx0; gx <= gx0 + span; gx++) {
        const wall = isWallLine(gx) || isWallLineY(gy);
        const want = wall ? DWALL : DFLOOR;
        const got = chunkFor(gx, gy);
        if (!got) continue;
        const idx = got.ly * 16 + got.lx;
        const prev = got.ch.tiles[idx];
        if (wall) S.wallKeys.push(gx + ',' + gy);
        if (prev === want) continue;
        if (!S.tiles.has(gx + ',' + gy)) {
          S.tiles.set(gx + ',' + gy, { cx: Math.floor(gx / 16), cy: Math.floor(gy / 16), lx: got.lx, ly: got.ly, t: prev });
        }
        got.ch.tiles[idx] = want;
        try {
          const thp = got.ch.treeHP;
          if (thp) delete thp[got.lx + ',' + got.ly];
        } catch (e) {}
      }
    }
    const saved = new Set();
    for (const rec of S.tiles.values()) {
      const kk = rec.cx + ',' + rec.cy;
      if (saved.has(kk)) continue;
      saved.add(kk);
      try {
        const ch = G().chunks.get(kk);
        if (ch) await window.World.saveChunk(ch);
      } catch (e) {}
    }
    try { window.Game.invalidateGround(); } catch (e2) {}
    return S.tiles.size;
  }

  async function restoreGrounds() {
    if (!S.tiles || !S.tiles.size) return 0;
    // refetch any evicted chunks first: restoring against a stale cache
    // silently skips tiles and leaves arena junk in the world (found a
    // 2504-tile leftover grid from exactly this — same spot, prior run).
    try {
      const missing = new Map();
      for (const rec of S.tiles.values()) {
        const kk = rec.cx + ',' + rec.cy;
        try { if (!G().chunks.get(kk) && !missing.has(kk)) missing.set(kk, [rec.cx, rec.cy]); } catch (e) {}
      }
      if (missing.size) {
        const jobs = [];
        for (const cc of missing.values()) {
          jobs.push(window.World.getChunk(cc[0], cc[1], 'surf').then(function (ch) {
            if (ch) { try { G().chunks.set(cc[0] + ',' + cc[1], ch); } catch (e) {} }
            return ch;
          }).catch(function () { return null; }));
        }
        await Promise.all(jobs);
      }
    } catch (e) {}
    const saved = new Set();
    for (const kk of S.tiles.keys()) {
      const rec = S.tiles.get(kk);
      try {
        const ch = G().chunks.get(rec.cx + ',' + rec.cy);
        if (ch) ch.tiles[rec.ly * 16 + rec.lx] = rec.t;
      } catch (e) {}
    }
    // verify SYNCHRONOUSLY right after the writes, before any await gives
    // the live engine a chance to scar tiles (orphaned bolts/fields keep
    // ticking during the saves below).
    let mism = 0;
    try {
      for (const rec of S.tiles.values()) {
        try {
          const ch = G().chunks.get(rec.cx + ',' + rec.cy);
          if (!ch) { mism++; continue; }
          if (ch.tiles[rec.ly * 16 + rec.lx] !== rec.t) mism++;
        } catch (e) { mism++; }
      }
    } catch (e) {}
    S.restoreMismatches = mism;
    // persist in parallel (sequential per-chunk saves made teardown crawl)
    try {
      const jobs = [];
      for (const rec of S.tiles.values()) {
        const kk = rec.cx + ',' + rec.cy;
        if (saved.has(kk)) continue;
        saved.add(kk);
        try {
          const ch = G().chunks.get(kk);
          if (ch) {
            const r = window.World.saveChunk(ch);
            if (r && r.catch) jobs.push(r.catch(function () {}));
            else if (r && r.then) jobs.push(r);
          }
        } catch (e) {}
      }
      await Promise.all(jobs);
    } catch (e) {}
    const n = S.tiles.size;
    S.tiles = null;
    try { window.Game.invalidateGround(); } catch (e2) {}
    return n;
  }

  // ---------- cleanroom: strip the world to just cells ----------
  // The sim doesn't need terrain or wildlife: every loaded chunk is paved
  // to uniform DFLOOR (no trees, water, buildings, flowers — nothing to
  // animate, burn, chop or swim in) and every wild mob is swept, so the
  // only compute left is the fights themselves. Originals are snapshotted
  // per chunk and restored on stop; NPCs (G.npcs) are never touched.
  function simSpare(m) {
    if (!m) return true;
    if (m._arena || m.corpse) return true;
    try {
      if (m === G().player) return true;
      if (m.isBoss) return true;
      if (((window.CFG || {}).BOSS_KINDS || []).indexOf(m.kind) >= 0) return true;
      if (m.inParty || m.isTame || m.isShadowClone) return true;
      if (m.isRemotePlayer || m.isRemoteProxy) return true;
    } catch (e) { return true; }
    return false;
  }

  function flattenChunk(kk, ch) {
    let fill = 13;
    try { fill = window.CFG.T.DFLOOR; } catch (e) {}
    S.cleanChunks.set(kk, { tiles: ch.tiles.slice(), biome: ch.biome });
    try {
      for (let i = 0; i < ch.tiles.length; i++) ch.tiles[i] = fill;
      if (ch.treeHP) ch.treeHP = {};
      if (ch.wallHP) ch.wallHP = {};
      // town biome: the per-frame spawner early-returns on towns, so wild
      // spawns stop AT THE SOURCE (no spawn-then-sweep churn). Settlement
      // baking is worldgen-time only, so this changes no baked structures.
      // Biome is snapshotted above and restored on stop.
      try { if (!ch.dim || ch.dim === 'surf') ch.biome = 'town'; } catch (eB) {}
    } catch (e) {}
    try {
      const r = window.World.saveChunk(ch);
      if (r && r.catch) r.catch(function () {});
    } catch (e2) {}
  }

  // Pave every loaded chunk not yet paved. Returns newly-flattened count.
  function flattenAllLoaded() {
    if (!S.cleanChunks) S.cleanChunks = new Map();
    let n = 0;
    try {
      const g = G();
      if (!g || !g.chunks) return 0;
      for (const entry of g.chunks.entries()) {
        const kk = entry[0], ch = entry[1];
        if (!ch || !ch.tiles) continue;
        if (S.cleanChunks.has(kk)) continue;
        try { flattenChunk(kk, ch); n++; } catch (e) {}
      }
    } catch (e) {}
    if (n > 0) { try { window.Game.invalidateGround(); } catch (e2) {} }
    return n;
  }

  async function restoreCleanroom() {
    if (!S.cleanChunks || !S.cleanChunks.size) return 0;
    let n = 0;
    const jobs = [];
    try {
      const g = G();
      for (const entry of S.cleanChunks.entries()) {
        const kk = entry[0], rec = entry[1];
        try {
          const ch = g && g.chunks ? g.chunks.get(kk) : null;
          if (!ch || !ch.tiles || !rec || !rec.tiles) continue;
          for (let i = 0; i < rec.tiles.length && i < ch.tiles.length; i++) ch.tiles[i] = rec.tiles[i];
          try { if (rec.biome !== undefined) ch.biome = rec.biome; } catch (e) {}
          n++;
          try {
            const r = window.World.saveChunk(ch);
            if (r && r.catch) jobs.push(r.catch(function () {}));
            else if (r && r.then) jobs.push(r);
          } catch (e2) {}
        } catch (e) {}
      }
    } catch (e) {}
    // verify in-memory (tile writes are session-local at best in some
    // worlds — the live sim is what matters; storage may lag the session)
    let mism = 0;
    try {
      const g = G();
      for (const entry of S.cleanChunks.entries()) {
        const kk = entry[0], rec = entry[1];
        try {
          const ch = g && g.chunks ? g.chunks.get(kk) : null;
          if (!ch || !rec || !rec.tiles) { mism++; continue; }
          for (let i = 0; i < rec.tiles.length && i < ch.tiles.length; i++) {
            if (ch.tiles[i] !== rec.tiles[i]) { mism++; break; }
          }
        } catch (e) { mism++; }
      }
    } catch (e) {}
    S.cleanMismatches = mism;
    // persist in parallel (sequential per-chunk saves made a 45-chunk
    // teardown take over a minute)
    try { await Promise.all(jobs); } catch (e) {}
    try { window.Game.invalidateGround(); } catch (e2) {}
    const out = S.cleanChunks.size;
    S.cleanChunks = null;
    return out;
  }

  // ---------- void pocket + spectator chrome ----------
  // A dedicated nowhere: the whole entourage (hero + party + tames) is
  // translated SIM_DX blocks into the wilderness before paving, so the sim
  // never touches towns, NPCs or anything the player cares about. The hero
  // is only an engine anchor (despawn radius + camera) — the game chrome
  // and the hero sprite are hidden, so the view is cells + data only.
  var SIM_DX = 4000;
  var CHROME_IDS = ['hud', 'profileHud', 'clockbox', 'minimapWrap', 'minimap', 'hotbar', 'placebox', 'lootPop'];

  function hideGameChrome() {
    // a <style> rule, not inline styles: the engine re-renders HUD panels
    // (replacing the nodes), which would wipe inline display:none. A rule
    // by id survives re-renders; removing it restores everything.
    try {
      let st = document.getElementById('arenaLiveChromeHide');
      if (!st) {
        st = document.createElement('style');
        st.id = 'arenaLiveChromeHide';
        try { document.head.appendChild(st); } catch (e) { document.body.appendChild(st); }
      }
      st.textContent = CHROME_IDS.map(function (id) { return '#' + id + '{display:none !important;}'; }).join('\n');
    } catch (e) {}
  }

  function showGameChrome() {
    try { const st = document.getElementById('arenaLiveChromeHide'); if (st) st.remove(); } catch (e) {}
    S.chrome = null;
  }

  // ---------- wall guardian: truly unbreakable walls ----------
  // The engine already refuses to damage overworld DWALL (melee smash only
  // targets house walls, damageOverworldWall early-returns DWALL, bomb
  // blasts skip DWALL, projectiles die on solids) — but that is a set of
  // individual refusals, not a guarantee: any present or future tile-write
  // path (collapses, tile sync, terraforming, boss tricks) could still punch
  // a hole and let a fight spill into the next cell. So every tick we
  // re-assert every stamped wall tile: anything that is no longer DWALL is
  // re-laid instantly, with its HP pools scrubbed so damage can never
  // accumulate. A boss would have to break the wall AND win the race
  // against a 250ms repair loop — effectively impossible.
  function guardWalls() {
    if (!S.running || !S.wallKeys || !S.wallKeys.length) return;
    let DWALL = 14;
    try { DWALL = window.CFG.T.DWALL; } catch (e) {}
    let repaired = 0;
    const touched = new Map();
    for (let i = 0; i < S.wallKeys.length; i++) {
      const key = S.wallKeys[i];
      const ci = key.indexOf(',');
      const gx = +key.slice(0, ci), gy = +key.slice(ci + 1);
      let ch = null;
      try {
        const g = G();
        if (g && g.chunks) ch = g.chunks.get(Math.floor(gx / 16) + ',' + Math.floor(gy / 16)) || null;
      } catch (e) { ch = null; }
      if (!ch || !ch.tiles) continue;
      const lx = gx - ch.cx * 16, ly = gy - ch.cy * 16;
      if (lx < 0 || ly < 0 || lx > 15 || ly > 15) continue;
      const idx = ly * 16 + lx;
      // scrub any HP pool the engine may have attached (belts + suspenders:
      // damageOverworldWall never sets one for DWALL, but never rely on it)
      try {
        if (ch.wallHP) delete ch.wallHP[lx + ',' + ly];
        if (ch.treeHP) delete ch.treeHP[lx + ',' + ly];
      } catch (e) {}
      if (ch.tiles[idx] !== DWALL) {
        ch.tiles[idx] = DWALL;
        repaired++;
        const kk = ch.cx + ',' + ch.cy;
        if (!touched.has(kk)) touched.set(kk, ch);
      }
    }
    if (repaired > 0) {
      S.wallRepairs += repaired;
      try { window.Game.invalidateGround(); } catch (e) {}
      // persist the re-laid walls without stalling the tick
      try {
        for (const ch of touched.values()) {
          try {
            const r = window.World.saveChunk(ch);
            if (r && r.catch) r.catch(function () {});
          } catch (e2) {}
        }
      } catch (e) {}
    }
  }

  // ---------- fighters ----------
  function spawnFighter(spec, x, y) {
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

  function recordFight(mu, winner /*0=a,1=b,2=draw*/, durS, voided) {
    const k = key(mu.a, mu.b);
    const r = S.results[k] || (S.results[k] = { a: mu.a.kind + '@' + mu.a.lv, b: mu.b.kind + '@' + mu.b.lv, w: 0, l: 0, d: 0, v: 0, n: 0, dur: 0 });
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
    let guard = 0, m = nextMatchup();
    while (m && guard++ < S.queue.length + 1) {
      const k = key(m.a, m.b);
      const r = S.results[k];
      const scored = r ? (r.w + r.l + r.d) : 0;
      if (scored < S.cfg.fightsPerMatchup) break;
      m = nextMatchup();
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

    // unbreakable walls: re-lay any punched wall tile before anything can
    // walk through the hole (runs before leash/fights so a breach never
    // survives a single tick).
    try { guardWalls(); } catch (e) {}

    for (const ring of S.rings) {
      if (ring.state === 'fight') {
        const aGone = !inMobs(ring.a), bGone = !inMobs(ring.b);
        const aDead = !alive(ring.a), bDead = !alive(ring.b);
        if ((aGone && !aDead) || (bGone && !bDead)) {
          clearRing(ring);
          try {
            if (ring.mu) recordFight(ring.mu, 2, 0, true);
            S.lastVoids.push({
              mu: ring.mu ? (ring.mu.a.kind + '@' + ring.mu.a.lv + ' vs ' + ring.mu.b.kind + '@' + ring.mu.b.lv) : '?',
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
        if (now >= ring.clearAt) startFight(ring);
      }
    }

    // cleanroom upkeep: pave any newly streamed-in chunks (touring, bubble
    // shifts) and sweep every fresh wild spawn world-wide, so the only
    // bodies burning compute are the 96 fighters.
    try {
      let needFlat = false;
      try {
        if (g.chunks && S.cleanChunks) {
          for (const kk of g.chunks.keys()) {
            if (!S.cleanChunks.has(kk)) { needFlat = true; break; }
          }
        }
      } catch (e) {}
      if (needFlat) flattenAllLoaded();
    } catch (e) {}
    try {
      if (g.mobs) {
        const before = g.mobs.length;
        g.mobs = g.mobs.filter(simSpare);
        S.sweptAmbient += (before - g.mobs.length);
      }
    } catch (e) {}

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
    d.id = 'arenaLiveHud';
    d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:60;max-width:340px;max-height:46vh;overflow:auto;background:rgba(8,12,16,.92);border:1px solid #4a6a8a;border-radius:10px;color:#dfe9ff;font:12px/1.45 monospace;padding:8px 10px;pointer-events:auto;';
    d.innerHTML = '<div style="font-weight:900;margin-bottom:4px">🏟️ ARENA LIVE <span id="alState"></span></div>' +
      '<div id="alBody">building grounds…</div>' +
      '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">' +
      '<button id="alPause">⏸ Pause</button>' +
      '<button id="alTour">🚶 Tour: off</button>' +
      '<button id="alStop">⏹ Stop + clean</button></div>' +
      '<div style="opacity:.65;margin-top:4px">Zoom out (Ctrl+-) to see more cells. Tour walks you but far cells void (60-block engine despawn). report() → markdown.</div>';
    document.body.appendChild(d);
    S.hud = d;
    d.querySelector('#alPause').onclick = function () {
      S.paused = !S.paused;
      d.querySelector('#alPause').textContent = S.paused ? '▶ Resume' : '⏸ Pause';
      updateHud();
    };
    d.querySelector('#alTour').onclick = function () {
      S.cfg.tour = !S.cfg.tour;
      d.querySelector('#alTour').textContent = '🚶 Tour: ' + (S.cfg.tour ? 'on' : 'off');
    };
    d.querySelector('#alStop').onclick = function () { api.stop(); };
    try { d.querySelector('#alTour').textContent = '🚶 Tour: ' + (S.cfg.tour ? 'on' : 'off'); } catch (e) {}
  }

  function updateHud() {
    if (!S.hud) return;
    try {
      const el = S.hud.querySelector('#alBody');
      const st = S.hud.querySelector('#alState');
      if (st) st.textContent = S.finished ? '— DONE' : (S.paused ? '— PAUSED' : '— ' + S.fightsDone + ' fights');
      let rows = 0, html = '';
      for (const mu of S.queue) {
        const k = key(mu.a, mu.b);
        const r = S.results[k];
        if (!r || !r.n) continue;
        rows++;
        html += '<div>' + esc(short(r.a)) + ' <b>' + r.w + '</b>–<b>' + r.l + '</b>–' + r.d + ' vs ' + esc(short(r.b)) + (r.v ? ' (' + r.v + ' void)' : '') + '</div>';
      }
      let fps = '';
      try { const p = window.Game.perfStats(); if (p) fps = ' · ' + Math.round(p.fps || 0) + 'fps'; } catch (e) {}
      let clean = '';
      try {
        const pv = S.cleanChunks ? S.cleanChunks.size : 0;
        clean = '<div style="opacity:.65">void: ' + pv + ' chunks paved · ' + (S.sweptAmbient || 0) + ' swept · walls repaired ' + (S.wallRepairs || 0) + '</div>';
      } catch (e) {}
      el.innerHTML = (html || 'warming up…') + '<div style="opacity:.65">voids: ' + S.voids + fps + '</div>' + clean;
    } catch (e) {}
  }

  function buildOverlay() {
    const c = document.createElement('canvas');
    c.id = 'arenaLiveOverlay';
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
        const label = short(ring.mu.a.kind) + ' vs ' + short(ring.mu.b.kind);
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
    // booth marker (+ spectator patch: the anchor hero never renders — its
    // tile is painted over with live floor color, resampled for day/night)
    try {
      const g = G();
      if (S.booth && g && g.player) {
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
            ctx.fillRect(sx(g.player.x - 0.55), sy(g.player.y - 1.25), sx(g.player.x + 0.55) - sx(g.player.x - 0.55), sy(g.player.y + 0.55) - sy(g.player.y - 1.25));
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

  function tourStep() {
    if (!S.running || S.paused || !S.cfg.tour) return;
    const g = G();
    if (!g || !g.player) return;
    try {
      const live = S.rings.filter(function (r) { return r.state === 'fight'; });
      const pool = live.length ? live : S.rings;
      if (!pool.length) return;
      S.tourIdx = (S.tourIdx + 1) % pool.length;
      const r = pool[S.tourIdx];
      g.player.x = r.ccx; g.player.y = r.ccy;
    } catch (e) {}
  }

  // ---------- public API ----------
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
        return 'REAL WORLD — refused to auto-start (tile rewrite + ~100 mobs). Re-run with {iKnowThisIsReal:true} or use a practice world.';
      }
      try { await api.stop(true); } catch (e) {}
      S.cfg = cfg;
      S.running = true; S.paused = false; S.finished = false;
      S.results = {}; S.fightsDone = 0; S.voids = 0; S.qpos = 0; S.tourIdx = 0;
      S.lastVoids = [];
      S.t0 = performance.now();
      const matchups = cfg.matchups || CARDS[cfg.card] || CARDS.default;
      S.queue = matchups.slice();

      // void pocket: translate the whole entourage SIM_DX blocks out into
      // nowhere (hero + party + tames, exact positions restored on stop),
      // so paving/sweeping never touches anything the player cares about.
      S.entourage = [];
      S.simDelta = { dx: SIM_DX, dy: 0 };
      S.home = { x: g.player.x, y: g.player.y };
      try {
        const move = function (e) {
          if (!e || e.x == null) return;
          S.entourage.push({ e: e, x: e.x, y: e.y });
          e.x += SIM_DX;
          try { if (e.homeX != null) e.homeX += SIM_DX; } catch (e2) {}
          try { if (e.gx != null) e.gx += SIM_DX; } catch (e3) {}
        };
        move(g.player);
        const all = [];
        try { for (const m of (g.mobs || [])) all.push(m); } catch (e) {}
        try { for (const q of (g.npcs || [])) all.push(q); } catch (e) {}
        for (const m of all) {
          try { if (m && m !== g.player && (m.inParty || m.isTame)) move(m); } catch (e) {}
        }
      } catch (e) {}

      // grounds: grid of walled cells centered on the hero
      const n = cfg.grid, pitch = cfg.pitch;
      const span = n * pitch; // wall lines at 0..span
      const bx = Math.round(g.player.x), by = Math.round(g.player.y);
      S.x0 = bx - Math.round(span / 2); S.y0 = by - Math.round(span / 2); S.span = span;
      S.cx = bx; S.cy = by; S.half = span / 2 + 6;
      S.booth = { x: S.x0 + Math.floor(n / 2) * pitch + pitch / 2, y: S.y0 + Math.floor(n / 2) * pitch + pitch / 2 };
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
      buildHudOnce();
      S.hud.querySelector('#alBody').textContent = 'cleaning world…';
      S.cleanChunks = new Map();
      S.sweptAmbient = 0;
      const flat = flattenAllLoaded();
      // sweep every wild mob world-wide (the wilds repopulate after; bosses,
      // party, tames, shadows, remotes and NPCs are spared, never deleted)
      let swept = 0;
      try {
        const before = g.mobs.length;
        g.mobs = g.mobs.filter(simSpare);
        swept = before - g.mobs.length;
      } catch (e) {}
      S.sweptAmbient += swept;
      S.hud.querySelector('#alBody').textContent = 'stamping grounds…';
      const stamped = await stampGrounds(S.x0, S.y0, span);
      // park + godmode the anchor hero in the sealed booth (engine needs the
      // entity: despawn radius + camera. Sprite + chrome hidden below.)
      S.wasInvincible = !!g.player.invincible;
      g.player.x = S.booth.x; g.player.y = S.booth.y;
      try { if (practice) g.player.invincible = true; } catch (e) {}
      hideGameChrome();
      buildOverlay();
      try { const t = document.getElementById('titleScreen'); if (t) t.hidden = true; } catch (e2) {}
      try { const l = document.getElementById('loadingScreen'); if (l) l.hidden = true; } catch (e3) {}
      S.rings.forEach(function (r, i) { r.clearAt = performance.now() + i * 30; });
      S.tickTimer = setInterval(tick, cfg.tickMs);
      S.tourTimer = setInterval(tourStep, cfg.tourMs);
      S.raf = requestAnimationFrame(drawOverlay);
      updateHud();
      return 'ARENA LIVE — ' + S.rings.length + ' cells @ void pocket (+' + SIM_DX + ') (' + stamped + ' tiles stamped, ' + flat + ' chunks paved), ' + S.queue.length + ' matchups x' + cfg.fightsPerMatchup + ' (swept ' + swept + ' ambient). Tour ' + (cfg.tour ? 'ON' : 'off') + '.';
    },
    stop: async function (quiet) {
      S.running = false;
      try { clearInterval(S.tickTimer); } catch (e) {}
      try { clearInterval(S.tourTimer); } catch (e) {}
      try { cancelAnimationFrame(S.raf); } catch (e) {}
      let restored = 0;
      try {
        const g = G();
        if (g) {
          if (g.mobs) g.mobs = g.mobs.filter(function (m) { return !(m && m._arena); });
          // clear sim residue so orphaned bolts/fields can't scar restored tiles
          try { g.projectiles = []; } catch (eP) {}
          try { g.hazards = []; } catch (eH) {}
          try { g.orbs = []; } catch (eO) {}
          // send the whole entourage home to exact recorded positions
          try {
            for (const rec of (S.entourage || [])) {
              try { if (rec && rec.e) { rec.e.x = rec.x; rec.e.y = rec.y; } } catch (e) {}
            }
          } catch (e) {}
          S.entourage = null;
          if (g.player && S.home) {
            g.player.x = S.home.x; g.player.y = S.home.y;
            try { g.player.invincible = S.wasInvincible; } catch (e) {}
          }
        }
      } catch (e) {}
      try { showGameChrome(); } catch (eC) {}
      try { restored = await restoreGrounds(); } catch (e2) {}
      let unpaved = 0;
      try { unpaved = await restoreCleanroom(); } catch (eC) {}
      try { if (S.hud) { S.hud.remove(); S.hud = null; } } catch (e) {}
      try { if (S.overlay) { S.overlay.remove(); S.overlay = null; S.octx = null; } } catch (e) {}
      S.rings = [];
      S.wallKeys = null;
      // ALWAYS persist, even on quiet auto-stops: chunk saves without the
      // flush have been observed to not survive a reload (leftover grid).
      try { window.Game.saveGame(true); } catch (e3) {}
      const mism = S.restoreMismatches || 0;
      S.restoreMismatches = 0;
      const extra = mism ? ' — ⚠️ ' + mism + ' tiles did NOT verify (see console/world)' : '';
      const extra2 = (S.cleanMismatches ? ' — ⚠️ ' + S.cleanMismatches + ' paved chunks did NOT verify' : '');
      S.cleanMismatches = 0;
      if (!quiet) {
        try { window.UI.toast('🏟️ Arena torn down — ' + S.fightsDone + ' fights; ' + restored + ' tiles restored, ' + unpaved + ' chunks unpaved.' + extra + extra2, 5000); } catch (e4) {}
      }
      return 'stopped after ' + S.fightsDone + ' fights (' + S.voids + ' void), ' + restored + ' tiles restored, ' + unpaved + ' chunks unpaved' + (mism ? ' (' + mism + ' UNVERIFIED)' : '') + '.';
    },
    pause: function () { S.paused = true; updateHud(); return 'paused'; },
    resume: function () { S.paused = false; updateHud(); return 'resumed'; },
    status: function () {
      const live = S.rings.filter(function (r) { return r.state === 'fight'; }).length;
      return { running: S.running, paused: S.paused, finished: S.finished, cells: S.rings.length, live: live, fights: S.fightsDone, voids: S.voids, results: S.results, lastVoids: S.lastVoids.slice(-6), stamped: S.tiles ? S.tiles.size : 0, walls: S.wallKeys ? S.wallKeys.length : 0, wallRepairs: S.wallRepairs, paved: S.cleanChunks ? S.cleanChunks.size : 0, sweptAmbient: S.sweptAmbient };
    },
    report: function () {
      let s = '# ArenaLive report (' + S.fightsDone + ' fights, ' + S.voids + ' void)\n';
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

  function buildHudOnce() {
    if (!S.hud) buildHud();
    try { S.hud.querySelector('#alTour').textContent = '🚶 Tour: ' + (S.cfg.tour ? 'on' : 'off'); } catch (e) {}
  }

  window.ArenaLive = api;
  // auto-boot the default card on file run
  return await api.start({});
