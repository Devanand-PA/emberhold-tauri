/* World: seeded noise, chunk/dungeon gen, LocalKv persistence. window.World */
window.World = (() => {
  const { TILE, CHUNK, T } = window.CFG;
 // ---- deterministic hash/noise ----
 function hash2(x, y) {
   // Math.imul keeps 32-bit integer precision for far-frontier coords
   // (float mult overflows 2^53 at |coord| > ~12M tiles).
    // v36 world seeds: the active seed salts every hash, so the same seed
    // bakes the same world on any machine, and different seeds diverge
    // everywhere (settlements, biomes, dungeons, chests, mirage). Seed 0 is
    // the legacy salt — old ground bakes byte-identical to before.
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(worldSeed | 0, 974711)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  // ---- world seed (v36): same seed string => same world, any device ----
  // Stored per save (player.worldSeed uint32 + player.worldSeedText display).
  // Slot 1-5 + P each keep their own note so bakes landing across a slot
  // switch still use the right salt (same race-guard pattern as spawnType).
  let worldSeed = 0;
  const slotSeedNote = {};
  function hashSeedStr(s) {
    try {
      s = String(s == null ? "" : s);
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
      return h >>> 0;
    } catch (e) { return 0; }
  }
  function getWorldSeed() { return worldSeed >>> 0; }
  function setWorldSeed(s) {
    s = (s >>> 0) || 0;
    if (s === (worldSeed >>> 0)) return worldSeed >>> 0;
    worldSeed = s >>> 0;
    // Seeded ground invalidates every derived cache: building layouts salt
    // the seed, worker wild tiles are seed-stamped, mem holds old-salt bakes.
    try { if (window.Buildings && window.Buildings.clearCache) window.Buildings.clearCache(); } catch (e) {}
    try { if (window.Threads && window.Threads.setSeed) window.Threads.setSeed(worldSeed >>> 0); } catch (e) {}
    return worldSeed >>> 0;
  }
  function noteSlotSeed(s, seed) {
    try {
      s = String(s || activeSlot || "1");
      if (!/^[1-5P]$/.test(s)) return;
      if (seed == null) return;
      slotSeedNote[s] = (seed >>> 0) || 0;
    } catch (e) {}
  }
  function slotSeedOf(s) {
    try {
      s = String(s || activeSlot || "1");
      if (slotSeedNote[s] != null) return slotSeedNote[s] >>> 0;
    } catch (e) {}
    return worldSeed >>> 0;
  }
  function applySlotSeed(s) {
    try { return setWorldSeed(slotSeedOf(s)); } catch (e) { return worldSeed >>> 0; }
  }
  // Deterministic spawn hearth for a seed: same seed => same spawn kind.
  // Uses its own mulberry stream (NOT hash2, which already carries the live
  // seed) so the pick never depends on bake order or global state.
  function rngFromSeed(seed) {
    let a = (seed >>> 0) || 1;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function spawnForSeed(seedUint) {
    try {
      const r = rngFromSeed(seedUint >>> 0);
      const types = (window.CFG && window.CFG.SPAWN_TYPES) || ["town"];
      const st = types[(r() * types.length) | 0] || "town";
      let nm = st;
      try {
        if (window.Names && window.Names.settlement) nm = window.Names.settlement(st, (r() * 0x7fffffff) | 0) || st;
        else throw new Error("no names");
      } catch (e2) {
        try {
          const pools = (window.CFG && window.CFG.SPAWN_NAMES) || {};
          const pool = (pools[st] && pools[st].length) ? pools[st] : [st];
          nm = pool[(r() * pool.length) | 0] || st;
        } catch (e3) { nm = st; }
      }
      return { type: st, name: String(nm).slice(0, 32) || st };
    } catch (e) { return { type: "town", name: "Cinderford" }; }
  }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function valueNoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    const u = smooth(xf), v = smooth(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y) { return valueNoise(x, y) * 0.6 + valueNoise(x * 2.3 + 7, y * 2.3 + 3) * 0.28 + valueNoise(x * 5.1 + 13, y * 5.1 + 29) * 0.12; }

  function kvFolder(name) {
    try { const L = window.LocalKv; if (L && L[name]) return L[name]; } catch (e) {}
    const r = (window.root || window);
    if (r.kv && r.kv[name]) return r.kv[name];
    // memory fallback (private mode): cached per folder name so writes survive
    // across calls (a fresh Map per call would silently drop every save/wipe).
    // Folder names are slot-scoped, so fallback data stays isolated per slot.
    if (!fallbackStores[name]) {
      const m = new Map();
      fallbackStores[name] = { async get(k) { return m.get(k); }, async set(k, v) { m.set(k, v); }, async delete(k) { m.delete(k); }, async entries() { return [...m.entries()]; }, async keys() { return [...m.keys()]; } };
    }
    return fallbackStores[name];
  }
  const fallbackStores = {};
  // ---------- save slots ----------
  // Slot "1" reuses the original folders/keys so old saves keep working.
  const MAX_SLOTS = 5;
  // v15 world construction: typed origin hearth, single settlement/holding/
  // wild tile pipeline, tiered services (important shops/guilds only in
 // MID+LARGE towns/cities, castles only in the capital) + far-frontier
 // highlands (frostcrown/blightmire/stormcrag/crystal scar/umbral waste,
 // bigger mountain/volcano blobs). Saves stamped below this are rebuilt
 // on load (world wiped, hero kept) — see rebuildOldWorld.
  // v16 hell continent (far-off hell ground at HELL_CENTER, towers, castle,
  // demon holds, hell delves). Old ground is redrawn via rebuildOldWorld.
  // v18 hell is its own DIMENSION (same coordinate numbers, separate
  // content + storage): activeDim selects which world's rules bake and
  // where chunks/delves persist. The surface never rolls hell content and
  // hell never rolls surface content (see biomeAt/regionSettlement/
  // regionBase gates); towers are the only transit. Out-of-hell ground in
  // the hell dimension bakes as hell_void (impassable stone, no spawns).
  // v19 parallel universes: hell mirrors the surface coordinate-for-coordinate
  // (Hell.CENTER is (0,0), towers share numbers across dims). The old far-off
  // continent at (16000,0) is retired — saves below v19 rebuild once.
  // v20: heaven rebuild — angel/pantheon interiors used surf seeds + surf
  // origin leaked into heaven, so heaven baked surf towns under surf plots.
  // v24: house spacing + doors — main-loop buildings keep a 1-tile spare ring
  // (service ensures keep a gap-0 last-resort so hamlets never lose stable /
  // lodge), doors never sit on corners, lanterns carve like trees in front
  // of doors, and fresh chunks get the door-front backfill too (worker-baked
  // wild neighbours carry no door repair).
  // v25: strict ring for EVERY building — service ensures lost the gap-0
  // fallback, so packed hamlets may drop stable/lodge rather than touch.
  // v26: alien hell (fungal/gloom/verdant biomes, shroom+spire trees, two new
  // hell holdings) + blooming heaven (bloom/mist/pasture biomes, floating
  // islands) — saves stamped below this rebuild once on load.
  // v27: 15 new trees (5/dim), dim-aware castle/pantheon town courts, no
  // surface grass in hell/heaven — old saves rebuild once on load.
  // v28: hell-castle buildings bake walls again (castleTile pre-pass no
  // longer paves over them) — old saves rebuild once on load.
  // v29: vast biomes everywhere (surface noise frequencies cut ~3x;
  // hell/heaven switch from per-tile hash confetti to smooth
  // low-frequency fbm blobs) + desert mirage-castle POIs — old saves
  // rebuild once on load.
  // v30: worker biome mirror synced to the vast mainland + mirage POIs in
  // worker wilds — early-v29 ground rebuilds once on load.
  // v31: deserts go truly vast — the desert mask runs ~2x lower frequency
  // (0.008 -> 0.004, same seed offsets) with a fatter threshold (0.60 ->
  // 0.58), so deserts bake as multi-screen dune seas instead of
  // screen-sized blobs with forest-chunk holes. Old saves rebuild once.
  // v32: rares stop being rumors — metros up (capital 1.5->5%, spacing
  // relaxed to deep-overlap only), dungeon mouths 4.5->7%, mirage castles
  // 18->35% of desert chunks, leviathan theme doubled. Old saves rebuild once.
  // v33: pre-stamp worker wilderness baked the origin as default "town"
  // ground (the mirror can't know the hero's spawn type) — non-town spawns
  // kept town dirt under their own buildings. Old saves rebuild once.
 // v34: town ground rebuild — old saves rebuild once.
// v35: mirage castles go rare (35% -> ~12% of desert chunks) — old saves
// rebuild once.
 // v36: world seeds — every hash salts the active seed (seed 0 = legacy
 // ground), spawn hearths derive from the seed, workers bake with the
 // seed. Old saves rebuild once; fresh games with the same seed string
 // bake the same world on any device.
 // v37: forced terrain rebuild — uniform rebake heals mixed-seed patchwork
 // (sliced buildings, hollow cities). Old saves rebuild once.
 // v40: capital/fortress center castles go 20x20 with partitioned interiors
 // inside 30x30 walled gardens (4-wide garden pad, +2 elevation) — old saves rebuild once.
 const WORLD_GEN = 40;
  let activeSlot = "1";
  // Separate dimension: 'surf' or 'hell'. The game keeps this synced to the
  // hero's dimension (World.setDim); pure worldgen below reads it, so the
  // same coordinates bake different ground per dimension. Cross-dimension
  // loads (host simulating a remote viewer's bubble) pass dim explicitly to
  // getChunk/getDungeon, which set/restore this around their synchronous
  // generation sections (race-free: generation itself never awaits).
 let activeDim = "surf";
  function getDim() { return activeDim === "heaven" ? "heaven" : activeDim === "hell" ? "hell" : "surf"; }
 function setDim(d) {
    activeDim = (d === "heaven") ? "heaven" : (d === "hell") ? "hell" : "surf";
   return activeDim;
 }
  function normDim(d) { return d === "heaven" ? "heaven" : d === "hell" ? "hell" : "surf"; }
  // Generation counter: bumped on every world switch or wipe. Async flows
  // (chunk enrichment, AI dreams) capture slot+epoch at start and abort when
  // either changes, so a dream started in slot A can never write names,
  // chunks or NPCs into slot B — or resurrect a deleted world.
  let epoch = 0;
  // Multiplayer channel: when set (e.g. "AB12CD34EF56"), chunk/npc/dungeon
  // stores switch to per-channel folders so each session keeps its own local
  // world cache on the HOST's machine (never on a server).
  let activeChannel = null;
  function getChannel() { return activeChannel; }
  function setChannel(id) {
    id = (id == null ? null : String(id).toUpperCase());
    if (id && !/^[A-Z0-9]{6,16}$/.test(id)) id = null;
    if (id !== activeChannel) {
      activeChannel = id;
      bumpEpoch();
    }
    return activeChannel;
  }
  function slotEpoch() { return epoch; }
  function bumpEpoch() {
    epoch++;
    try { mem.chunks.clear(); mem.npcs.clear(); mem.dungeons.clear(); mem.enrichedQueued.clear(); try { mem.bubble.clear(); } catch (eB) {} try { mem.hearthIdx.clear(); } catch (eH) {} } catch (e) { }
    return epoch;
  }
  // Fresh world in the CURRENT slot (new game): drop cache + invalidate flights.
  function resetWorldState() { return bumpEpoch(); }
  const slotId = (s) => String(s || activeSlot || "1");
  const chanTag = () => (activeChannel ? String(activeChannel).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16) : null);
   const npcFolderName = (s) => { const c = chanTag(); if (c) return `wnpcs_ch_${c}`; s = slotId(s); return s === "1" ? "wnpcs" : `wnpcs_s${s}`; };
  const chunkKeySuffix = (dim) => dim === "hell" ? "_hell" : dim === "heaven" ? "_heaven" : "";
  const chunkFolderName = (s, dim) => { const c = chanTag(); dim = normDim(dim == null ? activeDim : dim); const hd = chunkKeySuffix(dim); if (c) return `wchunks_ch_${c}${hd}`; s = slotId(s); return s === "1" ? `wchunks${hd}` : `wchunks_s${s}${hd}`; };
  const dungeonFolderName = (s, dim) => { const c = chanTag(); dim = normDim(dim == null ? activeDim : dim); const hd = chunkKeySuffix(dim); if (c) return `wdungeons_ch_${c}${hd}`; s = slotId(s); return s === "1" ? `wdungeons${hd}` : `wdungeons_s${s}${hd}`; };
  const chunkStore = (s, dim) => kvFolder(chunkFolderName(s === undefined ? activeSlot : s, dim === undefined ? activeDim : dim));
  const npcStore = (s) => kvFolder(npcFolderName(s === undefined ? activeSlot : s));
  const dungeonStore = (s, dim) => kvFolder(dungeonFolderName(s === undefined ? activeSlot : s, dim === undefined ? activeDim : dim));
  const saveStore = () => kvFolder("psave");
  const slotSaveKey = (s) => `slot_${slotId(s)}`;
  function getSlot() { return activeSlot; }
  function setSlot(s) {
    s = slotId(s);
    if (!/^[1-5P]$/.test(s)) s = "1";
    if (s !== activeSlot) {
      activeSlot = s;
      bumpEpoch();
      // The new slot owns its own seed — apply the noted salt so the next
      // bake uses the right world even before the hero object swaps in.
      try { applySlotSeed(s); } catch (e) {}
    }
    return activeSlot;
  }
  async function loadSlotData(s) {
    s = slotId(s);
    try {
      let d = await saveStore().get(slotSaveKey(s));
      if (!d && s === "1") { try { d = await saveStore().get("player"); } catch (e) { } }
      if (!d || !d.player) return null;
      return d;
    } catch (e) { return null; }
  }
  async function saveSlotData(s, data) {
    s = slotId(s);
    // Return success so callers can tell the player the truth: a swallowed
    // write error used to surface as a cheerful "Saved." toast with nothing
    // actually persisted (blocked/private-mode/full storage).
    try { await saveStore().set(slotSaveKey(s), data); }
    catch (e) { try { console.error("[emberhold] saveSlotData failed:", e); } catch (e2) { } return false; }
    if (s === "1") { try { await saveStore().set("player", data); } catch (e) { } }
    return true;
  }
  async function listSlots() {
    const out = [];
    for (let i = 1; i <= MAX_SLOTS; i++) {
      const s = String(i);
      const d = await loadSlotData(s);
      out.push(d ? { slot: s, player: d.player, explored: d.explored || [], time: d.time || 0, v: d.v } : { slot: s, player: null });
    }
    return out;
  }
  async function deleteSlot(s) {
    s = slotId(s);
    try { await saveStore().delete(slotSaveKey(s)); } catch (e) { }
    if (s === "1") { try { await saveStore().delete("player"); } catch (e) { } }
    try {
      // v18: wipe both dimension stores (surf + hell) plus the shared NPCs.
      for (const st of [kvFolder(chunkFolderName(s, "surf")), kvFolder(chunkFolderName(s, "hell")), kvFolder(chunkFolderName(s, "heaven")), kvFolder(npcFolderName(s)), kvFolder(dungeonFolderName(s, "surf")), kvFolder(dungeonFolderName(s, "hell")), kvFolder(dungeonFolderName(s, "heaven"))]) {
        let ks = []; try { ks = await st.keys(); } catch (e) { ks = []; }
        for (const k of ks) { try { await st.delete(k); } catch (e) { } }
      }
    } catch (e) { }
    if (s === activeSlot) {
      bumpEpoch();
    }
  }
  // ---------- save export / import (singleplayer slots 1-5) ----------
  // Export packs the slot's hero record plus every stored chunk/npc/dungeon
  // into one plain-JSON object the UI downloads as a file. Import validates
  // the shape, wipes the target slot's stores, and writes the contents back.
  // Folder names are computed WITHOUT the multiplayer channel override, so
  // these always touch singleplayer saves even if a channel is cached.
  function spFolder(prefix, s) { return s === "1" ? prefix : `${prefix}_s${s}`; }
  function asEntries(v) {
    if (!v) return [];
    if (Array.isArray(v)) return v;
    if (typeof v === "object") { try { return Object.entries(v); } catch (e) { return []; } }
    return [];
  }
  async function exportSlotData(s) {
    s = String(s || "1");
    if (!/^[1-5P]$/.test(s)) return null;
    const save = await loadSlotData(s);
    if (!save || !save.player) return null;
    let chunks = [], npcs = [], dungeons = [];
    // v18: both dimension stores export together (keys already h_/c_ prefixed).
    try {
      const a = (await kvFolder(spFolder("wchunks", s)).entries()) || [];
      const b = (await kvFolder(spFolder("wchunks_hell", s)).entries()) || [];
      let hh2 = []; try { hh2 = (await kvFolder(spFolder("wchunks_heaven", s)).entries()) || []; } catch (e2) { hh2 = []; }
      chunks = a.concat(b).concat(hh2);
    } catch (e) { chunks = []; }
    try { npcs = (await kvFolder(spFolder("wnpcs", s)).entries()) || []; } catch (e) { npcs = []; }
    try {
      const a = (await kvFolder(spFolder("wdungeons", s)).entries()) || [];
      const b = (await kvFolder(spFolder("wdungeons_hell", s)).entries()) || [];
      let dh2 = []; try { dh2 = (await kvFolder(spFolder("wdungeons_heaven", s)).entries()) || []; } catch (e3) { dh2 = []; }
      dungeons = a.concat(b).concat(dh2);
    } catch (e) { dungeons = []; }
    // Guard against OOM stringify on enormous worlds: refuse early with a
    // clear error instead of throwing halfway through JSON serialization.
    try {
      const est = (chunks.length * 4000) + (npcs.length * 2000) + (dungeons.length * 20000);
      if (est > 150 * 1024 * 1024) return { error: "world-too-large", chunks: chunks.length, npcs: npcs.length, dungeons: dungeons.length };
    } catch (e) { }
    return { app: "emberhold", kind: "slot-backup", version: 2, exportedAt: new Date().toISOString(), slot: s, save, chunks, npcs, dungeons };
  }
  async function countChunks(s) {
    try {
      s = slotId(s);
      // v18: count both dimension stores.
      let n = 0;
      try { const a = await kvFolder(spFolder("wchunks", s)).keys(); if (Array.isArray(a)) n += a.length; } catch (e) { }
      try { const b = await kvFolder(spFolder("wchunks_hell", s)).keys(); if (Array.isArray(b)) n += b.length; } catch (e) { }
      try { const c2 = await kvFolder(spFolder("wchunks_heaven", s)).keys(); if (Array.isArray(c2)) n += c2.length; } catch (e) { }
      return n;
    } catch (e) { return -1; }
  }
  async function importSlotData(s, payload) {
    s = String(s || "1");
    if (!/^[1-5P]$/.test(s)) return { ok: false, error: "bad slot" };
    if (!payload || typeof payload !== "object") return { ok: false, error: "That file is not an Emberhold save (unreadable JSON)." };
    if (payload.app && payload.app !== "emberhold") return { ok: false, error: "That file is not an Emberhold save." };
    const save = payload.save;
    if (!save || typeof save !== "object" || !save.player || typeof save.player !== "object") {
      return { ok: false, error: "That file has no hero in it — pick an Emberhold slot-backup file." };
    }
    let chunks = asEntries(payload.chunks), npcs = asEntries(payload.npcs), dungeons = asEntries(payload.dungeons);
    if (!Array.isArray(payload.chunks) && payload.chunks != null && typeof payload.chunks !== "object") return { ok: false, error: "Bad chunk section in file." };
    if (!Array.isArray(payload.npcs) && payload.npcs != null && typeof payload.npcs !== "object") return { ok: false, error: "Bad NPC section in file." };
    if (!Array.isArray(payload.dungeons) && payload.dungeons != null && typeof payload.dungeons !== "object") return { ok: false, error: "Bad dungeon section in file." };
    if (chunks.length > 5000 || npcs.length > 8000 || dungeons.length > 1500) {
      return { ok: false, error: "File too large to import (suspicious size — refused)." };
    }
    // v18: hell chunks carry the h_ prefix; v1 backups hold surf chunks only.
    for (const [k] of chunks) { if (typeof k !== "string" || !/^[chv]_-?\d+_-?\d+$/.test(k)) return { ok: false, error: `Bad chunk key "${String(k).slice(0, 40)}" — wrong file?` }; }
    for (const [k] of dungeons) { if (typeof k !== "string" || !/^d_-?\d+_-?\d+(_w)?(_L\d+)?$/.test(k)) return { ok: false, error: `Bad dungeon key "${String(k).slice(0, 40)}" — wrong file?` }; }
    for (const [k] of npcs) { if (typeof k !== "string" || k.length > 120) return { ok: false, error: "Bad NPC key — wrong file?" }; }
    // wipe the target slot's world first so stale tiles can't survive import
    try {
      for (const st of [kvFolder(spFolder("wchunks", s)), kvFolder(spFolder("wchunks_hell", s)), kvFolder(spFolder("wchunks_heaven", s)), kvFolder(spFolder("wnpcs", s)), kvFolder(spFolder("wdungeons", s)), kvFolder(spFolder("wdungeons_hell", s)), kvFolder(spFolder("wdungeons_heaven", s))]) {
        let ks = []; try { ks = await st.keys(); } catch (e) { ks = []; }
        for (const k of ks) { try { await st.delete(k); } catch (e) { } }
      }
    } catch (e) { }
    const data = {
      v: save.v || window.CFG.SAVE_VERSION, player: save.player,
      explored: Array.isArray(save.explored) ? save.explored.slice(-5000) : [],
      time: save.time || Date.now(), slot: s,
    };
    try { data.player._slot = s; } catch (e) { }
    try { await saveStore().set(slotSaveKey(s), data); }
    catch (e) { return { ok: false, error: "Storage write failed (blocked or full?) — import aborted." }; }
    if (s === "1") { try { await saveStore().set("player", data); } catch (e) { } }
    let wc = 0, wn = 0, wd = 0;
    try {
      // v18: route each chunk/delve back into its own dimension store.
      const csSurf = kvFolder(spFolder("wchunks", s));
      const csHell = kvFolder(spFolder("wchunks_hell", s));
      const csHeaven = kvFolder(spFolder("wchunks_heaven", s));
      for (const [k, v] of chunks) {
        if (!v || typeof v !== "object") continue;
        try { v._slot = s; } catch (e) { }
        try {
          const hellK = (typeof k === "string" && k.indexOf("h_") === 0) || (v && v.dim === "hell");
          const heavK = (typeof k === "string" && k.indexOf("v_") === 0) || (v && v.dim === "heaven");
          if (hellK && v && !v.dim) { try { v.dim = "hell"; } catch (e2) { } }
          if (heavK && v && !v.dim) { try { v.dim = "heaven"; } catch (e2) { } }
          await (heavK ? csHeaven : hellK ? csHell : csSurf).set(k, v); wc++;
        } catch (e) { }
      }
    } catch (e) { }
    try {
      const ns = kvFolder(spFolder("wnpcs", s));
      for (const [k, v] of npcs) {
        if (!v || typeof v !== "object" || v.isTame) continue; // tames live in the hero record
        try { v._slot = s; } catch (e) { }
        try { await ns.set(k, v); wn++; } catch (e) { }
      }
    } catch (e) { }
    try {
      const dsSurf = kvFolder(spFolder("wdungeons", s));
      const dsHell = kvFolder(spFolder("wdungeons_hell", s));
      for (const [k, v] of dungeons) {
        if (!v || typeof v !== "object") continue;
        try { v._slot = s; } catch (e) { }
        try {
          const hellD = v && v.dim === "hell";
          await (hellD ? dsHell : dsSurf).set(k, v); wd++;
        } catch (e) { }
      }
    } catch (e) { }
    if (s === activeSlot) bumpEpoch(); // drop mem so the next load reads the import, not stale cache
    return { ok: true, counts: { chunks: wc, npcs: wn, dungeons: wd }, hero: (data.player && data.player.name) || "Wanderer" };
  }
  // ---------- multiplayer channel export (host saves + joiner heroes) ----------
  // Packs one channel's local save: every local hero record for the channel
  // (psave chero_<ID>_* — the host hero plus any past aliases on this machine)
  // plus the channel world folders (wchunks/wnpcs/wdungeons_ch_<ID> with
  // hell/heaven variants). Hosts get the full world; joiners get their hero
  // plus whatever world cache their machine holds. Mirrors exportSlotData's
  // payload conventions (kind "channel-backup" instead of "slot-backup").
  async function exportChannelData(channelId) {
    channelId = String(channelId || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
    if (!/^[A-Z0-9]{6,16}$/.test(channelId)) return null;
    let heroes = [];
    try {
      const st = saveStore();
      let ks = []; try { ks = await st.keys(); } catch (e) { ks = []; }
      const prefix = "chero_" + channelId + "_";
      for (const k of (ks || [])) {
        if (typeof k !== "string" || k.slice(0, prefix.length) !== prefix) continue;
        try {
          const rec = await st.get(k);
          if (rec && rec.player) heroes.push({ key: k, save: rec });
        } catch (e) { }
      }
    } catch (e) { heroes = []; }
    // localStorage fallback (older clients kept channel heroes there)
    try {
      const seen = new Set(heroes.map((h) => h.key));
      const prefix = "chero_" + channelId + "_";
      for (let i = 0; i < localStorage.length; i++) {
        let lk = null; try { lk = localStorage.key(i); } catch (e2) { lk = null; }
        if (!lk || lk.slice(0, 16) !== "emberhold-chero_") continue;
        const key = lk.slice(10);
        if (!key || key.slice(0, prefix.length) !== prefix) continue;
        if (seen.has(key)) continue;
        try {
          const rec = JSON.parse(localStorage.getItem(lk));
          if (rec && rec.player) { heroes.push({ key, save: rec }); seen.add(key); }
        } catch (e2) { }
      }
    } catch (e) { }
    let chunks = [], npcs = [], dungeons = [];
    try {
      const folders = [`wchunks_ch_${channelId}`, `wchunks_ch_${channelId}_hell`, `wchunks_ch_${channelId}_heaven`];
      for (const f of folders) {
        try { const e = (await kvFolder(f).entries()) || []; chunks = chunks.concat(e); } catch (e2) { }
      }
    } catch (e) { chunks = []; }
    try { npcs = (await kvFolder(`wnpcs_ch_${channelId}`).entries()) || []; } catch (e) { npcs = []; }
    try {
      const folders = [`wdungeons_ch_${channelId}`, `wdungeons_ch_${channelId}_hell`, `wdungeons_ch_${channelId}_heaven`];
      for (const f of folders) {
        try { const e = (await kvFolder(f).entries()) || []; dungeons = dungeons.concat(e); } catch (e2) { }
      }
    } catch (e) { dungeons = []; }
    // remembered travelers (host's visitor roll) — without these the next
    // host forgets every guest's character between sessions.
    let visitors = null;
    try {
      visitors = await saveStore().get("mvisitors_" + channelId);
      if (!visitors || typeof visitors !== "object") visitors = null;
    } catch (e) { visitors = null; }
    if (!heroes.length && !chunks.length && !npcs.length && !dungeons.length && !visitors) return null;
    try {
      let _visN = 0;
      try {
        const vv = visitors && visitors.visitors;
        _visN = Array.isArray(vv) ? vv.length : (vv && typeof vv === "object" ? Object.keys(vv).length : 0);
      } catch (eV) { }
      const est = (chunks.length * 4000) + (npcs.length * 2000) + (dungeons.length * 20000) + (heroes.length * 200000) + (_visN * 200000);
      if (est > 150 * 1024 * 1024) return { error: "world-too-large", chunks: chunks.length, npcs: npcs.length, dungeons: dungeons.length, heroes: heroes.length };
    } catch (e) { }
    return { app: "emberhold", kind: "channel-backup", version: 2, exportedAt: new Date().toISOString(), channelId, heroes, chunks, npcs, dungeons, visitors };
  }
  // ---------- multiplayer channel import (host handoff) ----------
  // Writes a channel-backup file (see exportChannelData) into the target
  // channel id's folders: hero records (re-keyed to the target id), chunks,
  // NPCs, delves and remembered travelers. Wipes the target channel's stores
  // first so stale tiles can't survive, then drops the mem cache so the next
  // read sees the import. Registry bookkeeping (name/seed) is the caller's
  // job — see MP.importHostWorld.
  async function importChannelData(channelId, payload) {
    channelId = String(channelId || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
    if (!/^[A-Z0-9]{6,16}$/.test(channelId)) return { ok: false, error: "bad channel id" };
    if (!payload || typeof payload !== "object") return { ok: false, error: "That file is not an Emberhold save (unreadable JSON)." };
    if (payload.app && payload.app !== "emberhold") return { ok: false, error: "That file is not an Emberhold save." };
    if (payload.kind && payload.kind !== "channel-backup") return { ok: false, error: "That file is a singleplayer slot backup — import it from Save files, not here." };
    if (!payload.kind && !payload.channelId && !Array.isArray(payload.chunks)) return { ok: false, error: "That file has no multiplayer world in it — pick an Emberhold channel-backup file." };
    const heroesIn = Array.isArray(payload.heroes) ? payload.heroes : [];
    let chunks = asEntries(payload.chunks), npcs = asEntries(payload.npcs), dungeons = asEntries(payload.dungeons);
    if (!Array.isArray(payload.heroes) && payload.heroes != null) return { ok: false, error: "Bad hero section in file." };
    if (!Array.isArray(payload.chunks) && payload.chunks != null && typeof payload.chunks !== "object") return { ok: false, error: "Bad chunk section in file." };
    if (!Array.isArray(payload.npcs) && payload.npcs != null && typeof payload.npcs !== "object") return { ok: false, error: "Bad NPC section in file." };
    if (!Array.isArray(payload.dungeons) && payload.dungeons != null && typeof payload.dungeons !== "object") return { ok: false, error: "Bad dungeon section in file." };
    if (heroesIn.length > 64) return { ok: false, error: "File too large to import (too many heroes — refused)." };
    if (chunks.length > 5000 || npcs.length > 8000 || dungeons.length > 1500) {
      return { ok: false, error: "File too large to import (suspicious size — refused)." };
    }
    for (const [k] of chunks) { if (typeof k !== "string" || !/^[chv]_-?\d+_-?\d+$/.test(k)) return { ok: false, error: `Bad chunk key "${String(k).slice(0, 40)}" — wrong file?` }; }
    for (const [k] of dungeons) { if (typeof k !== "string" || !/^d_-?\d+_-?\d+(_w)?(_L\d+)?$/.test(k)) return { ok: false, error: `Bad dungeon key "${String(k).slice(0, 40)}" — wrong file?` }; }
    for (const [k] of npcs) { if (typeof k !== "string" || k.length > 120) return { ok: false, error: "Bad NPC key — wrong file?" }; }
    // hero records: keep entries with a real hero + parseable hash, re-keyed
    // to the target channel (the payload keys carry the old channel's id).
    const heroes = [];
    let skippedHeroes = 0;
    for (const h of heroesIn) {
      try {
        const hv = h && h.save;
        if (!hv || typeof hv !== "object" || !hv.player || typeof hv.player !== "object") { skippedHeroes++; continue; }
        const m = /([0-9a-fA-F]{16,64})/.exec(String((h && h.key) || ""));
        if (!m) { skippedHeroes++; continue; }
        heroes.push({ key: "chero_" + channelId + "_" + m[1].toLowerCase(), save: hv });
      } catch (e) { skippedHeroes++; }
    }
    // remembered travelers: light shape check only (host re-validates live).
    let visitors = null;
    if (payload.visitors != null) {
      if (typeof payload.visitors !== "object") return { ok: false, error: "Bad traveler section in file." };
      try {
        const vv = payload.visitors.visitors;
        const n = Array.isArray(vv) ? vv.length : (vv && typeof vv === "object" ? Object.keys(vv).length : 0);
        if (n > 500) return { ok: false, error: "File too large to import (too many travelers — refused)." };
        visitors = payload.visitors;
      } catch (e) { return { ok: false, error: "Bad traveler section in file." }; }
    }
    // wipe the target channel's stores first so stale tiles can't survive
    try {
      for (const fname of [`wchunks_ch_${channelId}`, `wchunks_ch_${channelId}_hell`, `wchunks_ch_${channelId}_heaven`, `wnpcs_ch_${channelId}`, `wdungeons_ch_${channelId}`, `wdungeons_ch_${channelId}_hell`, `wdungeons_ch_${channelId}_heaven`]) {
        try {
          const st = kvFolder(fname);
          let ks = []; try { ks = await st.keys(); } catch (e) { ks = []; }
          for (const k of ks) { try { await st.delete(k); } catch (e) { } }
        } catch (e) { }
      }
      try {
        const st = saveStore();
        let ks = []; try { ks = await st.keys(); } catch (e) { ks = []; }
        const prefix = "chero_" + channelId + "_";
        for (const k of (ks || [])) {
          if (typeof k === "string" && k.slice(0, prefix.length) === prefix) { try { await st.delete(k); } catch (e) { } }
        }
        try { await st.delete("mvisitors_" + channelId); } catch (e) { }
        try { await st.delete("mtiles_" + channelId); } catch (e) { }
      } catch (e) { }
    } catch (e) { }
    let wc = 0, wn = 0, wd = 0, wh = 0;
    try {
      const csSurf = kvFolder(`wchunks_ch_${channelId}`);
      const csHell = kvFolder(`wchunks_ch_${channelId}_hell`);
      const csHeaven = kvFolder(`wchunks_ch_${channelId}_heaven`);
      for (const [k, v] of chunks) {
        if (!v || typeof v !== "object") continue;
        try {
          const hellK = (typeof k === "string" && k.indexOf("h_") === 0) || (v && v.dim === "hell");
          const heavK = (typeof k === "string" && k.indexOf("v_") === 0) || (v && v.dim === "heaven");
          if (hellK && v && !v.dim) { try { v.dim = "hell"; } catch (e2) { } }
          if (heavK && v && !v.dim) { try { v.dim = "heaven"; } catch (e3) { } }
          await (heavK ? csHeaven : hellK ? csHell : csSurf).set(k, v); wc++;
        } catch (e) { }
      }
    } catch (e) { }
    try {
      const ns = kvFolder(`wnpcs_ch_${channelId}`);
      for (const [k, v] of npcs) {
        if (!v || typeof v !== "object" || v.isTame) continue; // tames live in the hero record
        try { await ns.set(k, v); wn++; } catch (e) { }
      }
    } catch (e) { }
    try {
      const dsSurf = kvFolder(`wdungeons_ch_${channelId}`);
      const dsHell = kvFolder(`wdungeons_ch_${channelId}_hell`);
      for (const [k, v] of dungeons) {
        if (!v || typeof v !== "object") continue;
        try {
          const hellD = v && v.dim === "hell";
          await (hellD ? dsHell : dsSurf).set(k, v); wd++;
        } catch (e) { }
      }
    } catch (e) { }
    try {
      if (heroes.length) {
        const st = saveStore();
        for (const h of heroes) {
          try { await st.set(h.key, h.save); wh++; } catch (e) { }
        }
      }
    } catch (e) { }
    try {
      if (visitors) { try { await saveStore().set("mvisitors_" + channelId, visitors); } catch (e) { } }
    } catch (e) { }
    try { bumpEpoch(); } catch (e) { } // drop mem so the next read sees the import, not stale cache
    return { ok: true, counts: { chunks: wc, npcs: wn, dungeons: wd, heroes: wh }, skippedHeroes, channelId };
  }

  // Bubble set: ids of the NPCs on screen right now (viewer bubbles + party /
  // inn / delve, i.e. exactly the final G.npcs list refreshNpcCache builds).
  // This is the separately-managed resident cache: memSet eviction NEVER
  // victimizes these ids, so a full cache churned by some distant region the
  // players may never revisit can never swap or drop a visible NPC out from
  // under the simulation. Rebuilt every refresh; stale ids linger at most one
  // tick and are skipped harmlessly by the evictor.
  const mem = { chunks: new Map(), npcs: new Map(), dungeons: new Map(), enrichedQueued: new Set(), bubble: new Set(), hearthIdx: new Map() };
  // Session-cache caps (RAM hardening): mem is a pure write-through cache
  // over the kv stores, so evicted entries simply re-read from storage on
  // next touch. Without caps a marathon session (hours of travel, deep
  // delves) grows these maps for the whole tab lifetime. LRU: re-set on
  // hit keeps the hot working set pinned.
  const MEM_MAX = { chunks: 600, npcs: 3000, dungeons: 80, enriched: 5000 };
  function memSet(map, key, val, max, keep) {
    try {
      if (map.has(key)) map.delete(key);
      map.set(key, val);
      while (map.size > max) {
        // Bubble-aware eviction: oldest NON-resident goes first, so distant
        // regions filling the cache can never dislodge an on-screen NPC.
        // Pathological all-resident overflow keeps everyone (never drop the
        // visible world to satisfy a number).
        let fk = null;
        try {
          if (keep && keep.size) {
            for (const k of map.keys()) { if (!keep.has(k)) { fk = k; break; } }
          } else {
            fk = map.keys().next().value;
          }
        } catch (eK) { try { fk = map.keys().next().value; } catch (eK2) { fk = null; } }
        if (fk == null) break;
        map.delete(fk);
      }
    } catch (e) { try { map.set(key, val); } catch (e2) { } }
  }
  // Refresh the resident bubble from the final rendered NPC list (called by
  // refreshNpcCache after every G.npcs rebuild — overworld, dungeon + MP
  // joiner paths — so every viewer's bubble, the party and inn guests are
  // all fenced off from distant-region eviction).
  function noteBubbleNpcs(list) {
    try {
      mem.bubble.clear();
      if (Array.isArray(list)) for (const n of list) {
        try { if (n && typeof n.id === "string" && n.id) mem.bubble.add(n.id); } catch (e) { }
      }
    } catch (e) { }
  }
  function memQueueAdd(key) {
    try {
      mem.enrichedQueued.add(key);
      if (mem.enrichedQueued.size > MEM_MAX.enriched) {
        // FIFO trim oldest (Sets iterate insertion order)
        let n = mem.enrichedQueued.size - MEM_MAX.enriched;
        for (const k of mem.enrichedQueued) {
          mem.enrichedQueued.delete(k);
          if (--n <= 0) break;
        }
      }
    } catch (e) { }
  }

  function chunkKey(cx, cy, dim) { dim = normDim(dim == null ? activeDim : dim); return (dim === "hell" ? "h_" : dim === "heaven" ? "v_" : "c_") + cx + "_" + cy; }
  function dungeonMemKey(id, dim) { dim = normDim(dim == null ? activeDim : dim); return dim + ":" + String(id); }
  function distOrigin(gx, gy) { return Math.hypot(gx, gy); }

  // ---- origin hearth (v11): every world founds its starting town as a
  // typed settlement at tile (0,0) — the kind is rolled per new game and
  // stored on the player, so it persists. There is no untyped "spawn" town
  // anymore; pre-v11 saves are rebuilt on load (see rebuildOldWorld below).
  // Per-slot spawn note (v33 slot-switch race guard): chunk bakes read the
  // origin through spawnType()/spawnName(), which historically read the LIVE
  // hero — so a bake landing between setCurrentSlot and the hero swap used
  // the PREVIOUS slot's hero and persisted foreign ground into the new
  // slot's store (both heroes wake at the same coords, so it hit every
  // time). The note is set whenever a slot's data is read/created and makes
  // bakes correct regardless of which hero object is currently live.
  const slotSpawnNote = {};
  function noteSlotSpawn(s, t, n) {
    try {
      s = String(s || activeSlot || "1");
      if (!/^[1-5P]$/.test(s)) return;
      if (t && SETTLE_DEF[t]) {
        slotSpawnNote[s] = { t, n: (typeof n === "string" && n) ? n.slice(0, 32) : null };
      }
    } catch (e) {}
  }
  function spawnType() {
    try {
      const noted = slotSpawnNote[activeSlot];
      if (noted && noted.t && SETTLE_DEF[noted.t]) return noted.t;
    } catch (e) {}
    try {
      const t = window.Game && window.Game.G && window.Game.G.player && window.Game.G.player.spawnType;
      if (t && SETTLE_DEF[t]) return t;
    } catch (e) { }
    return "town";
  }
  function spawnName() {
    try {
      const noted = slotSpawnNote[activeSlot];
      if (noted && typeof noted.n === "string" && noted.n) return noted.n.slice(0, 32);
    } catch (e) {}
    try {
      const n = window.Game && window.Game.G && window.Game.G.player && window.Game.G.player.spawnName;
      if (typeof n === "string" && n) return n.slice(0, 32);
    } catch (e) { }
    return "Emberhold";
  }
  function spawnSettlement() {
    const t = spawnType();
    return { cx: 0, cy: 0, radius: SETTLE_DEF[t].radius, type: t };
  }
  // Canonical origin settlement (same object as spawnSettlement — one name
  // for tile code, one for callers that think in "origin" terms).
  function originSettlement() { return spawnSettlement(); }
  function spawnInfo() { return { type: spawnType(), name: spawnName() }; }

  // ---- outlying settlements: villages, towns, cities + themed holds ----
  // Regions of 8x8 chunks roll for at most one settlement center, so
  // settlements stay spaced out but common enough to find while wandering.
  const RS = 8;
 const SETTLE_DEF = {
   village: { radius: 12, npc: [2, 3] },
   town: { radius: 34, npc: [3, 5] },
   city: { radius: 75, npc: [2, 3] },
   watergate: { radius: 36, npc: [3, 5] },
   sakura: { radius: 32, npc: [3, 5] },
   fortress: { radius: 34, npc: [3, 5] },
   desert_souk: { radius: 13, npc: [2, 3] },
   steppe_ger: { radius: 12, npc: [2, 3] },
   mesa_pueblo: { radius: 13, npc: [2, 3] },
   frost_hold: { radius: 13, npc: [2, 3] },
   trade_city: { radius: 85, npc: [2, 3] },
   port_city: { radius: 80, npc: [2, 3] },
   capital: { radius: 95, npc: [2, 3] },
    // v16 hell holds (demon villages/towns/cities — civilized demons).
    demon_village: { radius: 13, npc: [2, 3] },
    demon_town: { radius: 34, npc: [3, 5] },
    demon_city: { radius: 70, npc: [2, 3] },
    hell_castle: { radius: 60, npc: [2, 3] },
    angel_village: { radius: 13, npc: [2, 3] },
    angel_town: { radius: 34, npc: [3, 5] },
    angel_city: { radius: 70, npc: [2, 3] },
    pantheon: { radius: 60, npc: [2, 3] },
    pantheon_outpost: { radius: 20, npc: [2, 3] },
  };
  // Raw roll (no neighbor checks): the spacing wrapper below compares raw
  // neighbors, so it must call this — never the wrapper (no recursion).
  function regionSettlementRaw(rx, ry) {
    const h = hash2(rx * 101 + 7, ry * 131 + 3);
    if (h < 0.35) return null;
    const t = hash2(rx * 37 + 1, ry * 53 + 9);
    // v32: metros go up (city 4->6%, trade 2.5->4%, port 2->3%, capital
    // 1.5->5%) so long walks actually cross capitals and huge metros.
    let type = t < 0.20 ? "village" : t < 0.34 ? "town" : t < 0.43 ? "desert_souk" : t < 0.50 ? "steppe_ger" : t < 0.56 ? "mesa_pueblo" : t < 0.62 ? "frost_hold" : t < 0.70 ? "watergate" : t < 0.77 ? "sakura" : t < 0.82 ? "fortress" : t < 0.88 ? "city" : t < 0.92 ? "trade_city" : t < 0.95 ? "port_city" : "capital";
    const def0 = SETTLE_DEF[type];
    const cox = 1 + ((hash2(rx * 17 + 5, ry * 29 + 11) * 6) | 0);
    const coy = 1 + ((hash2(rx * 23 + 13, ry * 41 + 7) * 6) | 0);
    const cx = (rx * RS + cox) * CHUNK + 8, cy = (ry * RS + coy) * CHUNK + 8;
    const d0 = distOrigin(cx, cy);
    if (d0 < 72) return null; // keep the spawn vale wild
    // Metros are far-off finds: downgrade too-close rolls to hamlets.
    if (type === "capital" && d0 < 140) type = "town";
    else if (type === "trade_city" && d0 < 120) type = "town";
    else if (type === "port_city" && d0 < 120) type = "watergate";
    const def = SETTLE_DEF[type];
    // no towns in the open ocean (same test as biomeAt's OCEAN gate, so the
    // two can never disagree; biomeAt would recurse through settlementAt)
    if (distOrigin(cx, cy) > 170) {
      try { if (fbm(cx * 0.012 + 40, cy * 0.012 + 940) > 0.60) return null; } catch (e) { }
    }
    return { type, cx, cy, radius: def.radius };
  }
  // Metros need empty land around them: a metro roll too close to another
  // settlement (within both radii + margin) becomes a plain town instead,
  // so 75-95-radius walls never swallow their neighbors. Pure function of
  // region coords (compares raw rolls only — never recurses).
 const METRO_TYPES = { city: 1, trade_city: 1, port_city: 1, capital: 1 };
 // Memoized region verdicts: regionSettlement/regionBase are pure functions
 // of (region coords, dimension, world seed), but every chunk bake calls them
 // ~1000x (road segments fan out to 49 settleLinks x 26 rolls, settlement
 // sampling, base spacing) and the metro/water/spacing checks each fan out
 // further. Cache the final verdicts (FIFO 4000); seed+dim ride in the key
 // so world/seed switches can never serve stale ground. Raw rolls stay
 // uncached (cheap, and the metro check must compare raw neighbours).
 const _rsCache = new Map();
 function regionSettlement(rx, ry, dimOverride) {
   let _ck = null;
   try {
     const _dk = dimOverride === "hell" ? "hell" : dimOverride === "heaven" ? "heaven" : dimOverride === "surf" ? "surf" : getDim();
     _ck = _dk + "|" + (worldSeed >>> 0) + "|" + rx + "," + ry;
     const _hit = _rsCache.get(_ck);
     if (_hit !== undefined) return _hit;
   } catch (e) { _ck = null; }
   const _r = _regionSettlementInner(rx, ry, dimOverride);
   try {
     if (_ck != null) {
       _rsCache.set(_ck, _r);
       if (_rsCache.size > 4000) { const _f = _rsCache.keys().next().value; _rsCache.delete(_f); }
     }
   } catch (e) {}
   return _r;
 }
 function _regionSettlementInner(rx, ry, dimOverride) {
   const s = regionSettlementRaw(rx, ry);
    if (!s) return null;
    // v19 parallel universes: the surface never consults the hell disc — it
    // bakes its own towns everywhere. The hell side gates on the disc below.
    let hellDisc = false;
    try { hellDisc = isHellBaseGround(s.cx, s.cy); } catch (e) { hellDisc = false; }
    const rdim = dimOverride === "hell" ? "hell" : dimOverride === "heaven" ? "heaven" : dimOverride === "surf" ? "surf" : getDim();
    if (rdim === "hell") {
      if (!hellDisc) return null; // void keeps no hearths
      try {
        const dt = (window.Hell && window.Hell.demonTypeFor ? window.Hell.demonTypeFor(s.type, s.cx, s.cy) : "demon_village");
        const dd = SETTLE_DEF[dt] || SETTLE_DEF.demon_village;
        return { type: dt, cx: s.cx, cy: s.cy, radius: dd.radius };
      } catch (e) { return null; }
    }
    if (rdim === "heaven") {
      let heavDisc = false;
      try { heavDisc = isHeavenBaseGround(s.cx, s.cy); } catch (e) { heavDisc = false; }
      if (!heavDisc) return null;
      try {
        const dt = (window.Heaven && window.Heaven.angelTypeFor ? window.Heaven.angelTypeFor(s.type, s.cx, s.cy) : "angel_village");
        const dd = SETTLE_DEF[dt] || SETTLE_DEF.angel_village;
        return { type: dt, cx: s.cx, cy: s.cy, radius: dd.radius };
      } catch (e) { return null; }
    }
    if (!METRO_TYPES[s.type]) return s;
    // v32: metros survive unless genuinely on top of a neighbour (deep wall
    // overlap), not merely adjacent — the old +12 margin downgraded ~3/4 of
    // all metros, capitals included. And the bigger settlement always wins:
    // a capital never yields to a town (nearest-wins baking + neighbour-aware
    // placement already handle touching walls), only to a true metro pile-up.
    for (let ax = rx - 2; ax <= rx + 2; ax++) for (let ay = ry - 2; ay <= ry + 2; ay++) {
      if (ax === rx && ay === ry) continue;
      const t = regionSettlementRaw(ax, ay);
      if (!t) continue;
      if (t.radius >= s.radius && Math.hypot(s.cx - t.cx, s.cy - t.cy) < s.radius + t.radius - 16) {
        return { type: "town", cx: s.cx, cy: s.cy, radius: SETTLE_DEF.town.radius };
      }
    }
    return s;
  }
  // canonical road links for the settlement of region (rx,ry): its 2 nearest
  // neighbours among regions [rx±2] (the spawn hearth counts as a neighbour).
  // Pure function of region coords, so every chunk draws the same segments.
  function settleLinks(rx, ry) {
    const s = regionSettlement(rx, ry);
    if (!s) return [];
    const cands = [{ cx: 0, cy: 0, spawn: true }];
    for (let ax = rx - 2; ax <= rx + 2; ax++) for (let ay = ry - 2; ay <= ry + 2; ay++) {
      if (ax === rx && ay === ry) continue;
      const t = regionSettlement(ax, ay);
      if (t) cands.push(t);
    }
    cands.sort((a, b) => ((a.cx - s.cx) * (a.cx - s.cx) + (a.cy - s.cy) * (a.cy - s.cy)) - ((b.cx - s.cx) * (b.cx - s.cx) + (b.cy - s.cy) * (b.cy - s.cy)));
    return cands.slice(0, 2).map(t => [s, t]);
  }
  function segDist2(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const L2 = dx * dx + dy * dy;
    let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - px, qy = ay + dy * t - py;
    return qx * qx + qy * qy;
  }
  // settlements whose center lies inside chunk (cx,cy): portal hosts.
  // Includes the spawn hearth at the origin.
  // v20: demon holds ARE hearths — hell runs the same portal network as the
  // surface (one portal per demon village/town/city). Only the hell castle
  // stays out (its god-delve mouth is not a hearth) and the origin spawn
  // hearth stays surface-only.
  function portalHostsForChunk(cx, cy) {
    const hosts = [];
    const gx0 = cx * CHUNK, gy0 = cy * CHUNK;
    try {
      const dimNow = getDim();
      const brx = Math.floor(cx / RS), bry = Math.floor(cy / RS);
      for (let ax = brx - 1; ax <= brx + 1; ax++) for (let ay = bry - 1; ay <= bry + 1; ay++) {
        const s = regionSettlement(ax, ay);
        if (s && s.cx >= gx0 && s.cx < gx0 + CHUNK && s.cy >= gy0 && s.cy < gy0 + CHUNK) {
          if (s.type === "hell_castle") continue;
          if (s.type && s.type.indexOf("demon_") === 0 && dimNow !== "hell") continue;
          hosts.push(s);
        }
      }
      // v19: the origin spawn hearth is surf-only — hell/heaven have no
      // portals into the surface hearth network (castle/pantheon stay out).
      if (dimNow === "surf") {
        const SP = spawnSettlement();
        if (SP.cx >= gx0 && SP.cx < gx0 + CHUNK && SP.cy >= gy0 && SP.cy < gy0 + CHUNK) hosts.push(SP);
      }
    } catch (e) { }
    return hosts;
  }
  // Capital portal anchor: the center castle can cover the whole center chunk
  // (Grand Castle is 22x16 over a 16x16 chunk), so portalSpot's r<=7 spiral
  // inside the center chunk can never find walkable ground outside a building
  // — capitals baked with no portal at all. The portal lives just south of
  // the center castle instead (deterministic from the building layout, no
  // tiles needed), in whichever chunk contains that anchor.
  function capitalPortalAnchor(s) {
    try {
      if (!s || s.type !== "capital") return { x: s.cx, y: s.cy };
      if (window.Buildings && window.Buildings.settlementBuildings) {
        const list = window.Buildings.settlementBuildings(s) || [];
        let center = null;
        try {
          const want = window.Buildings.capitalCenterKeyFor ? window.Buildings.capitalCenterKeyFor(s) : "grand_castle";
          for (const b of list) if (b && b.classKey === want) { center = b; break; }
        } catch (e) {}
        if (!center) {
          try {
            const set = window.Buildings.CAPITAL_CENTER_SET || { grand_castle: 1 };
            for (const b of list) if (b && set[b.classKey]) { center = b; break; }
          } catch (e2) {}
        }
        if (center) {
          // v40: the portal lives south of the walled garden (the 30x30
          // compound), not the castle rect — gates face outward through it.
          try {
            if (center.compound) return { x: center.compound.doorX, y: center.compound.cy1 + 2 };
          } catch (e) {}
          const cx = center.x0 + (center.w >> 1);
          const sy = center.y0 + center.h + 2;
          return { x: cx, y: sy };
        }
      }
    } catch (e) {}
    try { return { x: s.cx, y: s.cy + 10 }; } catch (e2) { return null; }
  }
  // Capital-aware host lookup: besides the center chunk, the chunk holding
  // the south-of-castle anchor also hosts the capital's portal, so the portal
  // bakes into neighboring ground instead of the built-over center.
  function portalHostsWithCapital(cx, cy) {
    const hosts = portalHostsForChunk(cx, cy);
    try {
      const gx0 = cx * CHUNK, gy0 = cy * CHUNK;
      const dimNow = getDim();
      if (dimNow !== "surf") return hosts;
      const brx = Math.floor(cx / RS), bry = Math.floor(cy / RS);
      for (let ax = brx - 1; ax <= brx + 1; ax++) for (let ay = bry - 1; ay <= bry + 1; ay++) {
        const s = regionSettlement(ax, ay);
        if (!s || s.type !== "capital") continue;
        if (hosts.some(h => h.cx === s.cx && h.cy === s.cy)) continue;
        let a = null;
        try { a = capitalPortalAnchor(s); } catch (e) { a = null; }
        if (!a) continue;
        if (a.x >= gx0 && a.x < gx0 + CHUNK && a.y >= gy0 && a.y < gy0 + CHUNK) hosts.push(s);
      }
    } catch (e) {}
    return hosts;
  }
  // Portal spot with capital fallback: normal center spiral first; when the
  // center is built over (Grand Castle), spiral from the south-of-castle
  // anchor instead, constrained to this chunk's tiles.
  function portalSpotWithCapital(gx0, gy0, tiles, hostS, pois) {
    let spot = null;
    try { spot = portalSpot(gx0, gy0, tiles, hostS, pois); } catch (e) { spot = null; }
    if (spot) return spot;
    try {
      if (!hostS || hostS.type !== "capital") return null;
      const a = capitalPortalAnchor(hostS);
      if (!a) return null;
      let SOLID = null;
      try { SOLID = window.CFG.SOLID; } catch (e) { return null; }
      for (let r = 0; r <= 12; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const gx = Math.round(a.x) + dx, gy = Math.round(a.y) + dy;
        const lx = gx - gx0, ly = gy - gy0;
        if (lx < 1 || ly < 1 || lx > 14 || ly > 14) continue;
        try {
          if (SOLID.has(tiles[ly * CHUNK + lx])) continue;
          if (inHellTowerDisc(gx, gy, 0)) continue;
          if (buildingTileAt(gx, gy, hostS) != null) continue;
          if (Array.isArray(pois) && pois.some(q => q && q.gx === gx && q.gy === gy)) continue;
        } catch (e) { continue; }
        return { lx, ly, gx, gy };
      }
    } catch (e) {}
    return null;
  }
  // nearest walkable tile to a host center inside this chunk's tile array
  // (not solid, not inside a building footprint, not on tower ground, no
  // other POI on it) — for the hearth portal.
  function portalSpot(gx0, gy0, tiles, hostS, pois) {
    let SOLID = null;
    try { SOLID = window.CFG.SOLID; } catch (e) { return null; }
    for (let r = 0; r <= 7; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const gx = hostS.cx + dx, gy = hostS.cy + dy;
        const lx = gx - gx0, ly = gy - gy0;
        if (lx < 0 || ly < 0 || lx > 15 || ly > 15) continue;
        try {
          if (SOLID.has(tiles[ly * CHUNK + lx])) continue;
          if (inHellTowerDisc(gx, gy, 0)) continue;
          if (buildingTileAt(gx, gy, hostS) != null) continue;
          if (Array.isArray(pois) && pois.some(q => q && q.gx === gx && q.gy === gy)) continue;
        } catch (e) { continue; }
        return { lx, ly, gx, gy };
      }
    }
    return null;
  }
  // ---- building-interior chests (houses / villas / warehouses / castles) ----
  // Normal houses hold 1 chest, big villas 3-4, warehouses 5-6, capital
  // castles 10+ (grand 14+). Counts roll deterministically from the building
  // id so every chunk agrees and backfills converge. Spots are free interior
  // floor tiles (no furniture/doors/windows/paths), spread pseudo-randomly.
  function strHash(s) {
    try {
      s = String(s || "");
      let h = 5381;
      for (let i = 0; i < s.length; i++) h = (((h << 5) + h + s.charCodeAt(i)) | 0);
      return h >>> 0;
    } catch (e) { return 0; }
  }
  const HOME_1_CHEST = { cottage: 1, farmhouse: 1, timber_house: 1, townhouse: 1, canal_house: 1, machiya: 1, adobe_house: 1, pueblo_house: 1, snow_cottage: 1, dockhouse: 1, ger: 1, cloud_cottage: 1, cinder_hut: 1, gore_hovel: 1, flesh_hovel: 1 };
  const BIG_CHEST = { manor: 1, noble_villa: 1, merchant_villa: 1, dawn_manor: 1 };
  const WARE_CHEST = { warehouse: 1, storehouse: 1, trade_warehouse: 1, sail_loft: 1 };
  function buildingChestCount(classKey, buildingId) {
    try {
      if (!classKey) return 0;
      // capital castles (incl. palace seat): 10-12, grand castle 14-16
      if (classKey === "grand_castle") return 14 + (strHash(buildingId) % 3);
      if (classKey === "castle_keep" || classKey === "village_keep" || classKey === "town_keep" || classKey === "city_citadel" || classKey === "tide_keep" || classKey === "sakura_castle" || classKey === "sun_keep" || classKey === "gilt_keep" || classKey === "harbor_keep" || classKey === "steppe_keep" || classKey === "mesa_keep" || classKey === "palace" || classKey === "great_hall" || classKey === "ice_hall" || classKey === "courthouse") return 10 + (strHash(buildingId) % 3);
      if (WARE_CHEST[classKey]) return 5 + (strHash(buildingId) % 2);
      if (BIG_CHEST[classKey]) return 3 + (strHash(buildingId) % 2);
      if (HOME_1_CHEST[classKey]) return 1;
    } catch (e) {}
    return 0;
  }
  // Chest-spot cache: spots are deterministic per building (layout + id salt),
  // but every fresh chunk rebake recomputed them for every building in view —
  // a 20x20 castle re-scanned its 400 tiles once per overlapping chunk. Cache
  // per building id (FIFO 1500): metro chunk bakes reuse, memory stays flat.
  // Session-scoped: layouts are deterministic within a session, and stored
  // chunks never recompute spots anyway.
  const _chestSpotCache = new Map();
  function buildingChestSpots(b) {
    try { if (b && b.id && _chestSpotCache.has(b.id)) return _chestSpotCache.get(b.id); } catch (e) { }
    let res = [];
    try { res = buildingChestSpotsCompute(b) || []; } catch (e) { res = []; }
    try {
      if (b && b.id) {
        _chestSpotCache.set(b.id, res);
        if (_chestSpotCache.size > 1500) { const f = _chestSpotCache.keys().next().value; _chestSpotCache.delete(f); }
      }
    } catch (e) { }
    return res;
  }
  function buildingChestSpotsCompute(b) {
    try {
      if (!b || !b.classKey) return [];
      const n = buildingChestCount(b.classKey, b.id);
      if (!n) return [];
      // occupied: furniture + doors + windows + 3-tile door path (kept clear
      // by designBuilding, so chests never bar the entrance)
      const occ = new Set();
      try {
        for (const f of (b.furniture || [])) if (f) occ.add(f.x + "," + f.y);
        for (const d of (b.doors || [])) if (d) occ.add(d.x + "," + d.y);
        for (const w of (b.windows || [])) if (w) occ.add(w.x + "," + w.y);
        for (const d of (b.doors || [])) {
          for (let i = 1; i <= 3; i++) {
            let fx = d.x, fy = d.y;
            if (d.y === b.y1) fy = d.y - i; else if (d.y === b.y0) fy = d.y + i;
            else if (d.x === b.x1) fx = d.x - i; else fx = d.x + i;
            occ.add(fx + "," + fy);
          }
        }
        // v39 castle processional axis: the full S+N runner stays clear, not
        // just the 3-tile door stubs, so the vault never bars the throne walk.
        try {
          if (b.innerWallSet) {
            for (let gy = b.y0; gy <= b.y1; gy++) { occ.add((b.x0 + 9) + "," + gy); occ.add((b.x0 + 10) + "," + gy); }
          }
        } catch (eA) {}
      } catch (e) {}
      // free interior floor tiles (shape-aware, walls/doors/windows excluded).
      // Ordered by hash2 (seeded, uncorrelated for adjacent tiles) salted per
      // building — djb2 of the "x,y" suffix sorts lexicographically and
      // clusters every castle vault on the west wall.
      const free = [];
      let salt = 0;
      try { salt = strHash(b.id) % 10000; } catch (eS) { salt = 0; }
      try {
        const BT = (window.Buildings && window.Buildings.buildingTile) || null;
        const T = (window.CFG && window.CFG.T) || null;
        for (let gy = b.y0 + 1; gy <= b.y1 - 1; gy++) for (let gx = b.x0 + 1; gx <= b.x1 - 1; gx++) {
          if (occ.has(gx + "," + gy)) continue;
          try {
            if (BT) {
              const t = BT(b, gx, gy);
              if (t == null) continue;
              if (T && (t === T.HOUSEWALL || t === T.STONEWALL || t === T.ROOF || t === T.DOOR || t === T.WINDOW)) continue;
            }
          } catch (e) { continue; }
          free.push({ gx, gy, h: hash2(gx + salt, gy - salt) });
        }
     } catch (e) {}
      if (!free.length) {
        // Packed-home fallback: 6x5 home-kit houses (dockhouse, machiya,
        // adobe) fit 8 furniture + the 3-tile door path onto exactly 11
        // floor tiles (one interior tile is wall under the lawn notch), so
        // the guaranteed house chest has nowhere to land (verified live:
        // freeCount 0 while timber/townhouse keep spares). Rugs are flat
        // floor decor, so stand the chest on the rug — it reads naturally
        // and stays reachable. The door path stays clear.
        try {
          const BT2 = (window.Buildings && window.Buildings.buildingTile) || null;
          const T2 = (window.CFG && window.CFG.T) || null;
          const blocked = new Set();
          try {
            for (const d of (b.doors || [])) if (d) blocked.add(d.x + "," + d.y);
            for (const w of (b.windows || [])) if (w) blocked.add(w.x + "," + w.y);
            for (const d of (b.doors || [])) {
              for (let i = 1; i <= 3; i++) {
                let fx = d.x, fy = d.y;
                if (d.y === b.y1) fy = d.y - i; else if (d.y === b.y0) fy = d.y + i;
                else if (d.x === b.x1) fx = d.x - i; else fx = d.x + i;
                blocked.add(fx + "," + fy);
              }
            }
            for (const f of (b.furniture || [])) {
              if (!f || f.kind === "rug") continue;
              blocked.add(f.x + "," + f.y);
            }
          } catch (e2) { }
          const rugSpots = [];
          try {
            for (const f of (b.furniture || [])) {
              if (!f || f.kind !== "rug") continue;
              if (blocked.has(f.x + "," + f.y)) continue;
              if (f.x <= b.x0 || f.x >= b.x1 || f.y <= b.y0 || f.y >= b.y1) continue;
              try {
                if (BT2) {
                  const t = BT2(b, f.x, f.y);
                  if (t == null) continue;
                  if (T2 && (t === T2.HOUSEWALL || t === T2.STONEWALL || t === T2.ROOF || t === T2.DOOR || t === T2.WINDOW)) continue;
                }
              } catch (e3) { continue; }
              rugSpots.push({ gx: f.x, gy: f.y, h: hash2(f.x + salt, f.y - salt) });
            }
          } catch (e2) { }
          if (!rugSpots.length) return [];
          rugSpots.sort((a, c) => a.h - c.h);
          const rout = [];
          for (let i = 0; i < Math.min(n, rugSpots.length); i++) rout.push({ gx: rugSpots[i].gx, gy: rugSpots[i].gy });
          return rout;
        } catch (e) { return []; }
      }
      free.sort((a, c) => a.h - c.h);
      const out = [];
      for (let i = 0; i < Math.min(n, free.length); i++) out.push({ gx: free[i].gx, gy: free[i].gy });
      return out;
    } catch (e) { return []; }
  }
  // settlement (if any) owning ONE tile. The origin hearth is a normal
  // candidate (nearest covering settlement wins); watergate moats extend
  // 2 past radius.
  function settlementAt(gx, gy) {
    let best = null, bestD = 1e9;
    const sdim = getDim();
    // origin hearth is surf-only — hell's origin is void, heaven's heart is
    // the pantheon (it used to leak in here and beat the pantheon on ties).
    if (sdim === "surf") {
      try {
        const o = spawnSettlement();
        const od = Math.hypot(gx - o.cx, gy - o.cy);
        if (od <= o.radius + (o.type === "watergate" ? 2 : 0)) { best = o; bestD = od; }
      } catch (e) { }
    }
    // v18 hell castle lives in the hell dimension only.
    if (sdim === "hell") {
      try {
        if (window.Hell && window.Hell.CENTER) {
          const hx = window.Hell.CENTER.x, hy = window.Hell.CENTER.y;
          const hd = Math.hypot(gx - hx, gy - hy);
          const hr = (window.Hell.CASTLE_RADIUS || 60);
          if (hd <= hr) return { cx: hx, cy: hy, radius: hr, type: "hell_castle" };
        }
      } catch (e) {}
    }
    // heaven heart: the radiant pantheon owns its disc like the castle does.
    // regionSettlement never returns it (origin-adjacent rolls are nulled),
    // so without this the runtime lookup misses while the bake hits it.
    if (sdim === "heaven") {
      try {
        if (window.Heaven && window.Heaven.CENTER) {
          const hx = window.Heaven.CENTER.x, hy = window.Heaven.CENTER.y;
          const hd = Math.hypot(gx - hx, gy - hy);
          const hr = (window.Heaven.PANTHEON_RADIUS || 60);
          if (hd <= hr) return { cx: hx, cy: hy, radius: hr, type: "pantheon" };
        }
      } catch (e) {}
    }
    const cx = Math.floor(gx / CHUNK), cy = Math.floor(gy / CHUNK);
    const rx = Math.floor(cx / RS), ry = Math.floor(cy / RS);
    for (let ax = rx - 1; ax <= rx + 1; ax++) for (let ay = ry - 1; ay <= ry + 1; ay++) {
      const s = regionSettlement(ax, ay);
      if (!s) continue;
      const d = Math.hypot(gx - s.cx, gy - s.cy);
      const reach = s.radius + (s.type === "watergate" ? 2 : 0);
      if (d <= reach && d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  // ---- enemy bases: goblin villages, orc strongholds, brigand camps ----
  // Deterministic region grid (RB=6 chunks, offset from the settlement RS=8
  // grid), rare rolls, and HARD placement rules: never near spawn, never on
  // water, spaced from each other, and VERY far from any settlement/hearth.
  // Pure functions of region coords — no storage needed for placement.
  const RB = 6;
  const BASE_DEF = {
    goblin_village: { radius: 14, wall: "wood", thick: 1, moat: "water" },
    orc_stronghold: { radius: 16, wall: "stone", thick: 2, moat: "lava" },
    brigand_camp: { radius: 13, wall: "wood", thick: 1, moat: null },
    kobold_warren: { radius: 11, wall: "wood", thick: 1, moat: null },
    gnoll_den: { radius: 13, wall: "wood", thick: 1, moat: null },
    skeleton_crypt: { radius: 14, wall: "stone", thick: 1, moat: null },
    cultist_sanctum: { radius: 14, wall: "stone", thick: 1, moat: "lava" },
    haunted_barrow: { radius: 13, wall: "wood", thick: 1, moat: "water" },
    minotaur_maze: { radius: 16, wall: "stone", thick: 2, moat: null },
    serpent_temple: { radius: 15, wall: "stone", thick: 1, moat: "water" },
    harpy_roost: { radius: 13, wall: "wood", thick: 1, moat: null },
    troll_den: { radius: 14, wall: "stone", thick: 1, moat: null },
    // ---- hell holdings (hell dimension only — never roll on the surface).
    // Same fort fields as the surface table, so walls/moats/reach all work
    // unchanged; rosters below are pure hell bestiary (see BASE_KINDS).
    cinder_warren: { radius: 14, wall: "stone", thick: 1, moat: "lava" },
    gore_hold: { radius: 13, wall: "stone", thick: 1, moat: null },
    obsidian_citadel: { radius: 16, wall: "stone", thick: 2, moat: "lava" },
    flesh_pit: { radius: 14, wall: "wood", thick: 1, moat: null },
    marrow_ossuary: { radius: 15, wall: "stone", thick: 1, moat: null },
    gloom_spire: { radius: 14, wall: "stone", thick: 2, moat: null },
    // ---- Castles of Sin (v39 overworld courts, v43 dungeon courts): one per
    // deadly sin, hell only. The r18 double-thick lava-moated rows stay for
    // old saves + the dungeon-court spawn shape (Sin.ensureDungeon).
    sin_castle_pride: { radius: 18, wall: "stone", thick: 2, moat: "lava" },
    sin_castle_envy: { radius: 18, wall: "stone", thick: 2, moat: "lava" },
    sin_castle_greed: { radius: 18, wall: "stone", thick: 2, moat: "lava" },
    sin_castle_gluttony: { radius: 18, wall: "stone", thick: 2, moat: "lava" },
    sin_castle_lust: { radius: 18, wall: "stone", thick: 2, moat: "lava" },
    sin_castle_sloth: { radius: 18, wall: "stone", thick: 2, moat: "lava" },
    sin_castle_wrath: { radius: 18, wall: "stone", thick: 2, moat: "lava" },
  };
  const BASE_KINDS = {
    goblin_village: { kinds: ["goblin", "goblin", "goblin", "goblin_brute", "goblin_shaman"], boss: "goblin_king" },
    orc_stronghold: { kinds: ["orc_grunt", "orc_grunt", "orc_grunt", "orc_shaman", "orc_shaman"], boss: "orc_warchief" },
    brigand_camp: { kinds: ["bandit", "bandit", "outlaw", "outlaw", "murderer"], boss: "bandit_warlord" },
    kobold_warren: { kinds: ["kobold", "kobold", "kobold", "kobold_shaman", "kobold_shaman"], boss: "kobold_king" },
    gnoll_den: { kinds: ["gnoll", "gnoll", "gnoll", "gnoll_hunter", "gnoll_hunter"], boss: "gnoll_alpha" },
    skeleton_crypt: { kinds: ["skeleton", "skeleton", "skeleton", "draugr", "gasha_skull"], boss: "skeleton_warlord" },
    cultist_sanctum: { kinds: ["cultist", "cultist", "cultist", "striga", "utukku"], boss: "cultist_hierophant" },
    haunted_barrow: { kinds: ["wraith", "wraith", "banshee", "banshee", "dullahan_herald"], boss: "wraith_sovereign" },
    minotaur_maze: { kinds: ["minotaur_calf", "minotaur_calf", "minotaur_calf", "satyr", "centaur_foal"], boss: "minotaur_warlord" },
    serpent_temple: { kinds: ["naga", "naga", "gorgon_spawn", "gorgon_spawn", "hydra_spawn"], boss: "naga_raja" },
    harpy_roost: { kinds: ["harpy", "harpy", "harpy", "siren", "stymphalian"], boss: "harpy_matriarch" },
    troll_den: { kinds: ["troll_whelp", "troll_whelp", "troll_whelp", "leshy", "nurikabe"], boss: "troll_king" },
    // ---- hell garrisons: pure hell bestiary, one family per holding so
    // the six hell holdings read as distinct war-bands (ash / blood /
    // obsidian / flesh / bone / gloom). All kinds + bosses come from
    // src/dims/hell/hell_mobs.js — the 60-fiend roster holds far more than
    // six bases need, so no new mobs were required. v26: each family's
    // heaviest hitters (cut from the wild POOLS) muster ONLY in their
    // holding's garrison — the wilds keep the weaker fiends.
    cinder_warren: { kinds: ["cinder_imp", "cinder_imp", "ash_hound", "ember_crawler", "ash_mother", "charred_colossus"], boss: "ash_tyrant" },
    gore_hold: { kinds: ["gore_hound", "gore_hound", "sanguine_horror", "exsanguinator", "bleed_mother", "clot_brute"], boss: "gore_patriarch" },
    obsidian_citadel: { kinds: ["obsidian_shard", "obsidian_shard", "glass_maw", "mirror_fiend", "shard_ravager", "obsidian_golem"], boss: "gloom_sovereign" },
    flesh_pit: { kinds: ["flesh_mound", "maw_walker", "bile_spitter", "flesh_oracle", "muscle_brute", "pulse_mass"], boss: "maw_primogenitor" },
    marrow_ossuary: { kinds: ["marrow_eater", "ossuary_crawler", "skull_swarm", "gravewing", "bone_collector", "ribcage_walker", "ivory_tyrantkin"], boss: "marrow_sovereign" },
    gloom_spire: { kinds: ["mirror_fiend", "razor_choir", "chalk_wraith", "pulse_fiend", "obsidian_prophet", "vitrifier"], boss: "eventide_horror" },
    // ---- Castles of Sin: garrison kinds muster never here (dungeon courts
    // muster the throne + her 2 infernal_overlord guards via Sin.ensureDungeon
    // instead), but the roster keeps every BASE_KINDS reader intact.
    sin_castle_pride: { kinds: ["obsidian_shard", "glass_maw", "mirror_fiend", "shard_ravager", "obsidian_golem"], boss: "mistress_pride" },
    sin_castle_envy: { kinds: ["sanguine_horror", "exsanguinator", "bleed_mother", "gore_hound", "clot_brute"], boss: "mistress_envy" },
    sin_castle_greed: { kinds: ["cinder_imp", "ash_hound", "ember_crawler", "ash_mother", "charred_colossus"], boss: "mistress_greed" },
    sin_castle_gluttony: { kinds: ["flesh_mound", "maw_walker", "bile_spitter", "flesh_oracle", "muscle_brute", "pulse_mass"], boss: "mistress_gluttony" },
    sin_castle_lust: { kinds: ["sanguine_horror", "vitrifier", "razor_choir", "pulse_fiend", "gore_hound"], boss: "mistress_lust" },
    sin_castle_sloth: { kinds: ["marrow_eater", "gravewing", "bone_collector", "ribcage_walker", "ossuary_crawler"], boss: "mistress_sloth" },
    sin_castle_wrath: { kinds: ["cinder_imp", "charred_colossus", "ash_mother", "obsidian_golem", "clot_brute"], boss: "mistress_wrath" },
  };
  const BASE_NAMES = {
    goblin_village: ["Grimtooth Warren", "Snagglemaw Hollow", "Mudsnout Den", "Rotfang Warren", "Thornsnout Hollow", "Grimear Den", "Snotgrub Warren", "Muckfang Hollow", "Grimble Den", "Stinkmire Warren"],
    orc_stronghold: ["Bloodtusk Stronghold", "Gorehowl Bastion", "Skullcrusher Hold", "Ironmaw Fortress", "Bonegrinder Bastion", "Wolfmaw Stronghold", "Grimjaw Hold", "Cragtooth Bastion"],
    brigand_camp: ["Cutthroat Camp", "Blackblade Hideout", "Redbrand Camp", "Daggerfall Hideout", "Wolfshead Camp", "Ashen Crow Hideout", "Hollow Coin Camp", "Nightjack Hideout"],
    kobold_warren: ["Nixnozzle Warren", "Candledeep Tunnels", "Sootpaw Burrows", "Glimmercap Warren", "Tallowwick Delve", "Pickbite Tunnels", "Embermite Burrows", "Darklamp Warren"],
    gnoll_den: ["Bonegnaw Den", "Hyena Hollow", "Carrionmound", "Laughingmaw Den", "Redmarrow Hollow", "Vulturecackle Den", "Splinterfang Hollow", "Howlmarrow Den"],
    skeleton_crypt: ["Marrowgate Crypt", "Pale Saint's Rest", "The Quiet Vaults", "Duskmarrow Crypt", "Ossuary of Whispers", "Grimvault Crypt", "The Hollow Sepulchre", "Charneldeep Crypt"],
    cultist_sanctum: ["The Ashen Sanctum", "Pit of the Hungry Flame", "Vesper's Red Chapel", "The Cinder Covenant", "Embermouth Sanctum", "The Howling Vestry", "Pyre of the Ninth", "The Black Alleluia"],
    haunted_barrow: ["Mistwallow Barrow", "The Weeping Mounds", "Greywidow Barrow", "Boghaunt Barrows", "The Sighing Cairns", "Mirelorn Barrow", "Widowfen Barrows", "The Drowned Mounds"],
    minotaur_maze: ["The Brazen Labyrinth", "Horned Halls", "Maze of the Bull King", "The Bronze Warrens", "Labyrinth of Echoes", "The Sundered Maze", "Halls of the Minotaur", "The Gilded Labyrinth"],
    serpent_temple: ["Temple of the Coiled Sun", "The Sunken Fane", "Hiss of Jade Temple", "The Venom Tabernacle", "Coilwater Temple", "The Emerald Sanctum", "Fangdeep Temple", "The Serpent's Litany"],
    harpy_roost: ["Screechwind Roost", "The Shrieking Crags", "Featherfall Roost", "Galeharp Roost", "The Cloudrend Nests", "Stormscreech Roost", "The High Lament", "Talonmist Roost"],
    troll_den: ["Mossjaw Den", "The Grumbling Hollow", "Bouldergut Den", "Lichenmaw Hollow", "The Stonebelly Caves", "Grumblemoss Den", "Cragbelly Hollow", "The Underbridge Den"],
    cinder_warren: ["Cinder Warren", "Ashfall Redoubt", "The Charred Warren", "Emberdeep Hold", "Sootfall Redoubt", "The Cinder Burrows", "Ashen Warren", "Pyrehold"],
    gore_hold: ["Gorehold", "The Bleeding Hold", "Sanguine Keep", "The Clotted Gate", "Veinhold", "The Red Chapel", "Goremaw Hold", "The Sanguine Redoubt"],
    obsidian_citadel: ["Obsidian Citadel", "The Glass Bastion", "Mirrorhold", "The Shard Keep", "Blackglass Citadel", "The Vitrified Throne", "Shardfall Keep", "The Obsidian Litany"],
    flesh_pit: ["Fleshpit", "The Gut Warrens", "Mawhold", "The Pulsing Pit", "Sinewdeep", "The Flayed Hold", "Gullet Warren", "The Flesh Liturgy"],
    marrow_ossuary: ["Marrow Ossuary", "The White Warren", "Ribcage Hold", "The Ivory Vaults", "Tibia Deep", "The Hollow Throne", "Charnelhold", "The Bone Litany"],
    gloom_spire: ["Gloomspire", "The Violet Spire", "Duskmere Needle", "The Hollow Spire", "Vitreous Reach", "The Gloaming Stack", "Shadeshire", "The Violet Litany"],
    sin_castle_pride: ["Gilt Throne of Pride", "The Gilded Throne", "Pride's Gilt Court"],
    sin_castle_envy: ["Green Throne of Envy", "The Covetous Throne", "Envy's Green Court"],
    sin_castle_greed: ["Miser's Throne of Greed", "The Hoarding Throne", "Greed's Miser Court"],
    sin_castle_gluttony: ["Banquet Throne of Gluttony", "The Feasting Throne", "Gluttony's Banquet Court"],
    sin_castle_lust: ["Velvet Throne of Lust", "The Velvet Throne", "Lust's Velvet Court"],
    sin_castle_sloth: ["Drowsing Throne of Sloth", "The Drowsing Throne", "Sloth's Drowsing Court"],
    sin_castle_wrath: ["Burning Throne of Wrath", "The Burning Throne", "Wrath's Burning Court"],
  };
  // Weighted muster of the twelve surface holdings: greenskins and
  // brigands are common, kobolds and gnolls plentiful, the deep horrors
  // rarer. Hell rolls its own six (see HELL_BASE_ROLL) — the two tables
  // never mix, so hell ground never grows a goblin village.
  const BASE_ROLL = [
    ["goblin_village", 0.15], ["brigand_camp", 0.28], ["kobold_warren", 0.39],
    ["gnoll_den", 0.49], ["orc_stronghold", 0.58], ["skeleton_crypt", 0.66],
    ["cultist_sanctum", 0.74], ["troll_den", 0.81], ["haunted_barrow", 0.88],
    ["minotaur_maze", 0.93], ["serpent_temple", 0.97], ["harpy_roost", 1.01],
  ];
  // Hell holdings: even muster across the six war-bands (ash / blood /
  // obsidian / flesh / bone / gloom), each with its own family roster above.
  const HELL_BASE_ROLL = [
    ["cinder_warren", 0.17], ["gore_hold", 0.34],
    ["obsidian_citadel", 0.50], ["flesh_pit", 0.67],
    ["marrow_ossuary", 0.84], ["gloom_spire", 1.01],
  ];
  const HELL_BASE_KINDS = {
    cinder_warren: 1, gore_hold: 1, obsidian_citadel: 1, flesh_pit: 1,
    marrow_ossuary: 1, gloom_spire: 1,
    sin_castle_pride: 1, sin_castle_envy: 1, sin_castle_greed: 1,
    sin_castle_gluttony: 1, sin_castle_lust: 1, sin_castle_sloth: 1,
    sin_castle_wrath: 1,
  };
  function baseTypeFor(t) {
    for (const [type, edge] of BASE_ROLL) if (t < edge) return type;
    return "harpy_roost";
  }
  function hellBaseTypeFor(t) {
    for (const [type, edge] of HELL_BASE_ROLL) if (t < edge) return type;
    return "gloom_spire";
  }
  // Heaven-ground test mirrors the hell disc (same numbers, soft cloud).
  function isHeavenBaseGround(gx, gy) {
    try {
      if (window.Heaven && window.Heaven.isHeavenGround) return !!window.Heaven.isHeavenGround(gx, gy);
    } catch (e) { }
    try {
      const hx = (window.Heaven && window.Heaven.CENTER && window.Heaven.CENTER.x) || 0;
      const hy = (window.Heaven && window.Heaven.CENTER && window.Heaven.CENTER.y) || 0;
      const hr = (window.Heaven && window.Heaven.RADIUS) || 3500;
      return Math.hypot(gx - hx, gy - hy) < hr;
    } catch (e) { return false; }
  }
  // Hell-ground test that never depends on script load order: prefer the
  // Hell helper once it exists, else fall back to the continent constants
  // (hell.js CENTER/RADIUS). Worker-mirrored logic must match exactly.
  function isHellBaseGround(gx, gy) {
    try {
      if (window.Hell && window.Hell.isHellGround) return !!window.Hell.isHellGround(gx, gy);
    } catch (e) { }
    try {
      const hx = (window.Hell && window.Hell.CENTER && window.Hell.CENTER.x) || 0;
      const hy = (window.Hell && window.Hell.CENTER && window.Hell.CENTER.y) || 0;
      const hr = (window.Hell && window.Hell.RADIUS) || 3500;
      return Math.hypot(gx - hx, gy - hy) < hr;
    } catch (e) { return false; }
  }
  // Hell-tower exclusion discs (twin towers share coordinates across dims,
  // so one list covers both sides). Towers stand clear: no settlement
  // building, door carve, POI or backup structure may cover tower ground.
  // Surf + hell only — heaven keeps no towers (its ground bakes clean).
  const HELL_TOWER_FALLBACK = [[1000, 0], [700, -700], [-60, -1000], [-700, -700], [-1000, 60], [-700, 700], [80, 1000], [700, 700]];
  function hellTowerList() {
    try {
      const H = window.Hell;
      if (H && Array.isArray(H.SURFACE_TOWERS) && H.SURFACE_TOWERS.length) return H.SURFACE_TOWERS;
      if (H && Array.isArray(H.HELL_TOWERS) && H.HELL_TOWERS.length) return H.HELL_TOWERS;
    } catch (e) {}
    return HELL_TOWER_FALLBACK.map(p => ({ x: p[0], y: p[1] }));
  }
  function hellTowerRadius() {
    try { const r = window.Hell && window.Hell.TOWER_RADIUS; if (isFinite(+r) && +r > 0) return +r; } catch (e) {}
    return 8;
  }
  // True when (gx,gy) lies inside any hell-tower disc (+pad clear ring).
  // Pure function of coordinates — safe to call from placement, bake,
  // backfill and heals alike (never allocates per call beyond the list).
  function inHellTowerDisc(gx, gy, pad) {
    try {
      const dim = getDim();
      if (dim !== "surf" && dim !== "hell") return false;
      const R = hellTowerRadius() + (pad || 0);
      const list = hellTowerList();
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (Math.abs(gx - t.x) > R || Math.abs(gy - t.y) > R) continue;
        if (Math.hypot(gx - t.x, gy - t.y) <= R) return true;
      }
    } catch (e) {}
    return false;
  }
  // True when this chunk could hold tower-overlapping structures: any
  // tower disc expanded by the largest settlement reach (capital radius 95 +
  // building spill, door fronts and the chunk diagonal) touches the chunk.
  // Coarse on purpose — re-bakes are deterministic, so unaffected chunks bake
  // back byte-identical and only pay one load.
  function chunkNearTowerOverlap(cx, cy) {
    try {
      const gx0 = cx * CHUNK, gy0 = cy * CHUNK;
      const R = hellTowerRadius() + 140;
      const list = hellTowerList();
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t.x + R < gx0 || t.x - R > gx0 + CHUNK) continue;
        if (t.y + R < gy0 || t.y - R > gy0 + CHUNK) continue;
        return true;
      }
    } catch (e) {}
    return false;
  }
  // Pure center for a base region (no filtering — used for spacing checks so
  // regionBase never recurses into itself).
  function baseCenterFor(rx, ry) {
    const t = hash2(rx * 733 + 5, ry * 691 + 9);
    const cox = 1 + ((hash2(rx * 97 + 3, ry * 113 + 7) * 4) | 0);
    const coy = 1 + ((hash2(rx * 131 + 11, ry * 151 + 13) * 4) | 0);
    const cx = (rx * RB + cox) * CHUNK + 8, cy = (ry * RB + coy) * CHUNK + 8;
    // v19 parallel universes: the roster follows the dimension being baked,
    // never the coordinates — the two worlds share numbers but never mobs.
    let type = null;
    try { if (getDim() === "hell" && isHellBaseGround(cx, cy)) type = hellBaseTypeFor(t); } catch (e) { type = null; }
    if (!type) type = baseTypeFor(t);
    const def = BASE_DEF[type] || BASE_DEF.goblin_village;
    return { type, cx, cy, radius: def.radius };
  }
  const _rbCache = new Map();
  function regionBase(rx, ry) {
    let _ck = null;
    try {
      _ck = getDim() + "|" + (worldSeed >>> 0) + "|" + rx + "," + ry;
      const _hit = _rbCache.get(_ck);
      if (_hit !== undefined) return _hit;
    } catch (e) { _ck = null; }
    const _r = _regionBaseInner(rx, ry);
    try {
      if (_ck != null) {
        _rbCache.set(_ck, _r);
        if (_rbCache.size > 4000) { const _f = _rbCache.keys().next().value; _rbCache.delete(_f); }
      }
    } catch (e) {}
    return _r;
  }
  function _regionBaseInner(rx, ry) {
    // v43: the Castles of Sin left the overworld (each Mistress now holds
    // court on a hell delve's last floor via Sin.ensureDungeon) — no bypass,
    // no spacing carve-out. BASE_DEF rows stay for old saves + palettes.
    if (hash2(rx * 331 + 17, ry * 397 + 41) < 0.72) return null; // ~28% of base regions
    const b = baseCenterFor(rx, ry);
    if (distOrigin(b.cx, b.cy) < 150) return null; // very far from spawn
    let hellB = false;
    try { hellB = isHellBaseGround(b.cx, b.cy); } catch (e) { hellB = false; }
    // v19 parallel universes: hell holdings live in the hell dimension only
    // (inside the disc); the surface bakes its own holdings everywhere.
    // Void keeps none.
    const bdim = getDim();
    if (bdim === "heaven") return null; // heaven keeps no holdings — chill by design
    if (bdim === "hell" && !hellB) return null;
    // no water holdings on the surface (same ocean gate as settlements,
    // plus seas/lakes). Hell runs no oceans — its noise field is meaningless
    // there, so the water gate stays surface-only.
    if (!hellB && distOrigin(b.cx, b.cy) > 170) {
      try { if (fbm(b.cx * 0.012 + 40, b.cy * 0.012 + 940) > 0.60) return null; } catch (e) { }
    }
    try {
      const bt = biomeAt(b.cx, b.cy);
      if (bt === "ocean" || bt === "sea" || bt === "lake") return null;
      if (bt === "hell_void") return null;
      if (bt === "heaven_void") return null;
    } catch (e) { }
    // spaced from neighbouring holdings (unfiltered centers — conservative)
    for (let ax = rx - 1; ax <= rx + 1; ax++) for (let ay = ry - 1; ay <= ry + 1; ay++) {
      if (ax === rx && ay === ry) continue;
      const nb = baseCenterFor(ax, ay);
      if (Math.hypot(b.cx - nb.cx, b.cy - nb.cy) < 70) return null;
    }
    // VERY far from any settlement/hearth (60 tiles past its radius)
    try {
      const ccx = Math.floor(b.cx / CHUNK), ccy = Math.floor(b.cy / CHUNK);
      const rrx = Math.floor(ccx / RS), rry = Math.floor(ccy / RS);
      for (let ax = rrx - 1; ax <= rrx + 1; ax++) for (let ay = rry - 1; ay <= rry + 1; ay++) {
        const s = regionSettlement(ax, ay);
        if (!s) continue;
        if (Math.hypot(b.cx - s.cx, b.cy - s.cy) < s.radius + 60) return null;
      }
    } catch (e) { }
    return b;
  }
  // fortification footprint: walls hug the radius, moats run 2 past it.
  function baseReach(b) {
    const fort = (b && BASE_DEF[b.type]) || null;
    return b.radius + (fort && fort.moat ? 2 : 0);
  }
  // enemy base (if any) owning ONE tile. Moats extend 2 past the wall radius.
  function baseAt(gx, gy) {
    if (distOrigin(gx, gy) < 100) return null; // cheap gate: bases live far out
    const ccx = Math.floor(gx / CHUNK), ccy = Math.floor(gy / CHUNK);
    const rbx = Math.floor(ccx / RB), rby = Math.floor(ccy / RB);
    let best = null, bestD = 1e9;
    for (let ax = rbx - 1; ax <= rbx + 1; ax++) for (let ay = rby - 1; ay <= rby + 1; ay++) {
      const b = regionBase(ax, ay);
      if (!b) continue;
      const d = Math.hypot(gx - b.cx, gy - b.cy);
      const reach = baseReach(b);
      if (d <= reach && d < bestD) { best = b; bestD = d; }
    }
    return best;
  }
  function baseName(b) {
    try {
      const pool = BASE_NAMES[b.type] || BASE_NAMES.goblin_village;
      return pool[Math.floor(hash2(b.cx * 7 + 1, b.cy * 13 + 5) * pool.length) % pool.length];
    } catch (e) { return "Dark Holding"; }
  }
  function baseIdFor(b) { return "b_" + b.cx + "_" + b.cy; }
  // Per-tile base layout. Returns a tile id, or null outside the holding.
  // Rings: palisades or stone (orc maze walls run double-thick), water or
  // lava moats where the fort fields say so. Gates cut every ring on both axes.
  function baseTile(gx, gy, b) {
    const T = window.CFG.T;
    const fort = BASE_DEF[b.type] || BASE_DEF.goblin_village;
    const dx = gx - b.cx, dy = gy - b.cy;
    const d = Math.hypot(dx, dy);
    const R = b.radius;
    const adx = Math.abs(dx), ady = Math.abs(dy);
    const wallT = fort.wall === "stone" ? T.STONEWALL : T.HOUSEWALL;
    const moatT = fort.moat === "water" ? T.WATER : fort.moat === "lava" ? T.LAVA : null;
    const thick = fort.thick || 1;
    if (moatT) {
      if (d > R + 2) return null;
      if (d > R) {
        if (adx <= 1 || ady <= 1) return T.PATH; // moat causeway
        return moatT;
      }
    } else if (d > R) return null;
    if (d >= R - thick) {
      if (adx <= 1 || ady <= 1) return T.PATH; // gates
      return wallT;
    }
    // war-huts and halls of their own (via Buildings, like settlements)
    try {
      const bt = buildingTileAt(gx, gy, { cx: b.cx, cy: b.cy, radius: b.radius, type: b.type });
      if (bt != null) return bt;
    } catch (e) { }
    if (adx <= 1 || ady <= 1) return T.PATH;
    if (d < 3) return T.TOWNSTONE; // trampled war-ground
    const hh = hash2(gx, gy);
    if (hh > 0.90) return T.TALLGRASS;
    if (hh > 0.84) return T.FLOWER;
    return T.GRASS;
  }

 function biomeAt(gx, gy) {
   const d = distOrigin(gx, gy);
    // Heaven dimension: cloud ground inside the disc, heaven_void outside it.
    if (getDim() === "heaven") {
      try { if (window.Heaven && window.Heaven.isPantheonGround && window.Heaven.isPantheonGround(gx, gy)) return window.CFG.BIOME.TOWN; } catch (e2) {}
      let heavDisc = false;
      try { heavDisc = isHeavenBaseGround(gx, gy); } catch (e) { heavDisc = false; }
      if (!heavDisc) return "heaven_void";
      try { return (window.Heaven && window.Heaven.heavenBiomeFor ? window.Heaven.heavenBiomeFor(gx, gy) : "heaven_cloud"); } catch (e2) { return "heaven_cloud"; }
    }
    // v18 dimension split: hell ground exists in the hell dimension only.
    // The surface never rolls hell (the old disc is open ocean there) and
    // the hell dimension is hell ground inside the disc, void outside it.
    if (getDim() === "hell") {
      try { if (window.Hell && window.Hell.isCastleGround && window.Hell.isCastleGround(gx, gy)) return window.CFG.BIOME.TOWN; } catch (e2) {}
      let hellDisc = false;
      try { hellDisc = isHellBaseGround(gx, gy); } catch (e) { hellDisc = false; }
      if (!hellDisc) return "hell_void";
      try { return (window.Hell && window.Hell.hellBiomeFor ? window.Hell.hellBiomeFor(gx, gy) : "hell_ash"); } catch (e2) { return "hell_ash"; }
    }
    try {
      const o = spawnSettlement();
      if (Math.hypot(gx - o.cx, gy - o.cy) <= o.radius + 2) return window.CFG.BIOME.TOWN;
    } catch (e) { }
    if (settlementAt(gx, gy)) return window.CFG.BIOME.TOWN;
    const f = fbm(gx * 0.015, gy * 0.015);       // vegetation (wide woods)
    const w = fbm(gx * 0.01 + 100, gy * 0.01 + 50); // water
    const o = fbm(gx * 0.004 + 40, gy * 0.004 + 940); // continental water: seas far out, oceans further
    const c = fbm(gx * 0.007 + 900, gy * 0.007 + 100); // cold: tundra
    const v = fbm(gx * 0.007 + 300, gy * 0.007 + 700); // volcanic
    const m = fbm(gx * 0.01 + 700, gy * 0.01 + 300); // mountains
    const s = fbm(gx * 0.004 + 400, gy * 0.004 + 900); // desert (v31: halved frequency = ~2x wider dunes)
    const g = fbm(gx * 0.027 + 250, gy * 0.027 + 600); // gloom: dark-forest hearts
    // far-frontier biomes, rarest and farthest first — each needs its own
    // low-frequency noise blob AND distance, so regions read as big separate
    // highlands instead of thin rings. Thresholds sit near ~0.58 (fat blobs);
    // mountains/volcanoes were widened the same way (0.64/0.72 -> 0.58/0.64).
    // v29: all frequencies cut ~3x — every biome reads as a vast region now
    // (deserts you can get lost in, mountain ranges that take minutes to
    // cross) instead of small speckled patches.
    // v31: desert mask alone goes further — 0.008 -> 0.004 frequency with
    // a 0.58 threshold, so dune seas run multi-screen instead of stalling
    // at screen-sized blobs.
    const r = fbm(gx * 0.006 + 550, gy * 0.006 + 150); // frostcrown glaciers
    const b = fbm(gx * 0.007 + 250, gy * 0.007 + 350); // blightmire bogs
    const q = fbm(gx * 0.006 + 150, gy * 0.006 + 850); // stormcrag cliffs
    const k = fbm(gx * 0.006 + 850, gy * 0.006 + 450); // crystal scars
    const u = fbm(gx * 0.006 + 350, gy * 0.006 + 50);  // umbral waste
    if (d > 340 && u > 0.58) return window.CFG.BIOME.UMBRAL_WASTE;
    if (d > 320 && k > 0.58) return window.CFG.BIOME.CRYSTAL_SCAR;
    if (d > 300 && q > 0.58) return window.CFG.BIOME.STORMCRAG;
    if (d > 285 && b > 0.58) return window.CFG.BIOME.BLIGHTMIRE;
    if (d > 270 && r > 0.58) return window.CFG.BIOME.FROSTCROWN;
    if (d > 260 && v > 0.64) return window.CFG.BIOME.VOLCANO;
    if (d > 210 && m > 0.58) return window.CFG.BIOME.MOUNTAIN;
    if (d > 170 && o > 0.60) return window.CFG.BIOME.OCEAN;
    if (d > 150 && c > 0.62) return window.CFG.BIOME.TUNDRA;
    if (d > 130 && s > 0.58) return window.CFG.BIOME.DESERT;
    if (d > 100 && o > 0.56) return window.CFG.BIOME.SEA;
    if (w > 0.68) return window.CFG.BIOME.LAKE;
    if (d > 90 && f > 0.52 && g > 0.60) return window.CFG.BIOME.DARK_FOREST;
    if (f > 0.55) return window.CFG.BIOME.FOREST; // woods at any range — depth sets danger
    if (d > 64) return f > 0.42 ? window.CFG.BIOME.WILD : window.CFG.BIOME.PLAINS;
    return window.CFG.BIOME.PLAINS;
  }

  // Towns are never elevated and always flat: inside any settlement the
  // elevation field pins to 0 and blends smoothly back to the natural field
  // over TOWN_FLAT_BLEND tiles, so no cliff rings the walls. Pure function of
  // coords + seed + dim (settlement layout is deterministic); the factor
  // cache keeps the ~9 region rolls per call from dominating relief bakes.
  const TOWN_FLAT_BLEND = 12;
  let _townFlatCache = null, _townFlatSeed = -1, _townFlatDim = "";
  function townFlatFactor(gx, gy) {
    try {
      let seed = 0, dim = "surf";
      try { seed = getWorldSeed() >>> 0; } catch (eS) {}
      try { dim = getDim(); } catch (eD) {}
      if (!_townFlatCache || _townFlatSeed !== seed || _townFlatDim !== dim) {
        _townFlatCache = new Map(); _townFlatSeed = seed; _townFlatDim = dim;
      }
      const key = gx + "," + gy;
      const hit = _townFlatCache.get(key);
      if (hit != null) return hit;
      if (_townFlatCache.size > 8000) { try { _townFlatCache.clear(); } catch (eC) {} }
      let best = 1e9;
      if (dim === "surf") {
        try {
          const o = spawnSettlement();
          const reach = (o.radius || 20) + (o.type === "watergate" ? 2 : 0);
          const dd = Math.hypot(gx - o.cx, gy - o.cy) - reach;
          if (dd < best) best = dd;
          if (best <= 0) { try { _townFlatCache.set(key, 0); } catch (e0) {} return 0; }
        } catch (eO) {}
      }
      if (dim === "hell") {
        try {
          if (window.Hell && window.Hell.CENTER) {
            const hx = window.Hell.CENTER.x, hy = window.Hell.CENTER.y;
            const hr = window.Hell.CASTLE_RADIUS || 60;
            const dd = Math.hypot(gx - hx, gy - hy) - hr;
            if (dd < best) best = dd;
            if (best <= 0) { try { _townFlatCache.set(key, 0); } catch (e0) {} return 0; }
          }
        } catch (eH) {}
      }
      if (dim === "heaven") {
        try {
          if (window.Heaven && window.Heaven.CENTER) {
            const hx = window.Heaven.CENTER.x, hy = window.Heaven.CENTER.y;
            const hr = window.Heaven.PANTHEON_RADIUS || 60;
            const dd = Math.hypot(gx - hx, gy - hy) - hr;
            if (dd < best) best = dd;
            if (best <= 0) { try { _townFlatCache.set(key, 0); } catch (e0) {} return 0; }
          }
        } catch (eV) {}
      }
      try {
        const cx = Math.floor(gx / CHUNK), cy = Math.floor(gy / CHUNK);
        const rx = Math.floor(cx / RS), ry = Math.floor(cy / RS);
        for (let ax = rx - 1; ax <= rx + 1; ax++) for (let ay = ry - 1; ay <= ry + 1; ay++) {
          let ss = null;
          try { ss = regionSettlement(ax, ay); } catch (eR) { ss = null; }
          if (!ss) continue;
          const reach = (ss.radius || 20) + (ss.type === "watergate" ? 2 : 0);
          const dd = Math.hypot(gx - ss.cx, gy - ss.cy) - reach;
          if (dd < best) best = dd;
          if (best <= 0) break;
        }
      } catch (eL) {}
      let f;
      if (best <= 0) f = 0;
      else if (best >= TOWN_FLAT_BLEND) f = 1;
      else { const t = best / TOWN_FLAT_BLEND; f = t * t * (3 - 2 * t); }
      try { _townFlatCache.set(key, f); } catch (eS2) {}
      return f;
    } catch (e) { return 1; }
  }
  // Continuous elevation in "levels" (1.0 = one terrace step). Unbounded by
  // design: highlands stack as many steps as the noise holds, lowlands dip
  // as deep. Pure function of tile coords + world seed (via fbm/hash2), so
  // it needs no storage, never invalidates saves, and agrees everywhere.
  // Uses the SAME noise fields as biomeAt, so height correlates with biome:
  // mountain/volcano/far-highland blobs rise toward their middles,
  // seas/oceans/lakes dip, blightmire basins sink, deserts ripple into
  // dunes. All ramps are continuous at their biome gates (terms are 0
  // exactly at threshold), so no cliff appears along a biome border.
  function elevationAt(gx, gy) {
    try {
      // v39: walled castle compounds (walls + garden + castle) rise two
      // levels above the town floor — checked before the town-flat pin.
      try {
        if (window.Buildings && window.Buildings.compoundLevelAt) {
          const cl = window.Buildings.compoundLevelAt(gx, gy);
          if (cl != null) return cl;
        }
      } catch (eC) { }
      // Flat towns: pin built ground to 0 (skip the noise entirely when deep
      // inside), otherwise scale the natural field by the blend factor.
      let flat = 1;
      try { flat = townFlatFactor(gx, gy); } catch (eF) { flat = 1; }
      if (flat <= 0) return 0;
      const d = distOrigin(gx, gy);
      // gentle rolling everywhere + fine grain (plains breathe ~1 step)
      let e = (fbm(gx * 0.02, gy * 0.02) - 0.5) * 5.0;
      e += (fbm(gx * 0.08 + 31, gy * 0.08 + 77) - 0.5) * 1.6;
      // mountain massif: up to ~20 steps at the heart of the blob
      const m = fbm(gx * 0.01 + 700, gy * 0.01 + 300);
      if (d > 210 && m > 0.58) e += (m - 0.58) * 90;
      // volcano cone
      const v = fbm(gx * 0.007 + 300, gy * 0.007 + 700);
      if (d > 260 && v > 0.64) e += (v - 0.64) * 90;
      // frostcrown / stormcrag / crystal / umbral highlands
      const r = fbm(gx * 0.006 + 550, gy * 0.006 + 150);
      if (d > 270 && r > 0.58) e += (r - 0.58) * 90;
      const q = fbm(gx * 0.006 + 150, gy * 0.006 + 850);
      if (d > 300 && q > 0.58) e += (q - 0.58) * 90;
      const kk = fbm(gx * 0.006 + 850, gy * 0.006 + 450);
      if (d > 320 && kk > 0.58) e += (kk - 0.58) * 90;
      const u = fbm(gx * 0.006 + 350, gy * 0.006 + 50);
      if (d > 340 && u > 0.58) e += (u - 0.58) * 90;
      // blightmire basins sink toward their middles
      const b = fbm(gx * 0.007 + 250, gy * 0.007 + 350);
      if (d > 285 && b > 0.58) e -= (b - 0.58) * 40;
      // desert dunes: extra ripple only inside dune seas (1-2 step ripples)
      const s = fbm(gx * 0.004 + 400, gy * 0.004 + 900);
      if (d > 130 && s > 0.58) e += (fbm(gx * 0.06 + 11, gy * 0.06 + 91) - 0.5) * 2.4;
      // seas deepen, oceans deepen further; lakes dip locally.
      // Towns pave over water, so built ground ignores these dips (else the
      // spawn hearth would sit in a lake-bowl with a cliff ring at its edge).
      // (gated: settlementAt costs ~9 region rolls, so only pay it when a
      // dip term is actually above threshold — ~95% of tiles skip it.)
      const o = (d > 100) ? fbm(gx * 0.004 + 40, gy * 0.004 + 940) : 0;
      const needSea = (d > 100 && o > 0.56) || (d > 170 && o > 0.60);
      const w = fbm(gx * 0.01 + 100, gy * 0.01 + 50);
      const needLake = (w > 0.68);
      if (needSea || needLake) {
        let inS = null;
        try { inS = settlementAt(gx, gy); } catch (errS) { inS = null; }
        if (!inS) {
          if (d > 100 && o > 0.56) e -= (o - 0.56) * 60;
          if (d > 170 && o > 0.60) e -= (o - 0.60) * 60;
          if (w > 0.68) e -= (w - 0.68) * 50;
        }
      }
      if (flat < 1) e *= flat;
      return e;
    } catch (err) { return 0; }
  }
  // Terraced level: the integer step the relief shader draws. floor() (not
  // round) so 0..1 reads as the first rise and negatives sink properly.
  function elevationLevelAt(gx, gy) {
    try { return Math.floor(elevationAt(gx, gy)); }
    catch (err) { return 0; }
  }

 // Per-tile settlement layout. Returns a tile id, or null when the tile
 // lies outside the settlement (caller falls back to wilderness gen).
 // v7: typed buildings (window.Buildings) replace the old repeating hut
 // stamps. Settlement-level features (rings, moats, canals, pond, roads)
 // stay here; walls/doors/windows/floors come from the building layout.
  // ---- reachability crossings (Nov 2026): every water/lava/wall band gets
  // theme-appropriate gaps so no building door opens onto solid. Diagonal
  // gates (adx≈ady) give walled holds 8 entries instead of 4; watergate
  // canals get secondary plank bridges besides the center cross; the sakura
  // pond gets a footbridge. All deterministic, all mirrored in baseSolidAt
  // below so building placement agrees with baked tiles.
  function isDiagGate(adx, ady) { return Math.abs(adx - ady) <= 1; }
  function isWatergateCanalV(dx, dy, R) { return dx >= 5 && dx <= 6 && dy > -R + 4 && dy < R - 4; }
  function isWatergateCanalH(dx, dy, R) { return dy >= -6 && dy <= -5 && dx > -R + 4 && dx < R - 4; }
  function isWatergateBridge(dx, dy, adx, ady) {
    if (adx <= 1 || ady <= 1) return true; // center cross
    if (dx >= 5 && dx <= 6 && (Math.abs(dy - 8) <= 1 || Math.abs(dy + 12) <= 1)) return true;
    if (dy >= -6 && dy <= -5 && (Math.abs(dx - 8) <= 1 || Math.abs(dx + 12) <= 1)) return true;
    return false;
  }
  function isPondBridge(pdx, pdy) { return pdy === 0 && pdx >= -3 && pdx <= 3; }
  // Base-only solidity (ignores buildings): true when settlement-level ground
  // itself would be solid water/lava/wall. Roads/bridges/gates/pond-sand and
  // wall-lanterns count as walkable. Used by building placement + chunk
  // repair so doors never face solid ground.
  function baseSolidAt(s, gx, gy) {
    try {
      if (!s || gx == null || gy == null) return false;
      const dx = gx - s.cx, dy = gy - s.cy;
      const d = Math.hypot(dx, dy);
      const R = s.radius || 20;
      const adx = Math.abs(dx), ady = Math.abs(dy);
      const gate8 = (adx <= 1 || ady <= 1 || isDiagGate(adx, ady));
      if (s.type === "city" || s.type === "trade_city") {
        if (d > R) return false;
        if (d >= R - 1) return !gate8;
        return false;
      }
      if (s.type === "frost_hold") {
        if (d > R) return false;
        if (d >= R - 1) return !gate8;
        const pdx = dx + 7, pdy = dy + 5;
        if ((pdx * pdx) / 9 + (pdy * pdy) / 6 <= 1) return !isPondBridge(pdx, pdy);
        return false;
      }
      if (s.type === "desert_souk" || s.type === "steppe_ger" || s.type === "mesa_pueblo") {
        if (d > R) return false;
        return false;
      }
      if (s.type === "port_city") {
        if (d > R) return false;
        if (d >= R - 1) return !gate8;
        // harbor bay (south), scaled: water except pier bridges
        const hdx = dx, hdy = dy - (R - R * 0.19 - 4);
        if ((hdx * hdx) / (R * 0.38 * (R * 0.38)) + (hdy * hdy) / (R * 0.19 * (R * 0.19)) <= 1) {
          if ((((dx % 14) + 14) % 14) <= 1 || adx <= 1 || ady <= 1) return false;
          return true;
        }
        return false;
      }
      if (s.type === "pantheon") {
        if (d > R) return false;
        if (d >= R - 1) return !gate8;
        const citH = R * 0.4;
        if (d >= citH - 1 && d <= citH + 1) return !gate8;
        return false;
      }
      if (s.type === "angel_city") {
        if (d > R) return false;
        if (d >= R - 1) return !gate8;
        return false;
      }
      if (s.type === "capital") {
        if (d > R) return false;
        if (d >= R - 1) return !gate8;
        // inner citadel wall (stone) at R*0.38, 8 gates
        const cit = R * 0.38;
        if (d >= cit - 1 && d <= cit + 1) return !gate8;
        return false;
      }
      if (s.type === "watergate") {
        if (d > R + 2) return false;
        if (d > R - 1) return !gate8;
        if (d >= R - 3) return !gate8;
        const inV = isWatergateCanalV(dx, dy, R), inH = isWatergateCanalH(dx, dy, R);
        if (inV || inH) return !isWatergateBridge(dx, dy, adx, ady);
        return false;
      }
      if (s.type === "sakura") {
        if (d > R) return false;
        const pdx = dx - 9, pdy = dy - 7;
        if ((pdx * pdx) / 9 + (pdy * pdy) / 6 <= 1) return !isPondBridge(pdx, pdy);
        return false;
      }
      if (s.type === "fortress") {
        if (d > R) return false;
        if (d > R - 2) return !gate8;
        if (d >= R - 4) {
          if (gate8) return false;
          try { if (hash2(gx, gy) > 0.90) return false; } catch (e) { }
          return true;
        }
        return false;
      }
      // enemy holdings: axis gates only (siege challenge kept at 4 entries).
      // Moat band R..R+2 + wall band R-thick..R; others walkable at base level.
      try {
        const W2 = null;
        void W2;
        if (typeof BASE_DEF !== "undefined" && BASE_DEF && BASE_DEF[s.type]) {
          const fort = BASE_DEF[s.type];
          const thick = (fort && fort.thick) || 1;
          const moat = fort && fort.moat;
          const axis = (adx <= 1 || ady <= 1);
          if (moat) {
            if (d > R + 2) return false;
            if (d > R) return !axis;
          } else if (d > R) return false;
          if (d >= R - thick) return !axis;
          return false;
        }
      } catch (e) { }
      return false;
    } catch (e) { return false; }
  }
  // Repair one door-front tile in a fresh tiles[]: water->planks, lava->stone,
  // ring wall->path, solid vegetation (tree/pine/sakura)->path step. Building
  // walls are left alone (caller checks buildingsAt first): placements keep
  // every door front clear of other shapes, so a wall here is at most a
  // legacy 0-gap neighbour — the player can still smash through it, and the
  // stored-chunk backfill (backfillDoorFronts) heals those to rubble.
  function fixDoorFrontTile(tiles, gx0, gy0, gx, gy) {
    try {
      // tower ground is never a door front: the disc stands clear, and
      // carving it would punch holes in the tower ring.
      if (inHellTowerDisc(gx, gy, 0)) return false;
      const T = window.CFG.T;
      const lx = gx - gx0, ly = gy - gy0;
      if (lx < 0 || ly < 0 || lx > 15 || ly > 15) return false;
      const idx = ly * CHUNK + lx;
      const cur = tiles[idx];
      if (cur === T.WATER || cur === T.DEEPWATER) { tiles[idx] = T.BRIDGE; return true; }
      if (cur === T.LAVA) { tiles[idx] = T.PATH; return true; }
      try { if (window.CFG.TREE_TILES && window.CFG.TREE_TILES.has(cur)) { tiles[idx] = T.PATH; return true; } } catch (e) { }
      if (cur === T.LANTERN) { tiles[idx] = T.PATH; return true; }
      if (cur === T.HOUSEWALL || cur === T.STONEWALL || cur === T.WINDOW || cur === T.ROOF) {
        try { if (window.Buildings && window.Buildings.buildingsAt && window.Buildings.buildingsAt(gx, gy)) return false; } catch (e) { }
        tiles[idx] = T.PATH;
        return true;
      }
    } catch (e) { }
    return false;
  }
  // Pocket repair for fresh chunks: after the front step itself is fixed,
  // the step still needs one walkable approach from the outside (not back
  // through its own door). If every outer side is solid, carve the side
  // most toward the hearth center when it is soft ground (grove / water /
  // lava). Walls are never carved here. (Fresh-bake only — old chunks are
  // left alone; missing walls show as broken fences instead.)
  function repairDoorWithApproach(tiles, gx0, gy0, s, b, dd) {
    try {
      let fx = dd.x, fy = dd.y;
      if (dd.y === b.y1) fy = dd.y + 1;
      else if (dd.y === b.y0) fy = dd.y - 1;
      else if (dd.x === b.x1) fx = dd.x + 1;
      else fx = dd.x - 1;
      if (fx < gx0 || fx >= gx0 + CHUNK || fy < gy0 || fy >= gy0 + CHUNK) return;
      // tower discs stand clear of doors entirely (front + approach carve).
      if (inHellTowerDisc(fx, fy, 0)) return;
      fixDoorFrontTile(tiles, gx0, gy0, fx, fy);
      const SOLID = window.CFG.SOLID, T = window.CFG.T;
      const fIdx = (fy - gy0) * CHUNK + (fx - gx0);
      if (SOLID.has(tiles[fIdx])) return;
      const inB = (gx, gy) => {
        try { if (window.Buildings && window.Buildings.buildingsAt && window.Buildings.buildingsAt(gx, gy)) return true; } catch (e) { }
        return false;
      };
      const neigh = [[fx + 1, fy], [fx - 1, fy], [fx, fy + 1], [fx, fy - 1]];
      for (const nn of neigh) {
        const nx = nn[0], ny = nn[1];
        if (nx === dd.x && ny === dd.y) continue;
        if (nx < gx0 || nx >= gx0 + CHUNK || ny < gy0 || ny >= gy0 + CHUNK) return;
        if (inB(nx, ny)) continue;
        if (!SOLID.has(tiles[(ny - gy0) * CHUNK + (nx - gx0)])) return;
      }
      let best = null, bd = 1e9;
      for (const nn of neigh) {
        const nx = nn[0], ny = nn[1];
        if (nx === dd.x && ny === dd.y) continue;
        if (nx < gx0 || nx >= gx0 + CHUNK || ny < gy0 || ny >= gy0 + CHUNK) continue;
        if (inHellTowerDisc(nx, ny, 0)) continue;
        if (inB(nx, ny)) continue;
        const nt = tiles[(ny - gy0) * CHUNK + (nx - gx0)];
        try { if (!(window.CFG.TREE_TILES && window.CFG.TREE_TILES.has(nt)) && nt !== T.WATER && nt !== T.DEEPWATER && nt !== T.LAVA) continue; } catch (e) { if (nt !== T.TREE && nt !== T.PINE && nt !== T.SAKURA && nt !== T.WATER && nt !== T.DEEPWATER && nt !== T.LAVA) continue; }
        const dc = Math.hypot(nx - s.cx, ny - s.cy);
        if (dc < bd) { bd = dc; best = { nx, ny, nt }; }
      }
      if (best) {
        tiles[(best.ny - gy0) * CHUNK + (best.nx - gx0)] =
          (best.nt === T.WATER || best.nt === T.DEEPWATER) ? T.BRIDGE : T.PATH;
      }
    } catch (e) { }
  }
  // Legacy-heal for STORED chunks (old-baked, pre-door-guarantee): every
  // door front inside this chunk's tiles must be walkable. Same mapping as
  // the fresh path (water->BRIDGE, lava->PATH, grove->PATH, stray
  // walls->PATH) — except a wall that still belongs to a building shape
  // (legacy 0-gap neighbour) becomes RUBBLE instead: walkable like any
  // breach, picks up the broken-fence overlay on its own, and can never
  // collapse the neighbour (collapse needs every wall gone). Players can't
  // build walls, so a solid door front is never their work. Returns true
  // when any tile changed. Approach carving is reused from the fresh path.
  function backfillDoorFronts(tiles, gx0, gy0) {
    try {
      const T = window.CFG.T, SOLID = window.CFG.SOLID;
      let buildings = [];
      try { buildings = window.Buildings.buildingsInView(gx0 - 2, gx0 + CHUNK + 1, gy0 - 2, gy0 + CHUNK + 1) || []; } catch (e) { return false; }
      let changed = false;
      for (const b of buildings) {
        if (!b || window.Buildings.buildingCollapsed(b)) continue;
        for (const dd of (b.doors || [])) {
          let fx = dd.x, fy = dd.y;
          if (dd.y === b.y1) fy = dd.y + 1;
          else if (dd.y === b.y0) fy = dd.y - 1;
          else if (dd.x === b.x1) fx = dd.x + 1;
          else fx = dd.x - 1;
          if (fx < gx0 || fx >= gx0 + CHUNK || fy < gy0 || fy >= gy0 + CHUNK) continue;
          // tower discs stand clear: never carve the ring for old buildings
          // whose footprint predates the tower exclusion.
          if (inHellTowerDisc(fx, fy, 0)) continue;
          const idx = (fy - gy0) * CHUNK + (fx - gx0);
          const cur = tiles[idx];
          if (cur == null || !SOLID.has(cur)) continue;
          if (cur === T.WATER || cur === T.DEEPWATER) tiles[idx] = T.BRIDGE;
          else if (cur === T.LAVA) tiles[idx] = T.PATH;
          else if (window.CFG.TREE_TILES && window.CFG.TREE_TILES.has(cur)) tiles[idx] = T.PATH;
          else if (cur === T.LANTERN) tiles[idx] = T.PATH;
          else if (cur === T.HOUSEWALL || cur === T.STONEWALL || cur === T.WINDOW || cur === T.ROOF) {
            let inB = false;
            try { if (window.Buildings && window.Buildings.buildingsAt && window.Buildings.buildingsAt(fx, fy)) inB = true; } catch (e) { }
            tiles[idx] = inB ? T.RUBBLE : T.PATH;
          }
          else continue; // DWALL/CRYSTAL/BLOOD/... — leave alone
          changed = true;
          try { repairDoorWithApproach(tiles, gx0, gy0, (b.settlement || { cx: b.x0, cy: b.y0, radius: 20, type: "town" }), b, dd); } catch (e) { }
        }
      }
      return changed;
    } catch (e) {
      // Once per session: a silent no is worse than a noisy one (a missed
      // solid door front strands the player at their own door).
      try {
        if (!backfillDoorFronts._warned) {
          backfillDoorFronts._warned = true;
          console.warn("[world] backfillDoorFronts failed:", (e && e.message) || e);
        }
      } catch (e2) { }
      return false;
    }
  }
  function buildingTileAt(gx, gy, s) {
    try {
      if (!window.Buildings) return null;
      // placement re-entrancy: settlementBuildings for this key is on the
      // stack (its door-approach check calls settleTile). Skip buildings so
      // the check sees base ground (trees/water/roads) instead of recursing.
      try {
        const bip = window.Buildings._buildingInProgress;
        if (bip && bip.has(s.type + ":" + s.cx + "," + s.cy)) return null;
      } catch (e) { }
      const list = window.Buildings.settlementBuildings(s);
      for (const b of list) {
        if (gx >= b.x0 && gx <= b.x1 && gy >= b.y0 && gy <= b.y1) {
          const t = window.Buildings.buildingTile(b, gx, gy);
          if (t != null) return t;
        }
      }
    } catch (e) { }
    return null;
  }
  function settleTile(gx, gy, s) {
    const T = window.CFG.T;
    const dx = gx - s.cx, dy = gy - s.cy;
    const d = Math.hypot(dx, dy);
    const R = s.radius;
   const hh = hash2(gx, gy);
   const adx = Math.abs(dx), ady = Math.abs(dy);
    // v16 hell holds: alien ground (ash/bone/flesh), obsidian rings, alien builds.
    if (s.type === "demon_village" || s.type === "demon_town" || s.type === "demon_city" || s.type === "hell_castle") {
      if (d > R) return null;
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) {}
      // hell castle delegates to the castle baker (lava moat + double ring).
      if (s.type === "hell_castle") {
        try { if (window.Hell && window.Hell.castleTile) { const ct = window.Hell.castleTile(gx, gy); if (ct != null) return ct; } } catch (e) {}
      }
      // demon city: obsidian ring + lava moat, alien courts inside.
      if (s.type === "demon_city") {
        if (d > R - 1) {
          if (adx <= 2 || ady <= 2) return T.PATH;
          return T.LAVA;
        }
        if (d >= R - 3) {
          if (adx <= 2 || ady <= 2) return T.PATH;
          return T.STONEWALL;
        }
      } else if (s.type === "demon_town") {
        if (d >= R - 1) {
          if (adx <= 1 || ady <= 1) return T.PATH;
          return T.STONEWALL;
        }
      }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 3) return T.BONE;
      if (hh > 0.95) return T.CRYSTAL;
      else if (hh > 0.93) return T.BONECAGE;
      if (hh > 0.90) return T.FLESH;
      else if (hh > 0.88) return T.BLOODTHORN;
      if (hh > 0.82) return T.BONE;
      if (hh > 0.79) return T.BLOOD;
      else if (hh > 0.76) return T.CINDERBARK;
      return T.ASH;
    }
    if (s.type === "village") {
      if (d > R) return null;
      // typed buildings (cottages / farmhouse / chapel / smithy)
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (d < 2.5) return T.TOWNSTONE;
      if (adx <= 1 || ady <= 1) return T.PATH;
      // v27: village greens grow birch + oak among the flowers (the old
      // TREE line below TALLGRASS never fired — unreachable dead code).
      if (hh > 0.93) return T.TREE;
      else if (hh > 0.91) return T.BIRCH;
      else if (hh > 0.88) return T.FLOWER;
      if (hh > 0.82) return T.TALLGRASS;
      return T.GRASS;
    }
    if (s.type === "town") {
      if (d > R) return null;
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 7) return T.TOWNSTONE;
      if (hh > 0.91) return T.TREE;
      else if (hh > 0.88) return T.WILLOW;
      if (hh > 0.80) return T.FLOWER;
      return (Math.abs(gx) % 6 < 2 || Math.abs(gy) % 6 < 2) ? T.PATH : T.GRASS;
    }
   if (s.type === "city") {
     if (d > R) return null;
      // wall ring first: axis + diagonal gates (8 entries). Interior avenues
      // stay axis-only so no diagonal streets carve the blocks.
      if (d >= R - 1) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        return T.HOUSEWALL;
      }
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH; // interior avenues
      if (d < 9) {
        if (hh > 0.93) return T.LANTERN;
        return T.TOWNSTONE;
      }
      if (hh > 0.94) return T.LANTERN;
      if (hh > 0.90) return T.FLOWER;
      return T.TOWNSTONE;
    }
   if (s.type === "watergate") {
      // canal-city: moat + wall ring (8 gates each), two canals with a center
      // cross plus secondary plank bridges so every quarter links directly.
      if (d > R + 2) return null;
      if (d > R - 1) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH; // moat gates
        return T.WATER; // moat
      }
      if (d >= R - 3) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH; // wall gates
        return T.HOUSEWALL;
      }
      const inV = isWatergateCanalV(dx, dy, R);
      const inH = isWatergateCanalH(dx, dy, R);
      if ((inV || inH) && isWatergateBridge(dx, dy, adx, ady)) return T.BRIDGE;
      if (inV || inH) return T.WATER;
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 3) return T.TOWNSTONE;
      if (hh > 0.93) return T.LANTERN;
      return T.TOWNSTONE;
    }
   if (s.type === "sakura") {
     if (d > R) return null;
      // pond (ellipse at offset) with sand rim + a footbridge across the middle
      const pdx = dx - 9, pdy = dy - 7;
      if (isPondBridge(pdx, pdy)) return T.BRIDGE;
      if ((pdx * pdx) / 9 + (pdy * pdy) / 6 <= 1) return T.WATER;
      if ((pdx * pdx) / 16 + (pdy * pdy) / 11 <= 1) return T.SAND;
      if (dy === 12 && (dx === -2 || dx === 2)) return T.ROOF; // gate posts
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 4) {
        if ((adx === 2 && ady === 2)) return T.LANTERN;
        return T.SAND;
      }
      if (d > 4 && d < 14 && hh > 0.68) return T.SAKURA; // planted rings
      if (hh > 0.90) return T.FLOWER;
      if (hh > 0.93) return T.LANTERN;
      if (hh > 0.80) return T.SAKURA;
      return T.GRASS;
    }
   if (s.type === "fortress") {
     if (d > R) return null;
      // lava moat with stone causeways (8 entries)
      if (d > R - 2) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        return T.LAVA;
      }
      // stone walls with gates (8 entries, lantern posts stay walkable)
      if (d >= R - 4) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        if (hh > 0.90) return T.LANTERN;
        return T.STONEWALL;
      }
      // typed buildings (great hall at center + barracks/forge/chapel/...)
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      // v42: formal patterned-garden ring around the 20x20 center castle.
      try {
        if (window.Buildings && window.Buildings.castleGardenTile) {
          const gt = window.Buildings.castleGardenTile(gx, gy, s);
          if (gt != null) return gt;
        }
      } catch (eG) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (hh > 0.93) return T.LANTERN;
      return T.TOWNSTONE;
    }
   if (s.type === "desert_souk") {
     if (d > R) return null;
      const odx = dx + 7, ody = dy + 5;
      if (ody === 0 && odx >= -3 && odx <= 3) return T.BRIDGE;
      if ((odx * odx) / 9 + (ody * ody) / 6 <= 1) return T.WATER;
      if ((odx * odx) / 16 + (ody * ody) / 11 <= 1) return T.SAND;
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 4) {
        if (hh > 0.90) return T.LANTERN;
        return T.TOWNSTONE;
      }
      if (hh > 0.92) return T.TREE;
      if (hh > 0.86) return T.FLOWER;
      if (hh > 0.80) return T.TALLGRASS;
      return T.SAND;
    }
   if (s.type === "steppe_ger") {
     if (d > R) return null;
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (d < 2.5) return T.TOWNSTONE;
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (hh > 0.90) return T.FLOWER;
      if (hh > 0.78) return T.TALLGRASS;
      if (hh > 0.94) return T.TREE;
      return T.GRASS;
    }
   if (s.type === "mesa_pueblo") {
     if (d > R) return null;
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 6) return T.TOWNSTONE;
      if (hh > 0.90) return T.TREE;
      if (hh > 0.84) return T.FLOWER;
      return T.SAND;
    }
   if (s.type === "frost_hold") {
     if (d > R) return null;
      if (d >= R - 1) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        return T.HOUSEWALL;
      }
      const pdx = dx + 7, pdy = dy + 5;
      if (isPondBridge(pdx, pdy)) return T.BRIDGE;
      if ((pdx * pdx) / 9 + (pdy * pdy) / 6 <= 1) return T.ICE;
      if ((pdx * pdx) / 16 + (pdy * pdy) / 11 <= 1) return T.TOWNSTONE;
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 4) {
        if (hh > 0.90) return T.LANTERN;
        return T.TOWNSTONE;
      }
      if (hh > 0.88) return T.PINE;
      if (hh > 0.82) return T.TALLGRASS;
      if (hh > 0.94) return T.LANTERN;
      return T.GRASS;
    }
   if (s.type === "trade_city") {
     if (d > R) return null;
      if (d >= R - 1) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        return T.HOUSEWALL;
      }
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 10) {
        if (hh > 0.93) return T.LANTERN;
        return T.TOWNSTONE;
      }
      if (hh > 0.94) return T.LANTERN;
      if (hh > 0.90) return T.FLOWER;
      return T.TOWNSTONE;
    }
   if (s.type === "port_city") {
     if (d > R) return null;
      if (d >= R - 1) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        return T.HOUSEWALL;
      }
      const hdx = dx, hdy = dy - (R - R * 0.19 - 4);
      if ((hdx * hdx) / (R * 0.38 * (R * 0.38)) + (hdy * hdy) / (R * 0.19 * (R * 0.19)) <= 1) {
        if ((((dx % 14) + 14) % 14) <= 1 || adx <= 1 || ady <= 1) return T.BRIDGE;
        return T.WATER;
      }
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 3) return T.TOWNSTONE;
      if (hh > 0.93) return T.LANTERN;
      return T.TOWNSTONE;
    }
    if (s.type === "pantheon") {
      if (d > R) return null;
      if (d >= R - 1) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        return T.STONEWALL;
      }
      const cit2 = R * 0.4;
      if (d >= cit2 - 1 && d <= cit2 + 1) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        if (hh > 0.90) return T.LANTERN;
        return T.STONEWALL;
      }
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 6) {
        if (hh > 0.93) return T.LANTERN;
        return T.TOWNSTONE;
      }
      if (hh > 0.94) return T.LANTERN;
      else if (hh > 0.92) return T.DAWNOAK;
      if (hh > 0.90) return T.FLOWER;
      return T.CLOUD;
    }
    if (s.type === "pantheon_outpost" || s.type === "angel_village") {
      if (d > R) return null;
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (d < 2.5) return T.TOWNSTONE;
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (hh > 0.90) return T.FLOWER;
      if (hh > 0.82) return T.TALLGRASS;
      return T.CLOUD;
    }
    if (s.type === "angel_town") {
      if (d > R) return null;
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 7) return T.TOWNSTONE;
      if (hh > 0.92) return T.SAKURA;
      else if (hh > 0.88) return T.CHOIRBLOOM;
      if (hh > 0.80) return T.FLOWER;
      return T.CLOUD;
    }
    if (s.type === "angel_city") {
      if (d > R) return null;
      if (d >= R - 1) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        return T.HOUSEWALL;
      }
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 9) {
        if (hh > 0.93) return T.LANTERN;
        return T.TOWNSTONE;
      }
      if (hh > 0.94) return T.LANTERN;
      else if (hh > 0.92) return T.HARPCYPRESS;
      if (hh > 0.90) return T.FLOWER;
      return T.CLOUD;
    }
   if (s.type === "capital") {
     if (d > R) return null;
      if (d >= R - 1) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        return T.STONEWALL;
      }
      const cit = R * 0.38;
      if (d >= cit - 1 && d <= cit + 1) {
        if (adx <= 1 || ady <= 1 || isDiagGate(adx, ady)) return T.PATH;
        if (hh > 0.90) return T.LANTERN;
        return T.STONEWALL;
      }
      try {
        const bt = buildingTileAt(gx, gy, s);
        if (bt != null) return bt;
      } catch (e) { }
      // v42: formal patterned-garden ring around the 20x20 center castle.
      try {
        if (window.Buildings && window.Buildings.castleGardenTile) {
          const gt = window.Buildings.castleGardenTile(gx, gy, s);
          if (gt != null) return gt;
        }
      } catch (eG) { }
      if (adx <= 1 || ady <= 1) return T.PATH;
      if (d < 5) {
        if (hh > 0.93) return T.LANTERN;
        return T.TOWNSTONE;
      }
      if (hh > 0.94) return T.LANTERN;
      if (hh > 0.90) return T.FLOWER;
      return T.TOWNSTONE;
    }
    return null;
  }

  // Walkable (non-solid) tiles in a chunk, for NPC spawn placement.
  function findWalkableSpots(ch, n) {
    const spots = [];
    try {
      const SOLID = window.CFG.SOLID;
      for (let ly = 1; ly < CHUNK - 1; ly++) for (let lx = 1; lx < CHUNK - 1; lx++) {
        if (!SOLID.has(ch.tiles[ly * CHUNK + lx])) spots.push({ lx, ly });
      }
    } catch (e) { }
    if (!spots.length) return [{ lx: 8, ly: 8 }];
    const out = [];
    const start = (hash2(ch.cx * 31 + 3, ch.cy * 47 + 5) * spots.length) | 0;
    const step = Math.max(1, (spots.length / Math.max(1, n)) | 0);
    for (let i = 0; i < n; i++) out.push(spots[(start + i * step) % spots.length]);
    return out;
  }

  // Deterministic base chunk gen — always playable instantly.
  function genBaseChunk(cx, cy) {
    const tiles = new Array(CHUNK * CHUNK);
    const gx0 = cx * CHUNK, gy0 = cy * CHUNK;
    const ccx = gx0 + 8, ccy = gy0 + 8;
    const centerBiome = biomeAt(ccx, ccy);
    const dCenter = distOrigin(ccx, ccy);
    // v18 void: out-of-hell ground in the hell dimension bakes as solid
    // stone — no walking past the edge of the world. No POIs, no NPCs.
    if (centerBiome === "heaven_void") {
      const VT = window.CFG.T.STONEWALL;
      for (let i = 0; i < CHUNK * CHUNK; i++) tiles[i] = VT;
      return { cx, cy, biome: centerBiome, placeName: null, lore: "", tiles, pois: [], npcSlots: 0, enriched: false, hasDungeon: false, settlementType: null, scx: null, scy: null, spawn: false, base: null, dim: getDim(), v: window.CFG.SAVE_VERSION };
    }
    if (centerBiome === "hell_void") {
      const VT = window.CFG.T.STONEWALL;
      for (let i = 0; i < CHUNK * CHUNK; i++) tiles[i] = VT;
      return { cx, cy, biome: centerBiome, placeName: null, lore: "", tiles, pois: [], npcSlots: 0, enriched: false, hasDungeon: false, settlementType: null, scx: null, scy: null, spawn: false, base: null, dim: getDim(), v: window.CFG.SAVE_VERSION };
    }
    // candidate settlement centers near this chunk (computed once per chunk)
    const cand = [];
    {
      const brx = Math.floor(cx / RS), bry = Math.floor(cy / RS);
      for (let ax = brx - 1; ax <= brx + 1; ax++) for (let ay = bry - 1; ay <= bry + 1; ay++) {
        const s = regionSettlement(ax, ay);
        if (s) cand.push(s);
      }
    }
    // candidate enemy-base centers near this chunk (same pattern, RB grid)
    const candB = [];
    {
      const brbx = Math.floor(cx / RB), brby = Math.floor(cy / RB);
      for (let ax = brbx - 1; ax <= brbx + 1; ax++) for (let ay = brby - 1; ay <= brby + 1; ay++) {
        const b = regionBase(ax, ay);
        if (b) candB.push(b);
      }
    }
   function settleFor(gx, gy) {
     let best = null, bestD = 1e9;
      // origin hearth is surface-only; hell castle is hell-only; pantheon heaven-only.
      const gdim = getDim();
      if (gdim !== "hell" && gdim !== "heaven") {
        try {
          const o = spawnSettlement();
          const od = Math.hypot(gx - o.cx, gy - o.cy);
          if (od <= o.radius + (o.type === "watergate" ? 2 : 0)) { best = o; bestD = od; }
        } catch (e) { }
      }
      if (gdim === "heaven") {
        try {
          if (window.Heaven && window.Heaven.CENTER) {
            const hx = window.Heaven.CENTER.x, hy = window.Heaven.CENTER.y;
            const hr = (window.Heaven.PANTHEON_RADIUS || 60);
            const hd = Math.hypot(gx - hx, gy - hy);
            if (hd <= hr && hd < bestD) { best = { cx: hx, cy: hy, radius: hr, type: "pantheon" }; bestD = hd; }
          }
        } catch (e) {}
      }
      if (gdim === "hell") {
        try {
          if (window.Hell && window.Hell.CENTER) {
            const hx = window.Hell.CENTER.x, hy = window.Hell.CENTER.y;
            const hr = (window.Hell.CASTLE_RADIUS || 60);
            const hd = Math.hypot(gx - hx, gy - hy);
            if (hd <= hr && hd < bestD) { best = { cx: hx, cy: hy, radius: hr, type: "hell_castle" }; bestD = hd; }
          }
        } catch (e) {}
      }
      for (const s of cand) {
        const d = Math.hypot(gx - s.cx, gy - s.cy);
        const reach = s.radius + (s.type === "watergate" ? 2 : 0);
        if (d <= reach && d < bestD) { best = s; bestD = d; }
      }
      return best;
    }
    function baseFor(gx, gy) {
      if (distOrigin(gx, gy) < 100) return null;
      let best = null, bestD = 1e9;
      for (const b of candB) {
        const d = Math.hypot(gx - b.cx, gy - b.cy);
        const reach = baseReach(b);
        if (d <= reach && d < bestD) { best = b; bestD = d; }
      }
      return best;
    }
    const sc = settleFor(ccx, ccy); // settlement owning the chunk center (if any)
    // The origin hearth is a normal settlement here (settleFor already
    // includes it), so sc covers spawn chunks with no special-casing.
    const scEff = sc;
    const settleType = scEff ? scEff.type : null;
    // town layout: roads cross at origin extended through town chunks
    const isTown = centerBiome === "town";
    // dungeon entrance? Hell delves only on hell ground in the hell dim;
    // the surface disc (old hell site) keeps no mouths (open ocean).
    const h = hash2(cx * 3 + 11, cy * 7 + 5);
    let hasDungeon = dCenter > 40 && h > 0.93; // v32: 4.5% -> 7% of chunks (more water delves too)
    // v19 parallel universes: the surface bakes delves everywhere; the hell
    // side only on hell ground (void keeps no mouths).
    try {
      const cdim2 = getDim();
      if (cdim2 === "hell" && !isHellBaseGround(ccx, ccy)) hasDungeon = false;
      if (cdim2 === "heaven") hasDungeon = false;
    } catch (e) {}
    // inter-hearth road segments crossing this chunk (canonical links, so
    // every chunk agrees on them). Built once per chunk, tested per tile.
    const roadSegs = [];
    {
      const seenPair = new Set();
      const rxc = Math.floor(cx / RS), ryc = Math.floor(cy / RS);
      for (let ax = rxc - 3; ax <= rxc + 3; ax++) for (let ay = ryc - 3; ay <= ryc + 3; ay++) {
        let links = null;
        try { links = settleLinks(ax, ay); } catch (e) { links = null; }
        if (!links) continue;
        for (const pr of links) {
          const a = pr[0], b = pr[1];
          const ka = a.cx + "," + a.cy, kb = b.spawn ? "spawn" : b.cx + "," + b.cy;
          const key = ka < kb ? ka + "|" + kb : kb + "|" + ka;
          if (seenPair.has(key)) continue;
          seenPair.add(key);
          roadSegs.push([a.cx, a.cy, b.cx, b.cy]);
        }
      }
    }
    function nearRoad(gx, gy) {
      for (const sg of roadSegs) {
        if (segDist2(gx, gy, sg[0], sg[1], sg[2], sg[3]) < 1.0) return true;
      }
      return false;
    }
   for (let ly = 0; ly < CHUNK; ly++) for (let lx = 0; lx < CHUNK; lx++) {
     const gx = gx0 + lx, gy = gy0 + ly;
     const d = distOrigin(gx, gy);
     let t;
      // v16 hell towers pave over everything (surface + hell). The Dark
      // Castle disc is NOT pre-paved: its courts bake through settleTile
      // (buildings first, castleTile under them). The old castleTile
      // pre-pass claimed the whole disc and skipped settleTile, so every
      // hell_castle building baked as flat courts with no walls/doors —
      // ghost buildings that never collapse.
      try {
        if (window.Hell) {
          if (window.Hell.towerTile) { const tt = window.Hell.towerTile(gx, gy); if (tt != null) { t = tt; } }
        }
      } catch (e) {}
      // Single ownership rule: origin, settlement, holding, else wilds.
      const sHere = (t != null) ? null : settleFor(gx, gy);
      // Castle courts where no settlement won (hell_castle tiles own their
      // courts via settleTile above, never here).
      if (t == null && (!sHere || sHere.type !== "hell_castle")) {
        try {
          if (window.Hell && window.Hell.castleTile) { const ct = window.Hell.castleTile(gx, gy); if (ct != null) { t = ct; } }
        } catch (e) {}
      }
      const st = sHere ? settleTile(gx, gy, sHere) : null;
      if (st != null) {
        t = st;
      } else if (!sHere && d >= 100) {
        // enemy holdings pave over the wilds (never near spawn or towns)
        const bHere = baseFor(gx, gy);
        if (bHere) {
          const btd = baseTile(gx, gy, bHere);
          if (btd != null) t = btd;
        }
      }
      if (t === undefined || t === null) {
        // neither settlement nor holding claimed it — wilderness below
        {
        const f = fbm(gx * 0.06, gy * 0.06);
        const w = fbm(gx * 0.035 + 100, gy * 0.035 + 50);
        const hh = hash2(gx * 5 + 1, gy * 5 + 9);
        // v16 hell wilds: alien ground by hell biome. v26: blood runs
        // rarer and lava runs thinner, while the alien set — fungal
        // shroom-forests, gloom violet wastes, verdant teal flats —
        // carries shroom-cap and crystal-spire trees.
        try {
          const cb = centerBiome;
          if (typeof cb === "string" && cb.indexOf("hell_") === 0) {
            if (cb === "hell_blood") {
              if (w > 0.78) t = T.BLOOD;
              else if (hh > 0.90) t = hh > 0.95 ? T.BLOODTHORN : T.FLESH;
              else if (hh > 0.80) t = T.BONE;
              else t = T.ASH;
            } else if (cb === "hell_obsidian") {
              if (w > 0.78) t = T.LAVA;
              else if (hh > 0.95) t = T.CRYSTAL;
              else if (hh > 0.93) t = hh > 0.965 ? T.SPIRE : T.CINDERBARK;
              else if (hh > 0.85) t = T.BONE;
              else t = T.ASH;
            } else if (cb === "hell_bone") {
              if (hh > 0.93) t = T.BONECAGE;
              else if (hh > 0.88) t = T.BONE;
              else if (hh > 0.80) t = T.SHROOM;
              else if (hh > 0.74) t = T.SPIRE;
              else if (w > 0.78) t = T.BLOOD;
              else t = T.MOSS;
            } else if (cb === "hell_flesh") {
              if (hh > 0.90) t = T.FLESH;
              else if (hh > 0.86) t = T.SHROOM;
              else if (hh > 0.82) t = T.BLOODTHORN;
              else if (hh > 0.76) t = T.BLOOD;
              else t = T.MOSS;
            } else if (cb === "hell_fungal") {
              // violet mushroom forest: shroom-caps over spore moss,
              // spore-crystals and amber wax pockets
              if (hh > 0.97) t = T.SPIRE;
              else if (hh > 0.93) t = T.GLOOMCAP;
              else if (f > 0.62) t = T.SHROOM;
              else if (f > 0.55) t = hh > 0.5 ? T.SHROOM : T.VERDFAN;
              else if (hh > 0.82) t = T.CRYSTAL;
              else if (hh > 0.74) t = T.WAX;
              else t = T.MOSS;
            } else if (cb === "hell_gloom") {
              // deep violet wastes: glass spires and bone over ash —
              // no red, no fire, only the gloom
              if (hh > 0.93) t = T.CRYSTAL;
              else if (f > 0.62) t = T.SPIRE;
              else if (f > 0.55) t = hh > 0.5 ? T.SPIRE : T.GLOOMCAP;
              else if (hh > 0.85) t = T.BONE;
              else t = T.ASH;
            } else if (cb === "hell_verdant") {
              // alien teal flats: spire groves and shroom tufts on moss
              if (f > 0.68) t = T.SPIRE;
              else if (f > 0.60) t = T.VERDFAN;
              else if (hh > 0.88) t = T.SHROOM;
              else if (hh > 0.80) t = T.WAX;
              else t = T.MOSS;
            } else { // hell_ash default
              if (w > 0.80) t = T.LAVA;
              else if (hh > 0.95) t = T.CRYSTAL;
              else if (hh > 0.90) t = T.SHROOM;
              else if (hh > 0.85) t = T.BONE;
              else if (hh > 0.81) t = T.CINDERBARK;
              else if (hh > 0.78) t = T.FLESH;
              else t = T.ASH;
            }
            if (t === T.BLOOD || t === T.CRYSTAL || t === T.LAVA) {
              // hazard lakes stay solid; paths never pave them here
            } else if (t !== T.WATER && t !== T.DEEPWATER) {
              const pp = fbm(gx * 0.02 + 500, gy * 0.02);
              if (Math.abs(pp - 0.5) < 0.008) t = T.PATH;
            }
          }
        } catch (e) {}
        try {
          const cb2 = centerBiome;
          if (typeof cb2 === "string" && cb2.indexOf("heaven_") === 0) {
            if (cb2 === "heaven_lake") {
              // reservoir: open water with sandy shallows on a cloud shelf
              if (w > 0.55) t = hh > 0.5 ? T.DEEPWATER : T.WATER;
              else if (hh > 0.90) t = T.SAND;
              else t = T.CLOUD;
            } else if (cb2 === "heaven_grove") {
              // grove: orchard canopy rooted in cloud (oak + pink sakura over blooms)
              if (f > 0.62) t = hh > 0.6 ? T.TREE : hh > 0.3 ? T.DAWNOAK : T.SAKURA;
              else if (f > 0.55) t = hh > 0.5 ? T.HARPCYPRESS : T.CHOIRBLOOM;
              else if (hh > 0.90) t = T.FLOWER;
              else if (hh > 0.82) t = T.TALLGRASS;
              else t = T.CLOUD;
            } else if (cb2 === "heaven_meadow") {
              // meadow: blooms + tall grass drifting on cloud, pink trees
              if (hh > 0.93) t = T.FLOWER;
              else if (hh > 0.85) t = T.TALLGRASS;
              else if (f > 0.62) t = hh > 0.6 ? T.TREE : hh > 0.3 ? T.CLOUDBLOSSOM : T.SAKURA;
              else t = T.CLOUD;
            } else if (cb2 === "heaven_bloom") {
              // bloom meadows: blossom fields under sakura crowns
              if (hh > 0.93) t = T.SAKURA;
              else if (hh > 0.90) t = T.CHOIRBLOOM;
              else if (f > 0.55) t = T.FLOWER;
              else if (hh > 0.80) t = hh > 0.85 ? T.TREE : T.CLOUDBLOSSOM;
              else if (hh > 0.70) t = T.TALLGRASS;
              else t = T.CLOUD;
            } else if (cb2 === "heaven_mist") {
              // low mists: thin wisp hollows, white blooms in the drift
              if (hh > 0.94) t = T.FLOWER;
              else if (hh > 0.86) t = T.TALLGRASS;
              else if (f > 0.66) t = T.MISTWILLOW;
              else t = T.CLOUD;
            } else if (cb2 === "heaven_pasture") {
              // golden pastures: grain-grass and sandy clearings to graze
              if (hh > 0.95) t = T.SAND;
              else if (hh > 0.93) t = T.HARPCYPRESS;
              else if (f > 0.55) t = T.TALLGRASS;
              else if (hh > 0.85) t = T.FLOWER;
              else t = T.CLOUD;
            } else {
              // heaven_cloud: walkable dawn-cloud, thin blooms/mist
              if (hh > 0.94) t = T.FLOWER;
              else if (hh > 0.86) t = T.TALLGRASS;
              else if (f > 0.70) t = T.MISTWILLOW;
              else t = T.CLOUD;
            }
            // v26 floating islands: deterministic islets on a 32-tile grid,
            // shared across chunk borders — a rubble shore ring, grass
            // heart, blossom trees. Only over open cloud-field tiles, so
            // settlements, lakes and groves are never paved over.
            try {
              if (t === T.CLOUD || t === T.TALLGRASS || t === T.FLOWER || t === T.GRASS) {
                const icx = Math.floor(gx / 32), icy = Math.floor(gy / 32);
                if (hash2(icx * 57 + 3, icy * 91 + 7) > 0.45) {
                  const iox = 6 + ((hash2(icx * 31 + 1, icy * 17 + 5) * 20) | 0);
                  const ioy = 6 + ((hash2(icx * 13 + 9, icy * 29 + 2) * 20) | 0);
                  const ir = 3 + ((hash2(icx * 7 + 11, icy * 3 + 13) * 3) | 0);
                  const ddx = gx - icx * 32 - iox, ddy = gy - icy * 32 - ioy;
                  const dd = Math.sqrt(ddx * ddx + ddy * ddy);
                  if (dd < ir) {
                  if (dd < ir - 1.6) {
                    if (dd < 1.2) {
                      const kh = hash2(gx * 5 + 2, gy * 5 + 6);
                      t = kh > 0.65 ? T.TREE : kh > 0.45 ? T.DAWNOAK : kh > 0.25 ? T.SAKURA : kh > 0.1 ? T.CLOUDBLOSSOM : T.FLOWER;
                    } else t = T.GRASS;
                  } else t = T.RUBBLE;
                  }
                }
              }
            } catch (e3) {}
          }
        } catch (e2) {}
        if (t === undefined || t === null) {
        // v27: castle/pantheon-adjacent "town" courts bake FIRST, before the
        // water/lake rolls below — hell gets ash courts (bone, ember bark,
        // blood), heaven gets cloud courts (blooms, dawn oaks). Surface
        // town outskirts keep the normal water/forest rolls untouched.
        try {
          const cdimT = getDim();
          if (t === undefined && cdimT === "hell" && centerBiome === "town") {
            if (w > 0.80) t = T.BLOOD;
            else if (hh > 0.95) t = T.LANTERN;
            else if (hh > 0.92) t = T.CRYSTAL;
            else if (hh > 0.89) t = T.BONE;
            else if (hh > 0.86) t = T.BLOODTHORN;
            else if (hh > 0.82) t = T.CINDERBARK;
            else if (hh > 0.78) t = T.BONE;
            else t = T.ASH;
          } else if (t === undefined && cdimT === "heaven" && centerBiome === "town") {
            if (w > 0.80) t = T.WATER;
            else if (hh > 0.94) t = T.FLOWER;
            else if (hh > 0.90) t = T.CHOIRBLOOM;
            else if (hh > 0.86) t = T.TALLGRASS;
            else if (f > 0.62) t = T.DAWNOAK;
            else t = T.CLOUD;
          }
        } catch (eT) {}
        if (t === undefined || t === null) {
        if (centerBiome === "desert") {
          // sun-blasted dunes with rare oasis pools and hardy palms
          if (w > 0.72) t = hh > 0.5 ? T.DEEPWATER : T.WATER;
          else if (hh > 0.95) t = hh > 0.5 ? T.PALM : T.TREE;
          else if (hh > 0.88) t = T.TALLGRASS;
          else t = T.SAND;
        } else if (centerBiome === "mountain") {
          // high crags: pines, rock slabs, rare alpine tarns
          if (w > 0.74) t = T.WATER;
          else if (f > 0.68) t = T.PINE;
          else if (f > 0.64) t = hh > 0.5 ? T.PINE : T.FROSTPINE;
          else if (f > 0.52) t = T.TOWNSTONE;
          else if (hh > 0.94) t = T.FLOWER;
          else t = T.GRASS;
        } else if (centerBiome === "frostcrown") {
          // glacier crown: ice sheets, snow pines, frost-spires, bare rock
          if (w > 0.70) t = T.ICE;
          else if (hh > 0.985) t = T.CRYSTAL;
          else if (f > 0.60) t = hh > 0.4 ? T.FROSTPINE : T.PINE;
          else if (f > 0.50) t = T.TOWNSTONE;
          else if (hh > 0.93) t = T.FLOWER;
          else t = T.GRASS;
        } else if (centerBiome === "blightmire") {
          // poison bog: black pools, bone-white dead, moss underfoot
          if (w > 0.66) t = hh > 0.5 ? T.DEEPWATER : T.WATER;
          else if (hh > 0.92) t = T.BONE;
          else if (f > 0.55) t = T.TALLGRASS;
          else t = T.MOSS;
        } else if (centerBiome === "stormcrag") {
          // tempest cliffs: storm spires, rock slabs, rare sky-tarns
          if (w > 0.74) t = T.WATER;
          else if (hh > 0.965) t = T.CRYSTAL;
          else if (f > 0.55) t = T.TOWNSTONE;
          else if (hh > 0.90) t = T.FLOWER;
          else t = T.GRASS;
        } else if (centerBiome === "crystal_scar") {
          // prismatic scar: singing crystal clusters over ash and sand
          if (hh > 0.955) t = T.CRYSTAL;
          else if (f > 0.55) t = T.TOWNSTONE;
          else if (w > 0.70) t = T.WATER;
          else t = T.SAND;
        } else if (centerBiome === "umbral_waste") {
          // void-touched waste: ash, bone fields, void shards
          if (hh > 0.95) t = T.CRYSTAL;
          else if (f > 0.62) t = T.BONE;
          else if (f > 0.50) t = T.ASH;
          else if (hh > 0.90) t = T.TALLGRASS;
          else t = T.ASH;
        } else if (centerBiome === "volcano") {
          // ashfields with lava seeps and ember vents (torches)
          const lv = fbm(gx * 0.05 + 800, gy * 0.05 + 200);
          if (lv > 0.66) t = T.LAVA;
          else if (hh > 0.96) t = T.TORCH;
          else if (f > 0.55) t = T.TOWNSTONE;
          else t = T.SAND;
        } else if (centerBiome === "sea") {
          // open water with sandy islets and palms
          if (f > 0.70) t = T.SAND;
          else if (f > 0.66) t = hh > 0.5 ? T.PALM : T.TREE;
          else t = w > 0.45 ? T.DEEPWATER : T.WATER;
        } else if (centerBiome === "ocean") {
          // deep water, rarer and barer islets
          if (f > 0.76) t = T.SAND;
          else if (f > 0.73) t = hh > 0.5 ? T.PALM : T.TREE;
          else t = w > 0.35 ? T.DEEPWATER : T.WATER;
        } else if (centerBiome === "tundra") {
          // frozen wastes: ice sheets, snow pines, bare rock
          if (w > 0.72) t = T.ICE;
          else if (f > 0.62) t = hh > 0.4 ? T.FROSTPINE : T.PINE;
          else if (f > 0.52) t = T.TOWNSTONE;
          else if (hh > 0.92) t = T.FLOWER;
          else t = T.GRASS;
        } else if (centerBiome === "dark_forest") {
          // lightless woods: moss underfoot, wall-to-wall canopy (chop through)
          if (f > 0.45) t = hh > 0.6 ? T.TREE : hh > 0.3 ? T.REDWOOD : T.PINE;
          else if (f > 0.35) t = hh > 0.45 ? T.TREE : T.PINE;
          else if (hh > 0.90) t = T.TALLGRASS;
          else t = T.MOSS;
        }
        else if (w > 0.70) t = hh > 0.5 ? T.DEEPWATER : T.WATER;
        else if (w > 0.64) t = (hh > 0.6) ? T.SAND : T.WATER;
        else if (centerBiome === "forest" || centerBiome === "wild") {
          if (f > 0.66) t = hh > 0.55 ? T.TREE : hh > 0.25 ? T.REDWOOD : T.PINE;
          else if (f > 0.62) t = hh > 0.6 ? T.TREE : hh > 0.35 ? T.WILLOW : hh > 0.15 ? T.BIRCH : T.PINE;
          else if (f > 0.55) t = T.TALLGRASS;
          else t = hh > 0.9 ? T.FLOWER : T.GRASS;
        } else {
          if (f > 0.68) t = T.TREE;
          else if (f > 0.64) t = hh > 0.6 ? T.TREE : hh > 0.3 ? T.REDWOOD : T.WILLOW;
          else if (f > 0.60) t = hh > 0.5 ? T.PINE : T.BIRCH;
          else if (hh > 0.93) t = T.FLOWER;
          else if (hh > 0.88) t = T.TALLGRASS;
          else t = T.GRASS;
        }
        } // v27 town courts set above; the chain below handles the rest
        // dirt paths wandering
        const p = fbm(gx * 0.02 + 500, gy * 0.02);
        if (t !== T.WATER && t !== T.DEEPWATER && Math.abs(p - 0.5) < 0.008) t = T.PATH;
        // hearth roads: straight ways between neighbouring hearths — following
        // one likely leads somewhere lived-in. Only soft ground is paved.
        if ((t === T.GRASS || t === T.TALLGRASS || t === T.FLOWER || t === T.SAND || t === T.TREE || t === T.PINE || t === T.WILLOW || t === T.BIRCH || t === T.REDWOOD || t === T.PALM || t === T.FROSTPINE || t === T.DAWNOAK || t === T.CHOIRBLOOM || t === T.HARPCYPRESS || t === T.CLOUDBLOSSOM || t === T.MISTWILLOW) && nearRoad(gx, gy)) t = T.PATH;
        }
        }
      } // end wilderness (t == null)
     tiles[ly * CHUNK + lx] = t;
   }
    // reachability repair (fresh chunks): every building door front inside
    // this chunk must be walkable. Water->BRIDGE (planks), lava->PATH
    // (stone), ring wall->PATH (gate). Building walls are left alone
    // (neighbours can still be smashed through; placements keep every
    // door front clear of other shapes, so this only ever sees base).
    try {
      const repairSets = [];
      if (scEff) repairSets.push(scEff);
      else {
        for (const s of (cand || [])) {
          if (s.cx >= gx0 - 32 && s.cx < gx0 + 32 && s.cy >= gy0 - 32 && s.cy < gy0 + 32) repairSets.push(s);
        }
        try {
          // surf-only: hell's 0,0 is void, heaven's 0,0 is the pantheon.
          if (getDim() === "surf" && gx0 < 32 && gx0 > -32 && gy0 < 32 && gy0 > -32) repairSets.push(spawnSettlement());
        } catch (e) { }
      }
      // Boundary chunks: also cover settlements that own the chunk center
      // of nowhere here but spill buildings into it (their doors got no
      // repair above, so a tree/water front would bake sealed). Ground
      // truth = the buildings actually in range, not the center's owner.
      try {
        const bv = window.Buildings && window.Buildings.buildingsInView ? window.Buildings.buildingsInView(gx0 - 2, gx0 + CHUNK + 1, gy0 - 2, gy0 + CHUNK + 1) : [];
        const seenB = new Set(repairSets.map(s => s.cx + "," + s.cy));
        for (const b of (bv || [])) {
          const s = b && b.settlement;
          if (!s || s.cx == null || s.radius == null || !s.type) continue;
          const k = s.cx + "," + s.cy;
          if (seenB.has(k)) continue;
          seenB.add(k);
          repairSets.push({ cx: s.cx, cy: s.cy, radius: s.radius, type: s.type });
        }
      } catch (e) { }
      const seenR = new Set();
      for (const s of repairSets) {
        const k = s.cx + "," + s.cy + ":" + s.type;
        if (seenR.has(k)) continue;
        seenR.add(k);
        let list = null;
        try { list = window.Buildings ? window.Buildings.settlementBuildings(s) : null; } catch (e) { list = null; }
        if (!list) continue;
        for (const b of list) {
          // cross-settlement guard: skip lodges whose footprint lies in a
          // neighbour's ground (overlap zones stay coherent) — else repair
          // carves paths for doors that bake as the neighbour's ground.
          try {
            if (b && b.settlement) {
              const bcx = Math.round((b.x0 + b.x1) / 2), bcy = Math.round((b.y0 + b.y1) / 2);
              const ow = settleFor(bcx, bcy);
              if (!ow || ow.cx !== s.cx || ow.cy !== s.cy) continue;
            }
          } catch (e) { }
          for (const dd of (b.doors || [])) {
            repairDoorWithApproach(tiles, gx0, gy0, s, b, dd);
          }
        }
      }
      // enemy holdings in this chunk: same door-front repair (axis gates kept).
      try {
        for (const bdef of (candB || [])) {
          if (!(bdef.cx >= gx0 - 32 && bdef.cx < gx0 + 32 && bdef.cy >= gy0 - 32 && bdef.cy < gy0 + 32)) continue;
          let blist = null;
          try { blist = window.Buildings ? window.Buildings.settlementBuildings({ cx: bdef.cx, cy: bdef.cy, radius: bdef.radius, type: bdef.type }) : null; } catch (e) { blist = null; }
          if (!blist) continue;
          for (const b of blist) {
            for (const dd of (b.doors || [])) {
              repairDoorWithApproach(tiles, gx0, gy0, bdef, b, dd);
            }
          }
        }
      } catch (e) { }
    } catch (e) { }
    // safety: settlement center tile must be walkable (sign + wander target).
    // Tower hearts are already walkable townstone — never pave over them.
    if (scEff) {
      const clx = scEff.cx - gx0, cly = scEff.cy - gy0;
      if (clx >= 0 && cly >= 0 && clx < CHUNK && cly < CHUNK && !inHellTowerDisc(scEff.cx, scEff.cy, 0)) {
        const ti = cly * CHUNK + clx;
        if (window.CFG.SOLID.has(tiles[ti])) tiles[ti] = T.PATH;
      }
    }
    // POIs
    const pois = [];
    if (hasDungeon) {
      // first walkable tile near chunk center (may sit inside a settlement —
      // but never inside a hell-tower disc, whose heart belongs to the tower)
      let sx = 8, sy = 8, found = false;
      outer: for (let r = 0; r <= 7; r++) for (let a = 0; a < 20; a++) {
        const lx = 8 + Math.round(Math.cos(a / 20 * 6.283) * r), ly = 8 + Math.round(Math.sin(a / 20 * 6.283) * r);
        if (lx < 1 || ly < 1 || lx > 14 || ly > 14) continue;
        if (window.CFG.SOLID.has(tiles[ly * CHUNK + lx])) continue;
        if (inHellTowerDisc(gx0 + lx, gy0 + ly, 0)) continue;
        sx = lx; sy = ly; found = true; break outer;
      }
      if (found) {
        pois.push({ id: `stairs_${cx}_${cy}`, type: "dungeon", lx: sx, ly: sy, gx: gx0 + sx, gy: gy0 + sy, dungeonId: `d_${cx}_${cy}` });
        // themed apron: ring the mouth with the delve’s own ground (fungal
        // gets fungus blocks, stone delves get stone...) so the entrance
        // reads at a glance. Deterministic; walkability never changes.
        try { stampDungeonApron(tiles, sx, sy, dungeonThemeFor(cx, cy, 1), gx0, gy0); } catch (eAP) {}
      }
      else {
        // drowned chunk: no dry land, so the delve opens underwater — a
        // whirlpool mouth on open water (raft/swim up + E to descend).
        // The `_w` id forces the leviathan theme at every level.
        let wx = 8, wy = 8, wfound = false;
        outer2: for (let r = 0; r <= 7; r++) for (let a = 0; a < 20; a++) {
          const lx = 8 + Math.round(Math.cos(a / 20 * 6.283) * r), ly = 8 + Math.round(Math.sin(a / 20 * 6.283) * r);
          if (lx < 1 || ly < 1 || lx > 14 || ly > 14) continue;
          const tt = tiles[ly * CHUNK + lx];
          if (tt === window.CFG.T.WATER || tt === window.CFG.T.DEEPWATER) { wx = lx; wy = ly; wfound = true; break outer2; }
        }
        if (wfound) pois.push({ id: `stairs_${cx}_${cy}`, type: "dungeon", lx: wx, ly: wy, gx: gx0 + wx, gy: gy0 + wy, dungeonId: `d_${cx}_${cy}_w`, water: true });
      }
    }
    // chests: 0-2 by hash, on ANY walkable ground (grass, sand, path,
    // townstone, flowers... — never water/trees/walls, never tower discs).
    // Random tries first, spiral fallback from the chunk center so the chest
    // is always reachable.
    const nChest = (hash2(cx + 999, cy - 999) * 3) | 0;
    try {
      const used = new Set(pois.map(p => p.lx + "," + p.ly));
      for (let i = 0; i < nChest; i++) {
        let lx = -1, ly = -1;
        for (let k = 0; k < 24; k++) {
          const tx = 1 + ((hash2(cx * 13 + i * 7, cy * 17 + k * 131) * 14) | 0);
          const ty = 1 + ((hash2(cx * 19 + k * 137, cy * 23 + i * 11) * 14) | 0);
          if (window.CFG.SOLID.has(tiles[ty * CHUNK + tx])) continue;
          if (inHellTowerDisc(gx0 + tx, gy0 + ty, 0)) continue;
          if (used.has(tx + "," + ty)) continue;
          lx = tx; ly = ty; break;
        }
        if (lx < 0) {
          outer: for (let r = 0; r <= 7; r++) for (let a = 0; a < 20; a++) {
            const tx = 8 + Math.round(Math.cos(a / 20 * 6.283) * r), ty = 8 + Math.round(Math.sin(a / 20 * 6.283) * r);
            if (tx < 1 || ty < 1 || tx > 14 || ty > 14) continue;
            if (window.CFG.SOLID.has(tiles[ty * CHUNK + tx])) continue;
            if (inHellTowerDisc(gx0 + tx, gy0 + ty, 0)) continue;
            if (used.has(tx + "," + ty)) continue;
            lx = tx; ly = ty; break outer;
          }
        }
        if (lx < 0) continue;
        used.add(lx + "," + ly);
        pois.push({ id: `ch_${cx}_${cy}_${i}`, type: "chest", lx, ly, gx: gx0 + lx, gy: gy0 + ly, opened: false, loot: null });
      }
    } catch (e) { }
    // building-interior chests: guaranteed caches inside houses/villas/
    // warehouses/castles (deterministic per building, chunk adds only spots
    // inside it). Uses buildingsInView so cross-chunk buildings still pay.
    try {
      const bIn = (window.Buildings && window.Buildings.buildingsInView) ? window.Buildings.buildingsInView(gx0, gx0 + CHUNK - 1, gy0, gy0 + CHUNK - 1) : [];
      const usedB = new Set(pois.map(p => p.lx + "," + p.ly));
      for (const b of (bIn || [])) {
        if (!b || !b.classKey) continue;
        let spots = null;
        try { spots = buildingChestSpots(b); } catch (e) { spots = null; }
        if (!spots || !spots.length) continue;
        for (let i = 0; i < spots.length; i++) {
          const gx = spots[i].gx, gy = spots[i].gy;
          const lx = gx - gx0, ly = gy - gy0;
          if (lx < 1 || ly < 1 || lx > 14 || ly > 14) continue;
          if (inHellTowerDisc(gx, gy, 0)) continue;
          try { if (window.CFG.SOLID.has(tiles[ly * CHUNK + lx])) continue; } catch (e) { continue; }
          if (usedB.has(lx + "," + ly)) continue;
          // never stack on another POI tile
          try { if (Array.isArray(pois) && pois.some(q => q && q.gx === gx && q.gy === gy)) continue; } catch (e) {}
          usedB.add(lx + "," + ly);
          pois.push({ id: `bch_${b.id}_${i}`, type: "chest", lx, ly, gx, gy, opened: false, loot: null });
        }
      }
    } catch (e) { }
    // v29 mirage castles: desert-surface chunks roll a shimmer on the sand
    // (v32: ~35% of desert chunks, was 18% — never inside settlements). The POI persists in
    // the chunk (taken:true once resolved); rendering + E-gating (distance
    // veil, night-only entry) live in game.js. dungeonId suffix `_M` marks
    // the single-floor Mirage Castle delve (theme "mirage", dancer lord).
    try {
      if (getDim() === "surf" && !isTown && !scEff && centerBiome === "desert") {
        const mp = miragePoiFor(cx, cy, tiles, pois);
        if (mp && !inHellTowerDisc(mp.gx, mp.gy, 0)) pois.push(mp);
      }
    } catch (e) { }
    // Root Hollow: great world-trees rise rarely in living forests (never
    // inside settlements). E on one steps into its roots: a single-floor
    // spirit grove (`d_cx_cy_G`, theme "roothollow"). Same deterministic
    // roll everywhere so backfills match fresh bakes.
    try {
      if (getDim() === "surf" && !isTown && !scEff && (centerBiome === "forest" || centerBiome === "dark_forest")) {
        if (window.Grove && window.Grove.grovePoiFor) {
          const gp = window.Grove.grovePoiFor(cx, cy, tiles, pois);
          if (gp && !inHellTowerDisc(gp.gx, gp.gy, 0)) pois.push(gp);
        }
      }
    } catch (e) { }
    // signs: spawn town keeps one per town chunk; settlements get one at their center
    // v18: the origin sign + placeName + spawn flag are surface-only.
    // (No sign inside a tower disc — the tower heart is no place for one.)
    const pdim = getDim();
    if (pdim === "surf" && dCenter < 20) pois.push({ id: `sign_${cx}_${cy}`, type: "sign", lx: 8, ly: 8, gx: gx0 + 8, gy: gy0 + 8, text: spawnName() });
    else if (scEff && scEff.cx >= gx0 && scEff.cx < gx0 + CHUNK && scEff.cy >= gy0 && scEff.cy < gy0 + CHUNK && !inHellTowerDisc(scEff.cx, scEff.cy, 0)) {
      const slx = scEff.cx - gx0, sly = scEff.cy - gy0;
      pois.push({ id: `sign_${cx}_${cy}`, type: "sign", lx: slx, ly: sly, gx: scEff.cx, gy: scEff.cy, text: "???" });
    }
    // hearth portals: one per settlement/spawn center inside this chunk, on
    // the nearest walkable tile — the fast-travel network between hearths.
    try {
      for (const hostS of portalHostsWithCapital(cx, cy)) {
        const spot = portalSpotWithCapital(gx0, gy0, tiles, hostS, pois);
        if (spot) pois.push({ id: `portal_${hostS.cx}_${hostS.cy}`, type: "portal", lx: spot.lx, ly: spot.ly, gx: spot.gx, gy: spot.gy });
      }
    } catch (e) { }
    // Great-tree base clearing: anything non-walkable crowding the root
    // mound / doorway reads as clutter, so stamp the base rows back to
    // ground after every POI is placed (signs/portals above still see the
    // solids as blocking and keep clear). Trunk tile + northern rows stay —
    // the canopy covers those as intended. Structure tiles are spared.
    try {
      if (window.Grove && window.Grove.clearGroveBase) {
        for (const gp2 of (pois || [])) {
          if (!gp2 || gp2.type !== "greattree") continue;
          try { window.Grove.clearGroveBase(tiles, cx, cy, gp2.lx, gp2.ly); } catch (e2) {}
        }
      }
    } catch (e) { }
    // v18 hell towers: surface towers in the surface dim, hell towers in
    // the hell dim — heaven keeps none. The red portal burns at the tower's
    // EXACT heart — E only bites standing on it (nearestInteract gates d).
    try {
      if (window.Hell && (pdim === "surf" || pdim === "hell")) {
        const all = pdim === "hell" ? (window.Hell.HELL_TOWERS || []) : (window.Hell.SURFACE_TOWERS || []);
        for (const tw of all) {
          if (tw.x < gx0 || tw.x >= gx0 + CHUNK || tw.y < gy0 || tw.y >= gy0 + CHUNK) continue;
          const sx = tw.x - gx0, sy = tw.y - gy0;
          pois.push({ id: `helltower_${tw.x}_${tw.y}`, type: "hell_tower", lx: sx, ly: sy, gx: tw.x, gy: tw.y, towerX: tw.x, towerY: tw.y });
        }
      }
      // pantheon heart: heaven dimension only, at the radiant pantheon.
      if (window.Hell && pdim === "heaven") {
          try {
            const hx = window.Heaven.CENTER.x, hy = window.Heaven.CENTER.y;
            if (hx >= gx0 && hx < gx0 + CHUNK && hy >= gy0 && hy < gy0 + CHUNK) {
              let sx = hx - gx0, sy = hy - gy0, found = false;
              outerP: for (let r = 0; r <= 6; r++) for (let ang = 0; ang < 24; ang++) {
                const lx = Math.max(0, Math.min(15, hx - gx0 + Math.round(Math.cos(ang / 24 * 6.283) * r)));
                const ly = Math.max(0, Math.min(15, hy - gy0 + Math.round(Math.sin(ang / 24 * 6.283) * r)));
                try { if (!window.CFG.SOLID.has(tiles[ly * CHUNK + lx])) { sx = lx; sy = ly; found = true; break outerP; } } catch (e2) {}
              }
              if (found) pois.push({ id: `pantheon_heart`, type: "pantheon_heart", lx: sx, ly: sy, gx: gx0 + sx, gy: gy0 + sy });
            }
          } catch (e2) {}
        }
        // hell-god mouth: hell dimension only, at the castle heart.
        if (window.Hell && pdim === "hell") {
          try {
            const hx = window.Hell.CENTER.x, hy = window.Hell.CENTER.y;
            if (hx >= gx0 && hx < gx0 + CHUNK && hy >= gy0 && hy < gy0 + CHUNK) {
              let sx = hx - gx0, sy = hy - gy0, found = false;
              outerC: for (let r = 0; r <= 6; r++) for (let a = 0; a < 24; a++) {
                const lx = Math.max(0, Math.min(15, hx - gx0 + Math.round(Math.cos(a / 24 * 6.283) * r)));
                const ly = Math.max(0, Math.min(15, hy - gy0 + Math.round(Math.sin(a / 24 * 6.283) * r)));
                try { if (!window.CFG.SOLID.has(tiles[ly * CHUNK + lx])) { sx = lx; sy = ly; found = true; break outerC; } } catch (e2) {}
              }
              if (found) pois.push({ id: `hellgod_${cx}_${cy}`, type: "dungeon", lx: sx, ly: sy, gx: gx0 + sx, gy: gy0 + sy, dungeonId: `d_${cx}_${cy}_god`, hellGod: true });
            }
          } catch (e2) {}
        }
    } catch (e) {}
    // npc spawn slots count (no villagers inside enemy holdings — the
    // garrison spawns live via Game code instead)
    const chunkBaseCenter = baseFor(cx * CHUNK + 8, cy * CHUNK + 8);
    let npcSlots;
    if (scEff) {
      const nn = SETTLE_DEF[scEff.type].npc;
      npcSlots = nn[0] + ((hash2(cx * 3 + 1, cy * 5 + 2) * (nn[1] - nn[0] + 1)) | 0);
    } else if (chunkBaseCenter) npcSlots = 0;
    else npcSlots = isTown ? 2 + ((hash2(cx, cy) * 2) | 0) : (centerBiome === "forest" || centerBiome === "dark_forest" || centerBiome === "plains") && hash2(cx + 5, cy + 5) > 0.45 ? 1 : 0;
    // enemy holding whose center lies in this chunk: record it (map marker),
    // raise its war-sign, and hide its master chest on walkable ground near
    // the middle (spiral search, like dungeon stairs).
    let chunkBase = null;
    for (const b of candB) {
      if (b.cx >= gx0 && b.cx < gx0 + CHUNK && b.cy >= gy0 && b.cy < gy0 + CHUNK) { chunkBase = b; break; }
    }
    if (chunkBase) {
      const bName = baseName(chunkBase);
      let sx = 8, sy = 8, found = false;
      outer2: for (let r = 0; r <= 7; r++) for (let a = 0; a < 20; a++) {
        const lx = Math.max(1, Math.min(14, chunkBase.cx - gx0 + Math.round(Math.cos(a / 20 * 6.283) * r)));
        const ly = Math.max(1, Math.min(14, chunkBase.cy - gy0 + Math.round(Math.sin(a / 20 * 6.283) * r)));
        if (window.CFG.SOLID.has(tiles[ly * CHUNK + lx])) continue;
        if (inHellTowerDisc(gx0 + lx, gy0 + ly, 0)) continue;
        sx = lx; sy = ly; found = true; break outer2;
      }
      if (found) pois.push({ id: `basechest_${cx}_${cy}`, type: "chest", lx: sx, ly: sy, gx: gx0 + sx, gy: gy0 + sy, opened: false, loot: "master", baseId: baseIdFor(chunkBase) });
      const slx = Math.max(0, Math.min(15, chunkBase.cx - gx0)), sly = Math.max(0, Math.min(15, chunkBase.cy - gy0));
      pois.push({ id: `basesign_${cx}_${cy}`, type: "sign", lx: slx, ly: sly, gx: chunkBase.cx, gy: chunkBase.cy, text: bName });
    }
    const rdim2 = getDim();
    let _pantheonName = null;
    try { if (rdim2 === "heaven" && window.Heaven && window.Heaven.isPantheonGround && window.Heaven.isPantheonGround(ccx, ccy)) _pantheonName = "Radiant Pantheon"; } catch (e) {}
    return { cx, cy, biome: centerBiome, placeName: _pantheonName || ((rdim2 !== "hell" && rdim2 !== "heaven" && dCenter < 28) ? spawnName() : null), lore: "", tiles, pois, npcSlots, enriched: false, hasDungeon, settlementType: settleType, scx: scEff ? scEff.cx : null, scy: scEff ? scEff.cy : null, spawn: (rdim2 !== "hell" && dCenter < 24), base: chunkBase ? { type: chunkBase.type, cx: chunkBase.cx, cy: chunkBase.cy } : null, dim: rdim2, v: window.CFG.SAVE_VERSION, mirageRolled: true, _doorHeal: true, _apronHeal: true };
  }

  // v29 mirage castles: deterministic roll + spiral placement, shared by
  // fresh bakes (genBaseChunk, completeWorkerChunk) and the getChunk
  // backfill below — same chunk always yields the same castle, so backfilled
  // ground matches newly baked ground exactly.
  function miragePoiFor(cx, cy, tiles, pois) {
    try {
      if (hash2(cx * 7 + 3, cy * 11 + 9) >= 0.12) return null; // v35: ~12% of desert chunks (was 35% — far rarer now)
      const gx0 = cx * CHUNK, gy0 = cy * CHUNK;
      const used = new Set((pois || []).map(p => p.lx + "," + p.ly));
      for (let r = 0; r <= 7; r++) for (let a = 0; a < 20; a++) {
        const tx = 8 + Math.round(Math.cos(a / 20 * 6.283) * r), ty = 8 + Math.round(Math.sin(a / 20 * 6.283) * r);
        if (tx < 1 || ty < 1 || tx > 14 || ty > 14) continue;
        if (window.CFG.SOLID.has(tiles[ty * CHUNK + tx])) continue;
        if (used.has(tx + "," + ty)) continue;
        if (inHellTowerDisc(gx0 + tx, gy0 + ty, 0)) continue;
        try { if (biomeAt(gx0 + tx, gy0 + ty) !== "desert") continue; } catch (e2) {}
        return { id: `mirage_${cx}_${cy}`, type: "mirage", lx: tx, ly: ty, gx: gx0 + tx, gy: gy0 + ty, dungeonId: `d_${cx}_${cy}_M`, taken: false };
      }
    } catch (e) {}
    return null;
  }

  // Worker-built wilderness completion: the thread returns raw tiles +
  // biome + dungeon flag (the expensive fbm part); the main thread adds the
  // cheap POI layer (dungeon mouth, chests, portals) with the SAME rules as
  // genBaseChunk. Only used for wild chunks far from settlements/bases/spawn
  // (the worker bails with needsMain anywhere else), so signs/placeName/
  // settlement/base fields are all empty by construction.
  function completeWorkerChunk(cx, cy, tiles, biome, hasDungeon) {
    const T = window.CFG.T;
    const gx0 = cx * CHUNK, gy0 = cy * CHUNK;
    const pois = [];
    if (hasDungeon) {
      let sx = 8, sy = 8, found = false;
      outer: for (let r = 0; r <= 7; r++) for (let a = 0; a < 20; a++) {
        const lx = 8 + Math.round(Math.cos(a / 20 * 6.283) * r), ly = 8 + Math.round(Math.sin(a / 20 * 6.283) * r);
        if (lx < 1 || ly < 1 || lx > 14 || ly > 14) continue;
        if (!window.CFG.SOLID.has(tiles[ly * CHUNK + lx])) { sx = lx; sy = ly; found = true; break outer; }
      }
      if (found) {
        pois.push({ id: `stairs_${cx}_${cy}`, type: "dungeon", lx: sx, ly: sy, gx: gx0 + sx, gy: gy0 + sy, dungeonId: `d_${cx}_${cy}` });
        // themed apron: ring the mouth with the delve’s own ground (fungal
        // gets fungus blocks, stone delves get stone...) so the entrance
        // reads at a glance. Deterministic; walkability never changes.
        try { stampDungeonApron(tiles, sx, sy, dungeonThemeFor(cx, cy, 1), gx0, gy0); } catch (eAP) {}
      }
      else {
        let wx = 8, wy = 8, wfound = false;
        outer2: for (let r = 0; r <= 7; r++) for (let a = 0; a < 20; a++) {
          const lx = 8 + Math.round(Math.cos(a / 20 * 6.283) * r), ly = 8 + Math.round(Math.sin(a / 20 * 6.283) * r);
          if (lx < 1 || ly < 1 || lx > 14 || ly > 14) continue;
          const tt = tiles[ly * CHUNK + lx];
          if (tt === window.CFG.T.WATER || tt === window.CFG.T.DEEPWATER) { wx = lx; wy = ly; wfound = true; break outer2; }
        }
        if (wfound) pois.push({ id: `stairs_${cx}_${cy}`, type: "dungeon", lx: wx, ly: wy, gx: gx0 + wx, gy: gy0 + wy, dungeonId: `d_${cx}_${cy}_w`, water: true });
      }
    }
    const nChest = (hash2(cx + 999, cy - 999) * 3) | 0;
    try {
      const used = new Set(pois.map(p => p.lx + "," + p.ly));
      for (let i = 0; i < nChest; i++) {
        let lx = -1, ly = -1;
        for (let k = 0; k < 24; k++) {
          const tx = 1 + ((hash2(cx * 13 + i * 7, cy * 17 + k * 131) * 14) | 0);
          const ty = 1 + ((hash2(cx * 19 + k * 137, cy * 23 + i * 11) * 14) | 0);
          if (window.CFG.SOLID.has(tiles[ty * CHUNK + tx])) continue;
          if (used.has(tx + "," + ty)) continue;
          lx = tx; ly = ty; break;
        }
        if (lx < 0) {
          outer: for (let r = 0; r <= 7; r++) for (let a = 0; a < 20; a++) {
            const tx = 8 + Math.round(Math.cos(a / 20 * 6.283) * r), ty = 8 + Math.round(Math.sin(a / 20 * 6.283) * r);
            if (tx < 1 || ty < 1 || tx > 14 || ty > 14) continue;
            if (window.CFG.SOLID.has(tiles[ty * CHUNK + tx])) continue;
            if (used.has(tx + "," + ty)) continue;
            lx = tx; ly = ty; break outer;
          }
        }
        if (lx < 0) continue;
        used.add(lx + "," + ly);
        pois.push({ id: `ch_${cx}_${cy}_${i}`, type: "chest", lx, ly, gx: gx0 + lx, gy: gy0 + ly, opened: false, loot: null });
      }
    } catch (e) { }
    // v29 mirage castles: same roll as genBaseChunk (v32: ~35% of desert chunks).
    // Worker wilds are settlement-free surf by construction, so the only
    // gate is the desert center.
    try {
      if (biome === "desert") {
        const mp = miragePoiFor(cx, cy, tiles, pois);
        if (mp) pois.push(mp);
      }
    } catch (e) { }
    // Root Hollow on worker wilds: same roll as the main-thread bake.
    try {
      if (biome === "forest" || biome === "dark_forest") {
        if (window.Grove && window.Grove.grovePoiFor) {
          const gp = window.Grove.grovePoiFor(cx, cy, tiles, pois);
          if (gp) pois.push(gp);
        }
      }
    } catch (e) { }
    try {
      for (const hostS of portalHostsWithCapital(cx, cy)) {
        const spot = portalSpotWithCapital(gx0, gy0, tiles, hostS, pois);
        if (spot) pois.push({ id: `portal_${hostS.cx}_${hostS.cy}`, type: "portal", lx: spot.lx, ly: spot.ly, gx: spot.gx, gy: spot.gy });
      }
    } catch (e) { }
    // Great-tree base clearing (worker wilds): same rows as the main-thread
    // bake, after every POI so portals keep clear of the roots.
    try {
      if (window.Grove && window.Grove.clearGroveBase) {
        for (const gp2 of (pois || [])) {
          if (!gp2 || gp2.type !== "greattree") continue;
          try { window.Grove.clearGroveBase(tiles, cx, cy, gp2.lx, gp2.ly); } catch (e2) {}
        }
      }
    } catch (e) { }
    const npcSlots = (biome === "forest" || biome === "dark_forest" || biome === "plains") && hash2(cx + 5, cy + 5) > 0.45 ? 1 : 0;
    return { cx, cy, biome, placeName: null, lore: "", tiles, pois, npcSlots, enriched: false, hasDungeon, settlementType: null, scx: null, scy: null, spawn: false, base: null, dim: "surf", v: window.CFG.SAVE_VERSION, mirageRolled: true, _thread: true, _doorHeal: true, _apronHeal: true };
  }
  // (healing) Stored chunks keep their baked tiles, with one exception:
  // the door-front backfill (see getChunk) carves solid door fronts the
  // same way fresh chunks do. Missing walls are shown as broken exterior
  // fences (Buildings.drawExteriorFor), a pure overlay that never writes tiles.
  async function getChunk(cx, cy, dim) {
    dim = normDim(dim == null ? activeDim : dim);
    const key = chunkKey(cx, cy, dim);
    // v36: the bake salt follows the slot, not whatever hero object happens
    // to be live — apply the noted seed before any hash2 runs below.
    try { applySlotSeed(activeSlot); } catch (e) {}
    if (mem.chunks.has(key)) {
      const _h = mem.chunks.get(key);
      try { mem.chunks.delete(key); mem.chunks.set(key, _h); } catch (e) {}
      // Pre-regen ground must never serve, even from cache: bulk merges and
      // same-session leftovers can park pre-bump chunks in mem after a
      // WORLD_GEN bump, and the door-heal below would re-persist them into
      // the fresh store — old terrain mixed with new (half-buildings,
      // floating doors). Evict + scrub the store copy, fall through to the
      // store/rebake path below.
      if (_h && (((_h.v | 0) || 0) < WORLD_GEN)) {
        try { mem.chunks.delete(key); } catch (eV) {}
        try { const r = chunkStore(storeSlotOf(_h), normDim((_h && _h.dim) || dim)).delete(key); if (r && r.catch) r.catch(() => {}); } catch (eD) {}
      } else if (_h && !_h._doorHeal) {
        try {
          if (backfillDoorFronts(_h.tiles, cx * CHUNK, cy * CHUNK)) {
            try { const _pr = chunkStore(storeSlotOf(_h), _h.dim).set(key, _h); if (_pr && _pr.catch) _pr.catch(() => {}); } catch (e) { }
          }
        } catch (e) { }
        if (!backfillGuardBusy()) { try { _h._doorHeal = true; } catch (e) { } }
      }
      if (!_h || (((_h.v | 0) || 0) >= WORLD_GEN)) return _h;
    }
    const mySlot = activeSlot, myEpoch = epoch;
    let stored = null;
    try { stored = await chunkStore(mySlot, dim).get(key); } catch (e) { stored = null; }
    // Pre-v11 chunks belong to the retired world construction (untyped spawn
    // town, legacy hut grids): never bake them into the new world — drop
    // them and regenerate below. The v11 migration normally wipes these
    // stores first; this is the belt-and-suspenders for any straggler.
    if (stored && ((stored.v | 0) || 0) < WORLD_GEN) stored = null;
    // Worker-baked wilderness inside the origin hearth's reach is stale by
    // construction: the worker mirror cannot know the player's spawn type
    // (a city spawn owns radius 75, far past its ~40/56-tile origin bail),
    // so it paved grass/water where walls and lawns belong. Drop those
    // stored chunks and re-bake them on the main thread.
    if (stored && stored._thread && dim === "surf") {
      try {
        const o = spawnSettlement();
        if (Math.hypot(cx * CHUNK + 8 - o.cx, cy * CHUNK + 8 - o.cy) <= o.radius + 12) stored = null;
      } catch (e) { }
    }
    if (stored && !stored.dim) { try { stored.dim = "surf"; } catch (e) { } }
    // Slot moved on (switch / delete / new game) while we waited: hand back
    // the object without touching the new world's mem, stores, or AI queue.
    if (activeSlot !== mySlot || epoch !== myEpoch) return stored || genBaseChunk(cx, cy);
    let ch = null;
    // Multithreaded worldgen: brand-new wild chunks come from the worker pool
    // (pure fbm tiles built on background threads, pool sized to the
    // machine). Stored v11 chunks always win untouched; settlement/base/
    // origin chunks fall back to genBaseChunk. Workers only bake the surface
    // dimension — hell (and its void) always builds on the main thread.
    if (!stored && dim === "surf") {
      try {
        if (window.Threads && window.Threads.ensure()) {
          let r = null;
          try { r = window.Threads.takeCached(cx, cy, worldSeed >>> 0); } catch (e) { r = null; }
          if (!r) {
            try { r = await window.Threads.genChunkTiles(cx, cy, 1500, worldSeed >>> 0); }
            catch (e) { r = null; }
          }
          // The worker mirror bails to main only within ~40/56 tiles of the
          // origin, but the spawn hearth can be a city (radius 75): chunks
          // in between would arrive as wilderness with no walls/lawns while
          // the exterior overlay still draws houses over them. The origin
          // hearth is main-thread ground — reject worker tiles it owns
          // (center reach + 12 covers every tile of the chunk, half-diagonal
          // ~11.3). Applies to prefetch-cache hits too.
          if (r && !r.needsMain) {
            try {
              const o = spawnSettlement();
              if (Math.hypot(cx * CHUNK + 8 - o.cx, cy * CHUNK + 8 - o.cy) <= o.radius + 12) r = null;
            } catch (e) { }
          }
          if (r && !r.needsMain && r.tiles && r.tiles.length === CHUNK * CHUNK) {
            const prevDim = activeDim; activeDim = "surf";
            try {
              ch = completeWorkerChunk(cx, cy, r.tiles, r.biome || biomeAt(cx * CHUNK + 8, cy * CHUNK + 8), !!r.hasDungeon);
            } finally { activeDim = prevDim; }
          }
        }
      } catch (e) { ch = null; }
    }
    if (!ch) {
      if (stored) ch = stored;
      else {
        // Synchronous generation reads the module dimension — set it for
        // this bake only (race-free: no await inside), then restore.
        const prevDim = activeDim; activeDim = dim;
        try { ch = genBaseChunk(cx, cy); }
        finally { activeDim = prevDim; }
      }
    }
    // Stored chunks are used as-is: no re-bake, no footprint heal — except
    // the door-front backfill (one-way: solid fronts become walkable rubble
    // or path; players can't build walls, so it never destroys their work).
    // Heals legacy chunks baked before the door guarantee (a wall sealed
    // right in front of a door), plus any front a fresh bake missed
    // (worker-baked wild neighbours carry no door repair, so a boundary
    // door front landing in them stays solid until this runs). The heal flag
    // is only set when no settlement build is in progress: a concurrent bake
    // can leave the building view partial (re-entrancy guard), and flagging
    // that as done would lock the miss in — leaving it unset retries on the
    // next load instead.
    function backfillGuardBusy() {
      try {
        const bip = window.Buildings && window.Buildings._buildingInProgress;
        return !!(bip && bip.size);
      } catch (e) { return false; }
    }
    let healed = false;
    // Tower-overlap heal (one-way, once per chunk): stored chunks baked
    // before buildings/POIs/door-carves learned the tower exclusion can hold
    // tower stone cutting through walls, furniture, portals or chests inside
    // the disc. Near-tower chunks re-bake deterministically and carry over
    // lived-in POI state + enrichment, converging old ground to fresh ground
    // exactly. Chunks far from every tower skip below untouched.
    if (stored && !stored._towerHeal && chunkNearTowerOverlap(cx, cy)) {
      try {
        const prevDimH = activeDim; activeDim = dim;
        let fresh = null;
        try { fresh = genBaseChunk(cx, cy); } finally { activeDim = prevDimH; }
        if (fresh && fresh.tiles && ch && fresh.tiles.length === ch.tiles.length) {
          try {
            const oldById = new Map();
            for (const p of (ch.pois || [])) if (p && p.id) oldById.set(p.id, p);
            for (const p of (fresh.pois || [])) {
              if (!p || !p.id) continue;
              const o = oldById.get(p.id);
              if (!o) continue;
              for (const k of ["opened", "taken", "used", "loot", "text"]) {
                try { if (o[k] !== undefined) p[k] = o[k]; } catch (eK) {}
              }
            }
            if (ch.enriched) fresh.enriched = true;
            if (ch.placeName) fresh.placeName = ch.placeName;
            if (ch.lore) fresh.lore = ch.lore;
          } catch (eC) {}
          try { fresh._slot = mySlot; } catch (eS) {}
          try { if (!fresh.dim) fresh.dim = dim; } catch (eD) {}
          ch = fresh;
          healed = true;
        }
        try { ch._towerHeal = true; } catch (eF) {}
      } catch (eH) {}
    }
    // Fresh bakes already carry their doors/aprons/mirage/groves inline
    // (genBaseChunk + completeWorkerChunk stamp them during the bake and set
    // the flags above), so the heals below only run for STORED chunks — a
    // fresh settlement chunk used to pay a second full buildingsInView scan
    // plus mirage/grove/apron re-rolls right after baking them.
    if (stored && ch && !ch._doorHeal) {
      try { healed = !!backfillDoorFronts(ch.tiles, cx * CHUNK, cy * CHUNK); } catch (e) { healed = false; }
      if (!backfillGuardBusy()) { try { ch._doorHeal = true; } catch (e) { } }
    }
    // v29 mirage backfill: chunks stored before the castle roll (worker wilds
    // baked without it) get a deterministic chance on load — the same
    // miragePoiFor roll + spiral as fresh bakes, so backfilled ground matches
    // new ground exactly. Deliberately NOT once-gated: the roll is
    // deterministic per chunk, so re-runs are idempotent (roll-misses stay
    // misses; only never-rolled hits place). Resolved castles (taken) and
    // in-progress shimmers (untaken POI present) are left alone.
    try {
      if (stored && ch && dim === "surf" && Array.isArray(ch.pois) && !ch.pois.some(p => p && p.type === "mirage")) {
        ch.mirageRolled = true;
        // live biomeAt (not the baked label — old worker bakes carry the
        // pre-v29 biome mirror) decides desert ground.
        let isDesert = ch.biome === "desert";
        try { isDesert = biomeAt(ch.cx * CHUNK + 8, ch.cy * CHUNK + 8) === "desert"; } catch (e2) {}
        if (isDesert) {
          const mp = miragePoiFor(ch.cx, ch.cy, ch.tiles, ch.pois);
          if (mp && !inHellTowerDisc(mp.gx, mp.gy, 0)) { ch.pois.push(mp); healed = true; }
        }
      }
    } catch (e) { }
    // Root Hollow backfill: chunks stored before the great-tree roll get the
    // same deterministic grovePoiFor roll + spiral as fresh bakes. Deliberately
    // NOT once-gated (roll-misses stay misses; only never-rolled hits place).
    // Resolved great-trees (taken) and standing ones are left alone.
    try {
      if (stored && ch && dim === "surf" && Array.isArray(ch.pois) && !ch.pois.some(p => p && p.type === "greattree")) {
        let isForest = ch.biome === "forest" || ch.biome === "dark_forest";
        try { const _b = biomeAt(ch.cx * CHUNK + 8, ch.cy * CHUNK + 8); isForest = _b === "forest" || _b === "dark_forest"; } catch (e2) {}
        if (isForest && window.Grove && window.Grove.grovePoiFor) {
          const gp = window.Grove.grovePoiFor(ch.cx, ch.cy, ch.tiles, ch.pois);
          if (gp && !inHellTowerDisc(gp.gx, gp.gy, 0)) { ch.pois.push(gp); healed = true; }
        }
      }
    } catch (e) { }
    // Great-tree base heal: stored chunks baked before the base clearing (or
    // fresh chunks whose POI predates it) can hold solids crowding the root
    // mound / doorway. Re-run the same clearing fresh bakes get — only
    // natural solids in the base rows go (trunk + northern rows stay,
    // walls/lamps/tower stone never touched).
    try {
      if (ch && dim === "surf" && Array.isArray(ch.pois) && ch.tiles && ch.tiles.length === CHUNK * CHUNK && window.Grove && window.Grove.clearGroveBase) {
        for (const p of ch.pois) {
          if (!p || p.type !== "greattree" || p.taken) continue;
          const lx = (p.lx != null ? p.lx : (p.gx - ch.cx * CHUNK)) | 0;
          const ly = (p.ly != null ? p.ly : (p.gy - ch.cy * CHUNK)) | 0;
          try { if (window.Grove.clearGroveBase(ch.tiles, ch.cx, ch.cy, lx, ly)) healed = true; } catch (e2) {}
        }
      }
    } catch (e) { }
    // Dungeon-apron backfill: chunks stored before the themed-apron stamp
    // get the same deterministic ring as fresh bakes (safe: only natural
    // ground and wild trees are touched — water, walls, town, doors,
    // torches, stairs and player builds are never overwritten). Once-gated
    // via _apronHeal; whirlpool / mirage / grove / god mouths keep no apron.
    try {
      if (ch && Array.isArray(ch.pois) && !ch._apronHeal && ch.tiles && ch.tiles.length === CHUNK * CHUNK) {
        const dpois = ch.pois.filter(p => p && p.type === "dungeon" && !p.water && !p.hellGod);
        if (dpois.length) {
          const prevDimA = activeDim; activeDim = normDim(ch.dim != null ? ch.dim : dim);
          try {
            for (const dp of dpois) {
              try {
                const lx = (dp.lx != null ? dp.lx : (dp.gx - ch.cx * CHUNK)) | 0;
                const ly = (dp.ly != null ? dp.ly : (dp.gy - ch.cy * CHUNK)) | 0;
                const bid = String(dp.dungeonId || "");
                if (/_w(_L\d+)?$/.test(bid) || /_M(_L\d+)?$/.test(bid) || /_G(_L\d+)?$/.test(bid) || /_god(_L\d+)?$/.test(bid)) continue;
                if (stampDungeonApron(ch.tiles, lx, ly, dungeonThemeFor(ch.cx, ch.cy, 1), ch.cx * CHUNK, ch.cy * CHUNK)) healed = true;
              } catch (eDP) {}
            }
          } finally { activeDim = prevDimA; }
        }
        try { ch._apronHeal = true; } catch (eF) {}
      }
    } catch (e) { }
    // Stored chunks are used as-is: no re-bake, no footprint heal.
    try { ch._slot = mySlot; } catch (e) { }
    try { if (!ch.dim) ch.dim = dim; } catch (e) { }
    memSet(mem.chunks, key, ch, MEM_MAX.chunks);
    try { noteHearthChunk(ch, dim); } catch (eH) { }
    // queue AI enrichment (once per session)
    if (!ch.enriched && !mem.enrichedQueued.has(key)) {
      memQueueAdd(key);
      setTimeout(() => {
        if (activeSlot !== mySlot || epoch !== myEpoch) return;
        try { window.AIDirector && window.AIDirector.enrichChunk(cx, cy, mySlot, myEpoch, dim); } catch (e) { }
      }, 400);
    }
    // persist brand-new chunks lazily (plus stored chunks the backfill healed)
    // — fire-and-forget: the IndexedDB write no longer blocks the streaming
    // critical path (at 50+ tiles/s awaiting every write stalls feet behind
    // storage). Reads still await; a failed write retries next load.
    if (!stored || healed) { try { const _pw = chunkStore(mySlot, ch.dim).set(key, ch); if (_pw && _pw.catch) _pw.catch(() => {}); } catch (e) { } }
    return ch;
  }
  // Slot-routed save: cached objects carry their home slot in `_slot`, so a
  // stale flow can never write into the newly active slot's store or mem.
  function storeSlotOf(obj) {
    try { const s = obj && obj._slot; if (/^[1-5]$/.test(String(s))) return String(s); } catch (e) { }
    return activeSlot;
  }
  async function saveChunk(ch, slot) {
    if (slot == null) slot = storeSlotOf(ch);
    else { slot = String(slot); try { ch._slot = slot; } catch (e) { } }
    // v18: dim rides on the chunk (h_/c_ keys + _hell folders). A chunk that
    // predates the stamp saves into the active dim — surf by default.
    let cdim = "surf";
    try { cdim = normDim(ch.dim != null ? ch.dim : activeDim); } catch (e) { cdim = "surf"; }
    try { if (!ch.dim) ch.dim = cdim; } catch (e) { }
    if (slot === activeSlot) { memSet(mem.chunks, chunkKey(ch.cx, ch.cy, cdim), ch, MEM_MAX.chunks); try { noteHearthChunk(ch, cdim); } catch (eH) { } }
    try { await chunkStore(slot, cdim).set(chunkKey(ch.cx, ch.cy, cdim), ch); } catch (e) { }
  }
  function tileAt(ch, lx, ly) {
    if (lx < 0 || ly < 0 || lx >= CHUNK || ly >= CHUNK) return -1;
    return ch.tiles[ly * CHUNK + lx];
  }
  function isSolidTile(t) { return window.CFG.SOLID.has(t); }

  // ---- dungeons ----
  // Each delve has numbered levels: level 1 keeps the legacy key `d_cx_cy`
  // (old saves keep working); deeper levels live under `d_cx_cy_L2`, etc.
  // New delves carve bounded 104–136-tile interiors (deeper floors run bigger)
  // in one of five rotating layouts (crypt rooms / cavern / maze / great halls
  // / sunken lake) with a per-delve theme that shifts every floor down, so no
  // two floors feel the same. Layouts are rule-driven: a district graph of
  // rooms (rect + L-shaped unions, plus attached annex blobs so halls read
  // grown, not drawn) linked as a minimum-spanning tree over room centers —
  // short local links that branch on their own — plus braided loops, long
  // shortcuts, and rock-veins: wandering dead-end passages bored into the
  // solid between rooms, ending in pocket caves (some hiding a cache).
  // S-curved connectors with width variation and per-floor rule rolls (twist
  // / branchiness), so repeat delves never read as the same map.
  const DUNGEON_THEMES = ["crypt", "cavern", "fungal", "ember", "flooded", "shadow"];
  // Mid delves (5+) add glacier ice plus four new grounds (library, briar,
  // hive, wreck); deep delves (8+) unlock six more (mirror, storm, tomb,
  // clockwork, flesh, grove) alongside inferno + abyss.
  // Shallow floors keep the classic rotation so early delves feel familiar.
  const DUNGEON_MID_THEMES = ["glacier", "library", "briar", "hive", "wreck", "leviathan", "leviathan"]; // v32: leviathan doubled
  const DUNGEON_DEEP_THEMES = ["glacier", "inferno", "abyss", "mirror", "storm", "tomb", "clockwork", "flesh", "grove", "leviathan", "leviathan"]; // v32: leviathan doubled
  // v325 themed delve bases: [wall, floor] per theme. Walls are all SOLID
  // (DWALL/STONEWALL/HOUSEWALL/CRYSTAL/BLOOD/SANDSTONE), floors all walkable — so
  // collision never changes, only the look. Every pair is unique except the
  // two fire grounds (ember shallow vs inferno hell-deep share ash, differ in
  // stone + set pieces). Mirage = the luxurious sand palace.
  function themeBaseFor(theme) {
    try {
      const T = window.CFG.T;
      switch (String(theme || "")) {
        case "cavern": return { w: T.STONEWALL, f: T.RUBBLE };
        case "fungal": return { w: T.DWALL, f: T.MOSS };
        case "ember": return { w: T.DWALL, f: T.ASH };
        case "flooded": return { w: T.DWALL, f: T.PLANKS };
        case "shadow": return { w: T.DWALL, f: T.TOWNSTONE };
        case "glacier": return { w: T.STONEWALL, f: T.ICE };
        case "inferno": return { w: T.STONEWALL, f: T.ASH };
        case "abyss": return { w: T.CRYSTAL, f: T.BONE };
        case "library": return { w: T.STONEWALL, f: T.PLANKS };
        case "briar": return { w: T.DWALL, f: 1 };
        case "hive": return { w: T.HOUSEWALL, f: T.WAX };
        case "wreck": return { w: T.HOUSEWALL, f: T.PLANKS };
        case "mirror": return { w: T.CRYSTAL, f: T.ICE };
        case "storm": return { w: T.STONEWALL, f: T.TOWNSTONE };
        case "tomb": return { w: T.STONEWALL, f: T.SAND };
        case "clockwork": return { w: T.STONEWALL, f: T.DFLOOR };
        case "flesh": return { w: T.BLOOD, f: T.FLESH };
        case "grove": return { w: T.STONEWALL, f: T.MOSS };
        case "leviathan": return { w: T.DWALL, f: T.SAND };
        case "mirage": return { w: T.SANDSTONE, f: T.SAND };
        case "roothollow": return { w: T.DWALL, f: T.ROOT };
        default: return { w: T.DWALL, f: T.DFLOOR };
      }
    } catch (e) { try { return { w: window.CFG.T.DWALL, f: window.CFG.T.DFLOOR }; } catch (e2) { return { w: 14, f: 13 }; } }
  }
  function dungeonThemeFor(cx, cy, level) {
    level = Math.max(1, level | 0 || 1);
    const b = hash2(cx * 5 + 1, cy * 9 + 2);
    // v18 dimension split: the hell pool rolls in the hell dimension only
    // (on hell ground). The surface disc is ocean — never a hell delve.
    try {
      if (getDim() === "hell" && isHellBaseGround(cx * 16 + 8, cy * 16 + 8)) {
        const pool = ["inferno", "abyss", "flesh", "inferno", "abyss"];
        return pool[((b * pool.length * 7 + level * 2) | 0) % pool.length];
      }
    } catch (e) {}
    if (level >= 8) {
      const pool = DUNGEON_THEMES.concat(DUNGEON_DEEP_THEMES);
      return pool[((b * pool.length * 7 + level * 3) | 0) % pool.length];
    }
    if (level >= 5) {
      const pool = DUNGEON_THEMES.concat(DUNGEON_MID_THEMES);
      return pool[((b * pool.length * 7 + level) | 0) % pool.length];
    }
    return DUNGEON_THEMES[(((b * DUNGEON_THEMES.length) | 0) + (level - 1)) % DUNGEON_THEMES.length];
  }
  // Themed apron around an overworld dungeon mouth: the 8 neighbours become
  // the delve’s own ground (fungal gets fungus blocks, stone delves get
  // stone...), plus a sparse themed fleck/tree ring at distance 2 — so the
  // entrance reads at a glance. Deterministic per chunk; walkability never
  // changes (floors stay walkable, tree reskins stay solid, and water, town,
  // walls, doors, torches and stairs are never touched).
  function dungeonApronFor(theme) {
    try {
      const T = window.CFG.T;
      switch (String(theme || "")) {
        case "crypt": return { f: T.TOWNSTONE, m: T.RUBBLE, tree: 0 };
        case "cavern": return { f: T.RUBBLE, m: T.TOWNSTONE, tree: 0 };
        case "fungal": return { f: T.MOSS, m: T.TALLGRASS, tree: T.SHROOM };
        case "ember": return { f: T.ASH, m: T.RUBBLE, tree: T.CINDERBARK };
        case "flooded": return { f: T.SAND, m: T.PLANKS, tree: T.WILLOW };
        case "shadow": return { f: T.TOWNSTONE, m: T.DFLOOR, tree: T.GLOOMCAP };
        case "glacier": return { f: T.ICE, m: T.TOWNSTONE, tree: T.FROSTPINE };
        case "inferno": return { f: T.ASH, m: T.RUBBLE, tree: T.CINDERBARK };
        case "abyss": return { f: T.BONE, m: T.TOWNSTONE, tree: T.BONECAGE };
        case "library": return { f: T.PLANKS, m: T.TOWNSTONE, tree: 0 };
        case "briar": return { f: T.TALLGRASS, m: T.FLOWER, tree: T.BLOODTHORN };
        case "hive": return { f: T.WAX, m: T.SAND, tree: 0 };
        case "wreck": return { f: T.PLANKS, m: T.SAND, tree: T.PALM };
        case "mirror": return { f: T.ICE, m: T.TOWNSTONE, tree: T.CRYSTAL };
        case "storm": return { f: T.TOWNSTONE, m: T.DFLOOR, tree: 0 };
        case "tomb": return { f: T.SAND, m: T.RUBBLE, tree: T.PALM };
        case "clockwork": return { f: T.DFLOOR, m: T.TOWNSTONE, tree: 0 };
        case "flesh": return { f: T.FLESH, m: T.BONE, tree: T.BLOODTHORN };
        case "grove": return { f: T.MOSS, m: T.FLOWER, tree: T.SHROOM };
        default: return null;
      }
    } catch (e) { return null; }
  }
  function stampDungeonApron(tiles, sx, sy, theme, gx0, gy0) {
    try {
      const T = window.CFG.T;
      const ap = dungeonApronFor(theme);
      if (!ap) return false;
      const FLOOR_OK = new Set([T.GRASS, T.TALLGRASS, T.FLOWER, T.SAND, T.DFLOOR, T.PLANKS, T.RUBBLE, T.ICE, T.ASH, T.MOSS, T.BONE, T.WAX, T.FLESH, T.ROOT]);
      let treeSet = null;
      try { treeSet = window.CFG.TREE_TILES; } catch (e) { treeSet = null; }
      const isTree = (x) => { try { return (treeSet && treeSet.has(x)) || x === T.PINE; } catch (e2) { return false; } };
      let changed = false;
      const set = (lx, ly, v) => {
        if (lx < 0 || ly < 0 || lx >= CHUNK || ly >= CHUNK) return;
        const i = ly * CHUNK + lx;
        if (tiles[i] !== v) { tiles[i] = v; changed = true; }
      };
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        if (!dx && !dy) continue;
        const lx = sx + dx, ly = sy + dy;
        if (lx < 0 || ly < 0 || lx >= CHUNK || ly >= CHUNK) continue;
        try { if (inHellTowerDisc(gx0 + lx, gy0 + ly, 0)) continue; } catch (eH) {}
        const cur = tiles[ly * CHUNK + lx];
        if (cur == null || cur < 0) continue;
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        const h = hash2(gx0 + lx * 3 + dx * 7, gy0 + ly * 5 + dy * 11);
        if (ring <= 1) {
          if (FLOOR_OK.has(cur)) set(lx, ly, h < 0.68 ? ap.f : (ap.m != null ? ap.m : ap.f));
          else if (isTree(cur)) set(lx, ly, ap.tree ? ap.tree : ap.f);
        } else {
          if (ap.tree && isTree(cur)) { if (h < 0.8) set(lx, ly, ap.tree); }
          else if (FLOOR_OK.has(cur) && ap.m != null && h < 0.28) set(lx, ly, ap.m);
        }
      }
      return changed;
    } catch (e) { return false; }
  }
  const DUNGEON_NAMES = {
    crypt: ["Sunken Crypt", "The dead were buried here and never quite settled."],
    cavern: ["Howling Caves", "Wind moves through the tunnels like something breathing."],
    fungal: ["Fungal Dark", "Spores drift in the still air. Do not lick the walls."],
    ember: ["Ember Depths", "The stone is warm underfoot. Something burns below."],
    flooded: ["Sunken Halls", "Water took these halls long ago and never gave them back."],
    shadow: ["Shadow Crypt", "Torchlight gutters here, as if the dark were drinking it."],
    glacier: ["Frozen Hollow", "Ice crept down from above and never melted. Watch your footing."],
    inferno: ["Inferno Halls", "Lakes of fire. Cross by the black stone — quickly."],
    abyss: ["Abyssal Void", "Crystals grow in the lightless deep. They are listening."],
    library: ["Sunken Library", "Drowned shelves of drowned scholars. Mind the dust — and the teeth."],
    briar: ["Briar Grotto", "Roots broke through and never left. The thorns remember every footstep."],
    hive: ["Wax Hive", "Something huge built honeycomb down here. It still hums."],
    wreck: ["Drowned Hulk", "A ship that sank through solid stone. Her decks rot below."],
    mirror: ["Mirror Halls", "Crystals that show you arriving before you arrive."],
    storm: ["Storm Spire", "Lanterns burn blue where the sky leaks in."],
    tomb: ["Sunscorched Tomb", "Desert kings buried with their gold, their bones, and their guards."],
    clockwork: ["Clockwork Vault", "Brass corridors that tick. Something still winds them."],
    flesh: ["Flesh Warren", "The walls bleed. Walk softly; it bruises."],
    grove: ["Deepcap Grove", "Towering mushrooms roof the dark like a forest turned inside out."],
    leviathan: ["Leviathan Deep", "Black water fills the drowned halls. Something vast circles below — and it is hungry."],
    mirage: ["Mirage Castle", "A castle that should not be here. Silk air, veiled light — and somewhere, dancing feet."],
    roothollow: ["Root Hollow", "A green dark under the roots. Something small and old keeps the village fires lit."],
  };
  // Root Hollow: peaceful open grotto, NOT a dungeon. A large natural
  // underground hollow under the world-tree — mossy open ground with ponds,
  // wild trees/flowers/crystals and winding dirt ways, holding the wose +
  // kinnatma spirit village (treehouse huts + elder hall, stream + bridges),
  // ringed by a living world-tree foliage wall. No rooms/corridors/maze, no
  // chests, no torches, no boss, no portal, no mobs — a quiet place to live,
  // entered and left by the roots. Mode 9 marks the natural layout (old
  // cavern bakes rebake into this on load).
  function genGroveHollow(id, cx, cy, level, W, H, DW, DF, rng) {
    try {
      const T = window.CFG.T;
      const tiles = new Array(W * H).fill(DF);
      for (let x = 0; x < W; x++) { tiles[x] = DW; tiles[(H - 1) * W + x] = DW; }
      for (let y = 0; y < H; y++) { tiles[y * W] = DW; tiles[y * W + W - 1] = DW; }
      const inB = (x, y) => x >= 1 && y >= 1 && x < W - 1 && y < H - 1;
      const at = (x, y) => (inB(x, y) ? tiles[y * W + x] : DW);
      const set = (x, y, t) => { if (inB(x, y)) tiles[y * W + x] = t; };
      // open floor: the village stamp (shapeFloor) owns the interior —
      // no rock ribs or stone masses, just open ground the grove plants.
      const ex = (W >> 1), ey = H - 8;
      // one big open room: mob/adventurer placement (both disabled in the
      // Hollow) still sees valid bounds, and the village stamp anchors middle.
      const rooms = [{ rx: 2, ry: 2, rw: W - 4, rh: H - 4 }];
      const entryPos = { x: ex, y: ey };
      const bossPos = { x: ex, y: ey };
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
        if (at(ex + ox, ey + oy) === DW) set(ex + ox, ey + oy, DF);
      }
      tiles[ey * W + ex] = T.STAIRS;
      const _rn = DUNGEON_NAMES["roothollow"] || ["Root Hollow", ""];
      let _gShape = null;
      try {
        if (window.Grove && window.Grove.shapeFloor) {
          const _gd = { w: W, h: H, tiles, rooms, chambers: rooms, entryPos, bossPos, portalPos: null, chests: [], floorT: DF, cx, cy, theme: "roothollow", baseId: String(id).replace(/_L\d+$/, "") };
          _gShape = window.Grove.shapeFloor(_gd);
        }
      } catch (eG) { _gShape = null; }
      return { id, baseId: String(id).replace(/_L\d+$/, ""), cx, cy, level, name: _rn[0], lore: _rn[1], theme: "roothollow", mode: 9, w: W, h: H, tiles, rooms, entryPos, bossPos, portalPos: null, bossId: `${id}_boss`, chests: [], furn: (_gShape && _gShape.furn ? _gShape.furn : []), grove: (_gShape && _gShape.grove ? _gShape.grove : undefined), portalMimic: null, portalMimicRevealed: false, enriched: false, wallT: (T.FOLIAGE != null ? T.FOLIAGE : DW), floorT: DF, tbv: 1, v: window.CFG.SAVE_VERSION };
    } catch (e) { return null; }
  }
  function genDungeonInterior(id, cx, cy, level = 1) {
    level = Math.max(1, level | 0 || 1);
    const T = window.CFG.T;
    const isMirage = /_M(_L\d+)?$/.test(String(id || ""));
    if (isMirage) level = 1; // the castle has a single floor — no deeper way
    // Root Hollow (`_G`): the spirit grove under a great world-tree — a
    // single 112x112 open natural hollow (theme "roothollow", mode 9), not
    // a dungeon: village stamped in post-pass, no way down, no boss, no
    // bottom portal, no mobs.
    const isGrove = /_G(_L\d+)?$/.test(String(id || ""));
    if (isGrove) level = 1;
    const rng = (() => { let s = (hash2(cx * 31 + level * 101, cy * 57 + level * 37) * 1e9) | 0; return () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)) >>> 0; return (s >>> 0) / 4294967296; }; })();
    const isGodDelve = /_god(_L\d+)?$/.test(id);
    const sizePick = hash2(cx * 7 + level * 13, cy * 11 + level * 29);
    // Rule-based delve sizing: much bigger than the old 52-60. Base footprint
    // 104-128 by seed, +2 per floor down (deeper = bigger), capped at 136.
    // The god-delve stays a fixed 132. areaK scales decor/torch/chest density.
    // v29: the Mirage Castle is a fixed 132x132 great-halls floor.
    const _baseS = sizePick < 0.33 ? 104 : sizePick < 0.66 ? 116 : 128;
    const _lvlBonus = Math.min(16, (Math.max(1, level | 0 || 1) - 1) * 2);
    const S = isMirage ? 132 : isGrove ? 112 : (isGodDelve ? 132 : Math.min(136, _baseS + _lvlBonus));
    const W = S, H = S;
    const areaK = (W * H) / 3136;
    // drowned delves (`_w` ids, whirlpool mouths out at sea) are always the
    // leviathan deep, every level down — the sea only opens one way.
    // v19 god-delve (`_god` ids, the castle-heart portal): one special
    // dungeon per world — inferno/abyss/flesh rotate per level, always 132x132.
    const theme = isMirage ? "mirage" : isGrove ? "roothollow" : (/_w(_L\d+)?$/.test(id) ? "leviathan" : (isGodDelve ? ["inferno", "abyss", "flesh"][(Math.max(1, level | 0 || 1) - 1) % 3] : dungeonThemeFor(cx, cy, level)));
    // v325 themed bases: every delve wears its own walls + floors, so crypts
    // read nothing like tombs, libraries nothing like hives. (v17 started
    // this for the three hell grounds; now the whole roster gets a base.)
    // Floors stay walkable (never SOLID), walls stay SOLID — see CFG.SOLID.
    // Mirage is the luxurious sand palace: banded sandstone walls, sand floors.
    const _tb = themeBaseFor(theme);
    const DW = _tb.w, DF = _tb.f;
    const tiles = new Array(W * H).fill(DW);
    // Root Hollow skips every dungeon layout below: the peaceful open
    // hollow bakes its own way (no rooms, corridors, chests or torches).
    if (isGrove) {
      try {
        const _g = genGroveHollow(id, cx, cy, level, W, H, DW, DF, rng);
        if (_g) return _g;
      } catch (eG) {}
    }
    // 0 crypt, 1 cavern, 2 maze, 3 halls, 4 sunken lake (water/lava/blood crossings)
    const LAKE_THEMES = { flooded: 1, ember: 1, inferno: 1, glacier: 1, wreck: 1, flesh: 1 };
    let mode = (hash2(cx * 13 + 3, cy * 17 + level * 7) * 4) | 0;
    if (isMirage) mode = 3; // the castle reads as great halls, always
    else if (isGrove) mode = 9; // the Hollow is open natural ground, never a dungeon layout
    else if (theme === "leviathan") mode = 4; // the drowned deep is always a sunken lake
    else if (LAKE_THEMES[theme] && hash2(cx * 29 + level * 3, cy * 31 + 7) < (theme === "wreck" ? 0.55 : 0.45)) mode = 4;
    // theme-native layouts: libraries and storm spires read as great halls,
    // clockwork as maze, groves/hives/briar as caverns, tombs/mirror/flesh as crypts
    const FORCE_MODE = { library: 3, clockwork: 2, storm: 3, tomb: 0, grove: 1, hive: 1, briar: 1, mirror: 0, flesh: 0 };
    if (!isMirage && !isGrove && mode !== 4 && FORCE_MODE[theme] != null && hash2(cx * 41 + level * 5, cy * 43 + 11) < 0.75) mode = FORCE_MODE[theme];
    const inB = (x, y) => x >= 1 && y >= 1 && x < W - 1 && y < H - 1;
    const at = (x, y) => (inB(x, y) ? tiles[y * W + x] : DW);
    const set = (x, y, t) => { if (inB(x, y)) tiles[y * W + x] = t; };
    const chambers = [];
    function carveRect(rx, ry, rw, rh) {
      rx = Math.max(1, rx); ry = Math.max(1, ry);
      rw = Math.min(rw, W - 2 - rx); rh = Math.min(rh, H - 2 - ry);
      if (rw < 2 || rh < 2) return null;
      for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) tiles[y * W + x] = DF;
      const ch = { rx, ry, rw, rh };
      chambers.push(ch);
      return ch;
    }
    function carveH(x1, x2, y, w = 1) {
      const [a, b] = x1 <= x2 ? [x1, x2] : [x2, x1];
      for (let x = a; x <= b; x++) for (let k = 0; k < w; k++) set(x, y + k, DF);
    }
    function carveV(y1, y2, x, w = 1) {
      const [a, b] = y1 <= y2 ? [y1, y2] : [y1, y2];
      for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) for (let k = 0; k < w; k++) set(x + k, y, DF);
      void a; void b;
    }
    function carveL(ax, ay, bx, by, w = 1) {
      if (rng() < 0.5) { carveH(ax, bx, ay, w); carveV(ay, by, bx, w); }
      else { carveV(ay, by, ax, w); carveH(ax, bx, by, w); }
    }
    // Winding connector: drunkard's walk biased at the target, finished with
    // a straight L so the link always lands. Gives caverns (and twisted
    // floors elsewhere) their meander instead of clean Ls everywhere.
    function carveWinding(ax, ay, bx, by, w = 1) {
      let x = Math.max(1, Math.min(W - 2, Math.round(ax))), y = Math.max(1, Math.min(H - 2, Math.round(ay)));
      const tx = Math.max(1, Math.min(W - 2, Math.round(bx))), ty = Math.max(1, Math.min(H - 2, Math.round(by)));
      let guard = 0;
      const maxSteps = Math.abs(tx - x) + Math.abs(ty - y) + 60;
      while ((x !== tx || y !== ty) && guard++ < 500) {
        const dx = Math.sign(tx - x), dy = Math.sign(ty - y);
        let mx = 0, my = 0;
        const r = rng();
        if (dx !== 0 && dy !== 0) {
          if (r < 0.42) mx = dx;
          else if (r < 0.84) my = dy;
          else if (r < 0.92) { mx = rng() < 0.5 ? -1 : 1; }
          else { my = rng() < 0.5 ? -1 : 1; }
        } else if (dx !== 0) { mx = dx; if (rng() < 0.28) my = rng() < 0.5 ? -1 : 1; }
        else if (dy !== 0) { my = dy; if (rng() < 0.28) mx = rng() < 0.5 ? -1 : 1; }
        else break;
        x = Math.max(1, Math.min(W - 2, x + mx)); y = Math.max(1, Math.min(H - 2, y + my));
        for (let k = 0; k < w; k++) { set(x + k, y, DF); set(x, y + k, DF); }
        if (rng() < 0.06) { for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (rng() < 0.45) set(x + ox, y + oy, DF); }
        else if (rng() < 0.035) { for (let oy = 0; oy <= 1; oy++) for (let ox = 0; ox <= 1; ox++) set(x + ox, y + oy, DF); }
        if (guard > maxSteps && rng() < 0.25) break;
      }
      carveZ(x, y, tx, ty, w);
    }
    // L-shaped union room: two overlapping rects, both tracked so mob/chest
    // placement sees real walkable bounds. Breaks the "every room is a box" read.
    function carveLShape(rx, ry, rw, rh) {
      const first = carveRect(rx, ry, rw, rh);
      if (!first) return null;
      const w2 = Math.max(3, (rw * (0.5 + rng() * 0.4)) | 0), h2 = Math.max(3, (rh * (0.5 + rng() * 0.4)) | 0);
      const side = (rng() * 4) | 0;
      let nx = rx, ny = ry;
      if (side === 0) { nx = rx + ((rng() * Math.max(1, rw - 2)) | 0) - 1; ny = ry - h2 + 2; }
      else if (side === 1) { nx = rx + ((rng() * Math.max(1, rw - 2)) | 0) - 1; ny = ry + rh - 2; }
      else if (side === 2) { nx = rx - w2 + 2; ny = ry + ((rng() * Math.max(1, rh - 2)) | 0) - 1; }
      else { nx = rx + rw - 2; ny = ry + ((rng() * Math.max(1, rh - 2)) | 0) - 1; }
      carveRect(nx, ny, w2, h2);
      return first;
    }
    const center = (ch) => ({ x: ch.rx + (ch.rw >> 1), y: ch.ry + (ch.rh >> 1) });
    // Natural connector: an S-curve through 1-2 offset waypoints, carved as
    // winding segments with width variation (pinches + a rest nook at the
    // bend). Reads as a worn path, never a ruled L.
    function carveCurve(ax, ay, bx, by, w = 1) {
      ax = Math.max(1, Math.min(W - 2, Math.round(ax))); ay = Math.max(1, Math.min(H - 2, Math.round(ay)));
      bx = Math.max(1, Math.min(W - 2, Math.round(bx))); by = Math.max(1, Math.min(H - 2, Math.round(by)));
      const dx = bx - ax, dy = by - ay;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) { carveL(ax, ay, bx, by, w); return; }
      // perpendicular bow, scaled to the run: short hops stay tight, long
      // crossings genuinely wander.
      const nx = -dy / (dist || 1), ny = dx / (dist || 1);
      const bow = (0.15 + rng() * 0.25) * dist * (rng() < 0.5 ? -1 : 1);
      const mx = Math.max(2, Math.min(W - 3, Math.round((ax + bx) / 2 + nx * bow)));
      const my = Math.max(2, Math.min(H - 3, Math.round((ay + by) / 2 + ny * bow)));
      if (dist > Math.min(W, H) * 0.35 && rng() < 0.6) {
        const bow2 = (0.1 + rng() * 0.2) * dist * (rng() < 0.5 ? -1 : 1);
        const qx = Math.max(2, Math.min(W - 3, Math.round((ax + mx) / 2 - nx * bow2 * 0.5)));
        const qy = Math.max(2, Math.min(H - 3, Math.round((ay + my) / 2 - ny * bow2 * 0.5)));
        carveWinding(ax, ay, qx, qy, w);
        carveWinding(qx, qy, mx, my, rng() < 0.3 ? Math.max(1, w - 1) : w);
        carveWinding(mx, my, bx, by, w);
      } else {
        carveWinding(ax, ay, mx, my, w);
        carveWinding(mx, my, bx, by, rng() < 0.3 ? Math.max(1, w - 1) : w);
      }
      // rest nook: a small widening near the bend so long paths breathe.
      if (rng() < 0.5) {
        const r = w > 1 ? 2 : 1;
        for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
          if (ox * ox + oy * oy > r * r + r) continue;
          set(mx + ox, my + oy, DF);
        }
      }
    }
    // Two-elbow orthogonal route through a jittered midpoint: stays masonry
    // (crypt/halls like their right angles) but never one clean axis line.
    // Elbows get rounded knuckles so even the corners read worn.
    // jogged-leg helper: an axis run broken into two halves with a 1-2 tile
    // sideways step, so no leg ever runs the full distance ruled.
    function carveJogH(x1, x2, y, w = 1) {
      x1 = Math.round(x1); x2 = Math.round(x2); y = Math.round(y);
      if (Math.abs(x2 - x1) < 7 || rng() < 0.3) { carveH(x1, x2, y, w); return y; }
      const jx = Math.round((x1 + x2) / 2), jo = rng() < 0.5 ? -1 : 1;
      const ny = Math.max(2, Math.min(H - 3, y + jo * (1 + ((rng() * 2) | 0))));
      carveH(x1, jx, y, w);
      carveV(Math.min(y, ny), Math.max(y, ny), jx, w);
      carveH(jx, x2, ny, w);
      if (at(jx, y) !== DW && at(jx, ny) !== DW) { set(jx + (x2 > x1 ? 1 : -1), y, DF); }
      return ny;
    }
    function carveJogV(y1, y2, x, w = 1) {
      y1 = Math.round(y1); y2 = Math.round(y2); x = Math.round(x);
      if (Math.abs(y2 - y1) < 7 || rng() < 0.3) { carveV(y1, y2, x, w); return x; }
      const jy = Math.round((y1 + y2) / 2), jo = rng() < 0.5 ? -1 : 1;
      const nx = Math.max(2, Math.min(W - 3, x + jo * (1 + ((rng() * 2) | 0))));
      carveV(y1, jy, x, w);
      carveH(Math.min(x, nx), Math.max(x, nx), jy, w);
      carveV(jy, y2, nx, w);
      return nx;
    }
    function carveZ(ax, ay, bx, by, w = 1) {
      ax = Math.max(1, Math.min(W - 2, Math.round(ax))); ay = Math.max(1, Math.min(H - 2, Math.round(ay)));
      bx = Math.max(1, Math.min(W - 2, Math.round(bx))); by = Math.max(1, Math.min(H - 2, Math.round(by)));
      if (Math.abs(bx - ax) < 3 && Math.abs(by - ay) < 3) { carveL(ax, ay, bx, by, w); return; }
      const span = Math.abs(bx - ax);
      const jog = (rng() * 2 - 1) * Math.min(10, span * 0.3 + 2);
      const mx = Math.max(2, Math.min(W - 3, Math.round((ax + bx) / 2 + jog)));
      const ay2 = carveJogH(ax, mx, ay, w);
      const mx2 = carveJogV(Math.min(ay2, by), Math.max(ay2, by), mx, rng() < 0.3 ? Math.max(1, w - 1) : w);
      carveJogH(mx2, bx, by, w);
      // rounded knuckles at both elbows
      for (const [kx, ky] of [[mx, ay2], [mx2, by]]) {
        const r = w > 1 ? 1 : (rng() < 0.6 ? 1 : 0);
        for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
          if (ox * ox + oy * oy > r * r + r) continue;
          set(kx + ox, ky + oy, DF);
        }
      }
    }
    // Per-floor rule rolls (deterministic via rng): corridor twist, loop
    // density, L-room frequency. Same delve+level always rolls the same rules,
    // but neighbouring floors / delves diverge.
    const twist = rng();
    const branchiness = 0.45 + rng() * 0.4;
    // ----- layouts -----
    if (mode === 1) {
      // CAVERN: cellular noise smoothed into winding caves, then chambers
      // stamped on top so entry / boss / vault always have clean footing.
      // Rule: true winding caves — sticky cellular rule (a wall survives on 4
      // neighbours, births on 5+) holds ~45% rock over 5 passes, so big floors
      // keep tunnels and caverns instead of collapsing into open fields.
      let m = new Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1) m[y * W + x] = 1;
        else m[y * W + x] = rng() < 0.47 ? 1 : 0;
      }
      const wallsNear = (g, x, y) => { let n = 0; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { if (!ox && !oy) continue; const nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || g[ny * W + nx]) n++; } return n; };
      for (let it = 0; it < 5; it++) {
        const n2 = m.slice();
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
          const wn = wallsNear(m, x, y);
          n2[y * W + x] = (wn >= 5 || (wn === 4 && m[y * W + x] === 1)) ? 1 : 0;
        }
        m = n2;
      }
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!m[y * W + x]) tiles[y * W + x] = DF;
      // Rule: caverns keep open wilds + 10-15 stamped halls (some L-shaped)
      // so entry/boss/vault always have clean footing in the noise.
      const nCh = 10 + ((rng() * 5) | 0);
      for (let i = 0; i < nCh; i++) {
        const rw = 7 + ((rng() * 7) | 0), rh = 7 + ((rng() * 7) | 0);
        const rx = 2 + ((rng() * Math.max(1, W - rw - 4)) | 0), ry = 2 + ((rng() * Math.max(1, H - rh - 4)) | 0);
        if (rng() < 0.25) carveLShape(rx, ry, rw, rh);
        else carveRect(rx, ry, rw, rh);
      }
    } else if (mode === 2) {
      // MAZE: recursive-backtracker lattice, chambers cleared inside it,
      // plus knocked-out loops so it never plays as one long snake.
      for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) tiles[y * W + x] = DF;
      const cw = ((W - 1) / 2) | 0, chh = ((H - 1) / 2) | 0;
      const seen = new Array(cw * chh).fill(false);
      const stack = [[0, 0]]; seen[0] = true;
      while (stack.length) {
        const [ccx, ccy] = stack[stack.length - 1];
        const opts = [];
        if (ccx > 0 && !seen[ccy * cw + ccx - 1]) opts.push([-1, 0]);
        if (ccx < cw - 1 && !seen[ccy * cw + ccx + 1]) opts.push([1, 0]);
        if (ccy > 0 && !seen[(ccy - 1) * cw + ccx]) opts.push([0, -1]);
        if (ccy < chh - 1 && !seen[(ccy + 1) * cw + ccx]) opts.push([0, 1]);
        if (!opts.length) { stack.pop(); continue; }
        const [dx, dy] = opts[(rng() * opts.length) | 0];
        const nx = 1 + (ccx + dx) * 2 - 1, ny = 1 + (ccy + dy) * 2 - 1;
        void nx; void ny;
        tiles[(1 + ccy * 2 + dy) * W + (1 + ccx * 2 + dx)] = DF;
        seen[(ccy + dy) * cw + ccx + dx] = true;
        stack.push([ccx + dx, ccy + dy]);
      }
      // Rule: braid hard — loop count scales with area so big mazes never
      // play as one long snake. Chambers double as treasure nooks.
      for (let i = 0, _loops = Math.round(14 * areaK); i < _loops; i++) {
        const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
        if (at(x, y) === DW && ((at(x - 1, y) === DF && at(x + 1, y) === DF) || (at(x, y - 1) === DF && at(x, y + 1) === DF))) set(x, y, DF);
      }
      // chambers: clear 5x5–9x9 halls into the lattice (some L-shaped)
      const nCh = 10 + ((rng() * 5) | 0);
      for (let i = 0; i < nCh; i++) {
        const cx0 = 1 + ((rng() * ((W - 9) / 2)) | 0) * 2, cy0 = 1 + ((rng() * ((H - 9) / 2)) | 0) * 2;
        const rw = 5 + ((rng() * 4) | 0), rh = 5 + ((rng() * 4) | 0);
        const ch = { rx: Math.min(W - 2 - rw, cx0), ry: Math.min(H - 2 - rh, cy0), rw, rh };
        for (let y = ch.ry; y < ch.ry + rh; y++) for (let x = ch.rx; x < ch.rx + rw; x++) set(x, y, DF);
        chambers.push(ch);
      }
    } else if (mode === 3) {
      // GREAT HALLS rule: 7-10 vast courts (14-24 wide) on 3-wide boulevards
      // + 6-9 side crypts (some L-shaped). Big maps read as a palace, not a room.
      const nH = 7 + ((rng() * 3) | 0);
      for (let i = 0; i < nH; i++) {
        const rw = 14 + ((rng() * 10) | 0), rh = 12 + ((rng() * 10) | 0);
        const rx = 2 + ((rng() * Math.max(1, W - rw - 4)) | 0), ry = 2 + ((rng() * Math.max(1, H - rh - 4)) | 0);
        if (rng() < 0.3) carveLShape(rx, ry, rw, rh);
        else carveRect(rx, ry, rw, rh);
      }
      const nS = 6 + ((rng() * 4) | 0);
      for (let i = 0; i < nS; i++) {
        const rw = 6 + ((rng() * 5) | 0), rh = 6 + ((rng() * 5) | 0);
        const rx = 2 + ((rng() * Math.max(1, W - rw - 4)) | 0), ry = 2 + ((rng() * Math.max(1, H - rh - 4)) | 0);
        if (rng() < 0.25) carveLShape(rx, ry, rw, rh);
        else carveRect(rx, ry, rw, rh);
      }
    } else if (mode === 4) {
      // SUNKEN LAKE rule: ring of edge rooms + interior halls around 2-4
      // hazard lakes (one grand central + satellites). Bridges (2-3 wide) are
      // the only way across — lava to hop, ice to skid, blood to dread.
      const lakeTile = theme === "ember" || theme === "inferno" ? T.LAVA : theme === "flesh" ? T.BLOOD : T.WATER;
      const bridgeTile = theme === "ember" || theme === "inferno" || theme === "flesh" ? T.TOWNSTONE : theme === "glacier" ? T.ICE : T.PLANKS;
      const nE = 13 + ((rng() * 5) | 0);
      for (let i = 0; i < nE; i++) {
        const edge = (rng() * 4) | 0;
        const rw = 7 + ((rng() * 6) | 0), rh = 7 + ((rng() * 6) | 0);
        let rx, ry;
        if (edge === 0) { rx = 2 + ((rng() * (W - rw - 4)) | 0); ry = 2; }
        else if (edge === 1) { rx = 2 + ((rng() * (W - rw - 4)) | 0); ry = H - rh - 2; }
        else if (edge === 2) { rx = 2; ry = 2 + ((rng() * (H - rh - 4)) | 0); }
        else { rx = W - rw - 2; ry = 2 + ((rng() * (H - rh - 4)) | 0); }
        carveRect(rx, ry, rw, rh);
      }
      const lw = 16 + ((rng() * 8) | 0), lh = 12 + ((rng() * 8) | 0);
      const lx0 = (W - lw) >> 1, ly0 = (H - lh) >> 1;
      for (let y = ly0; y < ly0 + lh; y++) for (let x = lx0; x < lx0 + lw; x++) set(x, y, lakeTile);
      // satellite hazard pools elsewhere, so divers and crossings recur
      const nSat = 1 + ((rng() * 3) | 0);
      for (let s = 0; s < nSat; s++) {
        let done = false;
        for (let attempt = 0; attempt < 16 && !done; attempt++) {
          const sw = 6 + ((rng() * 6) | 0), sh = 5 + ((rng() * 5) | 0);
          const sx0 = 3 + ((rng() * Math.max(1, W - sw - 6)) | 0), sy0 = 3 + ((rng() * Math.max(1, H - sh - 6)) | 0);
          let clear = true;
          for (let y = sy0 - 1; y < sy0 + sh + 1 && clear; y++) for (let x = sx0 - 1; x < sx0 + sw + 1 && clear; x++) {
            if (at(x, y) !== DF) { clear = false; break; }
          }
          if (!clear) continue;
          for (let y = sy0; y < sy0 + sh; y++) for (let x = sx0; x < sx0 + sw; x++) set(x, y, lakeTile);
          const jy = sy0 + ((rng() * sh) | 0);
          for (let x = sx0 - 2; x <= sx0 + sw + 1; x++) { set(x, jy, bridgeTile); set(x, jy + 1, bridgeTile); }
          done = true;
        }
      }
      const nB = 3 + (rng() < 0.5 ? 1 : 0);
      for (let i = 0; i < nB; i++) {
        if (rng() < 0.6) {
          const y = ly0 + 1 + ((rng() * Math.max(1, lh - 3)) | 0);
          for (let x = lx0 - 2; x <= lx0 + lw + 1; x++) { set(x, y, bridgeTile); set(x, y + 1, bridgeTile); }
        } else {
          const x = lx0 + 1 + ((rng() * Math.max(1, lw - 3)) | 0);
          for (let y = ly0 - 2; y <= ly0 + lh + 1; y++) { set(x, y, bridgeTile); set(x + 1, y, bridgeTile); }
        }
      }
    } else {
      // CRYPT rule: a tomb district — 22-32 burial halls (6-15 wide, a third
      // L-shaped unions) stitched by 1-2-wide aisles. Bone pits and sarcophagi
      // (below) dress whichever halls the rules placed.
      const nR = 22 + ((rng() * 10) | 0);
      for (let i = 0; i < nR; i++) {
        const rw = 6 + ((rng() * 9) | 0), rh = 6 + ((rng() * 9) | 0);
        const rx = 2 + ((rng() * Math.max(1, W - rw - 4)) | 0), ry = 2 + ((rng() * Math.max(1, H - rh - 4)) | 0);
        if (rng() < 0.35) carveLShape(rx, ry, rw, rh);
        else carveRect(rx, ry, rw, rh);
      }
    }
    // Annexes: irregular room outlines. Big box rooms grow 1-2 attached blobs
    // (carved straight into tiles, NOT as new chambers) so halls read as
    // grown spaces, not floor-plan rectangles. Occasional merges included.
    if (mode === 0 || mode === 3) {
      for (const ch of chambers) {
        if (ch.rw < 7 || ch.rh < 7 || rng() < 0.35) continue;
        const blobs = 1 + (rng() < 0.4 ? 1 : 0);
        for (let b = 0; b < blobs; b++) {
          const bw = 3 + ((rng() * 3) | 0), bh = 3 + ((rng() * 3) | 0);
          const side = (rng() * 4) | 0;
          let bx = ch.rx, by = ch.ry;
          if (side === 0) { bx = ch.rx + ((rng() * Math.max(1, ch.rw - 2)) | 0) - 1; by = ch.ry - bh + 2; }
          else if (side === 1) { bx = ch.rx + ((rng() * Math.max(1, ch.rw - 2)) | 0) - 1; by = ch.ry + ch.rh - 2; }
          else if (side === 2) { bx = ch.rx - bw + 2; by = ch.ry + ((rng() * Math.max(1, ch.rh - 2)) | 0) - 1; }
          else { bx = ch.rx + ch.rw - 2; by = ch.ry + ((rng() * Math.max(1, ch.rh - 2)) | 0) - 1; }
          for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) set(x, y, DF);
        }
      }
    }
    if (!chambers.length) carveRect((W >> 1) - 6, (H >> 1) - 6, 12, 12);
    // Rule: link districts as a braided graph, not a line. A chain guarantees
    // one route, then branchiness-driven loops braid it, then a few long
    // shortcuts join distant wings — so the map has branches, dead ends ( good
    // for treasure) and alternate rings. Corridor width follows the layout
    // (halls march 3-wide, crypt aisles 1-2, the rest 1-2 by roll), and twisted
    // floors wander instead of cutting clean Ls.
    // Rule: link districts as a minimum-spanning tree over room centers, not
    // a placement-order chain. Short local links branch on their own, so the
    // map grows wings and forks instead of one long snake across the rock.
    // Corridors run as S-curves (maze keeps some cut straights for its read).
    const conn = (ax, ay, bx, by, w) => {
      if (mode === 2 && rng() < 0.3) { carveL(ax, ay, bx, by, w); return; }
      if (twist < 0.25 && rng() < 0.4) carveZ(ax, ay, bx, by, w); // low-twist masonry: jogged, never ruled
      else carveCurve(ax, ay, bx, by, w);
    };
    const wideMain = mode === 3 ? 3 : mode === 0 ? 2 : 1;
    try {
      const _n = chambers.length;
      const _inTree = new Array(_n).fill(false);
      _inTree[0] = true;
      for (let added = 1; added < _n; added++) {
        let bestA = -1, bestB = -1, bestD = Infinity;
        for (let a = 0; a < _n; a++) {
          if (!_inTree[a]) continue;
          const ca = center(chambers[a]);
          for (let b = 0; b < _n; b++) {
            if (_inTree[b]) continue;
            const cb = center(chambers[b]);
            const dx = ca.x - cb.x, dy = ca.y - cb.y;
            const jitter = 1 + rng() * 0.35; // near-ties reshuffle: same seed, organic variety
            const dd = (dx * dx + dy * dy) * jitter;
            if (dd < bestD) { bestD = dd; bestA = a; bestB = b; }
          }
        }
        if (bestA < 0) break;
        _inTree[bestB] = true;
        const a = center(chambers[bestA]), b = center(chambers[bestB]);
        const w = (mode === 3 && added % 3 === 0) ? 3 : (rng() < 0.25 ? Math.min(3, wideMain + 1) : wideMain);
        conn(a.x, a.y, b.x, b.y, w);
      }
    } catch (eMST) {
      for (let i = 1; i < chambers.length; i++) {
        const a = center(chambers[i - 1]), b = center(chambers[i]);
        conn(a.x, a.y, b.x, b.y, wideMain);
      }
    }
    const loopN = Math.round(chambers.length * branchiness) + 3;
    for (let i = 0; i < loopN; i++) {
      const a = center(chambers[(rng() * chambers.length) | 0]), b = center(chambers[(rng() * chambers.length) | 0]);
      if (a === b) continue;
      conn(a.x, a.y, b.x, b.y, rng() < 0.2 ? 2 : 1);
    }
    // a few long shortcuts across the whole delve: distant wings join up
    for (let i = 0; i < 4; i++) {
      if (chambers.length < 8) break;
      const ai = (rng() * chambers.length) | 0;
      let bi2 = (rng() * chambers.length) | 0, guard = 0;
      while (guard++ < 8) {
        const a = center(chambers[ai]), b = center(chambers[bi2]);
        if (Math.hypot(a.x - b.x, a.y - b.y) > Math.min(W, H) * 0.4) break;
        bi2 = (rng() * chambers.length) | 0;
      }
      const a = center(chambers[ai]), b = center(chambers[bi2]);
      if (a !== b) conn(a.x, a.y, b.x, b.y, 1);
    }
    // Veins: short wandering dead-end passages bored into the rock from live
    // floor, each ending in a pocket cave. They break the big solid blocks
    // into explorable branches (a few hide a cache) instead of blank wall.
    // Only DW is ever carved here — lakes, bridges and open floors are left
    // alone — and every vein starts on live ground, so all of it stays
    // reachable past the seal below.
    const pockets = [];
    try {
      const wantVeins = Math.round(10 * areaK + chambers.length * 0.6);
      for (let v = 0; v < wantVeins; v++) {
        const sx = 2 + ((rng() * (W - 4)) | 0), sy = 2 + ((rng() * (H - 4)) | 0);
        if (at(sx, sy) !== DF) continue;
        // needs a rock face to bite into
        let rockDir = -1;
        const dirs = [0, 1, 2, 3].sort(() => rng() - 0.5);
        for (const dd of dirs) {
          const nx = sx + (dd === 0 ? 1 : dd === 1 ? -1 : 0), ny = sy + (dd === 2 ? 1 : dd === 3 ? -1 : 0);
          if (at(nx, ny) === DW) { rockDir = dd; break; }
        }
        if (rockDir < 0) continue;
        let x = sx, y = sy;
        let mx = rockDir === 0 ? 1 : rockDir === 1 ? -1 : 0, my = rockDir === 2 ? 1 : rockDir === 3 ? -1 : 0;
        const len = 6 + ((rng() * 13) | 0);
        const wVein = rng() < 0.15 ? 2 : 1;
        let run = 0; // straight-run limiter: never more than a few tiles ruled
        for (let s = 0; s < len; s++) {
          run++;
          if (run > 3 || rng() < 0.45) { // meander: veer or drift off the heading
            run = 0;
            const t = rng();
            if (t < 0.35) { const tx = mx; mx = -my; my = tx; }
            else if (t < 0.7) { const tx = mx; mx = my; my = -tx; }
            else if (rng() < 0.5) { mx = 0; my = rng() < 0.5 ? -1 : 1; }
            else { my = 0; mx = rng() < 0.5 ? -1 : 1; }
          }
          x += mx; y += my;
          if (x < 2 || y < 2 || x > W - 3 || y > H - 3) break;
          for (let k = 0; k < wVein; k++) {
            if (at(x + k, y) === DW) set(x + k, y, DF);
            if (at(x, y + k) === DW) set(x, y + k, DF);
          }
          if (rng() < 0.04) { // passing bulge mid-vein
            for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (at(x + ox, y + oy) === DW && rng() < 0.6) set(x + ox, y + oy, DF);
          }
        }
        // pocket cave at the tip (only rock becomes floor)
        const pr = 1 + (rng() < 0.4 ? 1 : 0);
        for (let oy = -pr; oy <= pr; oy++) for (let ox = -pr; ox <= pr; ox++) {
          if (ox * ox + oy * oy > pr * pr + pr) continue;
          if (at(x + ox, y + oy) === DW) set(x + ox, y + oy, DF);
        }
        pockets.push({ x, y });
      }
    } catch (eVeins) {}
    // Bays: break up any surviving ruled line. Every true 1-wide run of 5+
    // gets widened with side bays (DW-only carving, so this only ever ADDS
    // floor — connectivity and the seal below are untouched). Catches maze
    // lattice tails and wanderer tails alike.
    try {
      const bayAt = (x, y) => { if (at(x, y) === DW) set(x, y, DF); };
      let bays = 0;
      const bayBudget = Math.round(30 * areaK) + 20;
      // horizontal runs
      for (let y = 2; y < H - 2 && bays < bayBudget; y++) {
        let x = 2;
        while (x < W - 2 && bays < bayBudget) {
          if (at(x, y) !== DF || at(x, y - 1) !== DW || at(x, y + 1) !== DW) { x++; continue; }
          let len = 0;
          while (x + len < W - 2 && at(x + len, y) === DF && at(x + len, y - 1) === DW && at(x + len, y + 1) === DW) len++;
          if (len >= 5) {
            const nBay = Math.min(3, (len / 6) | 0 || 1);
            for (let b = 0; b < nBay && bays < bayBudget; b++) {
              const px = Math.min(x + len - 2, Math.max(x + 1, x + 2 + (((x + len - 4 - x) * (b + 1)) / (nBay + 1) | 0)));
              const side = rng() < 0.5 ? -1 : 1;
              bayAt(px, y + side);
              if (rng() < 0.5) bayAt(px + (rng() < 0.5 ? -1 : 1), y + side);
              bays++;
            }
          }
          x += Math.max(1, len);
        }
      }
      // vertical runs
      for (let x = 2; x < W - 2 && bays < bayBudget * 2; x++) {
        let y = 2;
        while (y < H - 2 && bays < bayBudget * 2) {
          if (at(x, y) !== DF || at(x - 1, y) !== DW || at(x + 1, y) !== DW) { y++; continue; }
          let len = 0;
          while (y + len < H - 2 && at(x, y + len) === DF && at(x - 1, y + len) === DW && at(x + 1, y + len) === DW) len++;
          if (len >= 5) {
            const nBay = Math.min(3, (len / 6) | 0 || 1);
            for (let b = 0; b < nBay && bays < bayBudget * 2; b++) {
              const py = Math.min(y + len - 2, Math.max(y + 1, y + 2 + (((y + len - 4 - y) * (b + 1)) / (nBay + 1) | 0)));
              const side = rng() < 0.5 ? -1 : 1;
              bayAt(x + side, py);
              if (rng() < 0.5) bayAt(x + side, py + (rng() < 0.5 ? -1 : 1));
              bays++;
            }
          }
          y += Math.max(1, len);
        }
      }
    } catch (eBays) {}
    // Connectivity repair: flood from the first hall; any district whose
    // heart is unreachable gets a fresh corridor to entry. Repeats until the
    // whole graph is one component (capped — corridors always land).
    const isWalk = (x, y) => inB(x, y) && tiles[y * W + x] !== DW;
    const floodFrom = (sx, sy) => {
      const dist = new Int32Array(W * H).fill(-1);
      if (!isWalk(sx, sy)) return dist;
      const q = [sy * W + sx]; dist[sy * W + sx] = 0;
      let head = 0;
      while (head < q.length) {
        const cur = q[head++]; const cx0 = cur % W, cy0 = (cur / W) | 0;
        const dd = dist[cur];
        if (cx0 > 1 && dist[cur - 1] < 0 && tiles[cur - 1] !== DW) { dist[cur - 1] = dd + 1; q.push(cur - 1); }
        if (cx0 < W - 2 && dist[cur + 1] < 0 && tiles[cur + 1] !== DW) { dist[cur + 1] = dd + 1; q.push(cur + 1); }
        if (cy0 > 1 && dist[cur - W] < 0 && tiles[cur - W] !== DW) { dist[cur - W] = dd + 1; q.push(cur - W); }
        if (cy0 < H - 2 && dist[cur + W] < 0 && tiles[cur + W] !== DW) { dist[cur + W] = dd + 1; q.push(cur + W); }
      }
      return dist;
    };
    const entrySeed = center(chambers[0]);
    for (let pass = 0; pass < 4; pass++) {
      const dist0 = floodFrom(entrySeed.x, entrySeed.y);
      let fixed = false;
      for (let i = 1; i < chambers.length; i++) {
        const c = center(chambers[i]);
        if (dist0[c.y * W + c.x] < 0) { carveCurve(c.x, c.y, entrySeed.x, entrySeed.y, 1); fixed = true; }
      }
      if (!fixed) break;
    }
    // Seal isolated wilds: any walkable ground still unreachable from entry
    // (cellular pockets, winding side-pockets) becomes rock, so the map never
    // shows floors the hero can see but never stand on. Lakes/bridges stay —
    // hazards read fine behind stone, and corridors already cut through them.
    try {
      const _reach = floodFrom(entrySeed.x, entrySeed.y);
      for (let yy = 1; yy < H - 1; yy++) for (let xx = 1; xx < W - 1; xx++) {
        const ii = yy * W + xx;
        if (tiles[ii] === DF && _reach[ii] < 0) tiles[ii] = DW;
      }
    } catch (eSeal) {}
    // entry = first hall; boss = the hall FARTHEST BY WALK from entry, so the
    // delve always plays long door-to-door no matter how big it grew.
    const e0 = center(chambers[0]);
    const walkDist = floodFrom(e0.x, e0.y);
    let bi = 0, bd = -1;
    for (let i = 0; i < chambers.length; i++) {
      const c = center(chambers[i]);
      const wd = walkDist[c.y * W + c.x];
      const eu = (c.x - e0.x) * (c.x - e0.x) + (c.y - e0.y) * (c.y - e0.y);
      const score = (wd >= 0 ? wd * 1000 : -1) + eu;
      if (score > bd) { bd = score; bi = i; }
    }
    // total fallback: if even entry is sealed (should never happen), Euclidean
    if (bd < 0) {
      for (let i = 0; i < chambers.length; i++) {
        const c = center(chambers[i]);
        const d = (c.x - e0.x) * (c.x - e0.x) + (c.y - e0.y) * (c.y - e0.y);
        if (d > bd) { bd = d; bi = i; }
      }
    }
    const entry = chambers[0], bossR = chambers[bi];
    const entryPos = center(entry);
    const bossPos = center(bossR);
    // pillars inside grand rooms (never seal them: single tiles, spaced out)
    for (const ch of chambers) {
      if (ch.rw < 8 || ch.rh < 8 || rng() < 0.35) continue;
      const nP = 2 + ((rng() * 3) | 0);
      for (let i = 0; i < nP; i++) {
        const px = ch.rx + 2 + ((rng() * (ch.rw - 4)) | 0), py = ch.ry + 2 + ((rng() * (ch.rh - 4)) | 0);
        if (Math.abs(px - (ch.rx + (ch.rw >> 1))) + Math.abs(py - (ch.ry + (ch.rh >> 1))) < 2) continue;
        set(px, py, DW);
      }
    }
    tiles[entryPos.y * W + entryPos.x] = T.STAIRS;
    // lake stamps / decor may have covered key spots — punch clean footing
    const ensureFloor = (p) => {
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const x = p.x + ox, y = p.y + oy;
        if (inB(x, y) && (at(x, y) === DW || at(x, y) === T.LAVA || at(x, y) === T.WATER || at(x, y) === T.BLOOD)) set(x, y, DF);
      }
    };
    ensureFloor(entryPos); ensureFloor(bossPos);
    // theme decor: walkable accents. Deeper floors get denser detail so
    // level 20 never reads like level 1.
    const decorFor = {
      crypt: [T.TOWNSTONE, T.PATH, T.BONE], cavern: [T.SAND, T.TOWNSTONE, T.RUBBLE],
      fungal: [T.TOWNSTONE, T.PATH, T.MOSS, 1], ember: [T.ASH, T.SAND, T.PATH],
      flooded: [T.SAND, T.PATH, T.PLANKS], shadow: [T.TOWNSTONE, T.PATH, T.RUBBLE],
      glacier: [T.ICE, T.TOWNSTONE, T.PATH], inferno: [T.ASH, T.BONE, T.TOWNSTONE],
      abyss: [T.BONE, T.ASH, T.TOWNSTONE],
      library: [T.PLANKS, T.PATH, T.TOWNSTONE], briar: [T.MOSS, 1, 2],
      hive: [T.WAX, T.SAND, T.TOWNSTONE], wreck: [T.PLANKS, T.SAND, T.PATH],
      mirror: [T.ICE, T.TOWNSTONE, T.PATH], storm: [T.TOWNSTONE, T.PATH, T.RUBBLE],
      tomb: [T.SAND, T.BONE, T.PATH], clockwork: [T.TOWNSTONE, T.PATH, T.RUBBLE],
      flesh: [T.FLESH, T.BONE, T.PATH], grove: [T.MOSS, 1, T.PATH],
      leviathan: [T.SAND, T.BONE, T.PATH], mirage: [T.SAND, T.TOWNSTONE, T.PLANKS],
      roothollow: [T.ROOT, T.GRASS, T.PATH, 1, 2],
    };
    const decor = decorFor[theme] || [T.TOWNSTONE, T.PATH];
    const isFloor = (t) => t === DF || t === T.TOWNSTONE || t === T.PATH || t === T.SAND || t === 1 || t === 2 || t === T.GRASS || t === T.TALLGRASS || t === T.FLOWER || t === T.PLANKS || t === T.RUBBLE || t === T.ICE || t === T.ASH || t === T.MOSS || t === T.BONE || t === T.WAX || t === T.FLESH || t === T.ROOT;
    const nearCrit = (x, y) => Math.hypot(x - entryPos.x, y - entryPos.y) < 3 || Math.hypot(x - bossPos.x, y - bossPos.y) < 3;
    // Rule: scatter density follows floor area so big delves never read empty.
    const decorN = Math.min(150, Math.round((16 + level * 2) * areaK));
    for (let i = 0; i < decorN; i++) {
      const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
      if (at(x, y) !== DF || nearCrit(x, y)) continue;
      set(x, y, decor[(rng() * decor.length) | 0]);
    }
    // patch helper: blob of walkable theme floor inside open ground.
    // Counts scale with floor area (big delves get more ground cover).
    const patch = (tile, rMin, rMax, n) => {
      n = Math.max(n, Math.round(n * (0.6 + areaK * 0.45)));
      for (let i = 0; i < n; i++) {
        const cxp = 3 + ((rng() * (W - 6)) | 0), cyp = 3 + ((rng() * (H - 6)) | 0);
        const r = rMin + ((rng() * (rMax - rMin + 1)) | 0);
        for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
          if (ox * ox + oy * oy > r * r + r) continue;
          const x = cxp + ox, y = cyp + oy;
          if (at(x, y) !== DF || nearCrit(x, y)) continue;
          set(x, y, tile);
        }
      }
    };
    // ---- per-theme set pieces ----
    if (theme === "glacier") {
      // ice sheets: big slippery fields broken by snow pillars
      patch(T.ICE, 2, 3 + Math.min(3, level >> 2), 2 + ((rng() * 2) | 0) + (level >= 5 ? 1 : 0));
      for (let i = 0, _gp = Math.round((4 + (level >> 2)) * Math.min(2.5, areaK)); i < _gp; i++) { // frozen pools: ice-rimmed water
        let done = false;
        for (let attempt = 0; attempt < 12 && !done; attempt++) {
          const x = 3 + ((rng() * (W - 6)) | 0), y = 3 + ((rng() * (H - 6)) | 0);
          if (at(x, y) !== DF || nearCrit(x, y)) continue;
          let ok = true;
          for (let oy = -2; oy <= 2 && ok; oy++) for (let ox = -2; ox <= 2 && ok; ox++) if (!isFloor(at(x + ox, y + oy))) ok = false;
          if (!ok) continue;
          set(x, y, T.WATER);
          set(x - 1, y, T.ICE); set(x + 1, y, T.ICE); set(x, y - 1, T.ICE); set(x, y + 1, T.ICE);
          done = true;
        }
      }
    }
    if (theme === "ember" || theme === "inferno") {
      patch(T.ASH, 2, 4, 2 + ((rng() * 2) | 0));
      // lava lakes with a guaranteed stone spine across (the puzzle)
      const lakes = (theme === "inferno" ? 2 + ((rng() * 2) | 0) : 1 + (rng() < 0.5 ? 1 : 0)) + Math.round(areaK - 1);
      for (let i = 0; i < lakes; i++) {
        let done = false;
        for (let attempt = 0; attempt < 14 && !done; attempt++) {
          const lw = 5 + ((rng() * 4) | 0) + Math.min(3, level >> 3), lh = 4 + ((rng() * 3) | 0);
          const lx0 = 3 + ((rng() * Math.max(1, W - lw - 6)) | 0), ly0 = 3 + ((rng() * Math.max(1, H - lh - 6)) | 0);
          let clear = true;
          for (let y = ly0 - 1; y < ly0 + lh + 1 && clear; y++) for (let x = lx0 - 1; x < lx0 + lw + 1 && clear; x++) {
            if (!isFloor(at(x, y)) || nearCrit(x, y)) clear = false;
          }
          if (!clear) continue;
          for (let y = ly0; y < ly0 + lh; y++) for (let x = lx0; x < lx0 + lw; x++) set(x, y, T.LAVA);
          // winding black-stone spine: horizontal with one jog
          const jy = ly0 + ((rng() * lh) | 0);
          for (let x = lx0 - 1; x <= lx0 + lw; x++) set(x, jy, T.TOWNSTONE);
          const jx = lx0 + ((rng() * lw) | 0);
          for (let y = Math.max(2, ly0 - 2); y <= Math.min(H - 3, ly0 + lh + 1); y++) set(jx, y, T.TOWNSTONE);
          done = true;
        }
      }
    }
    if (theme === "flooded") {
      // ponds with plank causeways + sandy shores (bridge puzzle, wet edition)
      const ponds = 2 + ((rng() * 2) | 0) + (level >= 5 ? 1 : 0) + Math.round(areaK);
      for (let i = 0; i < ponds; i++) {
        let done = false;
        for (let attempt = 0; attempt < 14 && !done; attempt++) {
          const lw = 4 + ((rng() * 4) | 0), lh = 3 + ((rng() * 3) | 0);
          const lx0 = 3 + ((rng() * Math.max(1, W - lw - 6)) | 0), ly0 = 3 + ((rng() * Math.max(1, H - lh - 6)) | 0);
          let clear = true;
          for (let y = ly0 - 1; y < ly0 + lh + 1 && clear; y++) for (let x = lx0 - 1; x < lx0 + lw + 1 && clear; x++) {
            if (!isFloor(at(x, y)) || nearCrit(x, y)) clear = false;
          }
          if (!clear) continue;
          for (let y = ly0; y < ly0 + lh; y++) for (let x = lx0; x < lx0 + lw; x++) set(x, y, T.WATER);
          const jy = ly0 + ((rng() * lh) | 0);
          for (let x = lx0 - 1; x <= lx0 + lw; x++) set(x, jy, T.PLANKS);
          done = true;
        }
      }
      patch(T.SAND, 1, 3, 3);
    }
    if (theme === "fungal") {
      patch(T.MOSS, 2, 4, 3 + ((rng() * 2) | 0));
      for (let i = 0, _sp = Math.round((6 + level) * Math.min(2.2, areaK)); i < _sp; i++) { // sporeling clusters
        const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
        if (at(x, y) === DF && !nearCrit(x, y)) set(x, y, 1);
      }
    }
    if (theme === "crypt") {
      patch(T.BONE, 1, 3, 2 + ((rng() * 2) | 0) + (level >= 8 ? 2 : 0));
      // sarcophagi: stone slabs against room edges, never mid-corridor
      for (const ch of chambers) {
        if (ch.rw < 6 || ch.rh < 6 || rng() < 0.4) continue;
        const sx = ch.rx + 1 + ((rng() * Math.max(1, ch.rw - 4)) | 0);
        if (isFloor(at(sx, ch.ry + 1)) && isFloor(at(sx + 1, ch.ry + 1))) { set(sx, ch.ry + 1, T.STONEWALL); set(sx + 1, ch.ry + 1, T.STONEWALL); }
        else if (isFloor(at(sx, ch.ry + ch.rh - 2)) && isFloor(at(sx + 1, ch.ry + ch.rh - 2))) { set(sx, ch.ry + ch.rh - 2, T.STONEWALL); set(sx + 1, ch.ry + ch.rh - 2, T.STONEWALL); }
      }
      for (let i = 0, _rb = Math.round((4 + (level >> 1)) * Math.min(2.2, areaK)); i < _rb; i++) { // collapse rubble
        const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
        if (at(x, y) === DF && !nearCrit(x, y)) set(x, y, T.RUBBLE);
      }
    }
    if (theme === "cavern") {
      patch(T.SAND, 2, 3, 2);
      for (let i = 0, _st = Math.round((3 + (level >> 1)) * Math.min(2.2, areaK)); i < _st; i++) { // underground streams
        let x = 3 + ((rng() * (W - 6)) | 0), y = 3 + ((rng() * (H - 6)) | 0);
        for (let s = 0; s < 5; s++) {
          if (at(x, y) !== DF || nearCrit(x, y)) break;
          set(x, y, T.WATER);
          x += (rng() * 3) | 0 - 1; y += rng() < 0.5 ? 1 : 0;
        }
      }
    }
    if (theme === "shadow" || theme === "abyss") {
      // crystal clusters: solid glow-stone, chamber-only, spaced so they
      // never seal (single tiles, off-center, never adjacent to each other)
      const crysN = Math.round(((theme === "abyss" ? 8 : 3) + (level >> 1)) * Math.min(2, areaK));
      let placed = 0, guard = 0;
      while (placed < crysN && guard++ < 60) {
        const ch = chambers[(rng() * chambers.length) | 0];
        if (!ch || ch.rw < 7 || ch.rh < 7) continue;
        const x = ch.rx + 2 + ((rng() * (ch.rw - 4)) | 0), y = ch.ry + 2 + ((rng() * (ch.rh - 4)) | 0);
        if (at(x, y) !== DF || nearCrit(x, y)) continue;
        if (Math.abs(x - (ch.rx + (ch.rw >> 1))) + Math.abs(y - (ch.ry + (ch.rh >> 1))) < 3) continue;
        let adj = false;
        for (let oy = -1; oy <= 1 && !adj; oy++) for (let ox = -1; ox <= 1 && !adj; ox++) {
          const t = at(x + ox, y + oy);
          if (t === DW || t === T.CRYSTAL || t === T.STONEWALL) adj = true;
        }
        if (adj) continue;
        set(x, y, T.CRYSTAL);
        placed++;
      }
    }
    // ---- ten new grounds (v24): each a distinct visual + structural read ----
    if (theme === "library") {
      // shelf stacks: solid stone rows with a reading-aisle gap every 4 tiles
      for (const ch of chambers) {
        if (ch.rw < 9 || ch.rh < 7 || rng() < 0.35) continue;
        const rows = 1 + (rng() < 0.5 ? 1 : 0);
        for (let k = 0; k < rows; k++) {
          const y = ch.ry + 2 + k * 2;
          if (y >= ch.ry + ch.rh - 1) continue;
          for (let x = ch.rx + 2; x <= ch.rx + ch.rw - 3; x++) {
            if ((x - ch.rx) % 4 === 3) continue; // aisle gap
            if (!isFloor(at(x, y)) || nearCrit(x, y)) continue;
            set(x, y, T.STONEWALL);
          }
        }
      }
      for (let i = 0; i < 4 + (level >> 1); i++) { // scattered scrolls
        const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
        if (at(x, y) === DF && !nearCrit(x, y)) set(x, y, 2);
      }
    }
    if (theme === "briar" || theme === "grove") {
      // living trunks: single solids in open ground, spaced so they never seal
      const trunkN = (theme === "grove" ? 6 : 4) + (level >> 2);
      for (let k = 0; k < trunkN; k++) {
        for (let attempt = 0; attempt < 40; attempt++) {
          let x, y;
          if (rng() < 0.5 && chambers.length) {
            const ch = chambers[(rng() * chambers.length) | 0];
            x = ch.rx + ((rng() * ch.rw) | 0); y = ch.ry + ((rng() * ch.rh) | 0);
          } else {
            x = 2 + ((rng() * (W - 4)) | 0); y = 2 + ((rng() * (H - 4)) | 0);
          }
          if (at(x, y) !== DF || nearCrit(x, y)) continue;
          let adj = false;
          for (let oy = -1; oy <= 1 && !adj; oy++) for (let ox = -1; ox <= 1 && !adj; ox++) {
            const t = at(x + ox, y + oy);
            if (t === DW || t === T.STONEWALL || t === T.TREE || t === T.CRYSTAL) adj = true;
          }
          if (adj) continue;
          set(x, y, T.TREE);
          break;
        }
      }
      patch(1, 2, 3, theme === "grove" ? 4 : 3);
      if (theme === "grove") patch(T.MOSS, 2, 4, 3);
      for (let i = 0; i < 5 + (level >> 1); i++) { // wildflowers / glowcaps
        const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
        if (at(x, y) === DF && !nearCrit(x, y)) set(x, y, 2);
      }
    }
    if (theme === "hive") {
      patch(T.WAX, 2, 4, 3 + ((rng() * 2) | 0));
      patch(T.SAND, 1, 2, 2);
      for (let i = 0; i < 6; i++) { // propolis columns + pollen flecks
        const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
        if (at(x, y) === DF && !nearCrit(x, y)) set(x, y, rng() < 0.5 ? T.TOWNSTONE : 2);
      }
    }
    if (theme === "wreck") {
      patch(T.SAND, 2, 3, 3);
      // ship decks: plank rectangles with sandy rims, stamped on open ground
      const decks = 2 + (rng() < 0.5 ? 1 : 0);
      for (let i = 0; i < decks; i++) {
        let done = false;
        for (let attempt = 0; attempt < 12 && !done; attempt++) {
          const dw = 6 + ((rng() * 3) | 0), dh = 3 + ((rng() * 2) | 0);
          const dx0 = 3 + ((rng() * Math.max(1, W - dw - 6)) | 0), dy0 = 3 + ((rng() * Math.max(1, H - dh - 6)) | 0);
          let clear = true;
          for (let y = dy0 - 1; y < dy0 + dh + 1 && clear; y++) for (let x = dx0 - 1; x < dx0 + dw + 1 && clear; x++) {
            if (!isFloor(at(x, y)) || nearCrit(x, y)) clear = false;
          }
          if (!clear) continue;
          for (let y = dy0; y < dy0 + dh; y++) for (let x = dx0; x < dx0 + dw; x++) set(x, y, T.PLANKS);
          for (let x = dx0 - 1; x <= dx0 + dw; x++) {
            if (at(x, dy0 - 1) === DF) set(x, dy0 - 1, T.SAND);
            if (at(x, dy0 + dh) === DF) set(x, dy0 + dh, T.SAND);
          }
          done = true;
        }
      }
      for (let i = 0; i < 2; i++) { // bilge leaks: small ponds planked over
        let done = false;
        for (let attempt = 0; attempt < 10 && !done; attempt++) {
          const lw = 3 + ((rng() * 3) | 0), lh = 2 + ((rng() * 2) | 0);
          const lx0 = 3 + ((rng() * Math.max(1, W - lw - 6)) | 0), ly0 = 3 + ((rng() * Math.max(1, H - lh - 6)) | 0);
          let clear = true;
          for (let y = ly0 - 1; y < ly0 + lh + 1 && clear; y++) for (let x = lx0 - 1; x < lx0 + lw + 1 && clear; x++) {
            if (!isFloor(at(x, y)) || nearCrit(x, y)) clear = false;
          }
          if (!clear) continue;
          for (let y = ly0; y < ly0 + lh; y++) for (let x = lx0; x < lx0 + lw; x++) set(x, y, T.WATER);
          const jy = ly0 + ((rng() * lh) | 0);
          for (let x = lx0 - 1; x <= lx0 + lw; x++) set(x, jy, T.PLANKS);
          done = true;
        }
      }
    }
    if (theme === "mirror") {
      patch(T.ICE, 2, 3, 2 + ((rng() * 2) | 0));
      // mirror vanities: crystal runs along chamber edges, always gapped
      for (const ch of chambers) {
        if (rng() < 0.4) continue;
        if (ch.rw >= 7 && ch.rh >= 6) {
          const y = ch.ry + 1;
          for (let x = ch.rx + 2; x <= ch.rx + ch.rw - 3; x += 2) {
            if (!isFloor(at(x, y)) || nearCrit(x, y)) continue;
            set(x, y, T.CRYSTAL);
          }
        } else if (ch.rw >= 4 && ch.rh >= 4) {
          // closet-sized rooms get one corner stone (corners can't seal)
          const x = ch.rx + 1, y = ch.ry + 1;
          if (isFloor(at(x, y)) && !nearCrit(x, y)) set(x, y, T.CRYSTAL);
        }
      }
      // cramped maps: a few spaced singles so mirrors always glint
      for (let k = 0; k < 2; k++) {
        for (let attempt = 0; attempt < 30; attempt++) {
          const x = 3 + ((rng() * (W - 6)) | 0), y = 3 + ((rng() * (H - 6)) | 0);
          if (at(x, y) !== DF || nearCrit(x, y)) continue;
          let adj = false;
          for (let oy = -1; oy <= 1 && !adj; oy++) for (let ox = -1; ox <= 1 && !adj; ox++) {
            const t = at(x + ox, y + oy);
            if (t === DW || t === T.CRYSTAL || t === T.STONEWALL) adj = true;
          }
          if (adj) continue;
          set(x, y, T.CRYSTAL);
          break;
        }
      }
    }
    if (theme === "storm") {
      for (const ch of chambers) { // lightning pillars first (need open DF)
        if (ch.rw < 8 || ch.rh < 8 || rng() < 0.4) continue;
        const nP = 2 + ((rng() * 3) | 0);
        for (let i = 0; i < nP; i++) {
          const px = ch.rx + 2 + ((rng() * (ch.rw - 4)) | 0), py = ch.ry + 2 + ((rng() * (ch.rh - 4)) | 0);
          if (at(px, py) !== DF || nearCrit(px, py)) continue;
          if (Math.abs(px - (ch.rx + (ch.rw >> 1))) + Math.abs(py - (ch.ry + (ch.rh >> 1))) < 2) continue;
          let adj = false;
          for (let oy = -1; oy <= 1 && !adj; oy++) for (let ox = -1; ox <= 1 && !adj; ox++) {
            const t = at(px + ox, py + oy);
            if (t === DW || t === T.CRYSTAL || t === T.STONEWALL) adj = true;
          }
          if (adj) continue;
          set(px, py, DW);
        }
      }
      patch(T.TOWNSTONE, 2, 3, 3);
      for (let i = 0; i < 6; i++) {
        const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
        if (at(x, y) === DF && !nearCrit(x, y)) set(x, y, T.RUBBLE);
      }
    }
    if (theme === "tomb") {
      patch(T.SAND, 2, 4, 3);
      patch(T.BONE, 1, 2, 2);
      // royal sarcophagi in nearly every grand chamber
      for (const ch of chambers) {
        if (ch.rw < 6 || ch.rh < 6 || rng() < 0.25) continue;
        const sx = ch.rx + 1 + ((rng() * Math.max(1, ch.rw - 4)) | 0);
        if (isFloor(at(sx, ch.ry + 1)) && isFloor(at(sx + 1, ch.ry + 1))) { set(sx, ch.ry + 1, T.STONEWALL); set(sx + 1, ch.ry + 1, T.STONEWALL); }
        else if (isFloor(at(sx, ch.ry + ch.rh - 2)) && isFloor(at(sx + 1, ch.ry + ch.rh - 2))) { set(sx, ch.ry + ch.rh - 2, T.STONEWALL); set(sx + 1, ch.ry + ch.rh - 2, T.STONEWALL); }
      }
      for (let i = 0; i < 6; i++) {
        const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
        if (at(x, y) === DF && !nearCrit(x, y)) set(x, y, T.RUBBLE);
      }
    }
    if (theme === "mirage") {
      // luxurious sand palace: pale-stone courts, inlaid floors, lamp pillars
      // (walls bake as banded sandstone via the theme base)
      patch(T.TOWNSTONE, 2, 3, 3);
      patch(T.PLANKS, 1, 2, 1);
      for (let k = 0; k < 8; k++) {
        for (let attempt = 0; attempt < 30; attempt++) {
          const x = 3 + ((rng() * (W - 6)) | 0), y = 3 + ((rng() * (H - 6)) | 0);
          if (at(x, y) !== DF || nearCrit(x, y)) continue;
          let ring = true;
          for (let ay = -1; ay <= 1 && ring; ay++) for (let ax = -1; ax <= 1 && ring; ax++) {
            if (!ax && !ay) continue;
            if (!isFloor(at(x + ax, y + ay))) ring = false;
          }
          if (!ring) continue;
          set(x, y, T.LANTERN);
          break;
        }
      }
    }
    if (theme === "clockwork") {
      // brass gear-grid: regular wall teeth in big chambers, never sealing
      let gearPlaced = 0;
      const gearN = 6 + (level >> 1);
      for (const ch of chambers) {
        if (ch.rw < 8 || ch.rh < 8) continue;
        for (let gy = ch.ry + 2; gy <= ch.ry + ch.rh - 3; gy += 4) {
          for (let gx = ch.rx + 2; gx <= ch.rx + ch.rw - 3; gx += 4) {
            if (Math.abs(gx - (ch.rx + (ch.rw >> 1))) + Math.abs(gy - (ch.ry + (ch.rh >> 1))) < 2) continue;
            if (at(gx, gy) !== DF || nearCrit(gx, gy)) continue;
            let adj = false;
            for (let oy = -1; oy <= 1 && !adj; oy++) for (let ox = -1; ox <= 1 && !adj; ox++) {
              if (!ox && !oy) continue;
              const t = at(gx + ox, gy + oy);
              if (t === DW || t === T.CRYSTAL || t === T.STONEWALL) adj = true;
            }
            if (adj) continue;
            set(gx, gy, DW);
            gearPlaced++;
          }
        }
      }
      // maze maps have no grand chambers: top up with lone teeth in open ground
      for (let k = gearPlaced; k < gearN; k++) {
        for (let attempt = 0; attempt < 40; attempt++) {
          const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
          if (at(x, y) !== DF || nearCrit(x, y)) continue;
          let adj = false;
          for (let oy = -1; oy <= 1 && !adj; oy++) for (let ox = -1; ox <= 1 && !adj; ox++) {
            if (!ox && !oy) continue;
            const t = at(x + ox, y + oy);
            if (t === DW || t === T.CRYSTAL || t === T.STONEWALL) adj = true;
          }
          if (adj) continue;
          set(x, y, DW);
          break;
        }
      }
      for (let i = 0; i < 6; i++) {
        const x = 2 + ((rng() * (W - 4)) | 0), y = 2 + ((rng() * (H - 4)) | 0);
        if (at(x, y) === DF && !nearCrit(x, y)) set(x, y, T.RUBBLE);
      }
    }
    if (theme === "flesh") {
      patch(T.FLESH, 2, 4, 3 + ((rng() * 2) | 0));
      patch(T.BONE, 1, 2, 2);
      // blood lakes with a pale spine across (the crossing)
      const lakes = 1 + (rng() < 0.5 ? 1 : 0) + (level >= 8 ? 1 : 0);
      for (let i = 0; i < lakes; i++) {
        let done = false;
        for (let attempt = 0; attempt < 14 && !done; attempt++) {
          const lw = 4 + ((rng() * 4) | 0), lh = 4 + ((rng() * 3) | 0);
          const lx0 = 3 + ((rng() * Math.max(1, W - lw - 6)) | 0), ly0 = 3 + ((rng() * Math.max(1, H - lh - 6)) | 0);
          let clear = true;
          for (let y = ly0 - 1; y < ly0 + lh + 1 && clear; y++) for (let x = lx0 - 1; x < lx0 + lw + 1 && clear; x++) {
            if (!isFloor(at(x, y)) || nearCrit(x, y)) clear = false;
          }
          if (!clear) continue;
          for (let y = ly0; y < ly0 + lh; y++) for (let x = lx0; x < lx0 + lw; x++) set(x, y, T.BLOOD);
          const jy = ly0 + ((rng() * lh) | 0);
          for (let x = lx0 - 1; x <= lx0 + lw; x++) set(x, jy, T.TOWNSTONE);
          done = true;
        }
        if (!done) { // cramped crypts: stamp small oozes so flesh always bleeds
          for (let k = 0; k < 2; k++) {
            for (let attempt = 0; attempt < 20; attempt++) {
              const ox = 3 + ((rng() * (W - 6)) | 0), oy = 3 + ((rng() * (H - 6)) | 0);
              let clear2 = true;
              for (let ay = 0; ay < 2 && clear2; ay++) for (let ax = 0; ax < 2 && clear2; ax++) {
                if (!isFloor(at(ox + ax, oy + ay)) || nearCrit(ox + ax, oy + ay)) clear2 = false;
              }
              if (!clear2) continue;
              // ring must be open floor: a 2x2 solid with a walkable
              // surround can never seal (there is always a way around it)
              let ring = true;
              for (let ay = -1; ay <= 2 && ring; ay++) for (let ax = -1; ax <= 2 && ring; ax++) {
                if (ax >= 0 && ax < 2 && ay >= 0 && ay < 2) continue;
                if (!isFloor(at(ox + ax, oy + ay))) ring = false;
              }
              if (!ring) continue;
              for (let ay = 0; ay < 2; ay++) for (let ax = 0; ax < 2; ax++) set(ox + ax, oy + ay, T.BLOOD);
              break;
            }
          }
        }
      }
    }
    // v17 hell set pieces: abyss grows bone spikes + crystal teeth, inferno
    // raises obsidian fangs around ember vents — all ring-checked singletons
    // so routes can never seal.
    if (theme === "abyss" || theme === "inferno") {
      const fang = theme === "abyss" ? T.CRYSTAL : T.STONEWALL;
      const spikes = theme === "abyss" ? 5 + ((rng() * 3) | 0) : 3 + ((rng() * 2) | 0);
      for (let k = 0; k < spikes; k++) {
        for (let attempt = 0; attempt < 20; attempt++) {
          const ox = 3 + ((rng() * (W - 6)) | 0), oy = 3 + ((rng() * (H - 6)) | 0);
          if (!isFloor(at(ox, oy)) || nearCrit(ox, oy)) continue;
          let ring = true;
          for (let ay = -1; ay <= 1 && ring; ay++) for (let ax = -1; ax <= 1 && ring; ax++) {
            if (!ax && !ay) continue;
            if (!isFloor(at(ox + ax, oy + ay))) ring = false;
          }
          if (!ring) continue;
          set(ox, oy, fang);
          break;
        }
      }
      if (theme === "abyss") patch(T.BONE, 2, 3, 2 + ((rng() * 2) | 0));
      else patch(T.ASH, 2, 4, 2 + ((rng() * 2) | 0));
    }
    // ancient detail: the deep dark decorates everything (crystals, bone,
    // rubble, extra firelight) so depth feels earned
    if (level >= 8 && theme !== "abyss" && theme !== "shadow" && theme !== "mirror") {
      let placed = 0, guard = 0;
      while (placed < 3 && guard++ < 40) {
        const x = 3 + ((rng() * (W - 6)) | 0), y = 3 + ((rng() * (H - 6)) | 0);
        if (at(x, y) !== DF || nearCrit(x, y)) continue;
        let adj = false;
        for (let oy = -1; oy <= 1 && !adj; oy++) for (let ox = -1; ox <= 1 && !adj; ox++) {
          const t = at(x + ox, y + oy);
          if (t === DW || t === T.CRYSTAL) adj = true;
        }
        if (adj) continue;
        set(x, y, T.CRYSTAL);
        placed++;
      }
    }
    // legacy single-tile hazard pools (kept for ember/flooded shallow floors)
    const poolTile = theme === "ember" ? T.LAVA : theme === "flooded" ? T.WATER : null;
    if (poolTile && level < 5) {
      for (let i = 0; i < 5; i++) {
        const x = 3 + ((rng() * (W - 6)) | 0), y = 3 + ((rng() * (H - 6)) | 0);
        if (at(x, y) !== DF || nearCrit(x, y)) continue;
        let ok = true;
        for (let oy = -1; oy <= 1 && ok; oy++) for (let ox = -1; ox <= 1 && ok; ox++) if (!isFloor(at(x + ox, y + oy))) ok = false;
        if (ok) set(x, y, poolTile);
      }
    }
   // portal: boss-room corner, nudged onto real floor if decor took the tile
   let portalPos = { x: bossR.rx + 1, y: bossR.ry + 1 };
   if (!isFloor(at(portalPos.x, portalPos.y)) || (portalPos.x === bossPos.x && portalPos.y === bossPos.y)) {
     outer: for (let rad = 1; rad <= 3; rad++) for (let oy = -rad; oy <= rad; oy++) for (let ox = -rad; ox <= rad; ox++) {
       const x = bossPos.x + ox, y = bossPos.y + oy;
       if (isFloor(at(x, y)) && !(x === bossPos.x && y === bossPos.y)) { portalPos = { x, y }; break outer; }
     }
   }
    // FINAL GUARANTEE: every floor bakes a reachable way-down portal. Decor
    // solids (shelves / vanities / sarcophagi / gear teeth) are all gapped or
    // singleton-ringed and skip near-crit tiles, so this almost never fires —
    // but if any theme ever seals the boss wing, cut straight through here
    // rather than strand the way down on an unreachable tile.
    try {
      const _px = portalPos.x | 0, _py = portalPos.y | 0;
      if (_px >= 1 && _py >= 1 && _px < W - 1 && _py < H - 1) {
        if (!isFloor(at(_px, _py))) set(_px, _py, DF);
        portalPos = { x: _px, y: _py };
        const _rd = floodFrom(entrySeed.x, entrySeed.y);
        if (_rd[_py * W + _px] < 0) carveCurve(entrySeed.x, entrySeed.y, _px, _py, 1);
      }
    } catch (ePortalFix) {}
   // torches along walls — fire themes blaze, ice glimmers sparse, deep
   // crystal themes glow brighter
    const torchBase = { ember: 30, inferno: 34, shadow: 16, abyss: 30, glacier: 14, flooded: 20, library: 26, briar: 22, hive: 24, wreck: 20, mirror: 30, storm: 36, tomb: 26, clockwork: 32, flesh: 22, grove: 24, leviathan: 22, mirage: 52, roothollow: 30 }[theme] ?? 24;
    const nT = Math.min(120, Math.round((torchBase + Math.min(12, level)) * Math.min(2.6, areaK)));
    for (let i = 0; i < nT; i++) {
      const x = 1 + ((rng() * (W - 2)) | 0), y = 1 + ((rng() * (H - 2)) | 0);
      if (at(x, y) !== DW) continue;
      if (at(x + 1, y) === DF || at(x - 1, y) === DF || at(x, y + 1) === DF || at(x, y - 1) === DF) tiles[y * W + x] = T.TORCH;
    }
    // chests: middle chambers + a vault cache in the second-farthest room
    // (+ a sealed deep vault past level 8). Chest tiles are nudged onto real
    // floor so lake stamps can never bury one inside a lava lake.
    const floorNear = (x, y) => {
      if (isFloor(at(x, y))) return { x, y };
      for (let rad = 1; rad <= 3; rad++) for (let oy = -rad; oy <= rad; oy++) for (let ox = -rad; ox <= rad; ox++) {
        if (isFloor(at(x + ox, y + oy))) return { x: x + ox, y: y + oy };
      }
      return null;
    };
    // Rule: chest count follows district count — big delves pay more caches
    // (spread across wings, never clustered at the start).
    const _midPool = chambers.filter((_, i) => i !== 0 && i !== bi);
    // spread: stride through the pool so caches land in different wings
    const mids = [];
    if (_midPool.length) {
      const want = Math.min(_midPool.length, 6 + ((rng() * 4) | 0));
      const stride = Math.max(1, Math.floor(_midPool.length / Math.max(1, want)));
      for (let k = 0, idx = 0; k < want && idx < _midPool.length; k++, idx += stride) mids.push(_midPool[idx % _midPool.length]);
      // top up from anywhere if striding under-filled
      for (let k = 0; mids.length < want && k < _midPool.length; k++) if (!mids.includes(_midPool[k])) mids.push(_midPool[k]);
    }
    const chests = [];
    // Mimic tiers by effective depth (delve remoteness + floors down): early
    // delves lie small, deep delves hunger big. Vault caches run one step
    // stronger. Returns a mob kind string or null (never a bare boolean, so
    // old `mimic:true` saves still read as the classic middle tooth).
    const mimicEffFor = () => {
      try {
        const ex = cx * 16 + 8, ey = cy * 16 + 8;
        const depth = Math.max(1, 1 + Math.floor(distOrigin(ex, ey) / 120));
        return Math.max(1, depth + (level | 0 || 1) - 1);
      } catch (e) { return Math.max(1, level | 0 || 1); }
    };
    const pickMimicKind = (tierRoll, eff, vault) => {
      let t = tierRoll;
      if (vault) t = Math.min(0.99, t * 0.75 + 0.18); // vaults hunger one step up
      if (eff <= 2) return t < 0.70 ? "lesser_mimic" : "mimic";
      if (eff <= 5) {
        if (t < 0.25) return "lesser_mimic";
        if (t < 0.75) return "mimic";
        return "greater_mimic";
      }
      if (eff <= 7) {
        if (t < 0.20) return "mimic";
        if (t < 0.70) return "greater_mimic";
        return "mimic_devourer";
      }
      if (t < 0.30) return "greater_mimic";
      return "mimic_devourer";
    };
    const eff0 = mimicEffFor();
    mids.forEach((rm, i) => {
      const spot = floorNear(rm.rx + 1, rm.ry + 1);
      // some dungeon chests are mimics: identical to look at, hungry inside.
      // Sealed deep vaults are always the real thing.
      if (spot) {
        const h = hash2(cx * 13 + i * 7, cy * 17 + level * 3);
        const kind = h < 0.22 ? pickMimicKind(hash2(cx * 31 + i * 13, cy * 37 + level * 5), eff0, false) : null;
        chests.push({ id: `${id}_ch${i}`, type: "chest", x: spot.x, y: spot.y, opened: false, loot: null, mimic: kind });
      }
    });
    // Vein caches: a few far branch-end pockets hide a chest, so dead ends pay.
    try {
      const far = pockets
        .map((p) => ({ p, d: (p.x - entryPos.x) * (p.x - entryPos.x) + (p.y - entryPos.y) * (p.y - entryPos.y) }))
        .sort((a, b) => b.d - a.d)
        .slice(0, Math.min(3, pockets.length));
      far.forEach((e, k) => {
        const spot = floorNear(e.p.x, e.p.y);
        if (!spot) return;
        if (chests.some((c) => c && Math.hypot(c.x - spot.x, c.y - spot.y) < 3)) return;
        const h = hash2(cx * 61 + k * 17, cy * 59 + level * 11);
        const kind = h < 0.22 ? pickMimicKind(hash2(cx * 67 + k * 19, cy * 71 + level * 13), eff0, false) : null;
        chests.push({ id: `${id}_chb${k}`, type: "chest", x: spot.x, y: spot.y, opened: false, loot: null, mimic: kind });
      });
    } catch (eVeinChest) {}
    if (chambers.length > 2) {
      let vi = -1, vd = -1;
      for (let i = 0; i < chambers.length; i++) {
        if (i === bi) continue;
        const c = center(chambers[i]);
        const d = (c.x - e0.x) * (c.x - e0.x) + (c.y - e0.y) * (c.y - e0.y);
        if (d > vd && d < bd) { vd = d; vi = i; }
      }
      if (vi >= 0) {
        const spot = floorNear(chambers[vi].rx + 1, chambers[vi].ry + 1);
        if (spot) {
          const h = hash2(cx * 19, cy * 23 + level);
          const kind = h < 0.15 ? pickMimicKind(hash2(cx * 43 + level * 7, cy * 47 + 3), eff0, true) : null;
          chests.push({ id: `${id}_chv`, type: "chest", x: spot.x, y: spot.y, opened: false, loot: null, mimic: kind });
        }
      }
      // deep delves seal a second vault in the boss room's far corner
      if (level >= 8) {
        const spot = floorNear(bossR.rx + bossR.rw - 2, bossR.ry + bossR.rh - 2);
        if (spot && !(spot.x === portalPos.x && spot.y === portalPos.y)) chests.push({ id: `${id}_chd`, type: "chest", x: spot.x, y: spot.y, opened: false, loot: "deep" });
      }
    }
    const [dName0, dLore0] = DUNGEON_NAMES[theme] || DUNGEON_NAMES.crypt;
    // v19 god-delve: the Supreme Overlord's special dungeon — same name every
    // level down, never a lying gate (the way down is always honest here).
    const dName = isGodDelve ? "Supreme Overlord's Dungeon" : dName0;
    const dLore = isGodDelve ? "The castle heart opens into the dark below. Something fallen waits at the end." : dLore0;
    // A few delves lie about the way down itself: the boss-room portal is a
    // Threshold Devourer wearing a 🌀. E (or a swing) shows the teeth — and
    // the real portal shimmers open behind them.
    let portalMimic = null;
    try {
      // the Hollow has no way down at all — nothing lies about it either.
      if (!isGodDelve && !isGrove && hash2(cx * 51 + level * 7, cy * 53 + level * 11) < 0.18) portalMimic = "portal_devourer";
    } catch (e) { portalMimic = null; }

    let _mFurn = null;
    try { if (theme === "mirage") { const _dd = { w: W, h: H, tiles, rooms: chambers, chambers, entryPos, bossPos, portalPos, chests, floorT: DF, cx, cy, theme, baseId: String(id).replace(/_L\d+$/, "") }; _mFurn = mirageFurnFor(cx, cy, _dd); } } catch (eMF) { _mFurn = null; }
    // Root Hollow fallback (genGroveHollow threw — should never happen):
    // stamp the spirit village into whatever layout baked and take the way
    // down away — the Hollow is one floor, entered and left by the roots.
    let _gShape = null;
    try {
      if (isGrove && window.Grove && window.Grove.shapeFloor) {
        const _gd = { w: W, h: H, tiles, rooms: chambers, chambers, entryPos, bossPos, portalPos, chests, floorT: DF, cx, cy, theme, baseId: String(id).replace(/_L\d+$/, "") };
        _gShape = window.Grove.shapeFloor(_gd);
      }
    } catch (eG) { _gShape = null; }
    return { id, baseId: String(id).replace(/_L\d+$/, ""), cx, cy, level, name: dName, lore: dLore, theme, mode, w: W, h: H, tiles, rooms: chambers, entryPos, bossPos, portalPos: (_gShape ? null : portalPos), bossId: `${id}_boss`, chests, furn: (_gShape && _gShape.furn ? _gShape.furn : _mFurn), grove: (_gShape && _gShape.grove ? _gShape.grove : undefined), portalMimic, portalMimicRevealed: false, enriched: false, wallT: DW, floorT: DF, tbv: 1, v: window.CFG.SAVE_VERSION };
  }
  // v326 Mirage palace furnishing: the castle reads as a large palace, not an
  // empty halls map — zoned rooms with real furniture (dining sets, bedrooms,
  // kitchen, bath, library, lounge + a throne room). Furniture is a visual
  // overlay (walk-through, like overworld furniture): it never seals routes,
  // so no connectivity repair is needed. Deterministic per delve (own salted
  // rng), so fresh bakes and backfills agree tile-for-tile.
  function mirageFurnFor(cx, cy, d) {
    try {
      if (!d || typeof d !== "object") return [];
      const rooms = (Array.isArray(d.rooms) && d.rooms.length ? d.rooms : (Array.isArray(d.chambers) && d.chambers.length ? d.chambers : null));
      if (!rooms || !rooms.length) return [];
      const W = d.w | 0, H = d.h | 0, tiles = d.tiles;
      if (!(W > 0 && H > 0 && tiles && tiles.length === W * H)) return [];
      const T = window.CFG.T;
      const FLOOR_OK = {};
      try { FLOOR_OK[d.floorT] = true; } catch (e) {}
      FLOOR_OK[T.SAND] = true; FLOOR_OK[T.TOWNSTONE] = true; FLOOR_OK[T.PLANKS] = true;
      const at = (x, y) => ((x >= 1 && y >= 1 && x < W - 1 && y < H - 1) ? tiles[y * W + x] : null);
      const isFloor = (x, y) => { try { const t = at(x, y); return t != null && !!FLOOR_OK[t]; } catch (e) { return false; } };
      let s = ((hash2((cx | 0) * 31 + 977, (cy | 0) * 57 + 613) * 1e9) | 0) || 1;
      const rng = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)) >>> 0; return (s >>> 0) / 4294967296; };
      const out = [];
      const occ = new Set();
      const k2 = (x, y) => x + "," + y;
      try {
        if (d.entryPos) occ.add(k2(d.entryPos.x | 0, d.entryPos.y | 0));
        if (d.bossPos) occ.add(k2(d.bossPos.x | 0, d.bossPos.y | 0));
        if (d.portalPos) occ.add(k2(d.portalPos.x | 0, d.portalPos.y | 0));
        for (const c of (d.chests || [])) if (c) occ.add(k2(c.x | 0, c.y | 0));
      } catch (e) {}
      const blocked = (x, y) => {
        if (!isFloor(x, y)) return true;
        if (occ.has(k2(x, y))) return true;
        return false;
      };
      const place = (kind, x, y) => {
        try {
          x |= 0; y |= 0;
          if (blocked(x, y)) return false;
          out.push({ x, y, kind, gx: x, gy: y });
          occ.add(k2(x, y));
          return true;
        } catch (e) { return false; }
      };
      const placeNear = (kind, x, y, r) => {
        try {
          x |= 0; y |= 0; r = Math.max(1, r | 0 || 2);
          if (place(kind, x, y)) return true;
          for (let rad = 1; rad <= r; rad++) for (let oy = -rad; oy <= rad; oy++) for (let ox = -rad; ox <= rad; ox++) {
            if (Math.max(Math.abs(ox), Math.abs(oy)) !== rad) continue;
            if (place(kind, x + ox, y + oy)) return true;
          }
        } catch (e) {}
        return false;
      };
      const centerOf = (ch) => ({ x: (ch.rx | 0) + ((ch.rw | 0) >> 1), y: (ch.ry | 0) + ((ch.rh | 0) >> 1) });
      let bi = 0;
      try {
        if (d.bossPos) for (let i = 0; i < rooms.length; i++) {
          const r = rooms[i];
          if ((d.bossPos.x | 0) >= r.rx && (d.bossPos.x | 0) < r.rx + r.rw && (d.bossPos.y | 0) >= r.ry && (d.bossPos.y | 0) < r.ry + r.rh) { bi = i; break; }
        }
      } catch (e) {}
      const ROLES = ["dining", "bedroom", "kitchen", "bath", "library", "lounge"];
      for (let i = 0; i < rooms.length; i++) {
        const ch = rooms[i];
        if (!ch || (ch.rw | 0) < 5 || (ch.rh | 0) < 5) continue;
        const c = centerOf(ch);
        if (i === 0) {
          placeNear("rug", c.x, c.y, 2);
          placeNear("lowtable", c.x, c.y + 1, 3);
          placeNear("stool", c.x - 1, c.y + 1, 3);
          placeNear("stool", c.x + 1, c.y + 1, 3);
          placeNear("candle", c.x - 2, c.y - 1, 3);
          placeNear("candle", c.x + 2, c.y - 1, 3);
          continue;
        }
        if (i === bi) {
          const bx = d.bossPos ? (d.bossPos.x | 0) : c.x, by = d.bossPos ? (d.bossPos.y | 0) : c.y;
          placeNear("throne", bx, by - 2, 4) || placeNear("throne", bx, by + 2, 4);
          placeNear("rug", bx, by, 3);
          placeNear("longtable", bx - 3, by + 1, 3);
          placeNear("longtable", bx + 3, by + 1, 3);
          placeNear("chair", bx - 3, by + 2, 3);
          placeNear("chair", bx + 3, by + 2, 3);
          placeNear("chair", bx - 2, by + 1, 3);
          placeNear("chair", bx + 2, by + 1, 3);
          placeNear("counter", bx - 4, by - 1, 4);
          placeNear("counter", bx + 4, by - 1, 4);
          placeNear("candle", bx - 1, by - 1, 3);
          placeNear("candle", bx + 1, by - 1, 3);
          placeNear("offering", bx, by - 3, 4);
          placeNear("lantern_f", bx - 4, by + 2, 4);
          placeNear("lantern_f", bx + 4, by + 2, 4);
          placeNear("shelf", ch.rx + 1, ch.ry + 1, 3);
          continue;
        }
        const role = ROLES[i % ROLES.length];
        if (role === "dining") {
          placeNear("longtable", c.x, c.y, 2);
          placeNear("chair", c.x - 2, c.y, 3); placeNear("chair", c.x + 2, c.y, 3);
          placeNear("chair", c.x, c.y - 1, 3); placeNear("chair", c.x, c.y + 1, 3);
          placeNear("counter", c.x + 3, c.y - 2, 3);
          placeNear("candle", c.x - 1, c.y - 1, 3);
          placeNear("rug", c.x, c.y + 2, 3);
          if (rng() < 0.5) placeNear("stool", c.x - 3, c.y + 1, 3);
        } else if (role === "bedroom") {
          placeNear("bed", c.x - 2, c.y - 1, 3);
          placeNear("rug", c.x, c.y + 1, 3);
          placeNear("stool", c.x + 2, c.y, 3);
          placeNear("chair", c.x + 1, c.y - 2, 3);
          placeNear("candle", c.x - 1, c.y, 3);
          placeNear("screen", c.x + 3, c.y + 1, 3);
          placeNear("lowtable", c.x + 1, c.y + 2, 3);
          if (rng() < 0.5) placeNear("shelf", c.x - 3, c.y + 2, 3);
        } else if (role === "kitchen") {
          placeNear("hearth", c.x, c.y - 2, 3);
          placeNear("counter", c.x - 2, c.y, 3);
          placeNear("counter", c.x + 2, c.y, 3);
          placeNear("crate", c.x - 3, c.y + 2, 3);
          placeNear("barrel", c.x + 3, c.y + 2, 3);
          placeNear("kettle", c.x, c.y + 1, 3);
          placeNear("stool", c.x + 1, c.y + 2, 3);
          placeNear("candle", c.x - 1, c.y - 1, 3);
        } else if (role === "bath") {
          placeNear("pool", c.x, c.y, 2);
          placeNear("towel", c.x + 1, c.y + 1, 3);
          placeNear("screen", c.x - 2, c.y + 1, 3);
          placeNear("candle", c.x - 1, c.y - 2, 3);
          placeNear("mat", c.x + 2, c.y - 1, 3);
          placeNear("stool", c.x - 1, c.y + 2, 3);
        } else if (role === "library") {
          placeNear("shelf", c.x - 2, c.y - 2, 3);
          placeNear("shelf", c.x + 2, c.y - 2, 3);
          placeNear("lowtable", c.x, c.y, 2);
          placeNear("stool", c.x - 1, c.y + 1, 3);
          placeNear("stool", c.x + 1, c.y + 1, 3);
          placeNear("candle", c.x, c.y - 1, 3);
          placeNear("rug", c.x, c.y + 2, 3);
        } else {
          placeNear("lowtable", c.x, c.y, 2);
          placeNear("stool", c.x - 1, c.y, 2);
          placeNear("stool", c.x + 1, c.y, 2);
          placeNear("rug", c.x, c.y + 1, 2);
          placeNear("mat", c.x - 2, c.y - 1, 3);
          placeNear("kettle", c.x + 2, c.y + 1, 3);
          placeNear("candle", c.x, c.y - 2, 3);
        }
        if (rng() < 0.6) { const sx = (ch.rx|0)+1+(((rng()*Math.max(1,(ch.rw|0)-2))|0)); const sy=(ch.ry|0)+1+(((rng()*Math.max(1,(ch.rh|0)-2))|0)); place("candle", sx, sy); }
        if (rng() < 0.4) { const sx = (ch.rx|0)+1+(((rng()*Math.max(1,(ch.rw|0)-2))|0)); const sy=(ch.ry|0)+1+(((rng()*Math.max(1,(ch.rh|0)-2))|0)); place("mat", sx, sy); }
      }
      return out;
    } catch (e) { return []; }
  }
  function ensureMirageFurn(d) {
    try {
      if (!d || typeof d !== "object") return false;
      const isPalace = (d.theme === "mirage") || /_M(_L\d+)?$/.test(String(d.baseId || d.id || ""));
      if (!isPalace) return false;
      if (Array.isArray(d.furn) && d.furn.length) return false;
      const cx = (d.cx != null ? d.cx : 0), cy = (d.cy != null ? d.cy : 0);
      const furn = mirageFurnFor(cx, cy, d);
      if (!furn || !furn.length) return false;
      d.furn = furn;
      return true;
    } catch (e) { return false; }
  }

  // Portal guarantee for loaded saves: EVERY floor must have a reachable
  // way-down portal on walkable boss-room ground. Fresh bakes always set one
  // (see the genDungeonInterior final guarantee), but very old saves may lack
  // portalPos, hold one on a wall / hazard / out of bounds, share the boss
  // tile, or stand cut off from entry. Repair in place: pick boss-room ground,
  // stamp floor under it, and carve through if decor ever sealed the wing.
  function backfillPortal(d) {
    try {
      if (!d || typeof d !== "object") return false;
      // Root Hollow has no way down by design (single floor, stairs out) —
      // never "repair" a portal into it.
      try { if (d.theme === "roothollow" || /_G(_L\d+)?$/.test(String(d.baseId || d.id || ""))) return false; } catch (eG) {}
      const rooms = (Array.isArray(d.rooms) && d.rooms.length ? d.rooms : (Array.isArray(d.chambers) && d.chambers.length ? d.chambers : null));
      const W = d.w | 0, H = d.h | 0, tiles = d.tiles;
      const hasTiles = (W > 0 && H > 0 && tiles && tiles.length === W * H);
      // No tilemap (corrupt record): at least ensure a portal object exists.
      if (!hasTiles) {
        if (!d.portalPos && rooms && rooms.length) {
          const b = rooms[rooms.length - 1];
          d.portalPos = { x: (b.rx | 0) + 1, y: (b.ry | 0) + 1 };
          return true;
        }
        return false;
      }
      let SOLID = null, floorTile = null;
      try { SOLID = (window.CFG && window.CFG.SOLID) || null; } catch (eS) { SOLID = null; }
      try { floorTile = (d.floorT != null ? d.floorT : (d.tiles ? null : null)); } catch (eF) { floorTile = null; }
      if (floorTile == null) { try { floorTile = window.CFG.T.DFLOOR; } catch (eF2) { floorTile = 13; } }
      const inB = (x, y) => x >= 1 && y >= 1 && x < W - 1 && y < H - 1;
      const solidAt = (x, y) => {
        if (!inB(x, y)) return true;
        const t = tiles[y * W + x];
        try { if (SOLID && SOLID.has(t)) return true; } catch (e) { }
        // treat an unknown / null tile as solid so the portal never sits in it
        if (t == null) return true;
        return false;
      };
      const sameTile = (a, b) => !!(a && b && (a.x | 0) === (b.x | 0) && (a.y | 0) === (b.y | 0));
      // entry for the reachability flood (derive from rooms[0] if missing)
      let ex = null, ey = null;
      try {
        if (d.entryPos && isFinite(d.entryPos.x) && isFinite(d.entryPos.y)) { ex = d.entryPos.x | 0; ey = d.entryPos.y | 0; }
        else if (rooms && rooms.length) { ex = (rooms[0].rx | 0) + ((rooms[0].rw | 0) >> 1); ey = (rooms[0].ry | 0) + ((rooms[0].rh | 0) >> 1); }
      } catch (eE) { }
      const flood = (sx, sy) => {
        const dist = new Int32Array(W * H).fill(-1);
        if (sx == null || !inB(sx, sy) || solidAt(sx, sy)) return dist;
        const q = [sy * W + sx]; dist[sy * W + sx] = 0;
        let head = 0;
        while (head < q.length) {
          const cur = q[head++], cx0 = cur % W, cy0 = (cur / W) | 0, dd = dist[cur];
          if (cx0 > 1 && dist[cur - 1] < 0 && !solidAt(cx0 - 1, cy0)) { dist[cur - 1] = dd + 1; q.push(cur - 1); }
          if (cx0 < W - 2 && dist[cur + 1] < 0 && !solidAt(cx0 + 1, cy0)) { dist[cur + 1] = dd + 1; q.push(cur + 1); }
          if (cy0 > 1 && dist[cur - W] < 0 && !solidAt(cx0, cy0 - 1)) { dist[cur - W] = dd + 1; q.push(cur - W); }
          if (cy0 < H - 2 && dist[cur + W] < 0 && !solidAt(cx0, cy0 + 1)) { dist[cur + W] = dd + 1; q.push(cur + W); }
        }
        return dist;
      };
      const portalOk = (reach) => {
        try {
          const pp = d.portalPos;
          if (!pp || !isFinite(pp.x) || !isFinite(pp.y)) return false;
          const px = pp.x | 0, py = pp.y | 0;
          if (!inB(px, py) || solidAt(px, py)) return false;
          if (sameTile(pp, d.bossPos)) return false;
          if (reach && reach[py * W + px] < 0) return false;
          return true;
        } catch (e) { return false; }
      };
      let reach = null;
      try { reach = (ex != null) ? flood(ex, ey) : null; } catch (e) { reach = null; }
      if (portalOk(reach)) return false;
      // pick the boss room: the room holding bossPos, else farthest from entry
      let bossR = null;
      try {
        if (rooms && rooms.length) {
          if (d.bossPos && isFinite(d.bossPos.x)) {
            const bx = d.bossPos.x | 0, by = d.bossPos.y | 0;
            for (const r of rooms) {
              if (bx >= r.rx && bx < r.rx + r.rw && by >= r.ry && by < r.ry + r.rh) { bossR = r; break; }
            }
          }
          if (!bossR) {
            let bd = -1;
            const ax = (ex != null ? ex : 0), ay = (ey != null ? ey : 0);
            for (const r of rooms) {
              const cx0 = (r.rx | 0) + ((r.rw | 0) >> 1), cy0 = (r.ry | 0) + ((r.rh | 0) >> 1);
              const dd = (cx0 - ax) * (cx0 - ax) + (cy0 - ay) * (cy0 - ay);
              if (dd > bd) { bd = dd; bossR = r; }
            }
          }
          if (!bossR) bossR = rooms[rooms.length - 1];
        }
      } catch (e) { bossR = null; }
      const notBoss = (x, y) => {
        try { if (d.bossPos && (x | 0) === (d.bossPos.x | 0) && (y | 0) === (d.bossPos.y | 0)) return false; } catch (e) { }
        return true;
      };
      let spot = null;
      // 1) boss-room corner (the fresh-bake home)
      try {
        if (bossR) {
          const cx = (bossR.rx | 0) + 1, cy = (bossR.ry | 0) + 1;
          if (inB(cx, cy) && !solidAt(cx, cy) && notBoss(cx, cy)) spot = { x: cx, y: cy };
        }
      } catch (e) { }
      // 2) ring around the boss (stays in the boss wing, off the boss tile)
      if (!spot) {
        try {
          const bx = d.bossPos ? (d.bossPos.x | 0) : null, by = d.bossPos ? (d.bossPos.y | 0) : null;
          if (bx != null && by != null) {
            outer2: for (let rad = 1; rad <= 4; rad++) for (let oy = -rad; oy <= rad; oy++) for (let ox = -rad; ox <= rad; ox++) {
              const x = bx + ox, y = by + oy;
              if (!inB(x, y) || !notBoss(x, y) || solidAt(x, y)) continue;
              spot = { x, y }; break outer2;
            }
          }
        } catch (e) { }
      }
      // 3) sweep the boss room interior
      if (!spot && bossR) {
        try {
          for (let y = (bossR.ry | 0) + 1; y < (bossR.ry | 0) + (bossR.rh | 0) - 1 && !spot; y++) {
            for (let x = (bossR.rx | 0) + 1; x < (bossR.rx | 0) + (bossR.rw | 0) - 1 && !spot; x++) {
              if (!inB(x, y) || !notBoss(x, y) || solidAt(x, y)) continue;
              spot = { x, y };
            }
          }
        } catch (e) { }
      }
      // 4) any reachable floor on the map (prefer far from entry, like a boss wing)
      if (!spot && reach) {
        try {
          let bd2 = -1;
          for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
            if (solidAt(x, y) || !notBoss(x, y) || reach[y * W + x] < 0) continue;
            const dd = (ex != null) ? (x - ex) * (x - ex) + (y - ey) * (y - ey) : 0;
            if (dd > bd2) { bd2 = dd; spot = { x, y }; }
          }
        } catch (e) { }
      }
      // 5) last resort: boss-room corner stamped flat (even if it was a wall)
      if (!spot && bossR) spot = { x: (bossR.rx | 0) + 1, y: (bossR.ry | 0) + 1 };
      if (!spot) return false;
      d.portalPos = { x: spot.x | 0, y: spot.y | 0 };
      try { tiles[(spot.y | 0) * W + (spot.x | 0)] = floorTile; } catch (e) { }
      // sealed wing: cut the way down back to entry (H then V through rock)
      try {
        const r2 = flood(ex, ey);
        if (r2[(spot.y | 0) * W + (spot.x | 0)] < 0 && ex != null) {
          let x = ex, y = ey;
          const tx = spot.x | 0, ty = spot.y | 0;
          const carve = (cx, cy) => { if (cx >= 1 && cy >= 1 && cx < W - 1 && cy < H - 1) tiles[cy * W + cx] = floorTile; };
          while (x !== tx) { carve(x, y); x += Math.sign(tx - x); }
          while (y !== ty) { carve(x, y); y += Math.sign(ty - y); }
          carve(tx, ty);
        }
      } catch (e) { }
      return true;
    } catch (e) { }
    return false;
  }
  // v325 themed-base migration: delves baked before per-theme walls/floors
  // (tbv marker) get their interiors rebaked in place — same seed, same
  // rooms, new look. Preserves names/lore, opened chests and mimic reveals;
  // positions (entry/boss/portal) come from the fresh bake. No overworld
  // touch, so no terrain regen bump.
  function migrateDungeonBases(d, key, level) {
    try {
      if (!d || typeof d !== "object" || d.tbv) return false;
      const lv = Math.max(1, level | 0 || d.level | 0 || 1);
      let fresh = null;
      try {
        const prevDim = activeDim; activeDim = normDim(d.dim || "surf");
        try { fresh = genDungeonInterior(key || d.baseId || d.id, (d.cx != null ? d.cx : 0), (d.cy != null ? d.cy : 0), lv); }
        finally { activeDim = prevDim; }
      } catch (e) { return false; }
      if (!fresh || !fresh.tiles) return false;
      try {
        const opened = new Set();
        for (const c of (d.chests || [])) if (c && c.opened && c.id) opened.add(String(c.id));
        if (opened.size) for (const c of (fresh.chests || [])) if (c && c.id && opened.has(String(c.id))) c.opened = true;
      } catch (e) {}
      // v325: mirage keeps its fixed bake identity ("Mirage Castle") — never
      // inherit a programmatic lair name from a pre-skip enrichment.
      const isPalace = (fresh.theme === "mirage");
      for (const k of (isPalace ? ["namePool", "enriched", "bossName", "portalMimicRevealed"] : ["name", "lore", "namePool", "enriched", "bossName", "portalMimicRevealed"])) {
        try { if (d[k] !== undefined) fresh[k] = d[k]; } catch (e) {}
      }
      try { if (isPalace) { fresh.enriched = true; fresh.namePool = "fixed"; } } catch (e) {}
      try { if (d.depth != null) fresh.depth = d.depth; } catch (e) {}
      d.tiles = fresh.tiles; d.rooms = fresh.rooms; d.chambers = fresh.rooms;
      d.w = fresh.w; d.h = fresh.h;
      d.entryPos = fresh.entryPos; d.bossPos = fresh.bossPos; d.portalPos = fresh.portalPos;
      d.chests = fresh.chests; d.wallT = fresh.wallT; d.floorT = fresh.floorT;
      try { if (fresh.furn && fresh.furn.length) d.furn = fresh.furn; else ensureMirageFurn(d); } catch (eF) {}
      d.mode = fresh.mode; d.theme = fresh.theme; d.tbv = 1;
      return true;
    } catch (e) { return false; }
  }
  // Old Root Hollow bakes predate the peaceful open hollow (cavern rooms,
  // chests, torches): regrow them into the natural layout once, in place.
  // Preserves the true name/lore/enrichment; drops the dungeon hardware
  // (chests, portal, mimic) by design. Deterministic per delve, so every
  // session and co-delver converges on the same hollow.
  function repairGroveHollow(d, key, level) {
    try {
      if (!d || typeof d !== "object") return false;
      const bid = String(d.baseId || d.id || key || "");
      if (!/_G(_L\d+)?$/.test(bid)) return false;
      // v7 living hollow (dense teeming grove, open floor, deep foliage band):
      // old peaceful bakes regrow once so every Hollow becomes the big village.
      const needs = (d.mode !== 9) || (Array.isArray(d.chests) && d.chests.length) || !!d.portalPos || d.theme !== "roothollow" || !d.grove || ((d.grove && d.grove.v | 0) < 7) || (d.wallT !== (window.CFG.T.FOLIAGE));
      if (!needs) return false;
      let fresh = null;
      try {
        const prevDim = activeDim; activeDim = normDim(d.dim || "surf");
        try { fresh = genDungeonInterior(key || d.baseId || d.id, (d.cx != null ? d.cx : 0), (d.cy != null ? d.cy : 0), 1); }
        finally { activeDim = prevDim; }
      } catch (e) { return false; }
      if (!fresh || !fresh.tiles) return false;
      try {
        if (d.name) fresh.name = d.name;
        if (d.lore) fresh.lore = d.lore;
        if (d.enriched != null) fresh.enriched = d.enriched;
        if (d.namePool) fresh.namePool = d.namePool;
        if (d.bossName) fresh.bossName = d.bossName;
      } catch (e) {}
      try { fresh.depth = 1; } catch (e) {}
      d.tiles = fresh.tiles; d.rooms = fresh.rooms; d.chambers = fresh.rooms;
      d.w = fresh.w; d.h = fresh.h;
      d.entryPos = fresh.entryPos; d.bossPos = fresh.bossPos; d.portalPos = null;
      d.chests = []; d.furn = fresh.furn; d.grove = fresh.grove;
      d.portalMimic = null; d.portalMimicRevealed = false;
      d.mode = 9; d.theme = "roothollow"; d.depth = 1; d.tbv = 1;
      return true;
    } catch (e) { return false; }
  }
  async function getDungeon(id, cx, cy, level = 1, dim) {
    level = Math.max(1, level | 0 || 1);
    dim = normDim(dim == null ? activeDim : dim);
    const baseId = String(id).replace(/_L\d+$/, "");
    const key = level > 1 ? baseId + "_L" + level : baseId;
   const memKey = dungeonMemKey(key, dim);
   const baseMemKey = dungeonMemKey(baseId, dim);
    if (mem.dungeons.has(memKey)) {
      const _h = mem.dungeons.get(memKey);
      try { mem.dungeons.delete(memKey); mem.dungeons.set(memKey, _h); } catch (e) {}
      // Mem-hit path used to skip every repair: an old record without (or
      // with a bad) portalPos stayed portal-less forever once cached.
      try {
        if (_h && backfillPortal(_h)) {
          try {
            const _slot = (_h._slot || activeSlot);
            const _dim = normDim(_h.dim || dim);
            try { _h.dim = _dim; } catch (eD) { }
            dungeonStore(_slot, _dim).set(key, _h).catch(() => { });
          } catch (eS) { }
        }
      } catch (eB) { }
      try {
        if (_h && migrateDungeonBases(_h, key, level)) {
          try {
            const _slot = (_h._slot || activeSlot);
            const _dim = normDim(_h.dim || dim);
            dungeonStore(_slot, _dim).set(key, _h).catch(() => { });
          } catch (eS) { }
        }
      } catch (eB2) { }
      try {
        if (_h && repairGroveHollow(_h, key, level)) {
          try {
            const _slot = (_h._slot || activeSlot);
            const _dim = normDim(_h.dim || dim);
            dungeonStore(_slot, _dim).set(key, _h).catch(() => { });
          } catch (eS) { }
        }
      } catch (eG2) { }
      try { if (_h && ensureMirageFurn(_h)) { try { const _slot = (_h._slot || activeSlot); const _dim = normDim(_h.dim || dim); dungeonStore(_slot, _dim).set(key, _h).catch(() => { }); } catch (eS) { } } } catch (eF2) { }
      try {
        // v438 Courts of Sin: heal old lying-gate teeth on the Mistress's
        // own portal, even when the record was already cached.
        if (_h && _h.dim === "hell" && _h.portalMimic && window.Sin && window.Sin.isSinFloor && window.Sin.isSinFloor(_h)) {
          _h.portalMimic = null; _h.portalMimicRevealed = false;
          try { const _slot = (_h._slot || activeSlot); const _dim = normDim(_h.dim || dim); dungeonStore(_slot, _dim).set(key, _h).catch(() => { }); } catch (eS) { }
        }
      } catch (eN2) { }
      try {
        if (_h && (_h.theme === "mirage" || /_M(_L\d+)?$/.test(String(_h.baseId || ""))) && _h.name !== "Mirage Castle") {
          _h.name = "Mirage Castle";
          try { _h.lore = "A castle that should not be here. Silk air, veiled light \u2014 and somewhere, dancing feet."; } catch (eL) {}
          _h.enriched = true; _h.namePool = "fixed";
          try {
            const _slot = (_h._slot || activeSlot);
            const _dim = normDim(_h.dim || dim);
            dungeonStore(_slot, _dim).set(key, _h).catch(() => { });
          } catch (eS) { }
        }
      } catch (eN) { }
      return _h;
    }
    // Legacy bare-key entry (pre-dim): adopt it if its dim matches.
    try {
      if (mem.dungeons.has(key)) {
        const _legacy = mem.dungeons.get(key);
        if (_legacy && normDim(_legacy.dim || "surf") === dim) {
          mem.dungeons.delete(key); memSet(mem.dungeons, memKey, _legacy, MEM_MAX.dungeons);
          try {
            if (_legacy && backfillPortal(_legacy)) {
              try {
                const _slot2 = (_legacy._slot || activeSlot);
                const _dim2 = normDim(_legacy.dim || dim);
                try { _legacy.dim = _dim2; } catch (eD2) { }
                dungeonStore(_slot2, _dim2).set(key, _legacy).catch(() => { });
              } catch (eS2) { }
            }
          } catch (eB2) { }
          try { if (_legacy && ensureMirageFurn(_legacy)) { try { const _slot2b = (_legacy._slot || activeSlot); const _dim2b = normDim(_legacy.dim || dim); dungeonStore(_slot2b, _dim2b).set(key, _legacy).catch(() => { }); } catch (eS2b) { } } } catch (eFb) { }
          try { if (_legacy && repairGroveHollow(_legacy, key, level)) { try { const _slot2c = (_legacy._slot || activeSlot); const _dim2c = normDim(_legacy.dim || dim); dungeonStore(_slot2c, _dim2c).set(key, _legacy).catch(() => { }); } catch (eS2c) { } } } catch (eGb) { }
          return _legacy;
        }
      }
    } catch (e) {}
   const mySlot = activeSlot, myEpoch = epoch;
    let d = null;
     try { d = await dungeonStore(mySlot, dim).get(key); } catch (e) { }
    // Slot moved on while we waited: never hand back a detached unsaved
    // object (callers could mutate/save it into the wrong slot). Return the
    // stored record if we have one, else null so the caller aborts.
    if (activeSlot !== mySlot || epoch !== myEpoch) return d || null;
    if (!d) {
      // Synchronous generation reads the module dimension — set it for this
      // bake only (race-free: no await inside), then restore.
      const prevDim = activeDim; activeDim = dim;
      try { d = genDungeonInterior(key, cx ?? 0, cy ?? 0, level); }
      finally { activeDim = prevDim; }
      try { d.dim = dim; } catch (e) { }
      // deeper levels inherit the delve's true name/lore from level 1
      if (level > 1) {
        try {
          const base = mem.dungeons.get(baseMemKey) || await dungeonStore(mySlot, dim).get(baseId);
          if (base) {
            d.name = base.name || d.name; d.lore = base.lore || "";
            if (base.bossName) d.bossName = base.bossName;
            if (base.depth != null) d.depth = base.depth;
            d.enriched = !!base.enriched;
          }
        } catch (e) { }
      }
      try { await dungeonStore(mySlot, dim).set(key, d); } catch (e) { }
    }
    if (!d.dim) { try { d.dim = dim; } catch (e) { } }
    // depth was never assigned on older saves: derive dungeon tier from how
    // far the entrance lies from spawn (deeper dungeons lurk further out).
    // v19 god-delve: fixed depth 8 — Peter (eff 12+) waits on level 5, the
    // earlier floors muster other hell warlords on the way down.
    // v29 mirage castle (`_M`): fixed depth 4 — the dancer wakes at eff 4
    // (tier 4, boss lv ~50) no matter how near the desert lies.
    if (/_M(_L\d+)?$/.test(String(d.baseId || baseId || id || ""))) {
      try {
        if (d.depth !== 4 || d.theme !== "mirage") {
          d.depth = 4; d.theme = "mirage";
          try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { }
        }
      } catch (e) { }
    } else if (/_G(_L\d+)?$/.test(String(d.baseId || baseId || id || ""))) {
      // Root Hollow: a single peaceful hollow floor — depth 1, roothollow
      // always, open natural layout (old cavern bakes regrow on load).
      try {
        if (d.depth !== 1 || d.theme !== "roothollow") {
          d.depth = 1; d.theme = "roothollow";
          try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { }
        }
        if (d.portalMimic) {
          d.portalMimic = null; d.portalMimicRevealed = false;
          try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e2) { }
        }
        if (repairGroveHollow(d, key, 1)) {
          try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e3) { }
        }
      } catch (e) { }
    } else if (/_god(_L\d+)?$/.test(String(d.baseId || baseId || id || ""))) {
      try {
        if (d.depth !== 8) {
          d.depth = 8;
          try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { }
        }
        if (d.portalMimic) {
          d.portalMimic = null; d.portalMimicRevealed = false;
          try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e2) { }
        }
      } catch (e) { }
    } else if (d.depth == null) {
      try {
        const ex = (d.cx ?? cx ?? 0) * 16 + 8, ey = (d.cy ?? cy ?? 0) * 16 + 8;
        d.depth = Math.max(1, 1 + Math.floor(distOrigin(ex, ey) / 120));
        try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { }
      } catch (e) { d.depth = 1; }
    }
    if (d.level == null) d.level = level;
    if (!d.baseId) d.baseId = baseId;
    // old delves predate themes/modes: stamp them so pools + decor agree
    if (d.theme == null || d.mode == null) {
      try {
        if (d.theme == null) d.theme = dungeonThemeFor(d.cx ?? cx ?? 0, d.cy ?? cy ?? 0, d.level || level);
        if (d.mode == null) d.mode = 0;
        try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { }
      } catch (e) { if (d.theme == null) d.theme = "crypt"; if (d.mode == null) d.mode = 0; }
    }
    if (backfillPortal(d)) { try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { } }
    try { if (d && ensureMirageFurn(d)) { try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { } } } catch (e) {}
    try { if (d && migrateDungeonBases(d, key, level)) { try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { } } } catch (e) {}
    try {
      if (d && (d.theme === "mirage" || /_M(_L\d+)?$/.test(String(d.baseId || ""))) && d.name !== "Mirage Castle") {
        d.name = "Mirage Castle";
        try { d.lore = "A castle that should not be here. Silk air, veiled light \u2014 and somewhere, dancing feet."; } catch (e) {}
        d.enriched = true; try { d.namePool = "fixed"; } catch (e) {}
        try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { }
      }
    } catch (e) {}
    // hell delves wore overworld names before the hell weaver existed:
    // re-weave once (deterministic per delve) the records that were
    // enriched under the old pool. Bake-named delves ("Inferno Halls")
    // keep their names until natural enrichment renames them — same as
    // the surface. Deeper floors sync from the base on load (below), so
    // only level 1 needs the stamp. The god-delve is always the Supreme
    // Overlord's Dungeon: heal records that enrichment renamed under the
    // old pool (v204+ enrichment never touches it). Drowned mouths keep
    // their fixed names.
    if (dim === "hell" && level <= 1 && d && d.enriched && d.namePool !== "hell") {
      try {
        const _bid = String(baseId || "");
        if (/(_god)(_L\d+)?$/.test(_bid)) {
          let _fixed = false;
          if (d.name !== "Supreme Overlord's Dungeon") {
            d.name = "Supreme Overlord's Dungeon";
            d.lore = "The castle heart opens into the dark below. Something fallen waits at the end.";
            _fixed = true;
          }
          if (d.namePool !== "fixed") { d.namePool = "fixed"; _fixed = true; }
          if (_fixed) { try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e3) { } }
        } else if (!/(_w)(_L\d+)?$/.test(_bid)) {
          const _parts = _bid.replace(/^d_/, "").split("_");
          const _bcx = parseInt(_parts[0], 10) || 0, _bcy = parseInt(_parts[1], 10) || 0;
          const _seed = ((_bcx * 918273) ^ (_bcy * 127373)) | 0;
          const A = window.AIDirector;
          if (A && A.programmaticDungeonName) {
            d.name = String(A.programmaticDungeonName(_seed, true)).slice(0, 40);
            try {
              if (window.LorePool) d.lore = String(window.LorePool.get("hell_dungeon", "Ash drifts down like grey snow. The dark below is hungry.")).slice(0, 220);
            } catch (e2) {}
            d.namePool = "hell";
            try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e3) { }
          }
        } else if (d.namePool !== "fixed") {
          try { d.namePool = "fixed"; try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e4) {} } catch (e5) {}
        }
      } catch (e) { }
    }
    // old delves predate the lying gate: roll their portal once, persistently
    if (d.portalMimic === undefined) {
      try {
        const pcx = d.cx ?? cx ?? 0, pcy = d.cy ?? cy ?? 0, plv = d.level || level || 1;
        d.portalMimic = hash2(pcx * 51 + plv * 7, pcy * 53 + plv * 11) < 0.18 ? "portal_devourer" : null;
        d.portalMimicRevealed = false;
        try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { }
      } catch (e) { try { d.portalMimic = null; d.portalMimicRevealed = false; } catch (e2) { } }
    }
    // v438 Courts of Sin: no lying-gate teeth on the Mistress's own portal —
    // old delves heal on load (game-side guards cover anything this misses).
    try {
      if (d && d.dim === "hell" && d.portalMimic && window.Sin && window.Sin.isSinFloor && window.Sin.isSinFloor(d)) {
        d.portalMimic = null; d.portalMimicRevealed = false;
        try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { }
      }
    } catch (e) { }
    // deeper floors track the delve's true name if the AI dreamed it later
    if (level > 1) {
      try {
        const _bdim = normDim(d.dim || dim);
        const base = mem.dungeons.get(dungeonMemKey(baseId, _bdim)) || await dungeonStore(mySlot, d.dim || dim).get(baseId);
        if (base && base.enriched && d.name !== base.name) {
          d.name = base.name; d.lore = base.lore || "";
          if (base.bossName) d.bossName = base.bossName;
          d.enriched = true;
          try { await dungeonStore(mySlot, d.dim || dim).set(key, d); } catch (e) { }
        }
      } catch (e) { }
    }
    try { d._slot = mySlot; } catch (e) { }
    try { memSet(mem.dungeons, dungeonMemKey(key, d.dim || dim), d, MEM_MAX.dungeons); } catch (e) {}
    // only the first level gets an AI name — deeper floors share it
    if (!d.enriched && level <= 1) setTimeout(() => {
      if (activeSlot !== mySlot || epoch !== myEpoch) return;
      try { window.AIDirector && window.AIDirector.enrichDungeon(baseId, mySlot, myEpoch, d.dim || dim); } catch (e) { }
    }, 600);
    return d;
  }
  async function saveDungeon(d, slot) {
    if (slot == null) slot = storeSlotOf(d);
    else { slot = String(slot); try { d._slot = slot; } catch (e) { } }
    let ddim = "surf";
    try { ddim = normDim(d.dim != null ? d.dim : activeDim); } catch (e) { ddim = "surf"; }
    try { if (!d.dim) d.dim = ddim; } catch (e) { }
    if (slot === activeSlot) memSet(mem.dungeons, dungeonMemKey(d.id, ddim), d, MEM_MAX.dungeons);
    try { await dungeonStore(slot, ddim).set(d.id, d); } catch (e) { }
  }

  // ---- npcs ----
  async function getNpc(id) {
    if (mem.npcs.has(id)) { const _h = mem.npcs.get(id); try { mem.npcs.delete(id); mem.npcs.set(id, _h); } catch (e) {} return _h; }
    let n = null; try { n = await npcStore().get(id); } catch (e) { }
    // Stamp at load: whoever this object belongs to, the stamp keeps later
    // saves routed to the right slot even if the world switched meanwhile.
    if (n) { try { n._slot = activeSlot; } catch (e) { } memSet(mem.npcs, id, n, MEM_MAX.npcs, mem.bubble); }
    return n;
  }
  async function saveNpc(n, slot) {
    if (!n) return;
    // Tames persist inside the player save (player.tames), never as NPCs.
    // Refuse them here so kill/XP/loot paths can never leak a beast into the
    // NPC store (where it would render, fight XP-share, and chat as a villager).
    if (n.isTame) return;
    // Never persist half-baked records (no id/role): they render as a nameless
    // "Villager" with broken stats (1 HP, undefined class) and can never be
    // repaired. Callers must mint id/role via makeNpcObject (which now
    // defaults both, so legacy callers that omit them still produce valid NPCs).
    try {
      if (typeof n.id !== "string" || !n.id || n.id === "undefined") return;
      if (typeof n.role !== "string" || !n.role || n.role === "undefined" || n.role === "mob") return;
    } catch (e) { return; }
    if (slot == null) slot = storeSlotOf(n);
    else { slot = String(slot); try { n._slot = slot; } catch (e) { } }
    if (slot === activeSlot) memSet(mem.npcs, n.id, n, MEM_MAX.npcs, mem.bubble);
    // Never persist the live combat pointer: it would embed whole entities
    // (even the player) into every NPC record and resurrect as a stale
    // snapshot on load. resolveTarget() rebuilds it from targetId instead.
    // (Shallow copy — the live object keeps fighting.)
    let clean = n;
    try {
      if (n.targetRef) clean = { ...n, targetRef: null }; else clean = { ...n };
      // v18: backfill the dimension stamp (old records predate it). Surf and
      // hell share coordinates (v19), so position (incl. the retired
      // 16000,0 disc) can never tell sides apart — trusting it mis-stamped
      // surf villagers near 16000,0 as hell (turning them demonic). Unstamped
      // records belong to the world they are saved in.
      try {
        if (clean.dim !== "hell" && clean.dim !== "surf") {
          clean.dim = normDim(activeDim);
        }
      } catch (e2) {}
      // Same as the player save: session-clocked timers reset to ~0 on every
      // page load, so persisting an absolute reloads it as still-active for
      // minutes (stuck NPC, phantom guard, endless slow...). The canonical
      // volatile list lives in window.Time — fresh on load, always.
      try { if (window.Time) window.Time.zeroVolatile(clean); } catch (eT) {}
    } catch (e) { clean = n; }
    try { await npcStore(slot).set(n.id, clean); } catch (e) { }
  }
  async function allNpcs() {
    // Bulk-merge the persisted store ONCE per world (slot+channel+epoch):
    // every in-session write already goes through saveNpc (write-through),
    // so re-reading + deserializing all ~1600 records on every 0.5s
    // refreshNpcCache tick was pure waste AND actively harmful — each merge
    // memSet-evicted ~400 live entries FIFO (cap < store size) and replaced
    // them with stale deserialized copies, so walkers rubber-banded back up
    // to 0.5s of movement and corpses lost _deadAt (death-fall replayed).
    // Slot-guarded: a switch mid-read discards the merge instead of mixing
    // two worlds' villagers in mem.
    const mySlot = activeSlot, myEpoch = epoch;
    let chan = "";
    try { chan = activeChannel || ""; } catch (eC) { chan = ""; }
    const npcBulkKey = mySlot + "|" + chan + "|" + myEpoch;
    if (mem._npcBulkKey !== npcBulkKey) {
    try {
      const e = await npcStore(mySlot).entries();
      if (activeSlot !== mySlot || epoch !== myEpoch) return [...mem.npcs.values()].filter(n => n && !n.isTame);
      for (const [k, v] of (e || [])) if (v && !mem.npcs.has(k)) { try { v._slot = mySlot; } catch (err2) { } memSet(mem.npcs, k, v, MEM_MAX.npcs, mem.bubble); }
    } catch (err) { }
      try { mem._npcBulkKey = npcBulkKey; } catch (eK) { }
    }
    // Live-wins: the currently simulated G.npcs objects own their positions,
    // regen, _deadAt and AI state. If a merge (or an eviction + re-add) ever
    // left a stale store copy in mem under the same id, put the live object
    // back — and touch residents to MRU so future memSet pressure evicts the
    // coldest far-away records first, never the people on screen.
    try {
      const live = window.Game && window.Game.G && window.Game.G.npcs;
      if (Array.isArray(live)) for (const n of live) {
        try {
          if (!n || typeof n.id !== "string" || !n.id || n.isTame) continue;
          if (mem.npcs.get(n.id) !== n) memSet(mem.npcs, n.id, n, MEM_MAX.npcs, mem.bubble);
          else { mem.npcs.delete(n.id); mem.npcs.set(n.id, n); }
        } catch (eL) { }
      }
    } catch (eG) { }
    // Cold-heal: once the cache is full enough that eviction has dropped
    // distant NPCs, re-merge missing store entries (at most once a minute)
    // so revisited regions and uniqueness scans stay correct. Fires ONLY at
    // cap — normal worlds never pay for a store re-read — and the bubble
    // guard + live re-assert below make the heal invisible on screen.
    try {
      const nowW = Date.now();
      if (mem.npcs.size >= MEM_MAX.npcs && nowW - (mem._lastColdHeal || 0) > 60000) {
        if (activeSlot === mySlot && epoch === myEpoch) {
          try {
            const e2 = await npcStore(mySlot).entries();
            if (activeSlot === mySlot && epoch === myEpoch) {
              for (const [k, v] of (e2 || [])) if (v && !mem.npcs.has(k)) { try { v._slot = mySlot; } catch (eH) { } memSet(mem.npcs, k, v, MEM_MAX.npcs, mem.bubble); }
              try {
                const live2 = window.Game && window.Game.G && window.Game.G.npcs;
                if (Array.isArray(live2)) for (const n of live2) {
                  try {
                    if (!n || typeof n.id !== "string" || !n.id || n.isTame) continue;
                    if (mem.npcs.get(n.id) !== n) memSet(mem.npcs, n.id, n, MEM_MAX.npcs, mem.bubble);
                  } catch (eL2) { }
                }
              } catch (eG2) { }
            }
          } catch (eR) { }
          try { mem._lastColdHeal = nowW; } catch (eK2) { }
        }
      }
    } catch (eCH) { }
    // Evict old leaks: beasts saved as NPCs before the saveNpc guard (they
    // render, XP-share, and chat as villagers — incl. the ridden mount at
    // distance 0 stealing every E press). Delete from mem + store.
    try {
      const badKeys = [];
      for (const [k, v] of mem.npcs) {
        let bad = false;
        try {
          if (!v) bad = true;
          else if (v.isTame) bad = true;
          else if (typeof v.id !== "string" || !v.id || v.id === "undefined") bad = true;
          else if (typeof v.role !== "string" || !v.role || v.role === "undefined" || v.role === "mob") bad = true;
        } catch (e) { bad = true; }
        if (bad) badKeys.push([k, v]);
      }
      for (const [k, v] of badKeys) {
        try { mem.npcs.delete(k); } catch (err2) { }
        // storage key is the record's id (encKey(undefined)="j:undefined"),
        // NOT the mem key (which may be the decoded "j:undefined" string).
        // Delete by both; missing keys are no-ops. Also sweep any second
        // mem key pointing at the same bad object (undefined + "j:undefined"
        // duality from the old JSON store).
        try { const r = npcStore(mySlot).delete(k); if (r && r.catch) r.catch(() => { }); } catch (err2) { }
        try {
          const vid = v && v.id;
          if (vid !== k) { const r2 = npcStore(mySlot).delete(vid); if (r2 && r2.catch) r2.catch(() => { }); }
        } catch (err2) { }
        try {
          // bare undefined storage key (the actual bad record): encKey(undefined)
          const r3 = npcStore(mySlot).delete(undefined); if (r3 && r3.catch) r3.catch(() => { }); 
        } catch (err2) { }
      }
      // second mem key, same object (undefined + "j:undefined" duality)
      try {
        const seenBad = new Set(badKeys.map(([, v]) => v));
        for (const [k2, v2] of [...mem.npcs]) {
          if (seenBad.has(v2)) {
            try { mem.npcs.delete(k2); } catch (e) {}
            try { const r = npcStore(mySlot).delete(k2); if (r && r.catch) r.catch(() => { }); } catch (e) {}
          }
        }
      } catch (e) {}
    } catch (err) { }
    return [...mem.npcs.values()].filter(n => {
      try {
        if (!n || n.isTame) return false;
        if (typeof n.id !== "string" || !n.id || n.id === "undefined") return false;
        if (typeof n.role !== "string" || !n.role || n.role === "undefined" || n.role === "mob") return false;
        return true;
      } catch (e) { return false; }
    });
  }
  // Merge every persisted chunk/npc/dungeon for the ACTIVE slot into mem.
  // Stores are slot-scoped (wchunks_sN / wnpcs_sN / wdungeons_sN), so a
  // deleted slot's keys are gone and can never leak in here. Call before any
  // uniqueness scan so stored-but-unloaded villagers count too.
  // Persistent hearth index: the Known-world map (pins, search, click-to-
  // teleport) used to read ONLY live RAM chunks, capped at 600 — any world
  // bigger than that silently lost visited hearths (and far delves/holdings)
  // to FIFO eviction, so far-away hearths vanished from the map and could not
  // be teleported to. This keeps one slim record per pin-worthy chunk
  // (name/coords/kind — no tiles), fed by every chunk that flows through mem
  // (bulk load, streaming, saves), keyed per chunk so re-bakes and ruined
  // holdings refresh or clear their pin. ui.js mapPlaces() merges these under
  // the live chunks (live always wins for the same chunk).
  function hearthRecordForChunk(ch, dimHint) {
    try {
      if (!ch || ch.cx == null || ch.cy == null) return null;
      let cdim = "surf";
      try { cdim = normDim(ch.dim != null ? ch.dim : dimHint); } catch (e) { cdim = normDim(dimHint); }
      let spawnName = "Emberhold";
      try {
        const p = window.Game && window.Game.G && window.Game.G.player;
        if (p && p.spawnName) spawnName = p.spawnName;
      } catch (e) { }
      let name = ch.placeName, kind = ch.settlementType || ch.biome || "wild";
      if (ch.hasDungeon) {
        let dn = null;
        try {
          const _dmk = dungeonMemKey("d_" + ch.cx + "_" + ch.cy, cdim);
          const d = mem.dungeons.get(_dmk) || mem.dungeons.get("d_" + ch.cx + "_" + ch.cy);
          if (d && d.name) dn = d.name;
        } catch (e) { }
        name = name ? name + " \u{1F573}\uFE0F" : (dn || "Sunken Crypt");
        kind = "dungeon";
      } else if (ch.base && ch.base.cx != null) {
        try { name = baseName(ch.base); } catch (e) { name = name || "Dark Holding"; }
        kind = "base";
      } else {
        const hasSettlement = ch.settlementType && ch.scx != null;
        let isSpawn = !!ch.spawn;
        if (!isSpawn) {
          try { isSpawn = String(name) === String(spawnName) && Math.hypot(ch.cx * 16 + 8, ch.cy * 16 + 8) < 48; } catch (e) { }
        }
        if (!hasSettlement && !isSpawn) return null;
      }
      if (!name) return null;
      let hx = ch.cx * 16 + 8, hy = ch.cy * 16 + 8;
      let _dunId = null;
      try {
        // Dungeon mouth first: a delve chunk inside a settlement must pin at
        // its stairs, NOT at the settlement center — otherwise the delve dot
        // stacks exactly on the hearth dot and eats its click (delves don't
        // teleport, hearths do).
        if (ch.hasDungeon && Array.isArray(ch.pois)) {
          const st = ch.pois.find(pl => pl && pl.type === "dungeon" && Number.isFinite(pl.gx));
          if (st) { hx = st.gx; hy = st.gy; _dunId = st.dungeonId || null; }
          else if (ch.scx != null && ch.scy != null) { hx = ch.scx; hy = ch.scy; }
          else if (ch.base && ch.base.cx != null && ch.base.cy != null) { hx = ch.base.cx; hy = ch.base.cy; }
        }
        else if (ch.scx != null && ch.scy != null) { hx = ch.scx; hy = ch.scy; }
        else if (ch.base && ch.base.cx != null && ch.base.cy != null) { hx = ch.base.cx; hy = ch.base.cy; }
        else if (!ch.hasDungeon) {
          let isSpawn = !!ch.spawn;
          if (!isSpawn) {
            try { isSpawn = String(name) === String(spawnName) && Math.hypot(hx, hy) < 48; } catch (e) { }
          }
          if (isSpawn) { hx = 0; hy = 0; }
        }
      } catch (e) { }
      return { dim: cdim, cx: ch.cx, cy: ch.cy, x: hx, y: hy, name: String(name).slice(0, 28), kind, dungeonId: _dunId };
    } catch (e) { return null; }
  }
  function noteHearthChunk(ch, dimHint) {
    try {
      if (!ch || ch.cx == null || ch.cy == null) return;
      let cdim = "surf";
      try { cdim = normDim(ch.dim != null ? ch.dim : dimHint); } catch (e) { cdim = normDim(dimHint); }
      const key = cdim + ":" + ch.cx + "," + ch.cy;
      const rec = hearthRecordForChunk(ch, cdim);
      if (rec) {
        mem.hearthIdx.set(key, rec);
        // A fresh bake reuses no names (uniqueness scan) — so a live pin with
        // the SAME name on a DIFFERENT chunk key is the pre-regen town this
        // bake replaced (town moved). Drop the stale key so the map can't
        // plot the same hearth twice; mapPlaces nearest-wins is the backstop.
        try {
          const nm = String(rec.name).slice(0, 28);
          for (const k of [...mem.hearthIdx.keys()]) {
            if (k === key) continue;
            try {
              const o = mem.hearthIdx.get(k);
              if (o && o.dim === cdim && String(o.name).slice(0, 28) === nm) mem.hearthIdx.delete(k);
            } catch (eD) { }
          }
        } catch (eN) { }
      }
      else mem.hearthIdx.delete(key);
      // Persistent pin memory: mirror live pins into the hero record so a
      // terrain rebuild (chunks + delves wiped) doesn't erase the Known world.
      // Live chunks always win on re-bake (same key overwritten, same name
      // suppressed in hearthIndex), so this is strictly "remember until seen
      // fresh". Best-effort: never let map bookkeeping break a bake.
      try {
        const pl = window.Game && window.Game.G && window.Game.G.player;
        if (pl && typeof pl === "object") {
          if (!Array.isArray(pl.hearthMem)) pl.hearthMem = [];
          const arr = pl.hearthMem;
          let found = -1;
          for (let i = 0; i < arr.length; i++) {
            const r = arr[i];
            if (r && r.dim === cdim && r.cx === ch.cx && r.cy === ch.cy) { found = i; break; }
          }
          if (rec) {
            const slim = { dim: rec.dim, cx: rec.cx, cy: rec.cy, x: rec.x, y: rec.y, name: rec.name, kind: rec.kind };
            if (rec.dungeonId) slim.dungeonId = rec.dungeonId;
            if (found >= 0) arr[found] = slim;
            else {
              arr.push(slim);
              if (arr.length > 1500) arr.splice(0, arr.length - 1500);
            }
            // Same-name stale keys heal here too: the fresh bake replaced the
            // remembered town, so drop other keys carrying its name.
            try {
              const nm = String(rec.name).slice(0, 28);
              for (let i = arr.length - 1; i >= 0; i--) {
                const o = arr[i];
                if (!o) continue;
                if (o.dim !== cdim) continue;
                if (o.cx === ch.cx && o.cy === ch.cy) continue;
                try { if (String(o.name).slice(0, 28) === nm) arr.splice(i, 1); } catch (eD) { }
              }
            } catch (eN2) { }
          } else if (found >= 0) {
            arr.splice(found, 1);
          }
        }
      } catch (eM) { }
    } catch (e) { }
  }
  // Deterministic hearth preview for the Known-world map: every settlement
  // whose center falls inside the tile window, WITHOUT baking chunks. Names
  // use the same center-seeded weave as enrichment, so previews match baked
  // ground everywhere except rare uniquification suffixes — live pins and
  // remembered pins win those via proximity dedup in mapPlaces. Pure function
  // of (bounds, dim, world seed): safe to call every map redraw. Results are
  // cached by quantized bounds (cap 8) so idle redraws stay free.
  const _pvCache = new Map();
  function previewHearths(x0, x1, y0, y1, dim) {
    try {
      dim = dim === "hell" ? "hell" : dim === "heaven" ? "heaven" : "surf";
      if (!(x1 > x0) || !(y1 > y0)) return [];
      x0 = Math.round(x0); x1 = Math.round(x1); y0 = Math.round(y0); y1 = Math.round(y1);
      let ck = null;
      try {
        ck = dim + "|" + (worldSeed >>> 0) + "|" + x0 + "," + x1 + "," + y0 + "," + y1;
        const hit = _pvCache.get(ck);
        if (hit) return hit;
      } catch (e) { ck = null; }
      const out = [];
      // regions are RS(8) chunks of CHUNK(16) tiles; ±1 region pad covers radii spill
      const loRx = Math.floor(Math.floor(x0 / CHUNK) / RS) - 1;
      const hiRx = Math.floor(Math.floor(x1 / CHUNK) / RS) + 1;
      const loRy = Math.floor(Math.floor(y0 / CHUNK) / RS) - 1;
      const hiRy = Math.floor(Math.floor(y1 / CHUNK) / RS) + 1;
      // safety cap: never scan more than ~40x40 regions in one call
      if ((hiRx - loRx) > 40 || (hiRy - loRy) > 40) return out;
      let sName = "Emberhold";
      try {
        const p = window.Game && window.Game.G && window.Game.G.player;
        if (p && p.spawnName) sName = p.spawnName;
      } catch (e) {}
      for (let rx = loRx; rx <= hiRx; rx++) for (let ry = loRy; ry <= hiRy; ry++) {
        let s = null;
        try { s = regionSettlement(rx, ry, dim); } catch (e) { s = null; }
        if (!s) continue;
        if (s.cx < x0 || s.cx > x1 || s.cy < y0 || s.cy > y1) continue;
        let nm = null;
        try {
          const sh = hash2(s.cx * 7 + 1, s.cy * 13 + 2);
          if (window.Names && window.Names.settlement) nm = window.Names.settlement(s.type, ((sh || 0) * 2147483647) | 0);
        } catch (e) { nm = null; }
        if (!nm) nm = s.type;
        nm = String(nm).slice(0, 28);
        out.push({ dim, cx: Math.floor(s.cx / CHUNK), cy: Math.floor(s.cy / CHUNK), x: s.cx, y: s.cy, name: nm, kind: s.type, preview: true });
      }
      // fixed landmarks share the map with every world: spawn hearth (surf),
      // Dark Castle (hell), Radiant Pantheon (heaven)
      try {
        if (dim === "surf") {
          if (0 >= x0 && 0 <= x1 && 0 >= y0 && 0 <= y1) {
            out.push({ dim, cx: 0, cy: 0, x: 0, y: 0, name: String(sName || "Emberhold").slice(0, 28), kind: spawnType(), preview: true });
          }
        } else if (dim === "hell" && window.Hell && window.Hell.CENTER) {
          const hx = window.Hell.CENTER.x | 0, hy = window.Hell.CENTER.y | 0;
          if (hx >= x0 && hx <= x1 && hy >= y0 && hy <= y1) {
            out.push({ dim, cx: Math.floor(hx / CHUNK), cy: Math.floor(hy / CHUNK), x: hx, y: hy, name: "Dark Castle", kind: "hell_castle", preview: true });
          }
        } else if (dim === "heaven" && window.Heaven && window.Heaven.CENTER) {
          const hx = window.Heaven.CENTER.x | 0, hy = window.Heaven.CENTER.y | 0;
          if (hx >= x0 && hx <= x1 && hy >= y0 && hy <= y1) {
            out.push({ dim, cx: Math.floor(hx / CHUNK), cy: Math.floor(hy / CHUNK), x: hx, y: hy, name: "Radiant Pantheon", kind: "pantheon", preview: true });
          }
        }
      } catch (e) {}
      try {
        if (ck != null) {
          _pvCache.set(ck, out);
          if (_pvCache.size > 8) { const f = _pvCache.keys().next().value; _pvCache.delete(f); }
        }
      } catch (e) {}
      return out;
    } catch (e) { return []; }
  }
  // Stale-pin heal: delve chunks inside a settlement used to pin at the
  // settlement center instead of their stairs, so the delve dot stacked
  // exactly on the hearth dot ("Keelgate 🕳️" on "Keelgate") and ate its
  // teleport click. Drop a delve pin when a hearth with its base name sits
  // within a few tiles — the delve reappears at its stairs on re-stream.
  function dropStackedDungeonPins(list) {
    try {
      const hearths = [];
      for (const r of (list || [])) {
        try {
          if (!r || r.kind === "dungeon" || r.kind === "base" || !r.name) continue;
          hearths.push(r);
        } catch (eH) {}
      }
      if (!hearths.length) return list;
      const out = [];
      for (const r of (list || [])) {
        try {
          if (r && r.kind === "dungeon" && r.name && /🕳/.test(String(r.name))) {
            const base = String(r.name).replace(/ ?🕳️?/g, "").slice(0, 28);
            let stacked = false;
            for (const h of hearths) {
              try {
                if (h.dim !== r.dim) continue;
                if (String(h.name).slice(0, 28) !== base) continue;
                const dx = h.x - r.x, dy = h.y - r.y;
                if (dx * dx + dy * dy < 12 * 12) { stacked = true; break; }
              } catch (eC) {}
            }
            if (stacked) continue;
          }
        } catch (eF) {}
        out.push(r);
      }
      return out;
    } catch (e) { return list; }
  }
  // Remembered pins + live pins, merged for the Known-world map. Live chunks
  // always win: a memory entry loses when its chunk key rebaked (same ground,
  // new truth) or its name now plots live elsewhere (town moved in the regen).
  function hearthIndex() {
    try {
      const live = [...mem.hearthIdx.values()];
      let memArr = null;
      try {
        const pl = window.Game && window.Game.G && window.Game.G.player;
        if (pl && Array.isArray(pl.hearthMem)) memArr = pl.hearthMem;
      } catch (eP) { memArr = null; }
      if (!memArr || !memArr.length) return dropStackedDungeonPins(live);
      try {
        const liveKeys = new Set();
        const liveNames = new Set();
        for (const r of live) {
          if (!r) continue;
          try {
            liveKeys.add(r.dim + ":" + r.cx + "," + r.cy);
            if (r.name) liveNames.add(String(r.name).slice(0, 28));
          } catch (eK) { }
        }
        const out = live.slice();
        for (const r of memArr) {
          try {
            if (!r || r.cx == null || r.cy == null || !r.name) continue;
            const k = r.dim + ":" + r.cx + "," + r.cy;
            if (liveKeys.has(k)) continue;
            if (liveNames.has(String(r.name).slice(0, 28))) continue;
            out.push(r);
          } catch (eR) { }
        }
        return dropStackedDungeonPins(out);
      } catch (eM) { return dropStackedDungeonPins(live); }
    } catch (e) { return []; }
  }
  // Seed the live pin index from the hero's remembered pins (fresh page load:
  // mem starts empty and bulk-load only sees the current dim's fresh chunks).
  // Live keys are never overwritten — this only fills gaps.
  function seedHearthIdxFromMem() {
    try {
      const pl = window.Game && window.Game.G && window.Game.G.player;
      if (!pl || !Array.isArray(pl.hearthMem) || !pl.hearthMem.length) return;
      for (const r of pl.hearthMem) {
        try {
          if (!r || r.cx == null || r.cy == null) continue;
          const k = r.dim + ":" + r.cx + "," + r.cy;
          if (!mem.hearthIdx.has(k)) mem.hearthIdx.set(k, r);
        } catch (eR) { }
      }
    } catch (e) { }
  }
  async function ensureMemLoaded() {
    const mySlot = activeSlot, myEpoch = epoch;
    try {
      // v21: map-bulk loads are dim-local. The Known world shows the hero's
      // dimension only, and bulk-merging every dim's store (1200+ chunks)
      // overflowed the 600-cap FIFO and evicted the LIVE ground — the map
      // then rendered fog/foreign pins instead of the current world.
      // Foreign dims stream in live through getChunk whenever played.
      const dimNow = normDim(activeDim);
      // Bulk-load once per (slot, channel, dim, epoch): every in-session
      // write already goes through saveChunk/saveNpc, which update mem, so
      // re-reading + deserializing the whole store on every call is pure
      // waste. It used to run 3x per newly discovered chunk (enrichChunk ->
      // applyFallbackChunk -> ensureFallbackNpcs), each scan costing ~40ms
      // on a 700-chunk world — the main reason terrain loading got slower
      // the bigger the world grew. The epoch in the key re-arms the bulk
      // after every slot/channel switch or world reset.
      let bulkKey = null;
      try { bulkKey = mySlot + "|" + (activeChannel || "") + "|" + dimNow + "|" + myEpoch; } catch (eK) { bulkKey = null; }
      if (bulkKey && mem._bulkLoadedKey === bulkKey) return;
      // Single-threaded mode: read the 4 stores one at a time instead of
      // all at once — slower bulk-loads, zero parallel store load.
      let singleTh = false;
      try { singleTh = !!(window.Threads && window.Threads.isSingleThreaded && window.Threads.isSingleThreaded()); } catch (eST) { }
      const loadChunkEntries = async () => {
        let out = [];
        try { out = out.concat((await chunkStore(mySlot, dimNow).entries().catch(() => [])) || []); } catch (e) { }
        return out;
      };
      let ce = null, ne = null, deSurf = null, deHell = null;
      if (singleTh) {
        ce = await loadChunkEntries();
        ne = await npcStore(mySlot).entries().catch(() => []);
        deSurf = await dungeonStore(mySlot, "surf").entries().catch(() => []);
        deHell = await dungeonStore(mySlot, "hell").entries().catch(() => []);
      } else {
      const [ceP, neP, deSurfP, deHellP] = await Promise.all([
        loadChunkEntries(),
        npcStore(mySlot).entries().catch(() => []),
        dungeonStore(mySlot, "surf").entries().catch(() => []),
        dungeonStore(mySlot, "hell").entries().catch(() => []),
      ]);
      ce = ceP; ne = neP; deSurf = deSurfP; deHell = deHellP;
      }
      // Slot moved on (switch / delete / new game) mid-read: discard, so two
      // worlds' objects never mix in mem or in a uniqueness scan.
      if (activeSlot !== mySlot || epoch !== myEpoch) return;
      for (const [k, v] of (ce || [])) {
        // Never merge pre-regen ground: after a WORLD_GEN bump the store can
        // still hold old chunks (capped key listings can even survive a wipe),
        // and serving them from mem mixes old terrain into the new world.
        // Scrub the store copy; getChunk re-bakes it fresh on demand.
        try {
          if (v && (((v.v | 0) || 0) < WORLD_GEN)) {
            try { const r = chunkStore(mySlot, dimNow).delete(k); if (r && r.catch) r.catch(() => {}); } catch (eD) {}
            continue;
          }
        } catch (eV) {}
        if (v) {
          try { noteHearthChunk(v, dimNow); } catch (eH) { }
          if (!mem.chunks.has(k)) { try { v._slot = mySlot; } catch (e2) { } memSet(mem.chunks, k, v, MEM_MAX.chunks); }
        }
      }
      for (const [k, v] of (ne || [])) {
        // skip + purge half-baked records (no id/role): they used to merge in
        // and surface as a nameless "Villager" with broken stats.
        let bad = false;
        try {
          if (!v || v.isTame) bad = true;
          else if (typeof v.id !== "string" || !v.id || v.id === "undefined") bad = true;
          else if (typeof v.role !== "string" || !v.role || v.role === "undefined" || v.role === "mob") bad = true;
        } catch (e) { bad = true; }
        if (bad) {
          try { const r = npcStore(mySlot).delete(k); if (r && r.catch) r.catch(() => { }); } catch (e2) {}
          try {
            const vid = v && v.id;
            if (vid !== k) { const r2 = npcStore(mySlot).delete(vid); if (r2 && r2.catch) r2.catch(() => { }); }
          } catch (e2) {}
          try { const r3 = npcStore(mySlot).delete(undefined); if (r3 && r3.catch) r3.catch(() => { }); } catch (e2) {}
          continue;
        }
        if (v && !mem.npcs.has(k)) { try { v._slot = mySlot; } catch (e2) { } memSet(mem.npcs, k, v, MEM_MAX.npcs, mem.bubble); }
      }
      // v18: dungeon mem keys are dim-namespaced ("surf:d_0_0"), since both
      // dims mint the same bare ids for the same coordinates.
      for (const [k, v] of (deSurf || [])) { const mk = dungeonMemKey(k, "surf"); if (v && !mem.dungeons.has(mk)) { try { v._slot = mySlot; } catch (e2) { } memSet(mem.dungeons, mk, v, MEM_MAX.dungeons); } }
      for (const [k, v] of (deHell || [])) { const mk = dungeonMemKey(k, "hell"); if (v && !mem.dungeons.has(mk)) { try { v._slot = mySlot; } catch (e2) { } memSet(mem.dungeons, mk, v, MEM_MAX.dungeons); } }
      // Remembered pins survive wipes in the hero record — fill any gaps so
      // direct mem.hearthIdx checks (castle/pantheon) see them too.
      try { seedHearthIdxFromMem(); } catch (eS) { }
      // Bulk complete for this (slot, channel, dim, epoch): later calls
      // in the same world skip the full-store re-read (see guard above).
      try { if (bulkKey) mem._bulkLoadedKey = bulkKey; } catch (eK2) { }
    } catch (e) { }
  }

  // The Dark Castle is one named place: heal hell-heart chunks that were
  // named by the pastoral weaver before it had its own name (old saves read
  // "Hazelden" + town small-talk on the castle sign). Sets Dark Castle +
  // castle voice + sign text; stored tiles/POIs are untouched. Only touches
  // the currently loaded chunks; call wherever backfillHearthPortals runs.
  async function backfillCastleHeart() {
    try {
      const G = window.Game && window.Game.G;
      if (!G || !G.chunks) return;
      for (const ch of G.chunks.values()) {
        try {
          if (!ch || ch.settlementType !== "hell_castle") continue;
          if (!Array.isArray(ch.pois)) continue;
          let changed = false;
          if (ch.placeName !== "Dark Castle") { ch.placeName = "Dark Castle"; changed = true; }
          for (const poi of ch.pois) {
            if (poi && poi.type === "sign" && poi.text !== ch.placeName) { poi.text = ch.placeName; changed = true; }
          }
          try {
            if (window.LorePool) {
              const seed = ((ch.cx * 73856093) ^ (ch.cy * 19349663)) | 0;
              const want = window.LorePool.loreForChunk(ch.biome, "hell_castle", seed);
              if (want && ch.lore !== want) { ch.lore = want; changed = true; }
            }
          } catch (e) { }
          if (changed) { try { await saveChunk(ch); } catch (e) { } }
        } catch (e) { }
      }
    } catch (e) { }
  }

  // Backfill hearth portals into already-generated chunks that lack one
  // (old saves, or chunks dreamed before portals existed). Only touches the
  // currently loaded chunks; call after the player arrives somewhere.
  // Throttled: the portal half is one-time per chunk (portal ids are
  // deterministic — a re-run can never move one), the chest half only
  // converges layout tweaks. Re-scanning every streamed chunk on every
  // stream tick (0.5s, 0.12s at speed) cost ~10ms a tick for almost always
  // finding nothing. Each chunk now gets one full pass on arrival; full
  // sweeps re-run at most every 20s so old-chunk convergence still happens.
  let hfLastSweep = 0;
  async function backfillHearthPortals() {
    try {
      const G = window.Game && window.Game.G;
      if (!G || !G.chunks) return;
      let nowMs = 0;
      try { nowMs = Date.now(); } catch (eT) { nowMs = 0; }
      const fullSweep = (nowMs - hfLastSweep) > 20000;
      if (fullSweep) hfLastSweep = nowMs;
      for (const ch of G.chunks.values()) {
        try {
          if (!ch || !Array.isArray(ch.tiles) || !Array.isArray(ch.pois)) continue;
          if (ch._hfDone && !fullSweep) continue;
          const gx0 = ch.cx * CHUNK, gy0 = ch.cy * CHUNK;
          const hosts = portalHostsWithCapital(ch.cx, ch.cy);
          let added = false;
          if (hosts.length) for (const hostS of hosts) {
            // one portal per settlement: skip hosts that already have theirs
            try {
              if (ch.pois.some(p => p && p.type === "portal" && p.id === `portal_${hostS.cx}_${hostS.cy}`)) continue;
              // neighboring chunk may already hold this capital's portal —
              // don't stack a second one in the center chunk
              let dup = false;
              try {
                for (const oc of G.chunks.values()) {
                  if (!oc || !Array.isArray(oc.pois)) continue;
                  if (oc.pois.some(p => p && p.type === "portal" && p.id === `portal_${hostS.cx}_${hostS.cy}`)) { dup = true; break; }
                }
              } catch (eD) {}
              if (dup) continue;
            } catch (eS) {}
            const spot = portalSpotWithCapital(gx0, gy0, ch.tiles, hostS, ch.pois);
            if (!spot) continue;
            if (ch.pois.some(p => p && p.type === "portal" && p.gx === spot.gx && p.gy === spot.gy)) continue;
            ch.pois.push({ id: `portal_${hostS.cx}_${hostS.cy}`, type: "portal", lx: spot.lx, ly: spot.ly, gx: spot.gx, gy: spot.gy });
            added = true;
          }
          // building-interior chests for old chunks (pre-chest bakes): add any
          // missing bch_* POIs for buildings overlapping this chunk. Unopened
          // bch chests are re-laid from the deterministic spots so placement
          // tweaks converge; opened husks are left alone (no loot resurrection).
          try {
            const bIn = (window.Buildings && window.Buildings.buildingsInView) ? window.Buildings.buildingsInView(gx0, gx0 + CHUNK - 1, gy0, gy0 + CHUNK - 1) : [];
            // drop unopened bch chests; they are re-added below at current spots
            try {
              const kept = [];
              let dropped = false;
              for (const p of (ch.pois || [])) {
                if (p && p.type === "chest" && typeof p.id === "string" && p.id.startsWith("bch_") && !p.opened) { dropped = true; continue; }
                kept.push(p);
              }
              if (dropped) { ch.pois = kept; added = true; }
            } catch (eD) {}
            // opened husks of demolished buildings (tower-culled footprints):
            // their building no longer exists, so the husk would float on
            // tower stone or courts — drop it. Guarded to tower ground so a
            // sampling miss can never eat a real husk elsewhere.
            try {
              const validB = new Set();
              for (const b of (bIn || [])) if (b && b.id) validB.add(b.id);
              const kept2 = [];
              let dropped2 = false;
              for (const p of (ch.pois || [])) {
                if (p && p.type === "chest" && p.opened && typeof p.id === "string" && p.id.startsWith("bch_")) {
                  const m = String(p.id).match(/^bch_(b_-?\d+_-?\d+_-?\d+_-?\d+)_(\d+)$/);
                  if (m && !validB.has(m[1])) {
                    try {
                      if (inHellTowerDisc(p.gx, p.gy, 12)) { dropped2 = true; continue; }
                    } catch (eT2) {}
                  }
                }
                kept2.push(p);
              }
              if (dropped2) { ch.pois = kept2; added = true; }
            } catch (eH) {}
            const have = new Set((ch.pois || []).filter(p => p && p.type === "chest" && typeof p.id === "string").map(p => p.id));
            const usedB = new Set((ch.pois || []).map(p => (p.lx ?? -1) + "," + (p.ly ?? -1)));
            for (const b of (bIn || [])) {
              if (!b || !b.classKey) continue;
              let spots = null;
              try { spots = buildingChestSpots(b); } catch (e) { spots = null; }
              if (!spots || !spots.length) continue;
              for (let i = 0; i < spots.length; i++) {
                const id = `bch_${b.id}_${i}`;
                if (have.has(id)) continue;
                const gx = spots[i].gx, gy = spots[i].gy;
                const lx = gx - gx0, ly = gy - gy0;
                if (lx < 0 || ly < 0 || lx > 15 || ly > 15) continue;
                try { if (window.CFG.SOLID.has(ch.tiles[ly * CHUNK + lx])) continue; } catch (e) { continue; }
                if (usedB.has(lx + "," + ly)) continue;
                try { if (Array.isArray(ch.pois) && ch.pois.some(q => q && q.gx === gx && q.gy === gy)) continue; } catch (e) {}
                ch.pois.push({ id, type: "chest", lx, ly, gx, gy, opened: false, loot: null });
                have.add(id); usedB.add(lx + "," + ly); added = true;
              }
            }
          } catch (eB) {}
          if (added) { try { await saveChunk(ch); } catch (e) { } }
          try { ch._hfDone = true; } catch (eF) { }
        } catch (e) { }
      }
    } catch (e) { }
  }

  // Channel hero records: the MP hero lives on its own machine (kv psave key
  // chero_<CHANNEL>_<hash>), never on a server. The host's copy
  // (+ its channel chunk/npc/dungeon folders) IS the world, Minecraft-style.
  function chanHeroKey(id, hash) {
    id = String(id || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
    hash = String(hash || "").toLowerCase();
    return "chero_" + id + "_" + hash;
  }
  async function deleteChannelHero(id, hash) {
    try {
      const k = chanHeroKey(id, hash);
      if (/^chero_[A-Z0-9]{6,16}_[0-9a-f]{16,64}$/.test(k)) {
        try { await saveStore().delete(k); } catch (e) { }
      }
      return true;
    } catch (e) { return false; }
  }
  // Delete a whole channel world cache on THIS machine (host save or joiner
  // cache): wchunks/wnpcs/wdungeons folders for the channel id. Heroes are
  // separate records (see deleteChannelHero) — callers remove those too.
  async function deleteChannelWorld(id) {
    try {
      id = String(id || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
      if (!/^[A-Z0-9]{6,16}$/.test(id)) return false;
      const folders = [`wchunks_ch_${id}`, `wchunks_ch_${id}_hell`, `wchunks_ch_${id}_heaven`, `wnpcs_ch_${id}`, `wdungeons_ch_${id}`, `wdungeons_ch_${id}_hell`, `wdungeons_ch_${id}_heaven`];
      for (const fname of folders) {
        try {
          const st = kvFolder(fname);
          let ks = [];
          try { ks = await st.keys(); } catch (e) { ks = []; }
          for (const k of (ks || [])) { try { await st.delete(k); } catch (e) { } }
        } catch (e) { }
      }
      return true;
    } catch (e) { return false; }
  }

  // ---- world rebuild (migration for pre-v15 saves) ----
  // Old world constructions are retired (v15 tiers services/castles): an old
  // of the new world, so loading one wipes its terrain stores (chunks +
  // dungeons) and rebuilds fresh ground around the hero's starting town.
  // Every NPC stays, and the hero record is otherwise untouched: stats,
  // XP/levels, abilities, spells, techniques, inventory, equipment, hotbar,
  // gold, tames, quests, delve charts, party, inn rooms, torches and known
  // places all survive — only dungeon state + world position reset, with
  // companions re-anchored at the hero and full HP/MP.
  // Wipe every world store for a singleplayer slot (chunks + npcs +
  // dungeons) and invalidate in-flight flows. Hero records (psave) stay.
  async function wipeSlotWorld(s) {
    s = String(s || activeSlot || "1");
    if (!/^[1-5P]$/.test(s)) return false;
    try {
      // v18: wipe both dimension stores plus shared NPCs.
      const stores = [chunkStore(s, "surf"), chunkStore(s, "hell"), chunkStore(s, "heaven"), npcStore(s), dungeonStore(s, "surf"), dungeonStore(s, "hell"), dungeonStore(s, "heaven")];
      // Repeat until the listings come back empty: a capped keys() listing
      // must never let pre-regen chunks survive a wipe (they would merge
      // back via ensureMemLoaded and mix old terrain into the new world).
      for (let pass = 0; pass < 5; pass++) {
        let left = 0;
        for (const st of stores) {
          let ks = []; try { ks = await st.keys(); } catch (e) { ks = []; }
          for (const k of (ks || [])) { try { await st.delete(k); } catch (e) { } }
          try { const kk = await st.keys(); left += ((kk || []).length | 0); } catch (e) { }
        }
        if (!left) break;
      }
    } catch (e) { }
    if (s === activeSlot) bumpEpoch();
    return true;
  }
  // The origin hearth kind must always be a real settlement type. Old saves
  // predate it (or carry the retired "spawn" value) — keep a valid existing
  // choice, otherwise roll one like a new game. Returns true when changed.
  function ensureSpawnIdentity(player) {
    try {
      if (player && player.spawnType && SETTLE_DEF[player.spawnType]) {
        if (!player.spawnName || typeof player.spawnName !== "string") {
          // v36: missing names derive from the save seed when one exists, so
          // a rebuild never renames the hearth out from under the player.
          try {
            if (player.worldSeed != null) {
              const r = rngFromSeed((player.worldSeed >>> 0) ^ 0x9e3779b9);
              const pools = (window.CFG && window.CFG.SPAWN_NAMES) || {};
              const pool = (pools[player.spawnType] && pools[player.spawnType].length) ? pools[player.spawnType] : [player.spawnType];
              player.spawnName = pool[(r() * pool.length) | 0] || player.spawnType;
            } else {
              const pools = (window.CFG && window.CFG.SPAWN_NAMES) || {};
              const pool = (pools[player.spawnType] && pools[player.spawnType].length) ? pools[player.spawnType] : [player.spawnType];
              player.spawnName = pool[(Math.random() * pool.length) | 0] || player.spawnType;
            }
          } catch (e) { player.spawnName = player.spawnType; }
          return true;
        }
        return false;
      }
      // v36: no valid spawn — derive it from the save seed when present
      // (same seed => same hearth), else roll legacy-random like before.
      if (player && player.worldSeed != null) {
        try {
          const sf = spawnForSeed(player.worldSeed >>> 0);
          player.spawnType = sf.type; player.spawnName = sf.name;
        } catch (e) { player.spawnType = "town"; player.spawnName = "Cinderford"; }
      } else {
        const types = (window.CFG && window.CFG.SPAWN_TYPES) || ["town"];
        const st = types[(Math.random() * types.length) | 0] || "town";
        player.spawnType = st;
        try {
          player.spawnName = (window.Names && window.Names.settlement(st, (Math.random() * 0x7fffffff) | 0)) || st;
        } catch (e) {
          try {
            const pools = (window.CFG && window.CFG.SPAWN_NAMES) || {};
            const pool = (pools[st] && pools[st].length) ? pools[st] : [st];
            player.spawnName = pool[(Math.random() * pool.length) | 0] || st;
          } catch (e2) { player.spawnName = st; }
        }
      }
      return true;
    } catch (e) { return false; }
  }
  // Rebuild an old save's world in place: wipe TERRAIN ONLY (chunks +
  // dungeons), fix the spawn identity, and reset world-bound hero state.
  // Nothing else is wiped: the full NPC store survives (party, inn guests
  // AND townsfolk — stale settlement claims self-heal via
  // Schedule.ensureNpc once the new chunks bake), and everything on the
  // player object (stats, gear, spells, tames, quests, gold, charts, party,
  // inn rooms, torches, known places, explored-pin memory) is preserved
  // byte-for-byte — only the hero's dungeon state resets (delves are wiped)
  // with full HP/MP. The hero keeps their overworld coordinates: the new
  // ground bakes underneath them and loadSlot vets the landing to walkable
  // tiles nearby. Returns true when a rebuild happened.
  async function rebuildOldWorld(slot, player) {
    slot = String(slot || activeSlot || "1");
    if (!/^[1-5P]$/.test(slot)) return false;
    if (!player || typeof player !== "object") return false;
    // Hero progression (incl. allocated skill-point ranks) survives the rebuild
    // byte-for-byte: snapshot it up front and restore anything that went
    // missing, so terrain resets can never wipe builds.
    const keepProg = (() => {
      try {
        const deep = (o) => {
          if (!o || typeof o !== "object") return o;
          const c = {};
          for (const k of Object.keys(o)) {
            const v = o[k];
            c[k] = (v && typeof v === "object" && !Array.isArray(v)) ? { ...v } : (Array.isArray(v) ? [...v] : v);
          }
          return c;
        };
        return {
          spellPerks: player.spellPerks ? deep(player.spellPerks) : player.spellPerks,
          weaponPerks: player.weaponPerks ? deep(player.weaponPerks) : player.weaponPerks,
          treePts: player.treePts ? { ...player.treePts } : player.treePts,
          treeProg: player.treeProg ? { ...player.treeProg } : player.treeProg,
          skillPoints: player.skillPoints, statPoints: player.statPoints,
          stats: player.stats ? { ...player.stats } : player.stats,
          techniques: Array.isArray(player.techniques) ? [...player.techniques] : player.techniques,
          unlocked: Array.isArray(player.unlocked) ? [...player.unlocked] : player.unlocked,
          techXp: player.techXp ? JSON.parse(JSON.stringify(player.techXp)) : player.techXp,
        };
      } catch (e) { return null; }
    })();
    // Stay-put snapshot: overworld coordinates + dimension + cross-dim
    // memory survive the regen (vetted to walkable ground on load). Dungeon
    // runs can't continue (delves are wiped) — delvers resurface to their
    // last overworld footing instead.
    let keepX = 2.5, keepY = 4.5, keepDim = "surf", keepPosByDim = null, keepHome = null, wasInDungeon = false;
    try {
      wasInDungeon = !!player.inDungeon;
      keepDim = (player.dim === "hell" || player.dim === "heaven") ? player.dim : "surf";
      if (Number.isFinite(+player.x) && Number.isFinite(+player.y)) { keepX = +player.x; keepY = +player.y; }
      try { keepPosByDim = player.posByDim ? JSON.parse(JSON.stringify(player.posByDim)) : null; } catch (eJ) { keepPosByDim = player.posByDim || null; }
      try { keepHome = player.homeHearth ? JSON.parse(JSON.stringify(player.homeHearth)) : (player.homeHearth || null); } catch (eH) { keepHome = player.homeHearth || null; }
      if (wasInDungeon) {
        try {
          const surfPos = keepPosByDim && keepPosByDim.surf;
          if (surfPos && Number.isFinite(+surfPos.x) && Number.isFinite(+surfPos.y)) {
            keepX = +surfPos.x; keepY = +surfPos.y; keepDim = "surf";
          } else if (keepPosByDim && keepPosByDim[keepDim] && Number.isFinite(+keepPosByDim[keepDim].x)) {
            keepX = +keepPosByDim[keepDim].x; keepY = +keepPosByDim[keepDim].y;
          }
        } catch (eD) { }
      }
    } catch (e) { }
    // Pin memory snapshot BEFORE the wipe: live index + every stored chunk
    // across all dims (bulk-load is dim-local, so mem alone can miss foreign
    // sides). Restored into mem + player.hearthMem below, so the Known world
    // still charts everywhere the hero has been — live re-bakes overwrite
    // these as they stream back in.
    let preHearths = [];
    try {
      try { for (const r of mem.hearthIdx.values()) { if (r && r.cx != null) preHearths.push(r); } } catch (eM) { }
      try {
        for (const dd of ["surf", "hell", "heaven"]) {
          let entries = [];
          try { entries = (await chunkStore(slot, dd).entries().catch(() => [])) || []; } catch (eE) { entries = []; }
          for (const pair of (entries || [])) {
            try {
              const v = pair && pair[1];
              if (!v || v.cx == null) continue;
              const rec = hearthRecordForChunk(v, dd);
              if (rec) preHearths.push(rec);
            } catch (eR) { }
          }
        }
      } catch (eS) { }
      try {
        if (Array.isArray(player.hearthMem)) {
          for (const r of player.hearthMem) { if (r && r.cx != null) preHearths.push(r); }
        }
      } catch (eP) { }
    } catch (e) { preHearths = []; }
    // Terrain-only wipe: baked chunks + delves go, every NPC stays.
    // Repeat until listings come back empty (see wipeSlotWorld: capped key
    // listings must not let pre-regen chunks survive into the new world).
    try {
      for (let pass = 0; pass < 5; pass++) {
        let left = 0;
        const wstores = [chunkStore(slot, "surf"), chunkStore(slot, "hell"), chunkStore(slot, "heaven"), dungeonStore(slot, "surf"), dungeonStore(slot, "hell"), dungeonStore(slot, "heaven")];
        for (const st of wstores) {
          let ks = []; try { ks = await st.keys(); } catch (e) { ks = []; }
          for (const k of (ks || [])) { try { await st.delete(k); } catch (e) { } }
          try { const kk = await st.keys(); left += ((kk || []).length | 0); } catch (e) { }
        }
        if (!left) break;
      }
    } catch (e) { }
    if (slot === activeSlot) bumpEpoch();
    // Restore pin memory into the fresh index + the hero record (persisted by
    // the post-rebuild save in loadSlot). Dedupe by chunk key; cap the hero
    // copy so the save stays lean.
    try {
      const seen = new Set();
      const merged = [];
      for (const r of preHearths) {
        try {
          if (!r || r.cx == null || r.cy == null || !r.name) continue;
          const k = r.dim + ":" + r.cx + "," + r.cy;
          if (seen.has(k)) continue;
          seen.add(k);
          const slim = { dim: r.dim, cx: r.cx, cy: r.cy, x: r.x, y: r.y, name: String(r.name).slice(0, 28), kind: r.kind || "town" };
          if (r.dungeonId) slim.dungeonId = r.dungeonId;
          merged.push(slim);
          if (merged.length >= 1500) break;
        } catch (eR) { }
      }
      try { player.hearthMem = merged; } catch (eH) { }
      try {
        if (slot === activeSlot) {
          for (const r of merged) {
            try { mem.hearthIdx.set(r.dim + ":" + r.cx + "," + r.cy, r); } catch (eS) { }
          }
        }
      } catch (eM) { }
    } catch (e) { }
    // v36: legacy saves predate seeds — stamp 0 so their rebuild keeps the
    // legacy salt (seed 0 bakes byte-identical ground to before). New saves
    // already carry their seed from newGame.
    try { if (player.worldSeed == null) { player.worldSeed = 0; player.worldSeedText = "0"; } } catch (e) {}
    try { noteSlotSeed(slot, player.worldSeed); } catch (e) {}
    try { if (slot === activeSlot) setWorldSeed(player.worldSeed); } catch (e) {}
    ensureSpawnIdentity(player);
    try { noteSlotSpawn(slot, player.spawnType, player.spawnName); } catch (e) {}
    try { noteSlotSeed(slot, player.worldSeed); } catch (e) {}
    // Stay-put: keep the hero's dimension + coordinates. The old
    // continent-retirement reset (force surf at 2.5,4.5) no longer applies —
    // modern dims mirror coordinates, so the old footing is still meaningful
    // ground (vetted to walkable on load).
    try {
      player.dim = keepDim;
      if (keepPosByDim && typeof keepPosByDim === "object") {
        try { player.posByDim = JSON.parse(JSON.stringify(keepPosByDim)); }
        catch (eJ) { player.posByDim = keepPosByDim; }
      }
      if (!player.posByDim || typeof player.posByDim !== "object") player.posByDim = {};
      try { player.posByDim[keepDim] = { x: keepX, y: keepY }; } catch (eP) { }
      if (keepHome) { try { player.homeHearth = JSON.parse(JSON.stringify(keepHome)); } catch (eH) { player.homeHearth = keepHome; } }
    } catch (e) {}
    // Stale hell-tower pins (old 16xxx,0 numbers) would chart teleport dots
    // into the void — keep only pins that match the current tower lists.
    try {
      const validPins = new Set();
      try {
        const H = window.Hell;
        for (const tw of ((H && H.SURFACE_TOWERS) || []).concat((H && H.HELL_TOWERS) || [])) {
          validPins.add("Hell Tower 🗼 " + (tw.x | 0) + "," + (tw.y | 0));
        }
      } catch (e2) {}
      if (Array.isArray(player.seenPlaces)) {
        player.seenPlaces = player.seenPlaces.filter(nm => {
          if (typeof nm !== "string") return true;
          if (nm.indexOf("Hell Tower 🗼") !== 0) return true;
          return validPins.has(nm);
        });
      }
      try {
        if (Array.isArray(player.hearthMem)) {
          player.hearthMem = player.hearthMem.filter(r => {
            try {
              if (!r || typeof r.name !== "string") return true;
              if (r.name.indexOf("Hell Tower 🗼") !== 0) return true;
              return validPins.has(r.name);
            } catch (eF) { return true; }
          });
          if (slot === activeSlot) {
            try {
              for (const k of [...mem.hearthIdx.keys()]) {
                const r = mem.hearthIdx.get(k);
                if (r && typeof r.name === "string" && r.name.indexOf("Hell Tower 🗼") === 0 && !validPins.has(r.name)) mem.hearthIdx.delete(k);
              }
            } catch (eD) { }
          }
        }
      } catch (eF) { }
    } catch (e) {}
    // Orphaned hell-dim townsfolk belonged to the retired continent's demon
    // holds — delete them so they can't strand in the void. Party + inn
    // guests are re-anchored to the hero below, so those are kept.
    try {
      const keep = new Set();
      try { for (const id of (player.party || [])) if (id) keep.add(id); } catch (e2) {}
      try { for (const id of (player.innRooms || [])) if (id) keep.add(id); } catch (e2) {}
      const st = npcStore(slot);
      let ks = []; try { ks = await st.keys(); } catch (e2) { ks = []; }
      for (const k of (ks || [])) {
        if (keep.has(k)) continue;
        try {
          const n = await st.get(k);
          if (!n) continue;
          // stamped hell-dim records, plus unstamped records standing on the
          // retired continent (old hell holds at 16000,0 — no surf NPC can
          // live in that ocean), are orphaned by the relocation.
          let orphan = n.dim === "hell";
          if (!orphan) {
            try {
              const nx = (n.gx ?? n.x ?? n.homeGx), ny = (n.gy ?? n.y ?? n.homeGy);
              if (nx != null && ny != null && Math.hypot(+nx - 16000, +ny) < 3550) orphan = true;
            } catch (e4) {}
          }
          if (orphan) { try { await st.delete(k); } catch (e3) {} }
        } catch (e2) {}
      }
    } catch (e) {}
    try {
      player.inDungeon = null; player.dungeonLevel = 1;
      player.x = keepX; player.y = keepY;
      player.hp = player.maxHp; player.mp = player.maxMp;
      try { if (window.Status) window.Status.cureAll(player); } catch (e2) { }
      // homeHearth binding is preserved now (old ground shares coordinates
      // with the new), so heroes keep waking where they bound — not at spawn.
      // party / innRooms / torches / seenPlaces / hearthMem are NOT wiped:
      // companions are re-anchored below, fixtures and memories stay.
      try {
        if (player.spawnName && Array.isArray(player.seenPlaces) && !player.seenPlaces.includes(player.spawnName)) {
          player.seenPlaces.push(player.spawnName);
        }
      } catch (e2) { }
    } catch (e) { }
    // Re-anchor travelling companions + inn guests at the hero (they belong
    // to the player, not the retired ground): clear their old settlement
    // claims so the schedule re-deals them in the new world. Townsfolk keep
    // their records untouched and heal lazily via ensureNpc.
    try {
      const ids = new Set();
      try { for (const id of (player.party || [])) if (id) ids.add(id); } catch (e2) {}
      try { for (const id of (player.innRooms || [])) if (id) ids.add(id); } catch (e2) {}
      if (ids.size) {
        const partySet = new Set();
        try { for (const id of (player.party || [])) if (id) partySet.add(id); } catch (e2) {}
        const st = npcStore(slot);
        const keptIds = new Set();
        let i = 0;
        for (const id of ids) {
          try {
            let n = null;
            try { if (mem.npcs.has(id)) n = mem.npcs.get(id); } catch (e3) {}
            if (!n) { try { n = await st.get(id); } catch (e3) { n = null; } }
            if (!n || n.isTame) continue;
            try { n._slot = slot; } catch (e3) {}
            const ox = (i % 4) * 0.7, oy = (i % 2 ? 0.8 : -0.8); i++;
            n.x = player.x + 1 + ox; n.y = player.y + oy; n.gx = n.x; n.gy = n.y;
            n.homeGx = n.gx; n.homeGy = n.gy;
            n.chunkKey = null; n.settleKey = null; n.home = null; n.work = null;
            n.nightDuty = false; n.sleeping = false;
            n.placeName = player.spawnName || n.placeName;
            n.targetId = null; n.targetRef = null; n.hostileUntil = 0; n.deadUntil = null; n.aggro = false;
            try { n.lastSeen = Date.now(); } catch (e3) {}
            // enforce roster flags from the player lists (heals corrupt shapes)
            if (partySet.has(n.id)) { n.inParty = true; n.inInn = false; }
            else { n.inInn = true; n.inParty = false; }
            try { if (window.Schedule) window.Schedule.ensureNpc(n); } catch (e3) {}
            await st.set(n.id, n);
            try { mem.npcs.set(n.id, n); } catch (e3) {}
            keptIds.add(n.id);
          } catch (e3) {}
        }
        try {
          player.party = (player.party || []).filter(id => keptIds.has(id));
          if (Array.isArray(player.innRooms)) {
            player.innRooms = player.innRooms.map(id => (id && !keptIds.has(id)) ? null : id);
          }
        } catch (e2) {}
      }
    } catch (e) {}
    // Restore anything the reset above may have dropped: allocated ranks,
    // unspent pools and technique progress always survive a rebuild.
    try {
      if (keepProg) {
        if (keepProg.spellPerks && (!player.spellPerks || typeof player.spellPerks !== "object")) player.spellPerks = keepProg.spellPerks;
        if (keepProg.weaponPerks && (!player.weaponPerks || typeof player.weaponPerks !== "object")) player.weaponPerks = keepProg.weaponPerks;
        if (keepProg.treePts && (!player.treePts || typeof player.treePts !== "object")) player.treePts = keepProg.treePts;
        if (keepProg.treeProg && (!player.treeProg || typeof player.treeProg !== "object")) player.treeProg = keepProg.treeProg;
        if (typeof keepProg.skillPoints === "number" && typeof player.skillPoints !== "number") player.skillPoints = keepProg.skillPoints;
        if (typeof keepProg.statPoints === "number" && typeof player.statPoints !== "number") player.statPoints = keepProg.statPoints;
        if (keepProg.stats && (!player.stats || typeof player.stats !== "object")) player.stats = keepProg.stats;
        if (keepProg.techniques && !Array.isArray(player.techniques)) player.techniques = keepProg.techniques;
        if (keepProg.unlocked && !Array.isArray(player.unlocked)) player.unlocked = keepProg.unlocked;
        if (keepProg.techXp && (!player.techXp || typeof player.techXp !== "object")) player.techXp = keepProg.techXp;
      }
    } catch (e) {}
    return true;
  }

  // ---- multiplayer host: same legacy-world cleanup for channel worlds ----
  // A Created World from before v11 keeps its baked chunks/NPCs/delves in the
  // host's local channel folders (wchunks/wnpcs/wdungeons_ch_<ID>). Chunks
  // self-heal on read (getChunk drops v < WORLD_GEN from store, mem and bulk
  // merges), but stale NPCs, old
  // delves and the hero's world-bound state (position, torches,
  // explored fog — party + inn guests are preserved) do not — so hosting
  // a legacy channel runs the same wipe singleplayer loadSlot runs, keeping
  // only hero records (psave chero_*).
  // Detection: the host hero's spawn identity (exact, like the singleplayer
  // trigger) plus a capped sample of stored chunks/delves (early exit).
  async function channelWorldIsLegacy(id) {
    try {
      id = String(id || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
      if (!/^[A-Z0-9]{6,16}$/.test(id)) return false;
      try {
        const cst = kvFolder('wchunks_ch_' + id);
        let cks = []; try { cks = await cst.keys(); } catch (e) { cks = []; }
        for (const k of (cks || []).slice(0, 40)) {
          try {
            const ch = await cst.get(k);
            if (ch && (((ch.v | 0) || 0) < WORLD_GEN)) return true;
          } catch (e) { }
        }
      } catch (e) { }
      try {
        const dst = kvFolder('wdungeons_ch_' + id);
        let dks = []; try { dks = await dst.keys(); } catch (e) { dks = []; }
        for (const k of (dks || []).slice(0, 20)) {
          try {
            const d = await dst.get(k);
            if (d && (((d.v | 0) || 0) < WORLD_GEN)) return true;
          } catch (e) { }
        }
      } catch (e) { }
    } catch (e) { }
    return false;
  }
  // Wipe a legacy channel world on the host's machine and reset the host
  // hero's world-bound state, mirroring rebuildOldWorld. serverSpawn comes
  // from the join response (preferred when valid, else rolled like new).
  // TERRAIN ONLY is wiped (chunks + delves); the whole NPC store survives
  // and the hero keeps party, inn rooms, torches, known places and pin
  // memory — only dungeon state resets. The hero keeps their overworld
  // coordinates. Returns true when a rebuild happened.
  async function rebuildChannelWorld(id, hero, serverSpawn) {
    try {
      id = String(id || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
      if (!/^[A-Z0-9]{6,16}$/.test(id)) return false;
      if (!hero || typeof hero !== "object") return false;
      // Same progression guarantee as rebuildOldWorld: allocated ranks and
      // unspent pools survive the terrain wipe.
      const keepProg = (() => {
        try {
          const deep = (o) => {
            if (!o || typeof o !== "object") return o;
            const c = {};
            for (const k of Object.keys(o)) {
              const v = o[k];
              c[k] = (v && typeof v === "object" && !Array.isArray(v)) ? { ...v } : (Array.isArray(v) ? [...v] : v);
            }
            return c;
          };
          return {
            spellPerks: hero.spellPerks ? deep(hero.spellPerks) : hero.spellPerks,
            weaponPerks: hero.weaponPerks ? deep(hero.weaponPerks) : hero.weaponPerks,
            treePts: hero.treePts ? { ...hero.treePts } : hero.treePts,
            treeProg: hero.treeProg ? { ...hero.treeProg } : hero.treeProg,
            skillPoints: hero.skillPoints, statPoints: hero.statPoints,
            stats: hero.stats ? { ...hero.stats } : hero.stats,
            techniques: Array.isArray(hero.techniques) ? [...hero.techniques] : hero.techniques,
            unlocked: Array.isArray(hero.unlocked) ? [...hero.unlocked] : hero.unlocked,
            techXp: hero.techXp ? JSON.parse(JSON.stringify(hero.techXp)) : hero.techXp,
          };
        } catch (e) { return null; }
      })();
      // Stay-put snapshot (mirrors rebuildOldWorld): keep overworld footing.
      let keepX = 2.5, keepY = 4.5, keepDim = "surf", keepPosByDim = null;
      try {
        const wasInDun = !!hero.inDungeon;
        keepDim = (hero.dim === "hell" || hero.dim === "heaven") ? hero.dim : "surf";
        if (Number.isFinite(+hero.x) && Number.isFinite(+hero.y)) { keepX = +hero.x; keepY = +hero.y; }
        try { keepPosByDim = hero.posByDim ? JSON.parse(JSON.stringify(hero.posByDim)) : null; } catch (eJ) { keepPosByDim = hero.posByDim || null; }
        if (wasInDun) {
          try {
            const sp = keepPosByDim && keepPosByDim.surf;
            if (sp && Number.isFinite(+sp.x) && Number.isFinite(+sp.y)) { keepX = +sp.x; keepY = +sp.y; keepDim = "surf"; }
          } catch (eD) { }
        }
      } catch (e) { }
      // Pin memory snapshot before the wipe (live index only — channel stores
      // use routing prefixes the chunk reader doesn't parse for pins).
      let preHearths = [];
      try {
        try { for (const r of mem.hearthIdx.values()) { if (r && r.cx != null) preHearths.push(r); } } catch (eM) { }
        if (Array.isArray(hero.hearthMem)) {
          for (const r of hero.hearthMem) { if (r && r.cx != null) preHearths.push(r); }
        }
      } catch (e) { preHearths = []; }
      // Terrain-only wipe: baked chunks + delves go (both dims), every NPC stays.
      try {
        for (const fname of [`wchunks_ch_${id}`, `wchunks_ch_${id}_hell`, `wdungeons_ch_${id}`, `wdungeons_ch_${id}_hell`]) {
          try {
            const fst = kvFolder(fname);
            let fks = []; try { fks = await fst.keys(); } catch (e) { fks = []; }
            for (const k of (fks || [])) { try { await fst.delete(k); } catch (e) { } }
          } catch (e) { }
        }
      } catch (e) { }
      try {
        const seenK = new Set();
        const merged = [];
        for (const r of preHearths) {
          try {
            if (!r || r.cx == null || r.cy == null || !r.name) continue;
            const k = r.dim + ":" + r.cx + "," + r.cy;
            if (seenK.has(k)) continue;
            seenK.add(k);
            const slim = { dim: r.dim, cx: r.cx, cy: r.cy, x: r.x, y: r.y, name: String(r.name).slice(0, 28), kind: r.kind || "town" };
            if (r.dungeonId) slim.dungeonId = r.dungeonId;
            merged.push(slim);
            if (merged.length >= 1500) break;
          } catch (eR) { }
        }
        try { hero.hearthMem = merged; } catch (eH) { }
      } catch (e) { }
      // Stay-put dims (no more forced surf reset — coordinates mirror now).
      try {
        hero.dim = keepDim;
        if (keepPosByDim && typeof keepPosByDim === "object") {
          try { hero.posByDim = JSON.parse(JSON.stringify(keepPosByDim)); }
          catch (eJ) { hero.posByDim = keepPosByDim; }
        }
        if (!hero.posByDim || typeof hero.posByDim !== "object") hero.posByDim = {};
        try { hero.posByDim[keepDim] = { x: keepX, y: keepY }; } catch (eP) { }
      } catch (e) {}
      try {
        const validPins = new Set();
        try {
          const H = window.Hell;
          for (const tw of ((H && H.SURFACE_TOWERS) || []).concat((H && H.HELL_TOWERS) || [])) {
            validPins.add("Hell Tower 🗼 " + (tw.x | 0) + "," + (tw.y | 0));
          }
        } catch (e2) {}
        if (Array.isArray(hero.seenPlaces)) {
          hero.seenPlaces = hero.seenPlaces.filter(nm => {
            if (typeof nm !== "string") return true;
            if (nm.indexOf("Hell Tower 🗼") !== 0) return true;
            return validPins.has(nm);
          });
        }
        try {
          if (Array.isArray(hero.hearthMem)) {
            hero.hearthMem = hero.hearthMem.filter(r => {
              try {
                if (!r || typeof r.name !== "string") return true;
                if (r.name.indexOf("Hell Tower 🗼") !== 0) return true;
                return validPins.has(r.name);
              } catch (eF) { return true; }
            });
          }
        } catch (eF) { }
      } catch (e) {}
      try {
        const st = serverSpawn && serverSpawn.spawnType, nm = serverSpawn && serverSpawn.spawnName;
        if (st && SETTLE_DEF[st]) {
          hero.spawnType = st;
          if (typeof nm === "string" && nm) hero.spawnName = nm;
          // v36: host seeds travel with the join payload when present, so
          // every machine bakes the same channel ground for the same host.
          try {
            if (serverSpawn && serverSpawn.worldSeed != null) { hero.worldSeed = serverSpawn.worldSeed >>> 0; hero.worldSeedText = String(serverSpawn.worldSeedText || hero.worldSeedText || hero.worldSeed); }
          } catch (eS) {}
          if (hero.worldSeed == null) { try { hero.worldSeed = 0; hero.worldSeedText = "0"; } catch (eS2) {} }
        } else ensureSpawnIdentity(hero);
      } catch (e) { try { ensureSpawnIdentity(hero); } catch (e2) { } }
      try {
        if (hero.worldSeed == null) { hero.worldSeed = 0; hero.worldSeedText = "0"; }
        try { noteSlotSeed(activeSlot, hero.worldSeed); } catch (eS) {}
        try { setWorldSeed(hero.worldSeed); } catch (eS) {}
      } catch (e) {}
      try { noteSlotSpawn(activeSlot, hero.spawnType, hero.spawnName); } catch (e) { }
      try {
        hero.inDungeon = null; hero.dungeonLevel = 1;
        hero.x = keepX; hero.y = keepY;
        hero.hp = hero.maxHp; hero.mp = hero.maxMp;
        try { if (window.Status) window.Status.cureAll(hero); } catch (e2) { }
        // party / innRooms / torches / seenPlaces / hearthMem are NOT wiped
        // (companions are re-anchored below); make sure the new town is a known place.
        try {
          if (hero.spawnName && Array.isArray(hero.seenPlaces) && !hero.seenPlaces.includes(hero.spawnName)) {
            hero.seenPlaces.push(hero.spawnName);
          }
        } catch (e2) { }
      } catch (e) { }
      try {
        const partySet = new Set();
        try { for (const pid of (hero.party || [])) if (pid) partySet.add(pid); } catch (e2) {}
        const keptIds = new Set();
        const st = kvFolder('wnpcs_ch_' + id);
        let i = 0;
        const ids = new Set([...(hero.party || []), ...((hero.innRooms || []).filter(Boolean))]);
        for (const pid of ids) {
          let n = null;
          try { if (mem.npcs.has(pid)) n = mem.npcs.get(pid); } catch (e2) {}
          if (!n) { try { n = await st.get(pid); } catch (e2) { n = null; } }
          if (!n || n.isTame) continue;
          try {
            try { n._slot = activeSlot; } catch (e2) {}
            const ox = (i % 4) * 0.7, oy = (i % 2 ? 0.8 : -0.8); i++;
            n.x = hero.x + 1 + ox; n.y = hero.y + oy; n.gx = n.x; n.gy = n.y;
            n.homeGx = n.gx; n.homeGy = n.gy;
            n.chunkKey = null; n.settleKey = null; n.home = null; n.work = null;
            n.nightDuty = false; n.sleeping = false;
            n.placeName = hero.spawnName || n.placeName;
            n.targetId = null; n.targetRef = null; n.hostileUntil = 0; n.deadUntil = null; n.aggro = false;
            try { n.lastSeen = Date.now(); } catch (e2) {}
            if (partySet.has(n.id)) { n.inParty = true; n.inInn = false; }
            else { n.inInn = true; n.inParty = false; }
            try { if (window.Schedule) window.Schedule.ensureNpc(n); } catch (e2) {}
            try { await st.set(n.id, n); } catch (e2) {}
            try { mem.npcs.set(n.id, n); } catch (e2) {}
            keptIds.add(n.id);
          } catch (e2) {}
        }
        try {
          hero.party = (hero.party || []).filter(pid => keptIds.has(pid));
          if (Array.isArray(hero.innRooms)) {
            hero.innRooms = hero.innRooms.map(pid => (pid && !keptIds.has(pid)) ? null : pid);
          }
        } catch (e2) {}
      } catch (e) {}
      try {
        if (keepProg) {
          if (keepProg.spellPerks && (!hero.spellPerks || typeof hero.spellPerks !== "object")) hero.spellPerks = keepProg.spellPerks;
          if (keepProg.weaponPerks && (!hero.weaponPerks || typeof hero.weaponPerks !== "object")) hero.weaponPerks = keepProg.weaponPerks;
          if (keepProg.treePts && (!hero.treePts || typeof hero.treePts !== "object")) hero.treePts = keepProg.treePts;
          if (keepProg.treeProg && (!hero.treeProg || typeof hero.treeProg !== "object")) hero.treeProg = keepProg.treeProg;
          if (typeof keepProg.skillPoints === "number" && typeof hero.skillPoints !== "number") hero.skillPoints = keepProg.skillPoints;
          if (typeof keepProg.statPoints === "number" && typeof hero.statPoints !== "number") hero.statPoints = keepProg.statPoints;
          if (keepProg.stats && (!hero.stats || typeof hero.stats !== "object")) hero.stats = keepProg.stats;
          if (keepProg.techniques && !Array.isArray(hero.techniques)) hero.techniques = keepProg.techniques;
          if (keepProg.unlocked && !Array.isArray(hero.unlocked)) hero.unlocked = keepProg.unlocked;
          if (keepProg.techXp && (!hero.techXp || typeof hero.techXp !== "object")) hero.techXp = keepProg.techXp;
        }
      } catch (e) {}
      return true;
    } catch (e) { return false; }
  }

  return {
    hash2, valueNoise, fbm, biomeAt, elevationAt, elevationLevelAt, getChunk, saveChunk, tileAt, isSolidTile,
    getDungeon, saveDungeon, dungeonThemeFor, themeBaseFor, genDungeonInterior, mirageFurnFor, ensureMirageFurn, getNpc, saveNpc, allNpcs, noteBubbleNpcs, ensureMemLoaded, chunkStore, npcStore, dungeonStore, saveStore,
    settlementAt, regionSettlement, SETTLE_DEF, settleTile, findWalkableSpots, inHellTowerDisc, hellTowerList, hellTowerRadius,
    baseAt, regionBase, baseCenterFor, baseTypeFor, baseName, baseIdFor, baseTile, baseReach, BASE_DEF, BASE_KINDS,
     BASE_NAMES, BASE_ROLL, HELL_BASE_ROLL, HELL_BASE_KINDS, hellBaseTypeFor, isHellBaseGround, isHeavenBaseGround,
      spawnSettlement, originSettlement, spawnInfo, noteSlotSpawn, WORLD_GEN, wipeSlotWorld, ensureSpawnIdentity, rebuildOldWorld, channelWorldIsLegacy, rebuildChannelWorld, backfillHearthPortals, backfillCastleHeart, baseSolidAt, fixDoorFrontTile, backfillDoorFronts,
      getWorldSeed, setWorldSeed, hashSeedStr, noteSlotSeed, slotSeedOf, applySlotSeed, spawnForSeed,
      isDiagGate, isWatergateBridge, isPondBridge,
    _mem: mem, chunkKey, distOrigin, hearthIndex, noteHearthChunk, seedHearthIdxFromMem, previewHearths,
    dungeonMemKey,
    MAX_SLOTS, getSlot, setSlot, slotEpoch, resetWorldState, loadSlotData, saveSlotData, listSlots, deleteSlot,
     exportSlotData, importSlotData, countChunks, exportChannelData, importChannelData,
     chunkFolderName, npcFolderName, dungeonFolderName, getChannel, setChannel,
     chanHeroKey, deleteChannelHero, deleteChannelWorld,
    getDim, setDim, normDim,
  };
})();
