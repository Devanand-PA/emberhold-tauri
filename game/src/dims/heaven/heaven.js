/* Heaven dimension — parallel universe (window.Heaven).
 * Post-Peter: the goddess returns the hero to spawn and gives a HEAVENLY
 * SPHERE. Surface-world hearths then offer teleport to the SAME coordinates
 * in the heaven dimension: walkable cloud surface, lakes/reservoirs, grass +
 * tree islands, hearths with angels + heavendweller NPCs, own culture and
 * buildings. No dungeons. Unique mobs + overworld bosses (Divine Dragon,
 * Celestial Messenger...) are passive unless provoked repeatedly; while
 * passive they heal the player (status + low HP). Center: the pantheon where
 * the goddess of dawn resides (talk, or mock battle).
 */
window.Heaven = (() => {
  const CENTER = { x: 0, y: 0 };
  const RADIUS = 3500;
  const PANTHEON_RADIUS = 60;
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function isHeavenGround(gx, gy) {
    try { return dist(gx, gy, CENTER.x, CENTER.y) < RADIUS; } catch (e) { return false; }
  }
  function isPantheonGround(gx, gy) {
    try { return dist(gx, gy, CENTER.x, CENTER.y) < PANTHEON_RADIUS; } catch (e) { return false; }
  }
  function curDim() {
    try { if (window.World && window.World.getDim) return window.World.getDim(); } catch (e) {}
    try { const p = player(); if (p && (p.dim === "heaven" || p.dim === "hell" || p.dim === "surf")) return p.dim; } catch (e2) {}
    return "surf";
  }
  function hash2(x, y) {
    // v36: salt the world seed (seed 0 = legacy ground).
    let _ws = 0; try { _ws = (window.World && window.World.getWorldSeed) ? (window.World.getWorldSeed() >>> 0) : 0; } catch (e) { _ws = 0; }
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(_ws | 0, 974711)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  // Smooth value-noise field for biome blobs (v29): the old per-tile
  // hash2 picks sprayed single-tile confetti (white noise has no spatial
  // coherence), which is why heaven read as tiny speckled patches. A
  // low-frequency fbm gives sweeping meadows and broad lakes instead.
  function hvhash(ix, iy) {
    let _ws2 = 0; try { _ws2 = (window.World && window.World.getWorldSeed) ? (window.World.getWorldSeed() >>> 0) : 0; } catch (e) { _ws2 = 0; }
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(_ws2 | 0, 974711)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function hsmooth(t) { return t * t * (3 - 2 * t); }
  function hvn(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const a = hvhash(xi, yi), b = hvhash(xi + 1, yi), c = hvhash(xi, yi + 1), d = hvhash(xi + 1, yi + 1);
    const u = hsmooth(xf), v = hsmooth(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function hvfbm(x, y) { return hvn(x, y) * 0.6 + hvn(x * 2.3 + 7, y * 2.3 + 3) * 0.28 + hvn(x * 5.1 + 13, y * 5.1 + 29) * 0.12; }
  // Heaven biome: cloud ground everywhere inside the disc; lakes/reservoirs as
  // water blobs; grass+tree islands scattered. Pantheon core reads as town.
  // v26: bloom meadows (blossom fields), low mists (wisp hollows) and golden
  // pastures (grazing grounds) join the cloud/lake/grove/meadow set.
  // v29: smooth low-frequency blobs (vast regions) replace the old per-tile
  // hash confetti.
  function heavenBiomeFor(gx, gy) {
    try {
      const d = dist(gx, gy, CENTER.x, CENTER.y);
      if (d < PANTHEON_RADIUS + 2) return "town";
      // v29 blob fields: vast regions, decorrelated offsets.
      const w = hvfbm(gx * 0.006 + 41, gy * 0.006 + 17);
      const g = hvfbm(gx * 0.006 + 7, gy * 0.006 + 3);
      const m = hvfbm(gx * 0.006 + 73, gy * 0.006 + 31);
      const n = hvfbm(gx * 0.006 + 13, gy * 0.006 + 61);
      if (w > 0.60) return "heaven_lake";
      if (m > 0.58) return "heaven_bloom";
      if (n > 0.58) return "heaven_mist";
      if (g > 0.56) return "heaven_grove";
      if (g > 0.48) return "heaven_meadow";
      if (g > 0.40) return "heaven_pasture";
      return "heaven_cloud";
    } catch (e) { return "heaven_cloud"; }
  }
  // Map surface settlement types to heaven equivalents inside heaven ground.
  function angelTypeFor(orig, cx, cy) {
    try {
      if (!isHeavenGround(cx, cy)) return orig;
      if (isPantheonGround(cx, cy)) return "pantheon";
      if (orig === "capital") return "pantheon_outpost";
      if (orig === "city" || orig === "trade_city" || orig === "port_city") return "angel_city";
      if (orig === "town" || orig === "watergate" || orig === "sakura" || orig === "fortress") return "angel_town";
      return "angel_village";
    } catch (e) { return orig; }
  }
  function player() { try { return window.Game && window.Game.G && window.Game.G.player; } catch (e) { return null; } }
  function hasSphere(p) {
    try {
      p = p || player();
      if (!p) return false;
      const inv = Array.isArray(p.inventory) ? p.inventory : (Array.isArray(p.pack) ? p.pack : []);
      return inv.some(s => s && s.id === "heavenly_sphere" && (s.n | 0) > 0);
    } catch (e) { return false; }
  }
  function heavenUnlocked(p) {
    try { p = p || player(); return !!(p && (p.heavenUnlocked || p.heavenEntered)); } catch (e) { return false; }
  }
  function markEntered(p) {
    try {
      p = p || player();
      if (!p) return;
      p.heavenUnlocked = true; p.heavenEntered = true;
      try {
        p.seenPlaces = p.seenPlaces || [];
        // chart the pantheon once
        const pn = "Radiant Pantheon 🌅 0,0";
        if (!p.seenPlaces.includes(pn)) p.seenPlaces.push(pn);
      } catch (e) {}
    } catch (e) {}
  }
  // v19-style resident test: angels + heavendwellers belong to heaven.
  function isHeavenResident(ent) {
    try {
      if (!ent || ent.isTame) return false;
      if (ent.kind && ent.kind !== "npc") return false;
      try {
        if (ent.inParty || ent.isRemoteParty) return false;
        if (ent.id && window.Game && window.Game.G && window.Game.G.player) {
          const pp = window.Game.G.player.party || [];
          if (pp.indexOf(ent.id) >= 0) return false;
        }
      } catch (e2) {}
      try {
        const ck = String(ent.chunkKey || "");
        const ckH = ck.indexOf("v_") === 0, ckSurf = ck.indexOf("c_") === 0;
        const dim = ent.dim;
        if ((dim === "heaven" || dim === "surf") && (ckH || ckSurf)) {
          if ((dim === "heaven") !== ckH) return ckH;
          return dim === "heaven";
        }
        if (dim === "heaven") return true;
        if (dim === "surf" || dim === "hell") return false;
        if (ckH) return true;
        if (ckSurf) return false;
      } catch (e3) {}
      return false;
    } catch (e) { return false; }
  }
  function isHeavenOverworld() {
    try {
      const p = player();
      if (!p || p.inDungeon) return false;
      if (curDim() !== "heaven" && p.dim !== "heaven") return false;
      if (curDim() !== "heaven") return false;
      return isHeavenGround(p.x, p.y);
    } catch (e) { return false; }
  }
  // Hearth travel: surface hearth (or heaven hearth) -> same coords, other side.
  // Gated on the heavenly sphere (like hell towers). Works both directions.
  async function useHearthGate(q) {
    try { installHooks();
      const p = player();
      if (!p) return false;
      const G = window.Game && window.Game.G;
      if (!G) return false;
      if (p.inDungeon) { try { window.UI.toast(`🌅 No heaven magic down here — climb out first.`, 3000); } catch (e) {} return true; }
      // mock battle locks the pantheon: no slipping out mid-duel
      try { if (_mock && _mock.active) { window.UI.toast(`🌅 The pantheon is sealed for the mock battle — finish the duel first, or yield at the pantheon heart.`, 3000); return true; } } catch (e) {}
      const curD = (p.dim === "heaven") ? "heaven" : "surf";
      if (curD !== "surf" && curD !== "heaven") return false;
      // sphere gate (like hell towers): the way INTO heaven demands the
      // physical sphere in hand. The way BACK is always open — a hero who
      // gave their sphere away in heaven can still walk home.
      const destDim = curD === "surf" ? "heaven" : "surf";
      if (destDim === "heaven" && !hasSphere(p)) { try { window.UI.toast(`🌅 The hearth hums faintly — only a Heavenly Sphere can lift you to the dawn side.`, 3000); } catch (e) {} return true; }
      // same coordinates, both worlds (spec)
      let dx = (q && isFinite(+q.x)) ? +q.x : p.x;
      let dy = (q && isFinite(+q.y)) ? +q.y : p.y;
      dx += 0.5; dy += 0.5;
      try {
        p.posByDim = p.posByDim || {};
        p.posByDim[curD] = { x: p.x, y: p.y };
      } catch (e) {}
      try {
        const back = p.posByDim && p.posByDim[destDim];
        if (back && isFinite(+back.x) && isFinite(+back.y)) { dx = +back.x; dy = +back.y; }
        else if (destDim === "heaven" && isFinite(+p.x)) {
          // first heaven entry lands at mirrored surface coords (same numbers)
          dx = p.x + 0.5; dy = p.y + 0.5;
          // keep inside the disc: far-frontier surface hearths clamp inward
          try {
            const d = Math.hypot(dx - CENTER.x, dy - CENTER.y);
            if (!(d < RADIUS - 4)) {
              const a = Math.atan2(dy - CENTER.y, dx - CENTER.x);
              dx = CENTER.x + Math.cos(a) * (RADIUS - 60);
              dy = CENTER.y + Math.sin(a) * (RADIUS - 60);
            }
          } catch (e) {}
        }
      } catch (e) {}
      const firstHeaven = destDim === "heaven" && !p.heavenEntered;
      try { if (window.World && window.World.setDim) window.World.setDim(destDim); } catch (e) {}
      try { p.dim = destDim; } catch (e) {}
      // Veil up: the new ground streams in behind it, never over the old.
      try { if (window.Game && window.Game.setDimVeil) window.Game.setDimVeil(destDim === "heaven" ? "🌅 Ascending to Heaven…" : "✨ Returning to the surface…"); } catch (e) {}
      try {
        p.posByDim = p.posByDim || {};
        p.posByDim[destDim] = { x: dx, y: dy };
      } catch (e) {}
      try {
        p.x = dx; p.y = dy;
        p.targetId = null; p.targetRef = null; p.hostileUntil = 0;
        if (window.Game && window.Game.clearCombat) { try { window.Game.clearCombat(); } catch (e) {} }
        try { G.mobs = (G.mobs || []).filter(m => m && m._goddessMock); } catch (e) { try { G.mobs = []; } catch (e2) {} }
        // end a mock battle if the player somehow leaves mid-duel
        try { if (_mock && _mock.active) endMockBattle("fled"); } catch (e) {}
        try { G.projectiles = []; G.npcs = []; G.chunks = new Map(); } catch (e) {}
        try { if (window.Game && window.Game.ensureChunks) await window.Game.ensureChunks(); } catch (e) {}
        try { if (window.Game && window.Game.refreshNpcCache) await window.Game.refreshNpcCache(true); } catch (e) {}
        try { if (window.Game && window.Game.summonParty) window.Game.summonParty({ quiet: true }); } catch (e) {}
        try {
          if (typeof window.Game.invalidateGround === "function") window.Game.invalidateGround();
          else if (window.Game.G) window.Game.G._groundVer = (window.Game.G._groundVer || 0) + 1;
        } catch (e2) {}
        try { if (window.Game && window.Game.setDimVeil) window.Game.setDimVeil(null); } catch (e3) {}
        // heaven quest: holy-water errand notices the surface leg
        try {
          const hq = p.heavQ;
          if (hq && hq.water && hq.water.status === "active" && destDim === "surf") hq.water.sawSurf = true;
        } catch (e) {}
        if (destDim === "heaven") {
          try { markEntered(p); } catch (e) {}
          try { window.UI.toast(firstHeaven ? `🌅 The sphere lifts you — HEAVEN. Soft cloud underfoot.` : `🌅 Heaven again.`, 4500); } catch (e) {}
        } else {
          try { window.UI.toast(`✨ Back on the surface.`, 3500); } catch (e) {}
        }
        try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) {}
        try { if (window.UI && window.UI.drawMinimap) window.UI.drawMinimap(); } catch (e) {}
      } catch (e) {}
      return true;
    } catch (e) { return false; }
  }

  // ================= PANTHEON + MOCK BATTLE + QUESTS =================
  const _mock = { active: false, goddessId: null, walls: new Map(), specs: [], stashed: [] };
  function isMockActive() { try { return !!(_mock && _mock.active); } catch (e) { return false; } }
  function isMockWall(gx, gy) {
    try { return !!(_mock && _mock.active && _mock.walls.has(gx + "," + gy)); } catch (e) { return false; }
  }
  function ensureGoddessTemplate() {
    try {
      const C = window.CFG;
      if (!C || !C.MOB_TEMPLATES) return;
      if (!C.MOB_TEMPLATES.goddess) {
        C.MOB_TEMPLATES.goddess = {
          name: "Vaingloria", hp: 960000000, mp: 6000000, atk: 430, def: 9000, spd: 4.8,
          xp: 8000, abilities: ["holy_sword", "smite", "blessed_weapon", "heal", "panacea", "whiteout"],
          tint: "#ffe9a8", body: "humanoid", boss: true, heavenBoss: true,
        };
      } else {
        try {
          const t = C.MOB_TEMPLATES.goddess;
          t.hp = 960000000; t.mp = 6000000; t.atk = 430; t.def = 9000; t.spd = 4.8;
          t.xp = 8000;
          if (!Array.isArray(t.abilities)) t.abilities = [];
          for (const a of ["holy_sword", "smite", "blessed_weapon", "heal", "panacea", "whiteout"]) if (!t.abilities.includes(a)) t.abilities.push(a);
          t.boss = true;
        } catch (e) {}
      }
      try {
        if (C.BOSS_KINDS && !C.BOSS_KINDS.includes("goddess")) C.BOSS_KINDS.push("goddess");
        if (C.HEAVEN_BOSS_KINDS && !C.HEAVEN_BOSS_KINDS.includes("goddess")) C.HEAVEN_BOSS_KINDS.push("goddess");
        if (C.BOSS_MIN_EFF) C.BOSS_MIN_EFF.goddess = 12;
        if (C.BOSS_THEMES) C.BOSS_THEMES.goddess = ["dawn"];
        // YAML wins: re-apply the file's goddess row over these planted
        // defaults (edits to src/data/bosses.yaml stay authoritative).
        try { if (window.BossData && window.BossData.bosses && window.BossData.bosses.goddess) window.BossData.applyKind("goddess", window.BossData.bosses.goddess); } catch (e2) {}
      } catch (e) {}
    } catch (e) {}
  }
  function heavQ(p) {
    try {
      p = p || player();
      if (!p) return null;
      if (!p.heavQ || typeof p.heavQ !== "object") p.heavQ = {};
      return p.heavQ;
    } catch (e) { return null; }
  }
  function mockUnlocked(p) {
    try { p = p || player(); return !!(p && p.heavenEntered); } catch (e) { return false; }
  }
  function questsUnlocked(p) {
    try { p = p || player(); return !!p && !!(p.heavMockDone || (p.heavMockWins | 0) > 0 || (p.heavMockLosses | 0) > 0); } catch (e) { return false; }
  }
  function goddessPseudo() {
    return { id: "goddess_pantheon", name: "Vaingloria", role: "Goddess of Dawn · lv 100", lv: 100, hp: 100, maxHp: 100, gold: 0, memories: { summary: "", tail: [] }, isGoddessOutro: true, noTrade: true, kind: "goddess", tint: "#ffe9a8", appearance: null, persona: "🌅 Dawn herself receives you." };
  }
  function pantheonLine() {
    try {
      const p = player();
      const wins = (p && p.heavMockWins | 0) || 0, losses = (p && p.heavMockLosses | 0) || 0;
      if (_mock && _mock.active) return "The ring of dawnfire holds — finish the duel, hero.";
      if (wins + losses <= 0) return "You came up. Good — the cloud holds you. Breathe a moment; the hush here is the whole point of heaven.";
      if (wins > losses) return "*sigh* My shoulder still smarts, hero. The watchers talk of nothing else — and the paperwork talks of nothing but me. Being dawn is mostly forms in triplicate.";
      if (losses > wins) return "Up again so soon? The cloud missed your footsteps. Mind the seal rules — every duel doubles my filing. Eternity, and I spend it on incident reports.";
      return "The pantheon hums. The watchers nod as you pass. (She is pretending the duty roster fills itself.)";
    } catch (e) { return "The pantheon hums."; }
  }
  async function openPantheon(poi) {
    try { installHooks();
      const p = player();
      if (!p) return;
      if (p.dim !== "heaven") { try { window.UI.toast(`🌅 The heart hums — from the heaven side.`, 3000); } catch (e) {} return; }
      if (p.inDungeon) { try { window.UI.toast(`🌅 No pantheon magic down here.`, 3000); } catch (e) {} return; }
      const d = Math.hypot(p.x - (CENTER.x + 0.5), p.y - (CENTER.y + 0.5));
      if (!(d < PANTHEON_RADIUS + 14)) { try { window.UI.toast(`🌅 The Radiant Pantheon waits at heaven's heart (0,0).`, 3500); } catch (e) {} return; }
      try { checkWaterTurnin(); } catch (e) {}
      const U = window.UI;
      if (!U || !U.openChat) return;
      try { U.openChat(goddessPseudo()); } catch (e) { return; }
      setTimeout(() => {
        try {
          const log = document.getElementById("chatLog");
          if (!log) return;
          log.innerHTML = "";
          const q = document.createElement("div");
          q.className = "msg npc";
          q.innerHTML = "<span><b>Vaingloria:</b> " + pantheonLine() + "</span>";
          log.appendChild(q);
          const mk = (label, fn) => {
            const b = document.createElement("button");
            b.textContent = label;
            b.style.cssText = "display:block;width:100%;text-align:left;margin:4px 0;padding:8px 10px;";
            b.onclick = () => { try { fn(); } catch (e) {} };
            log.appendChild(b);
          };
          mk("🌅 Talk — what is this place?", () => {
            try {
              log.innerHTML = "";
              const t = document.createElement("div");
              t.className = "msg npc";
              t.innerHTML = "<span><b>Vaingloria:</b> My quiet answer to hell. No delves, no war — cloud to walk, reservoirs to drink, groves to get lost in. The serenes (wild celestials, and the great ones) never strike first: two warnings, then teeth. While they are calm they mend whoever passes — status first, then wounds. Angels keep the hearths with the heavendwellers. And I keep the middle, in case you ever want to test your edge against mine. If the cloud ever feels too far from home, ask — I can set you back down on the surface where you left it.</span>";
              log.appendChild(t);
              try { log.scrollTop = 0; } catch (e) {}
            } catch (e) {}
          });
          if ((_mock && _mock.active)) {
            mk("⚔️ The duel is on — return to the ring", () => { try { U.closeChat(); } catch (e) {} });
            mk("🕊️ Yield — ask her to stop the duel", () => {
              try {
                log.innerHTML = "";
                const t = document.createElement("div");
                t.className = "msg npc";
                t.innerHTML = "<span><b>Vaingloria:</b> She lowers her sword a fraction, dawnfire still curling off the edge. “Had enough? Say it plainly and the seal comes down — no shame in it. The watchers will count it a loss, mind.”</span>";
                log.appendChild(t);
                mk("🕊️ Yes — stop the duel, I yield", () => { try { U.closeChat(); } catch (e) {} try { endMockBattle("yielded"); } catch (e2) {} });
                mk("⚔️ Keep fighting", () => { try { U.closeChat(); } catch (e) {} });
                try { log.scrollTop = 0; } catch (e) {}
              } catch (e) {}
            });
          } else {
            mk("⚔️ Ask for a mock battle (sealed pantheon, to first fall)", () => { try { startMockBattle(); } catch (e) {} });
          }
          if (questsUnlocked(p)) {
            mk("📜 Ask for work (heaven quests)", () => { try { openHeavenQuests(); } catch (e) {} });
          } else {
            mk("📜 Ask for work", () => {
              try {
                log.innerHTML = "";
                const t = document.createElement("div");
                t.className = "msg npc";
                t.innerHTML = "<span><b>Vaingloria:</b> First cross blades with me — gently, to first fall. Win or lose, I will trust you with the errands after. The seal keeps everyone safe.</span>";
                log.appendChild(t);
              } catch (e) {}
            });
          }
         mk("🚪 Take your leave", () => { try { U.closeChat(); } catch (e) {} });
          mk("✨ Return to the surface (she sends you home)", () => {
            try {
              // sealed ring holds while the duel is on — no slipping out mid-duel
              if (_mock && _mock.active) { try { window.UI.toast(`🌅 The pantheon is sealed for the mock battle — finish the duel first, or yield at the pantheon heart.`, 3500); } catch (e) {} return; }
              try { U.closeChat(); } catch (e) {}
              // same road as a hearth gate: set down where the surface was left
              setTimeout(() => { try { useHearthGate(); } catch (e) {} }, 60);
            } catch (e) {}
          });
          try { log.scrollTop = 0; } catch (e) {}
          try {
            for (const id of ["chatInput", "chatSend", "recruitBtn", "chatQuestBtn", "chatReportBtn", "healBtn", "giftBtn", "tradeBtn", "allyBtn"]) {
              const el = document.getElementById(id); if (el) el.hidden = true;
            }
            const tp = document.getElementById("npcTradePane"); if (tp) tp.hidden = true;
          } catch (e) {}
        } catch (e) {}
      }, 60);
    } catch (e) {}
  }
  function sealRing() {
    // impenetrable ring r=16 around the pantheon heart (chunk tiles + guard set)
    try {
      _mock.walls.clear();
      const G = window.Game && window.Game.G;
      if (!G) return;
      let ST = 14;
      try { ST = window.CFG.T.STONEWALL; } catch (e) {}
      const CH = 16;
      const r = 16;
      for (let a = 0; a < 64; a++) {
        const ang = a / 64 * Math.PI * 2;
        const gx = Math.round(CENTER.x + Math.cos(ang) * r), gy = Math.round(CENTER.y + Math.sin(ang) * r);
        const key = gx + "," + gy;
        if (_mock.walls.has(key)) continue;
        try {
          const cx = Math.floor(gx / CH), cy = Math.floor(gy / CH);
          const ch = G.chunks.get(cx + "," + cy) || null;
          if (!ch || !ch.tiles) continue;
          const lx = gx - cx * CH, ly = gy - cy * CH;
          if (lx < 0 || ly < 0 || lx >= CH || ly >= CH) continue;
          const idx = ly * CH + lx;
          const prev = ch.tiles[idx];
          _mock.walls.set(key, { ch, idx, prev });
          ch.tiles[idx] = ST;
        } catch (e) {}
      }
      try { if (window.Game && window.Game.invalidateGround) window.Game.invalidateGround(); } catch (e) {}
    } catch (e) {}
  }
  function unsealRing() {
    try {
      for (const rec of _mock.walls.values()) {
        try { if (rec && rec.ch && rec.ch.tiles && rec.idx >= 0) rec.ch.tiles[rec.idx] = rec.prev; } catch (e) {}
      }
    } catch (e) {}
    try { _mock.walls.clear(); } catch (e) {}
    try { if (window.Game && window.Game.invalidateGround) window.Game.invalidateGround(); } catch (e) {}
  }
  // The duel is fought alone: bystanders leave the ring before the seal
  // closes, and file back to their exact spots when it lifts. NPCs are
  // stashed (same objects, restored by reference — memories/schedules
  // untouched); stray wild mobs are simply set down outside with the
  // watching crowd (heaven refills its own wildlife). Party + tames stay:
  // they fight beside the hero, they are not bystanders.
  function evacuateRing() {
    try {
      const G = window.Game && window.Game.G;
      if (!G) return;
      _mock.stashed = [];
      const R = 16;
      const cx = CENTER.x + 0.5, cy = CENTER.y + 0.5;
      const inRing = (x, y) => { try { return Math.hypot(x - cx, y - cy) < R + 0.5; } catch (e) { return false; } };
      const outside = () => {
        const a = Math.random() * Math.PI * 2, r = R + 3 + Math.random() * 3;
        return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
      };
      const hero = player();
      try {
        for (const n of (G.npcs || [])) {
          try {
            if (!n || n === hero) continue;
            if (n.inParty) continue;
            if (!inRing(n.x, n.y)) continue;
            _mock.stashed.push({ n, x: n.x, y: n.y });
            const s = outside();
            n.x = s.x; n.y = s.y;
            try { n.targetId = null; n.targetRef = null; n.hostileUntil = 0; } catch (e) {}
          } catch (e) {}
        }
      } catch (e) {}
      try {
        for (const m of (G.mobs || [])) {
          try {
            if (!m || m.id === _mock.goddessId || m._goddessMock || m._mockSpec) continue;
            if (!inRing(m.x, m.y)) continue;
            const s = outside();
            m.x = s.x; m.y = s.y; m.homeX = s.x; m.homeY = s.y;
            try { m.targetId = null; m.targetRef = null; m.hostileUntil = 0; m.aggro = false; } catch (e) {}
          } catch (e) {}
        }
      } catch (e) {}
    } catch (e) {}
  }
  function restoreRing() {
    try {
      for (const s of (_mock.stashed || [])) {
        try { if (s && s.n) { s.n.x = s.x; s.n.y = s.y; } } catch (e) {}
      }
    } catch (e) {}
    try { _mock.stashed = []; } catch (e) {}
  }
  function clearMockMobs() {
    try {
      const G = window.Game && window.Game.G;
      if (!G) return;
      const gid = _mock.goddessId;
      const sids = new Set(_mock.specs || []);
      G.mobs = (G.mobs || []).filter(m => {
        if (!m) return false;
        if (gid && m.id === gid) return false;
        if (sids.has(m.id)) return false;
        if (m._goddessMock || m._mockSpec) return false;
        return true;
      });
    } catch (e) {}
    try { _mock.specs = []; _mock.goddessId = null; } catch (e) {}
  }
  async function startMockBattle() {
    try { installHooks();
      const p = player();
      const G = window.Game && window.Game.G;
      if (!p || !G) return;
      try { if (window.UI && window.UI.closeChat) window.UI.closeChat(); } catch (e) {}
      if (_mock.active) { try { window.UI.toast(`🌅 The duel is already joined.`, 2500); } catch (e) {} return; }
      if (p.dim !== "heaven") { try { window.UI.toast(`🌅 The mock battle is fought in heaven.`, 3000); } catch (e) {} return; }
      if (p.inDungeon) { try { window.UI.toast(`🌅 Climb out first — the seal needs open sky.`, 3000); } catch (e) {} return; }
      if (!mockUnlocked(p)) { try { window.UI.toast(`🌅 Heaven has not yet let you in.`, 3000); } catch (e) {} return; }
      if (!(p.hp > 0)) return;
      try { if (window.Game && window.Game.ensureChunks) await window.Game.ensureChunks(); } catch (e) {}
      // pull both fighters to the heart: goddess at (0,3), hero just south
      let gx = CENTER.x + 0.5, gy = CENTER.y + 3.5;
      let px = CENTER.x + 0.5, py = CENTER.y + 8.5;
      try {
        if (window.Game.walkable && !window.Game.walkable(gx, gy)) {
          const s = window.Game.nearWalkable(gx, gy);
          if (s) { gx = s.x; gy = s.y; }
        }
        if (window.Game.walkable && !window.Game.walkable(px, py)) {
          const s2 = window.Game.nearWalkable(px, py);
          if (s2) { px = s2.x; py = s2.y; }
        }
      } catch (e) {}
      try {
        p.x = px; p.y = py;
        p.targetId = null; p.targetRef = null; p.hostileUntil = 0;
        if (window.Game.clearCombat) try { window.Game.clearCombat(); } catch (e) {}
      } catch (e) {}
      sealRing();
      try { ensureGoddessTemplate(); } catch (e) {}
      // spectators: calm angels ringed outside the seal (never pilgrims)
      try {
        _mock.specs = [];
        const kinds = ["dawn_angel", "choir_angel", "seraph_guard", "scroll_angel", "dawn_angel", "choir_angel"];
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2 + 0.3;
          const sx = CENTER.x + 0.5 + Math.cos(a) * 20, sy = CENTER.y + 0.5 + Math.sin(a) * 20;
          try {
            const m = window.Entities.makeMob(kinds[i % kinds.length], Math.max(40, (p.lv | 0) || 40), 50, 0);
            m.x = sx; m.y = sy; m.homeX = sx; m.homeY = sy;
            m.hp = m.maxHp; m.mp = m.maxMp;
            m._mockSpec = true;
            try { m.passive = true; m.docile = true; } catch (e) { }
            try { m.targetId = null; m.targetRef = null; m.hostileUntil = 0; m.aggro = false; } catch (e) {}
            G.mobs.push(m);
            _mock.specs.push(m.id);
          } catch (e) {}
        }
      } catch (e) {}
      // the goddess herself — the real tier-12 warlord, not a mirror: the
      // goddess template at the hero's level, fought at player scale
      // (1x, like Peter). First to fall yields; no loot, no XP.
      // status/stun immune (game.js halves via _goddessMock, status.js immunizes)
      let g = null;
      try {
        const hl = Math.max(1, (p && p.lv) || 60);
        g = window.Entities.makeMob("goddess", hl, 50, 0);
        g.x = gx; g.y = gy; g.homeX = gx; g.homeY = gy; g.faceAng = Math.PI / 2;
        g.hp = g.maxHp; g.mp = g.maxMp;
        try { g.stamina = g.maxStamina; } catch (eSt) {}
        g.xp = 0; g.xpReward = 0;
        g.isBoss = true; g.boss = true;
        g._goddessMock = true; g._statusImmune = true;
        g.targetId = null; g.targetRef = null; g.hostileUntil = 0; g.aggro = true;
        g.cooldowns = {}; g.buffs = {};
        g.bossT = 2; g.bossT2 = 6; g.phase = 0; g.bossEnraged = false;
        g.atkCd = 0; g.wt = 0; g.wa = 0;
        // blessed weapon up at the bell, like warlords psyching up
        try { g.cooldowns.blessed_weapon = 0; } catch (e) {}
        G.mobs.push(g);
        _mock.goddessId = g.id;
        _mock.active = true;
        try { if (window.Game.setHostile) { window.Game.setHostile(g, p, 9999); window.Game.setHostile(p, g, 9999); } else { g.targetId = "player"; g.targetRef = p; g.hostileUntil = performance.now() + 9999 * 1000; } } catch (e) {
          try { g.targetId = "player"; g.targetRef = p; } catch (e2) {}
        }
      } catch (e) { try { unsealRing(); clearMockMobs(); } catch (e2) {} return; }
      try { p._heavMock = true; } catch (e) {}
      evacuateRing();
      try { window.UI.toast(`🌅 The pantheon seals — dawnfire ring, angels watching. First to fall yields.`, 5000); } catch (e) {}
      try { if (window.Sfx && window.Sfx.death) window.Sfx.death(); } catch (e) {}
      try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) {}
    } catch (e) {}
  }
  function endMockBattle(how) {
    try {
      const p = player();
      unsealRing();
      restoreRing();
      clearMockMobs();
      const was = !!(_mock && _mock.active);
      try { _mock.active = false; } catch (e) {}
      try { if (p) delete p._heavMock; } catch (e) {}
      if (!was) return;
      try {
        if (p) {
          p.targetId = null; p.targetRef = null; p.hostileUntil = 0;
          if (window.Game.clearCombat) try { window.Game.clearCombat(); } catch (e) {}
          if (how === "playerLost") { p.heavMockLosses = ((p.heavMockLosses | 0) || 0) + 1; p.heavMockDone = true; }
          else if (how === "goddessLost") { p.heavMockWins = ((p.heavMockWins | 0) || 0) + 1; p.heavMockDone = true; }
          else if (how === "yielded") {
            // negotiated stop: counts as a loss (the watchers saw it), so
            // quests unlock like any first duel — and the hero is restored,
            // like a loss, minus the knockdown.
            p.heavMockLosses = ((p.heavMockLosses | 0) || 0) + 1; p.heavMockDone = true;
            try {
              p.hp = p.maxHp; p.mp = p.maxMp;
              try { if (p.stamina != null && p.maxStamina != null) p.stamina = p.maxStamina; } catch (eR) {}
              try { if (window.Status && window.Status.cureAll) window.Status.cureAll(p); } catch (eR) {}
              p.burnUntil = 0; p.slowUntil = 0; p.burnTick = 0;
              try { if (window.UI && window.UI.updateHUD) window.UI.updateHUD(); } catch (eR) {}
            } catch (eR) {}
          }
          else if (how === "fled") { /* no tally */ }
          try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) {}
        }
      } catch (e) {}
      try {
        if (how === "playerLost") window.UI.toast(`🌅 Dawn catches you before the cloud does — whole again, on your feet. “Up you get.” *sigh* “The seal is lifted; the watchers saw nothing. Nothing at all. And now I have incident reports to file — do you know how much paperwork a mock battle makes?”`, 8000);
        else if (how === "goddessLost") window.UI.toast(`🌅 She sits up in the grass, laughing, then sighing. “Ow. Alright — alright! Seal's down, watchers dismissed. ...Do NOT tell Peter's ghost. Ugh, the forms for losing — 'supervising deity, state cause of defeat'...” Quests unlocked: ask her for work.`, 9000);
        else if (how === "yielded") window.UI.toast(`🌅 “Yield accepted — breathe.” Her blade drops, the dawnfire ring gutters out, and the watchers file off pretending they saw nothing (they saw everything; it counts as a loss). “Whole again — on the house. The errands still stand, if you want them.” Quests unlocked: ask her for work.`, 9000);
        else if (how !== "fled") window.UI.toast(`🌅 The dawnfire ring gutters out. The pantheon breathes again.`, 4000);
      } catch (e) {}
    } catch (e) {
      try { _mock.active = false; } catch (e2) {}
    }
  }
  function onPlayerDown(src, tgt) {
    try {
      if (!(_mock && _mock.active)) return false;
      const p = player();
      if (!p || (tgt !== p && tgt.kind !== "player")) return false;
      // instant revive on the spot, battle ends; no death screen
      try {
        p.hp = p.maxHp; p.mp = p.maxMp;
        try { if (p.stamina != null && p.maxStamina != null) p.stamina = p.maxStamina; } catch (e) {}
        try { if (window.Status && window.Status.cureAll) window.Status.cureAll(p); } catch (e) {}
        p.burnUntil = 0; p.slowUntil = 0; p.burnTick = 0;
        p.targetId = null; p.targetRef = null; p.hostileUntil = 0;
        try { if (window.Game && window.Game.clearCombat) window.Game.clearCombat(); } catch (e) {}
        try { if (window.UI && window.UI.updateHUD) window.UI.updateHUD(); } catch (e) {}
        try { window.Game.addParticles(p.x, p.y, "#ffe9a8", 18); } catch (e) {}
      } catch (e) {}
      try { endMockBattle("playerLost"); } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  function onGoddessDown(src, tgt) {
    try {
      if (!(_mock && _mock.active)) return false;
      if (!tgt || !(tgt._goddessMock || (tgt.id && tgt.id === _mock.goddessId))) return false;
      // she revives at once, battle ends; no loot, no XP
      try { endMockBattle("goddessLost"); } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  // ---- heaven quests (after first mock battle, win OR lose) ----
  function qState(p, id) {
    try {
      const hq = heavQ(p);
      if (!hq[id] || typeof hq[id] !== "object") hq[id] = { status: "locked", have: 0, need: 1 };
      return hq[id];
    } catch (e) { return null; }
  }
  function questDefs() {
    return [
      { id: "dragon", name: "A dragon naps on a roof", need: 1, kind: "divine_dragon",
        text: "A divine dragon has curled around some poor soul's rooftop and refuses to discuss it. Move it along — firmly, once it answers your knocking." },
      { id: "water", name: "Holy water for the surface", need: 3, item: "holy_water",
        text: "The surface cathedrals keep asking. Take 3 holy waters down (step back through a hearth), pour a measure at a cathedral altar (E), then bring yourself home and tell me." },
      { id: "return", name: "Heavendwellers, reborn downward", need: 3,
        text: "Three heavendwellers stand ready to reincarnate to the surface. Speak with angels and heavendwellers up here — hear three of them out — and the wheel turns." },
    ];
  }
  function openHeavenQuests() {
    try {
      const p = player();
      if (!p) return;
      if (!questsUnlocked(p)) { try { window.UI.toast(`🌅 Cross blades with me first — then errands.`, 3500); } catch (e) {} return; }
      const U = window.UI;
      try { U.openChat(goddessPseudo()); } catch (e) { return; }
      setTimeout(() => {
        try {
          const log = document.getElementById("chatLog");
          if (!log) return;
          const hq = heavQ(p);
          const render = () => {
            try {
              log.innerHTML = "";
              const h = document.createElement("div");
              h.className = "msg npc";
              h.innerHTML = "<span><b>Vaingloria:</b> The cloud runs on small kindnesses. Take what you can carry.</span>";
              log.appendChild(h);
              for (const d of questDefs()) {
                const st = qState(p, d.id);
                const row = document.createElement("div");
                row.style.cssText = "margin:6px 0;padding:8px;border:1px solid #3a4a5a;border-radius:8px;";
                let stat = "";
                if (st.status === "done") stat = " ✅ done";
                else if (st.status === "active") stat = ` — ${st.have | 0}/${st.need} active`;
                else if (st.status === "turnin") stat = " — ready to turn in! 📜";
                row.innerHTML = "<b>📜 " + d.name + "</b>" + stat + "<br><span style='opacity:0.85'>" + d.text + "</span>";
                log.appendChild(row);
                const b = document.createElement("button");
                b.style.cssText = "display:block;width:100%;text-align:left;margin:4px 0;padding:8px 10px;";
                if (st.status === "done") { b.textContent = "✅ " + d.name + " — complete"; b.disabled = true; }
                else if (st.status === "turnin") { b.textContent = "📜 Turn in: " + d.name; b.onclick = () => { turnInQuest(d.id); setTimeout(render, 50); }; }
                else if (st.status === "active") { b.textContent = "📜 Abandon: " + d.name; b.onclick = () => { try { abandonQuest(d.id); } catch (e) {} setTimeout(render, 50); }; }
                else { b.textContent = "📜 Accept: " + d.name; b.onclick = () => { acceptQuest(d.id); setTimeout(render, 50); }; }
                log.appendChild(b);
              }
              const back = document.createElement("button");
              back.textContent = "🚪 Back";
              back.style.cssText = "display:block;width:100%;text-align:left;margin:6px 0;padding:8px 10px;";
              back.onclick = () => { try { openPantheon(); } catch (e) {} };
              log.appendChild(back);
              try { log.scrollTop = 0; } catch (e) {}
            } catch (e) {}
          };
          render();
          try {
            for (const id of ["chatInput", "chatSend", "recruitBtn", "chatQuestBtn", "chatReportBtn", "healBtn", "giftBtn", "tradeBtn", "allyBtn"]) {
              const el = document.getElementById(id); if (el) el.hidden = true;
            }
            const tp = document.getElementById("npcTradePane"); if (tp) tp.hidden = true;
          } catch (e) {}
        } catch (e) {}
      }, 60);
    } catch (e) {}
  }
  function acceptQuest(id) {
    try { installHooks();
      const p = player();
      if (!p || !questsUnlocked(p)) return;
      const st = qState(p, id);
      if (!st || st.status === "active" || st.status === "done" || st.status === "turnin") return;
      st.status = "active"; st.have = 0;
      if (id === "dragon") st.need = 1;
      if (id === "water") {
        st.need = 3;
        try { if (window.Items && window.Items.addItem) window.Items.addItem(p, "holy_water", 3); } catch (e) {}
        st.sawSurf = false;
        try { st.blessed = 0; } catch (e) {}
        try { window.UI.toast(`💧 3 Holy Waters entrusted — step back to the surface, pour at a cathedral altar (E), then return to her.`, 5000); } catch (e) {}
     } else if (id === "return") { st.need = 3; }
      else if (id === "dragon") {
        try { window.UI.toast(`📜 Quest accepted: a divine dragon naps on a rooftop nearby — follow the 🌅 mark.`, 6000); } catch (e) {}
        // the errand names a rooftop, so hatch its dragon now instead of
        // hoping a wild basker loads into view.
        try { spawnQuestDragon(p); } catch (e) {}
      }
      else { try { window.UI.toast(`📜 Quest accepted.`, 4000); } catch (e) {} }
      try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) {}
      try { refreshQuestLog(); } catch (e) {}
    } catch (e) {}
  }
  function abandonQuest(id) {
    try {
      const p = player();
      if (!p) return;
      const st = qState(p, id);
      if (!st || st.status !== "active") return;
      st.status = "locked"; st.have = 0;
      try {
        const d = questDefs().find(q => q.id === id);
        if (window.UI) window.UI.toast(`📜 Set aside: ${d ? d.name : id}.`, 3000);
      } catch (e) {}
      try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) {}
      try { refreshQuestLog(); } catch (e) {}
    } catch (e) {}
  }
  function turnInQuest(id) {
    try {
      const p = player();
      if (!p) return;
      const st = qState(p, id);
      if (!st || st.status !== "turnin") return;
      // rewards: gold + xp, water quest also blesses
      try {
        const r = rewardFor(id);
        p.gold = Math.max(0, ((p.gold | 0) || 0) + r.gold);
        try { const gr = window.Entities.gainXp(p, r.xp); if (gr && gr.leveled && window.Game && window.Game.onLevelUp) { try { window.Game.onLevelUp(p, gr.newAbilities, gr); } catch (e) {} } } catch (e) {}
        if (id === "water") {
          try { if (window.Items && window.Items.addItem) window.Items.addItem(p, "holy_water", 1); } catch (e) {}
        }
        window.UI.toast(`📜 Quest complete — +${r.gold} gold, +${r.xp} XP.`, 6000);
        try { if (window.UI && window.UI.updateHUD) window.UI.updateHUD(); } catch (e) {}
      } catch (e) {}
      st.status = "done";
      try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) {}
      try { refreshQuestLog(); } catch (e) {}
    } catch (e) {}
  }
  function rewardFor(id) {
    if (id === "dragon") return { gold: 1500, xp: 1200 };
    if (id === "water") return { gold: 900, xp: 800 };
    return { gold: 1200, xp: 1000 };
  }
  function objectiveFor(p, id) {
    try {
      const st = qState(p, id);
      if (!st) return "";
      if (st.status === "turnin") return "Return to Vaingloria at the Radiant Pantheon (0,0, heaven) and turn in.";
      if (id === "dragon") return `Slay 1 divine dragon in heaven (${st.have | 0}/${st.need | 0 || 1}).`;
      if (id === "water") {
        const blessed = (st.blessed | 0) || 0;
        if (!st.sawSurf && p && p.dim === "heaven") return "Step back to the surface through a hearth gate, then pour holy water at a cathedral altar (E).";
        if (p && p.dim !== "heaven") return `Pour holy water at a surface cathedral altar (E) — blessed ${blessed}/1 — then return to her in heaven.`;
        return `Pour measured (${blessed}/1 blessed) — then speak to her to turn in.`;
      }
      if (id === "return") return `Hear out angels / heavendwellers in heaven (${st.have | 0}/${st.need | 0 || 3}) — talk (E).`;
    } catch (e) {}
    return "";
  }
  // ---- heaven quest markers (🌅 tab targets on map/minimap/overworld) ----
  // Every marker is dim-local: pantheon/dragon/angel marks only plot in
  // heaven, holy-altar marks only on the surface. Callers must still skip
  // foreign-dim marks (same rule as villager/guild marks).
  function pantheonPos() { return { x: CENTER.x + 0.5, y: CENTER.y + 0.5 }; }
 function nearestDivineDragon(p) {
   try {
     const G = window.Game && window.Game.G;
     if (!G || !G.mobs || !p) return null;
      let best = null, bd = 1e9, bestQ = null, bdQ = 1e9;
     for (const m of G.mobs) {
        if (!m || m.hp <= 0 || m.corpse || m.kind !== "divine_dragon") continue;
        try { if (m.isTame || m.stabled) continue; } catch (e) {}
       const mx = m.x ?? m.gx, my = m.y ?? m.gy;
       if (mx == null || my == null) continue;
       const d = Math.hypot(mx - p.x, my - p.y);
        // the quest mark wins over a wild basker — the errand names a rooftop,
        // not whichever dawn wyrm happens to drift nearest.
        try { if (m.questHeaven === "dragon") { if (d < bdQ) { bdQ = d; bestQ = m; } continue; } } catch (e) {}
        if (d < bd) { bd = d; best = m; }
     }
      return bestQ || best;
   } catch (e) { return null; }
 }
  // The dragon errand names a rooftop, so hatch its dragon instead of hoping
  // a wild basker loads: rooftop-adjacent near a settlement when one is near,
  // wild cloud otherwise. Tagged questHeaven so the marker prefers it, and
  // any divine-dragon kill still credits the errand.
  function spawnQuestDragon(p) {
    try {
      p = p || player();
      const G = window.Game && window.Game.G;
      if (!p || !G || !Array.isArray(G.mobs)) return null;
      if (p.dim !== "heaven" || p.inDungeon) return null;
      // a live dawn wyrm is already somebody's answer — never double up.
      try {
        for (const m of G.mobs) {
          if (m && m.kind === "divine_dragon" && !(m.hp <= 0) && !m.corpse && !m.isTame && !m.stabled) return m;
        }
      } catch (e) {}
      let sx = null, sy = null;
      try {
        const probes = [[p.x, p.y], [p.x - 48, p.y], [p.x + 48, p.y], [p.x, p.y - 48], [p.x, p.y + 48]];
        const seen = new Set();
        let best = null, bd = 1e9;
        for (const pr of probes) {
          let s = null;
          try { s = window.World.settlementAt(Math.floor(pr[0]), Math.floor(pr[1])); } catch (e) {}
          if (!s) continue;
          const sk = s.cx + "," + s.cy + ":" + s.type;
          if (seen.has(sk)) continue;
          seen.add(sk);
          let list = null;
          try { list = window.Buildings.settlementBuildings(s); } catch (e) {}
          if (!list) continue;
          for (const b of list) {
            if (!b || b.x0 == null) continue;
            try { if (window.Buildings.buildingCollapsed && window.Buildings.buildingCollapsed(b)) continue; } catch (e) {}
            const bx = b.x0 + b.w / 2, by = b.y0 + b.h / 2;
            const d = Math.hypot(bx - p.x, by - p.y);
            if (d < 8 || d > 140) continue;
            if (d < bd) { bd = d; best = b; }
          }
          if (seen.size > 4) break;
        }
        if (best) {
          const cxp = best.x0 + best.w / 2, cyp = best.y0 + best.h / 2;
          outer: for (let r = 2; r <= 10; r++) {
            for (let a = 0; a < 12; a++) {
              const tx = Math.round(cxp + Math.cos(a / 12 * 6.283) * r), ty = Math.round(cyp + Math.sin(a / 12 * 6.283) * r);
              try { if (window.Game.walkable(tx + 0.5, ty + 0.5)) { sx = tx + 0.5; sy = ty + 0.5; break outer; } } catch (e) {}
            }
          }
          if (sx == null) { sx = cxp; sy = cyp; }
        }
      } catch (e) {}
      if (sx == null) {
        for (let t = 0; t < 24 && sx == null; t++) {
          const a = Math.random() * Math.PI * 2, r = 14 + Math.random() * 8;
          const tx = p.x + Math.cos(a) * r, ty = p.y + Math.sin(a) * r;
          try { if (window.Game.walkable(tx, ty)) { sx = tx; sy = ty; } } catch (e) {}
        }
        if (sx == null) { sx = p.x + 16; sy = p.y; }
      }
      // true dawn dragons hatch at lv 75 like every other true dragon.
      const m = window.Entities.makeMob("divine_dragon", 75, Math.hypot(sx, sy), 0);
      if (!m) return null;
      m.x = sx; m.y = sy; m.homeX = sx; m.homeY = sy;
      try { m.hp = m.maxHp; m.mp = m.maxMp; } catch (e) {}
      m.questHeaven = "dragon";
      try { m._spawnAt = performance.now(); } catch (e) {}
      G.mobs.push(m);
      return m;
    } catch (e) { return null; }
  }
  let _dragonEnsureAt = 0;
  function ensureQuestDragon(p) {
    // marker passes run constantly — throttle the liveness check so the
    // cloud keeps exactly one answer to the rooftop errand, never a flock.
    try {
      p = p || player();
      if (!p || !questsUnlocked(p)) return null;
      const st = qState(p, "dragon");
      if (!st || st.status !== "active") return null;
      if (p.dim !== "heaven" || p.inDungeon) return null;
      try { if (_mock && _mock.active) return null; } catch (e) {}
      const now = Date.now();
      if (now - _dragonEnsureAt < 15000) return nearestDivineDragon(p);
      _dragonEnsureAt = now;
      return spawnQuestDragon(p);
    } catch (e) { return null; }
  }
  function nearestAngelListener(p) {
    try {
      const G = window.Game && window.Game.G;
      if (!G || !G.npcs || !p) return null;
      let best = null, bd = 1e9;
      for (const n of G.npcs) {
        try {
          if (!n || n.hp <= 0 || n.inParty) continue;
          // same acceptance as the talk hook: heaven residents, or
          // angel/heavendweller/dawn/choir/seraph by role+name.
          let ok = false;
          try { ok = !!isHeavenResident(n); } catch (e) { ok = false; }
          if (!ok) {
            try {
              const txt = String((n && n.role) || "") + " " + String((n && n.name) || "");
              if (/angel|heavendweller|dawn|choir|seraph/i.test(txt)) ok = true;
            } catch (e) {}
          }
          if (!ok) continue;
          const txt = String((n && n.role) || "") + " " + String((n && n.name) || "");
          if (!/angel|heavendweller|dawn|choir|seraph/i.test(txt)) continue;
          const nx = n.x ?? n.gx, ny = n.y ?? n.gy;
          if (nx == null || ny == null) continue;
          const d = Math.hypot(nx - p.x, ny - p.y);
          if (d < bd) { bd = d; best = n; }
        } catch (e2) {}
      }
      return best;
    } catch (e) { return null; }
  }
  function nearestHolyBuildingSurf(p) {
    // Any surface altar completes the water leg, so point at the nearest
    // holy house (cathedral/church/chapel/temple/shrine/…). Probe-based
    // like the service pins: player tile + 4 neighbours, first holy house
    // wins — cheap enough to run per marker pass.
    try {
      if (!p || p.dim === "heaven" || p.inDungeon) return null;
      if (!window.World || !window.Buildings) return null;
      const probes = [[p.x, p.y], [p.x - 16, p.y], [p.x + 16, p.y], [p.x, p.y - 16], [p.x, p.y + 16]];
      const seen = new Set();
      let best = null, bd = 1e9;
      for (const pr of probes) {
        let s = null;
        try { s = window.World.settlementAt(Math.floor(pr[0]), Math.floor(pr[1])); } catch (e) {}
        if (!s) continue;
        const sk = s.cx + "," + s.cy + ":" + s.type;
        if (seen.has(sk)) continue;
        seen.add(sk);
        let list = null;
        try { list = window.Buildings.settlementBuildings(s); } catch (e) {}
        if (!list) continue;
        for (const b of list) {
          if (!b || !b.classKey) continue;
          if (!/cathedral|church|chapel|tide_temple|shrine|sun_temple|high_temple|halo_chapel|dawn_church|radiant_cathedral/i.test(b.classKey)) continue;
          try { if (window.Buildings.buildingCollapsed && window.Buildings.buildingCollapsed(b)) continue; } catch (e) {}
          const bx = b.x0 + b.w / 2, by = b.y0 + b.h / 2;
          const d = Math.hypot(bx - p.x, by - p.y);
          if (d < bd) { bd = d; best = { x: bx, y: by }; }
        }
        if (seen.size > 3) break;
      }
      return best;
    } catch (e) { return null; }
  }
  // Single target for one errand (quest log Track buttons + marker passes).
  // Returns null when there is no single target (e.g. heaven water leg
  // before the surface trip — any hearth gate will do).
  function questTargetPos(p, id) {
    try {
      p = p || player();
      if (!p || !questsUnlocked(p)) return null;
      const st = qState(p, id);
      if (!st || (st.status !== "active" && st.status !== "turnin")) return null;
      const pp = pantheonPos();
      if (st.status === "turnin") {
        if (p.dim !== "heaven" || p.inDungeon) return null;
        return { x: pp.x, y: pp.y, dim: "heaven" };
      }
     if (id === "dragon") {
       if (p.dim !== "heaven" || p.inDungeon) return null;
       const d = nearestDivineDragon(p);
       if (d) { const dx = d.x ?? d.gx, dy = d.y ?? d.gy; if (dx != null && dy != null) return { x: dx, y: dy, dim: "heaven" }; }
        // no fallback to the pantheon: the errand names a rooftop dragon, not
        // the goddess (questMarkers runs ensureQuestDragon first, so a live
        // mark exists again within a pass or two of any gap).
        return null;
      }
      if (id === "return") {
        if (p.dim !== "heaven" || p.inDungeon) return null;
        const a = nearestAngelListener(p);
        if (a) { const ax = a.x ?? a.gx, ay = a.y ?? a.gy; if (ax != null && ay != null) return { x: ax, y: ay, dim: "heaven" }; }
        return { x: pp.x, y: pp.y, dim: "heaven" };
      }
      if (id === "water") {
        if (p.dim === "heaven" && !p.inDungeon) {
          if (!st.sawSurf) return null;
          return { x: pp.x, y: pp.y, dim: "heaven" };
        }
        if ((p.dim === "surf" || !p.dim) && !p.inDungeon) {
          const h = nearestHolyBuildingSurf(p);
          if (h) return { x: h.x, y: h.y, dim: "surf" };
          return null;
        }
        return null;
      }
      return null;
    } catch (e) { return null; }
  }
  function questMarkers(p) {
    try {
      p = p || player();
     if (!p || !questsUnlocked(p) || p.inDungeon) return [];
     const out = [];
     const pd = (p.dim === "heaven" || p.dim === "hell") ? p.dim : "surf";
      // keep the rooftop errand's answer alive — one dawn wyrm while the hunt
      // is on, so the 🌅 mark tracks a dragon instead of winking out.
      try { ensureQuestDragon(p); } catch (e) {}
     for (const d of questDefs()) {
        let st = null;
        try { st = qState(p, d.id); } catch (e) { st = null; }
        if (!st || (st.status !== "active" && st.status !== "turnin")) continue;
        const tp = questTargetPos(p, d.id);
        if (!tp) continue;
        const td = (tp.dim === "heaven" || tp.dim === "hell") ? tp.dim : "surf";
        if (td !== pd) continue;
        out.push({ x: tp.x, y: tp.y, title: d.name, glyph: "🌅", dim: td, heavenId: d.id });
      }
      return out;
    } catch (e) { return []; }
  }
  function listQuests(p) {
    try {
      p = p || player();
      if (!p || !questsUnlocked(p)) return [];
      const out = [];
      for (const d of questDefs()) {
        let st = null;
        try { st = qState(p, d.id); } catch (e) { st = null; }
        if (!st || !st.status || st.status === "locked") continue;
        const r = rewardFor(d.id);
        out.push({
          heavenId: d.id,
          id: "heaven:" + d.id,
          title: d.name,
          type: "heaven",
          status: st.status,
          have: st.have | 0,
          need: st.need | 0 || d.need | 0 || 1,
          desc: d.text,
          story: d.text,
          objective: objectiveFor(p, d.id),
          reward: { gold: r.gold, xp: r.xp, items: [] },
          giver: { name: "Vaingloria" },
          blessed: st.blessed | 0,
          sawSurf: !!st.sawSurf,
        });
      }
      return out;
    } catch (e) { return []; }
  }
  function refreshQuestLog() {
    try { if (window.UI && window.UI.updateHUD) window.UI.updateHUD(); } catch (e) {}
    try {
      const m = document.getElementById("questModal");
      if (m && !m.hidden && window.UI && window.UI.renderQuests) window.UI.renderQuests();
    } catch (e) {}
  }
  function noteKill(kind) {
    try {
      const p = player();
      if (!p || !questsUnlocked(p)) return;
      if (kind === "divine_dragon") {
        const st = qState(p, "dragon");
        if (st && st.status === "active") {
          st.have = Math.min(st.need, (st.have | 0) + 1);
          if (st.have >= st.need) {
            st.status = "turnin";
            try { window.UI.toast(`📜 The rooftop is clear. Return to the goddess.`, 5000); } catch (e) {}
          } else { try { window.UI.toast(`📜 Dragon moved along (${st.have}/${st.need}).`, 3500); } catch (e) {} }
          try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) {}
          try { refreshQuestLog(); } catch (e) {}
        }
      }
    } catch (e) {}
  }
  function noteAngelTalk() {
    try {
      const p = player();
      if (!p || !questsUnlocked(p)) return;
      const st = qState(p, "return");
      if (st && st.status === "active" && p.dim === "heaven") {
        st.have = Math.min(st.need, (st.have | 0) + 1);
        if (st.have >= st.need) {
          st.status = "turnin";
          try { window.UI.toast(`📜 Three souls heard. Tell her — the wheel is ready.`, 5000); } catch (e) {}
        }
        try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) {}
        try { refreshQuestLog(); } catch (e) {}
      }
    } catch (e) {}
  }
  function checkWaterTurnin() {
    try {
      const p = player();
      if (!p || !questsUnlocked(p)) return false;
      const st = qState(p, "water");
      if (st && st.status === "active" && st.sawSurf && p.dim === "heaven") {
        // grandfather: daylight visits before the cathedral-blessing rule count
        if (!(st.blessed >= 1)) { try { st.blessed = 1; } catch (e) { } }
        let n = 0;
        try { n = window.Items.countItem(p, "holy_water") | 0; } catch (e) {}
        if (n >= 1) { st.status = "turnin"; try { refreshQuestLog(); } catch (e) {} return true; }
      }
      return false;
    } catch (e) { return false; }
  }
  // hook into the shared kill/talk flows once (no game.js edits needed)
  function installHooks() {
    try {
      if (window.Quests && !window.Quests.__heavWrapped) {
        window.Quests.__heavWrapped = true;
        const prevKill = window.Quests.onKill;
        try {
          window.Quests.onKill = function (src, tgt) {
            try { if (tgt && tgt.kind) noteKill(tgt.kind); } catch (e) {}
            try { return prevKill ? prevKill.call(this, src, tgt) : undefined; } catch (e) { return undefined; }
          };
        } catch (e) {}
        const prevTalk = window.Quests.onTalk;
        try {
          window.Quests.onTalk = function (npc) {
            try {
              if (npc && npc.kind === "npc" && player() && player().dim === "heaven") {
                const r = isHeavenResident(npc) || /angel|heavendweller|dawn|choir|seraph/i.test(String((npc && npc.role) || "") + " " + String((npc && npc.name) || ""));
                if (r) noteAngelTalk();
              }
            } catch (e) {}
            try { return prevTalk ? prevTalk.call(this, npc) : null; } catch (e) { return null; }
          };
        } catch (e) {}
      }
    } catch (e) {}
    try {
      if (window.UI && window.UI.openChat && !window.UI.openChat.__heavWrapped) {
        const prev = window.UI.openChat;
        window.UI.openChat.__heavWrapped = true;
        window.UI.openChat = function (npc) {
          try {
            if (npc && npc.kind === "npc" && player() && player().dim === "heaven" && !npc.inParty) {
              try { noteAngelTalk(); } catch (e) {}
            }
          } catch (e) {}
          return prev.call(this, npc);
        };
      }
    } catch (e) {}
  }
  try { installHooks(); } catch (e) {}
  // re-hook after scripts reload (openChat gets redefined by ui.js on boot)
  try { setTimeout(installHooks, 1500); setTimeout(installHooks, 5000); } catch (e) {}

  return {
    CENTER, RADIUS, PANTHEON_RADIUS,
    isHeavenGround, isPantheonGround, heavenBiomeFor, angelTypeFor,
    hasSphere, heavenUnlocked, markEntered, isHeavenResident, isHeavenOverworld,
    useHearthGate,
    openPantheon, startMockBattle, isMockActive, isMockWall, onPlayerDown, onGoddessDown,
    questsUnlocked, openHeavenQuests, acceptQuest, abandonQuest, turnInQuest,
    checkWaterTurnin, noteKill, questDefs, qState, rewardFor, objectiveFor,
    listQuests, refreshQuestLog, questTargetPos, questMarkers,
    nearestDivineDragon, spawnQuestDragon, ensureQuestDragon,
  };
})();
