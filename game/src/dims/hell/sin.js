/* Castles of Sin + the seven Mistresses of Sin (window.Sin).
 * v43: each Mistress holds court on the LAST floor of a hell delve — one sin
 * per delve (deterministic per delve id), beside the delve lord's throne, not
 * in it. The trio (Mistress lv80 + 2 infernal_overlord guards lv78) never
 * enters delve rosters (roster special, warlord false).
 *
 * Temper: docile + passive templates, so the hunt AI never arms them. The
 * trio only fights when challenged (E-talk -> accept) or struck (retaliate).
 * All three fallen -> the Mistress returns alone, calm, for a victory
 * audience: take a sin fragment (she is gone) or take HER (she joins the
 * party — or an inn room, a free slot opening when the house is full).
 *
 * Per-sin combat law (exact spec):
 *   pride    — no healing, no status from anyone but herself.
 *   envy     — 10% per attack: damage rides the VICTIM's ATK/MATK, not hers.
  *   greed    — every 5s: drinks 10% of current HP from EVERY living
  *     entity within 10 tiles (foes and allies alike, herself excluded,
  *     victims floored at 1 HP so the tithe never slays). Healthy blood
  *     (victim at 50%+ HP) mends her for the bite; weak blood (below 50%)
  *     is sour and wounds her for the same amount instead — per victim, so
  *     one feast can both mend and wound her. If the feast would lift her
  *     past max HP, the excess turns on her: she caps at max, then takes
  *     the excess as damage instead.
 *   gluttony — each status on her mends 2% of her max HP per second (stacks).
  *   lust     — every 5s: 10% (foes near) to stun one random foe 5s and
  *     CLAIM them: while the claimed foe still swoons, she can harm NO ONE
  *     else — not with steel, spells, AoEs, nor her own venoms (all damage
  *     routes through dealDamage, which enforces the claim).
  *   sloth    — 10% per attack: she + every enemy within 10 tiles nap 5s
  *     (no acts, no steps, no harm to any of them).
  *   wrath    — 10% per landed attack: both she and her victim take 20% of their own max HP.
 *
 * Party rules (v435): a joined Mistress refuses dawnstone gear utterly (equip
 * + gifts; old saves strip worn pieces to her pack with a real blade minted
 * if she has nothing wearable), opens with her enabled weapon arts in battle
 * with no weapon required (boss cast-gate exemption), and toggles them in
 * her party menu's Arts tab — true spells stay under Spells.
 */
window.Sin = (() => {
  const SINS = [
    { sin: "pride", kind: "mistress_pride", castle: "sin_castle_pride",
      name: "Mistress of Pride", tint: "#ffd76a", emoji: "👑",
      title: "the Gilded Throne",
      castleName: "Gilt Throne of Pride",
      say: "👑 Kneel. You stand before your better.",
      invite: "Mortal. You have walked through Hell itself to MY door — to gawk, or to kneel? Speak, and choose your words as if they were your last.",
      accept: "Then kneel in the dust where you belong — my guards, TEAR HER.",
      refuse: "Wise. Even worms know to stay out from under the heel.",
      victory: "Impossible… all of them… and I still stand. Very well — look upon me, victor, and choose. Take a shard of my sin for your workbench — or take ME, and I will fight at your side.",
      joinLine: "👑 At your side? Hmph. A throne that walks. I accept — try to keep up." },
    { sin: "envy", kind: "mistress_envy", castle: "sin_castle_envy",
      name: "Mistress of Envy", tint: "#3ddc5f", emoji: "💚",
      title: "the Covetous Throne",
      castleName: "Green Throne of Envy",
      say: "💚 What is yours should have been mine.",
      invite: "Oh, look at you — all that strength, all that shine. It should have been MINE. Tell me, little thief of fate: do you want it back the hard way?",
      accept: "Give it here, then — ALL of it. Guards! Strip her to the bone.",
      refuse: "Keep your scraps. I will be counting them from afar.",
      victory: "No… my guards… and your strength still stands? Fine. FINE. Take a shard of my spite for your trouble — or take me, and I will… borrow… your glory properly.",
      joinLine: "💚 Yours is mine now — all of it. Lead on, my… benefactor." },
    { sin: "greed", kind: "mistress_greed", castle: "sin_castle_greed",
      name: "Mistress of Greed", tint: "#e8b400", emoji: "🪙",
      title: "the Hoarding Throne",
      castleName: "Miser's Throne of Greed",
      say: "🪙 Everything here is mine. Including you.",
      invite: "Everything in these walls is MINE — the gold, the guards, the air you are breathing. Including, arguably, you. Shall we settle the ownership?",
      accept: "MINE, then. Guards — repossess her.",
      refuse: "Rent yourself elsewhere, tenant.",
      victory: "My guards… my beautiful guards… Look what you cost me. Take a shard — everything has a price, even defeat. Or take me, and my price is your whole purse.",
      joinLine: "🪙 Your gold, your glory, your rations — all mine now. A fair trade." },
    { sin: "gluttony", kind: "mistress_gluttony", castle: "sin_castle_gluttony",
      name: "Mistress of Gluttony", tint: "#b45fd0", emoji: "🍖",
      title: "the Feasting Throne",
      castleName: "Banquet Throne of Gluttony",
      say: "🍖 Come closer. I am ALWAYS hungry.",
      invite: "Closer, little morsel. Let me look at you. Heroes always taste of iron and bad decisions. Shall I have the full course — guards and all?",
      accept: "DINNER. Guards — set the table with her bones.",
      refuse: "Hmph. Starving yourself changes nothing. Come back fatter.",
      victory: "…ate them… you ate THEM… and now there is only me. Take a shard of my hunger — or take the hunger itself, and point it at your enemies.",
      joinLine: "🍖 Oh, I will dine at your side. YOUR enemies look delicious." },
    { sin: "lust", kind: "mistress_lust", castle: "sin_castle_lust",
      name: "Mistress of Lust", tint: "#ff3d7f", emoji: "💋",
      title: "the Velvet Throne",
      castleName: "Velvet Throne of Lust",
      say: "💋 Look at me. Only at me.",
      invite: "Look at me. ONLY at me. …Good. Now — do you want me sweet, or do you want me cruel? The guards already know which one they prefer.",
      accept: "Cruel it is. Hold her still, darlings — look at me while you bleed.",
      refuse: "Eyes wander. Pity. Mine never leave what is mine.",
      victory: "Even my eyes could not hold you… Take a shard of my longing — or take me, and never look away again.",
      joinLine: "💋 Only at me. Always. But I suppose I can walk beside you while you stare." },
    { sin: "sloth", kind: "mistress_sloth", castle: "sin_castle_sloth",
      name: "Mistress of Sloth", tint: "#7a8a99", emoji: "💤",
      title: "the Drowsing Throne",
      castleName: "Drowsing Throne of Sloth",
      say: "💤 Hmm… five more minutes… then I end you.",
      invite: "Mmm… you walked all this way… just to bother me? …Fine. Fight or nap. Choose. Quickly. I am already… so… tired…",
      accept: "…guards… deal with… the loud one… zzz… FIGHT HER.",
      refuse: "Good… quiet again… zzz…",
      victory: "…huh? …oh. They are gone. And you are still… loud. Take a shard, quietly — or take me, and carry me. I am done walking.",
      joinLine: "💤 …carry me… fight for me… wake me when it is over…" },
    { sin: "wrath", kind: "mistress_wrath", castle: "sin_castle_wrath",
      name: "Mistress of Wrath", tint: "#ff2200", emoji: "🔥",
      title: "the Burning Throne",
      castleName: "Burning Throne of Wrath",
      say: "🔥 YOU. HERE. NOW DIE.",
      invite: "YOU. HERE. In MY house, breathing MY air! Say it — say you came to kill me, so I can enjoy this properly!",
      accept: "YES! COME THEN! GUARDS — RIP HER APART WITH ME!",
      refuse: "…leave. LEAVE BEFORE I CHANGE MY MIND AND WEAR YOUR SPINE.",
      victory: "…enough… ENOUGH! You break everything you touch! Take a shard of my rage — or take ME, and aim me at someone you hate.",
      joinLine: "🔥 Point me at them. POINT ME AT ALL OF THEM." },
  ];
  const bySin = {}, byKind = {}, byCastle = {};
  for (const d of SINS) { bySin[d.sin] = d; byKind[d.kind] = d; byCastle[d.castle] = d; }
  const GUARD_KIND = "infernal_overlord";
  const MISTRESS_LV = 80, GUARD_LV = 78;
  // Warlord roles: the seven Mistresses walk as their own kind, never as
  // civilized_succubus. Lowercase with spaces, like other multi-word roles.
  function roleForSin(sin) { try { return "mistress of " + String(sin || "pride"); } catch (e) { return "mistress of pride"; } }
  function sinForRole(role) {
    try {
      const r = String(role || "");
      if (r.indexOf("mistress of ") !== 0) return null;
      const s = r.slice("mistress of ".length);
      return bySin[s] ? s : null;
    } catch (e) { return null; }
  }
  function hashStr(s) {
    try {
      const b = String(s || "");
      let h = 0;
      for (let i = 0; i < b.length; i++) h = (Math.imul(h, 31) + b.charCodeAt(i)) | 0;
      return h | 0;
    } catch (e) { return 0; }
  }
 // Individual court name, stable per delve (same delve, same Mistress, every
  // session). Demon-sounding first+last from a local deterministic weaver,
  // seeded by delve id + sin (no pastoral Names pool — she is a demon).
  const DEMON_A = ["lil","mor","bel","nae","ze","vex","mal","dra","nyx","xa","sha","kar","az","meph","ast","bar","erz","hec","jez","lam","neph","ori","rav","sal","tan","um","vas","zel"];
  const DEMON_M = ["a","e","i","o","u","ae","ia","eth","oth","ash","esh","il","ul","or"];
  const DEMON_C = ["ith","ara","essa","ina","aya","ovia","eza","atha","ira","elle","yra","ia","ova","is","yx","eth","iel","ozia","ona","ula","iri","eph","oz","im"];
  const DARK_A = ["ash","black","blood","cinder","doom","dusk","ebony","fell","gloom","hollow","iron","mourn","night","obsid","pale","ruin","sable","thorn","vile","grave"];
  const DARK_B = ["veil","pyre","maw","crown","whisper","flayer","bloom","reign","lament","gaze","brand","song","fang","wound","choir","mantle","claw","born","heart","fire"];
  function rng32(seed) {
    let a = (seed | 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function demonMistressName(seed) {
    const r = rng32(seed | 0);
    const pick = (arr) => arr[(r() * arr.length) | 0];
    let first = pick(DEMON_A);
    if (r() < 0.55) first += pick(DEMON_M);
    first += pick(DEMON_C);
    const last = pick(DARK_A) + pick(DARK_B);
    const capW = (s) => String(s || "").charAt(0).toUpperCase() + String(s || "").slice(1);
    return capW(first) + " " + capW(last);
  }
  function mistressNameFor(baseId, sin) {
    try {
      const seed = (hashStr(baseId) ^ hashStr(sin)) | 0;
      const nm = demonMistressName(seed);
      if (nm) return nm;
    } catch (e) {}
    const cap = (s) => String(s || "pride").charAt(0).toUpperCase() + String(s || "pride").slice(1);
    return "Mistress " + cap(sin);
  }
  function courtNameOf(d, sin) {
    try {
      if (d && d.sinCastle && typeof d.sinCastle.name === "string" && d.sinCastle.name.trim()) {
        // one-time migration: courts named by the old pastoral weaver get a
        // demon name once, then stay stable (nameGen stamp).
        if (d.sinCastle.nameGen !== "demon") {
          try {
            const s = sin || d.sinCastle.sin || sinForDungeon(d.baseId || d.id);
            const nn = mistressNameFor(String(d.baseId || d.id || ""), s);
            if (nn) d.sinCastle.name = nn;
          } catch (e2) {}
          try { d.sinCastle.nameGen = "demon"; } catch (e3) {}
        }
        return d.sinCastle.name;
      }
    } catch (e) {}
    try {
      const baseId = String((d && (d.baseId || d.id)) || "");
      return mistressNameFor(baseId, sin || sinForDungeon(baseId));
    } catch (e) { return "Mistress of Sin"; }
  }

  function G() { try { return window.Game && window.Game.G; } catch (e) { return null; } }
  function P() { try { const g = G(); return g ? g.player : null; } catch (e) { return null; } }
  function toast(msg, ms) { try { if (window.UI && window.UI.toast) window.UI.toast(msg, ms || 4500); } catch (e) {} }
  function sfx(n) { try { if (window.Sfx && window.Sfx[n]) window.Sfx[n](); } catch (e) {} }

  // ---------- placement: v43 dungeons, not the overworld ----------
  // The seven courts left the hell overworld entirely: each hell delve grows
  // ONE Mistress court on its LAST floor (deterministic per delve id), beside
  // the delve lord's throne. The overworld helpers below stay as stubs so old
  // callers/world code keep running — they always report "no castle".
  let _spots = null, _spotsSeed = null;
  function castleSpots() { return []; }
  function castleTypeForRegion(rx, ry) { return null; }
  function isSinCastle(type) { try { return !!byCastle[String(type || "")]; } catch (e) { return false; } }
  function sinForCastle(type) { try { const d = byCastle[String(type || "")]; return d ? d.sin : null; } catch (e) { return null; } }
  // one sin per delve: stable string hash, so every hero and every session
  // meets the same Mistress at the bottom of the same delve.
  function sinForDungeon(baseId) {
    try {
      const b = String(baseId || "");
      let h = 0;
      for (let i = 0; i < b.length; i++) h = (Math.imul(h, 31) + b.charCodeAt(i)) | 0;
      h >>>= 0;
      return SINS[h % SINS.length].sin;
    } catch (e) { return "pride"; }
  }
  function defForDungeon(baseId) {
    try { return bySin[sinForDungeon(baseId)] || SINS[0]; } catch (e) { return SINS[0]; }
  }
  // a floor holds a court only when: hell delve, last floor, not the
  // god-delve (Peter's floor stays his alone), never mirage/grove.
  function isSinFloor(d) {
    try {
      if (!d) return false;
      const baseId = String(d.baseId || d.id || "");
      if (!baseId) return false;
      if (baseId.indexOf("_god") >= 0) return false;
      if (/_M(_L\d+)?$/.test(baseId)) return false;
      if (/_G(_L\d+)?$/.test(baseId)) return false;
      if (d.theme === "mirage" || d.theme === "roothollow") return false;
      try { if (window.Grove && window.Grove.isGroveBase && window.Grove.isGroveBase(baseId)) return false; } catch (e) {}
      // hell ONLY by delve dimension (never coordinates: surf and hell share
      // numbers, so a surface mouth inside the disc footprint must stay courtless).
      if (d.dim !== "hell") return false;
      let end = 0;
      try { end = window.Game.delveEndLevel(baseId); } catch (e) { return false; }
      const lv = (d.level | 0) || 1;
      return lv === end;
    } catch (e) { return false; }
  }

  // ---------- per-castle stage ----------
  // Overworld legacy: persists on the center chunk (kept so pre-v43 saves
  // with a standing court still resolve). Dungeon courts persist on the
  // DUNGEON record instead (d.sinCastle {sin, stage, dead}).
  // stage: calm (trio waits) | challenged (fight on) | defeated (lone
  // mistress waits for the victor) | resolved (gone — fragment or joined).
  // dead: trio slots already slain this challenge (m = mistress, g1/g2).
  function castleChunk(b) {
    try {
      const g = G();
      if (!g || !g.chunks) return null;
      return g.chunks.get(Math.floor(b.cx / 16) + "," + Math.floor(b.cy / 16)) || null;
    } catch (e) { return null; }
  }
  function stOf(b) {
    try {
      const ch = castleChunk(b);
      if (ch && ch.sinCastle && ch.sinCastle.sin === sinForCastle(b.type)) return ch.sinCastle;
    } catch (e) {}
    return { sin: sinForCastle(b.type), stage: "calm", dead: [] };
  }
  function setSt(b, patch) {
    try {
      const ch = castleChunk(b);
      if (!ch) return false;
      const cur = stOf(b);
      ch.sinCastle = { sin: cur.sin, stage: patch.stage || cur.stage, dead: patch.dead || cur.dead || [] };
      try { window.World.saveChunk(ch); } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  function baseIdFor(b) { try { return window.World.baseIdFor(b); } catch (e) { return "b_" + b.cx + "_" + b.cy; } }
  // dungeon-court stage: persists on the dungeon record (d.sinCastle).
  function dstOf(d) {
    try {
      if (d && d.sinCastle && typeof d.sinCastle.stage === "string") {
        if (!d.sinCastle.sin) d.sinCastle.sin = sinForDungeon(d.baseId || d.id);
        if (!Array.isArray(d.sinCastle.dead)) d.sinCastle.dead = [];
        if (typeof d.sinCastle.name !== "string" || !d.sinCastle.name.trim()) {
          d.sinCastle.name = mistressNameFor(String((d && (d.baseId || d.id)) || ""), d.sinCastle.sin);
        }
        // one-time migration for courts named by the old pastoral weaver.
        if (d.sinCastle.nameGen !== "demon") {
          try {
            const nn = mistressNameFor(String((d && (d.baseId || d.id)) || ""), d.sinCastle.sin);
            if (nn) d.sinCastle.name = nn;
          } catch (eN) {}
          try { d.sinCastle.nameGen = "demon"; } catch (eG) {}
        }
        return d.sinCastle;
      }
    } catch (e) {}
    let sin = "pride";
    try { sin = sinForDungeon((d && (d.baseId || d.id)) || ""); } catch (e) {}
    let name = "";
    try { name = mistressNameFor(String((d && (d.baseId || d.id)) || ""), sin); } catch (e) { name = ""; }
    return { sin, stage: "calm", dead: [], name, nameGen: "demon" };
  }
  function setStD(d, patch) {
    try {
      if (!d) return false;
      const cur = dstOf(d);
      d.sinCastle = { sin: cur.sin, stage: (patch && patch.stage) || cur.stage, dead: (patch && patch.dead) || cur.dead || [], name: (patch && patch.name) || cur.name || courtNameOf(d, cur.sin), nameGen: (patch && patch.nameGen) || cur.nameGen || "demon" };
      try { window.World.saveDungeon(d); } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  function liveDungeonOf(m) {
    try {
      if (!m || !m.dungeonId) return null;
      const g = G();
      if (g && g.dungeon && g.dungeon.id === m.dungeonId) return g.dungeon;
    } catch (e) {}
    return null;
  }
  // stage for one court member, wherever her court stands (dungeon or legacy).
  function stageOfMember(m) {
    try {
      if (m && m.dungeonId) {
        const d = liveDungeonOf(m);
        if (d) return dstOf(d).stage;
        return m.sinVictor ? "defeated" : "calm";
      }
      return stOf({ type: m.baseType, cx: m.baseCx, cy: m.baseCy }).stage;
    } catch (e) { return "calm"; }
  }
  function setStageOfMember(m, patch) {
    try {
      if (m && m.dungeonId) {
        const d = liveDungeonOf(m);
        if (d) return setStD(d, patch);
        return false;
      }
      return setSt({ type: m.baseType, cx: m.baseCx, cy: m.baseCy }, patch);
    } catch (e) { return false; }
  }

  // v437 swarm cure: rooms that already multiplied (pre-fix saves) collapse
  // back to one Mistress — keep the one nearest the hero, extras fade silently.
  function cullExtraMistresses(baseId) {
    try {
      const g = G(), p = P();
      if (!g) return;
      const found = (g.mobs || []).filter(m => m && m.sinMistress && !m.corpse && (m.hp || 0) > 0 && m.baseId === baseId);
      if (found.length <= 1) return;
      let keep = found[0], best = 1e18;
      if (p) for (const m of found) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < best) { best = d; keep = m; } }
      g.mobs = (g.mobs || []).filter(m => !(m && m.sinMistress && !m.corpse && (m.hp || 0) > 0 && m.baseId === baseId && m !== keep));
    } catch (e) {}
  }
  // ---------- the trio ----------
  function trioLive(baseId) {
    const out = [];
    try {
      const g = G();
      if (!g) return out;
      for (const m of (g.mobs || [])) {
        if (m && m.sinTrio && !m.corpse && (m.hp || 0) > 0 && m.baseId === baseId) out.push(m);
      }
    } catch (e) {}
    return out;
  }
  // any live Mistress of this court — trio member OR returned victor. The
  // defeated branch must gate on this, not trioLive: a victor carries
  // sinTrio=false, so gating on trioLive respawns her every single tick
  // (v437: the endless-Mistress multiplication).
  function mistressLive(baseId) {
    try {
      const g = G();
      if (!g) return false;
      for (const m of (g.mobs || [])) {
        if (m && m.sinMistress && !m.corpse && (m.hp || 0) > 0 && m.baseId === baseId) return true;
      }
    } catch (e) {}
    return false;
  }
  function nearWalk(x, y) { try { const s = window.Game.nearWalkable(x, y); if (s) return s; } catch (e) {} return { x, y }; }
  function spawnMistress(b, baseId, calm, victor) {
    const g = G(), p = P();
    if (!g) return null;
    const def = byCastle[b.type];
    const lv = victor ? MISTRESS_LV : MISTRESS_LV;
    const m = window.Entities.makeMob(def.kind, lv, Math.hypot(b.cx, b.cy), 0);
    const s = nearWalk(b.cx, b.cy);
    m.x = s.x; m.y = s.y; m.homeX = s.x; m.homeY = s.y;
    m.hp = m.maxHp; m.mp = m.maxMp;
    m.isBoss = true; m.boss = true;
    // Individual name: stable per court (dungeon record or deterministic),
    // kept through victor respawn + recruit. Never the generic title.
    try {
      let cname = "";
      if (b.dungeonId) {
        try {
          const dd = (G() && G().dungeon && G().dungeon.id === b.dungeonId) ? G().dungeon : null;
          if (dd) cname = courtNameOf(dd, def.sin);
        } catch (e2) {}
        if (!cname) cname = mistressNameFor(String(b.dungeonId || baseId), def.sin);
      } else {
        cname = mistressNameFor(String(baseId || ""), def.sin);
      }
      if (cname) m.name = cname;
    } catch (e) {}
    m.baseId = baseId; m.baseCx = b.cx; m.baseCy = b.cy; m.baseType = b.type;
    try { if (b.dungeonId) { m.dungeonId = b.dungeonId; m.baseId = b.dungeonId; } } catch (e) {}
    m.sinTrio = !victor; m.sinVictor = !!victor;
    m.sinMistress = true; m.sin = def.sin;
    m.sinSlot = victor ? "v" : "m";
    m.bossTeam = m.baseId;
    try { if (window.MP && window.MP.M && window.MP.M.active && window.MP.M.hash) m.ownerHash = String(window.MP.M.hash).toLowerCase(); } catch (e) {}
    if (victor) {
      // the returned victor pays no second wage: no XP, no corpse loot.
      try { m.xpReward = undefined; delete m.xpReward; } catch (e) {}
    }
    if (calm) {
      m.sinCalm = true; m.sinHostile = false;
      try { m.targetId = null; m.targetRef = null; m.hostileUntil = 0; m.aggro = false; } catch (e) {}
    } else {
      m.sinCalm = false; m.sinHostile = true;
      try { m.targetId = "player"; m.targetRef = p; m.hostileUntil = performance.now() + 30000; m.aggro = true; } catch (e) {}
    }
    m.bossT = 4 + Math.random() * 3; m.bossT2 = 9 + Math.random() * 4;
    m.phase = 0; m.bossEnraged = false; m.strikes = null;
    g.mobs.push(m);
    return m;
  }
  function spawnGuard(b, baseId, slot, calm) {
    const g = G(), p = P();
    if (!g) return null;
    const m = window.Entities.makeMob(GUARD_KIND, GUARD_LV, Math.hypot(b.cx, b.cy), 0);
    const a = Math.random() * Math.PI * 2;
    const s = nearWalk(b.cx + Math.cos(a) * 3, b.cy + Math.sin(a) * 3);
    m.x = s.x; m.y = s.y; m.homeX = s.x; m.homeY = s.y;
    m.hp = m.maxHp; m.mp = m.maxMp;
    m.isBoss = true; m.boss = true;
    m.baseId = baseId; m.baseCx = b.cx; m.baseCy = b.cy; m.baseType = b.type;
    try { if (b.dungeonId) { m.dungeonId = b.dungeonId; m.baseId = b.dungeonId; } } catch (e) {}
    m.sinTrio = true; m.sinGuard = true; m.sinSlot = slot;
    m.sin = sinForCastle(b.type);
    m.bossTeam = m.baseId;
    try { if (window.MP && window.MP.M && window.MP.M.active && window.MP.M.hash) m.ownerHash = String(window.MP.M.hash).toLowerCase(); } catch (e) {}
    if (calm) {
      m.sinCalm = true; m.sinHostile = false;
      try { m.targetId = null; m.targetRef = null; m.hostileUntil = 0; m.aggro = false; } catch (e) {}
    } else {
      m.sinCalm = false; m.sinHostile = true;
      try { m.targetId = "player"; m.targetRef = p; m.hostileUntil = performance.now() + 30000; m.aggro = true; } catch (e) {}
    }
    m.bossT = 4 + Math.random() * 3; m.bossT2 = 9 + Math.random() * 4;
    m.phase = 0; m.bossEnraged = false; m.strikes = null;
    g.mobs.push(m);
    return m;
  }
  // muster/maintain the castle (sim-side only — called from spawnBaseGarrison)
  // LEGACY overworld path: no new courts muster here since v43 (the ring
  // spots are gone), but a pre-v43 save standing inside a court still resolves
  // through the same stage machine until terrain regen wipes the ground.
  function ensure(b) {
    try {
      const g = G(), p = P();
      if (!g || !p || p.hp <= 0 || p.inDungeon) return;
      if (!isSinCastle(b.type)) return;
      const baseId = baseIdFor(b);
      const st = stOf(b);
      const dp = Math.hypot(b.cx - p.x, b.cy - p.y);
      let near = dp < 60;
      try {
        if (window.MP && window.MP.isHost && window.MP.isHost()) {
          for (const q of window.Game.remoteProxies()) {
            if (Math.hypot(b.cx - q.x, b.cy - q.y) < 60) { near = true; break; }
          }
        }
      } catch (e) {}
      if (!near) return;
      if (st.stage === "resolved") return; // spent castle: silent halls
      const live = trioLive(baseId);
      if (st.stage === "defeated") {
        if (!mistressLive(baseId)) {
          spawnMistress(b, baseId, true, true);
          if (dp < 30) toast(byCastle[b.type].emoji + " " + byCastle[b.type].name + " waits — alone, and owed an answer.", 5000);
        }
        cullExtraMistresses(baseId);
        return;
      }
      // calm or challenged: fill the slots the challenge has not spent yet
      const dead = st.dead || [];
      const have = {};
      for (const m of live) have[m.sinSlot || "m"] = true;
      const wantHostile = (st.stage === "challenged");
      let made = false;
      if (!have.m && dead.indexOf("m") < 0) { spawnMistress(b, baseId, !wantHostile, false); made = true; }
      if (!have.g1 && dead.indexOf("g1") < 0) { spawnGuard(b, baseId, "g1", !wantHostile); made = true; }
      if (!have.g2 && dead.indexOf("g2") < 0) { spawnGuard(b, baseId, "g2", !wantHostile); made = true; }
      if (made && dp < 30 && st.stage === "calm") {
        try { window.Game.addDmgNum(b.cx, b.cy - 1, "!", byCastle[b.type].tint); } catch (e) {}
        toast(byCastle[b.type].emoji + " " + byCastle[b.type].name + " holds the " + byCastle[b.type].castleName + " — approach, and mind your manners (E to parley).", 6000);
      }
      if (made && dp < 30 && st.stage === "challenged") {
        toast(byCastle[b.type].emoji + " “Back for more? Then COME.”", 3500);
      }
    } catch (e) {}
  }
  // ---------- the dungeon court ----------
  // Muster/maintain the court on a hell delve's last floor (sim-side only —
  // called from the dungeon tick + arriveDungeonFloor). The court shares the
  // boss room, never replaces the delve lord: calm until challenged/struck.
  function ensureDungeon(d) {
    try {
      const g = G(), p = P();
      if (!g || !p || p.hp <= 0 || !p.inDungeon || !d) return false;
      if (!isSinFloor(d)) return false;
      // shared delves: one spawner per instance (lowest hash), like the lord.
      try {
        if (window.MP && window.MP.M && window.MP.M.active && window.MP.amDungeonSim && !window.MP.amDungeonSim()) return false;
      } catch (e) {}
      const def = defForDungeon(d.baseId || d.id);
      if (!def || !d.bossPos) return false;
      const bp = d.bossPos;
      const dp = Math.hypot(bp.x - p.x, bp.y - p.y);
      let near = dp < 22;
      try {
        if (window.MP && window.MP.M && window.MP.M.active && window.MP.getRemotes) {
          const myDid = d.id;
          for (const r of (window.MP.getRemotes() || [])) {
            if (!r || !r.dun || !isFinite(+r.x) || !isFinite(+r.y)) continue;
            try { if (myDid && r.dId && String(r.dId) !== String(myDid)) continue; } catch (e) {}
            if (Math.hypot((+r.x) - bp.x, (+r.y) - bp.y) < 22) { near = true; break; }
          }
        }
      } catch (e) {}
      if (!near) return false;
      const st = dstOf(d);
      if (st.stage === "resolved") return true; // spent court: silent halls
      const baseId = d.id;
      const live = trioLive(baseId);
      const b = { type: def.castle, cx: bp.x, cy: bp.y, dungeonId: d.id };
      if (st.stage === "defeated") {
        if (!mistressLive(baseId)) {
          spawnMistress(b, baseId, true, true);
          if (dp < 30) toast(def.emoji + " " + def.name + " waits — alone, and owed an answer.", 5000);
        }
        cullExtraMistresses(baseId);
        return true;
      }
      // calm or challenged: fill the slots the challenge has not spent yet.
      // a sin mismatch (old record, reseeded delve) re-seeds the court, calm.
      if (st.sin !== def.sin) { setStD(d, { stage: "calm", dead: [] }); st.stage = "calm"; st.dead = []; st.sin = def.sin; }
      const dead = st.dead || [];
      const have = {};
      for (const m of live) have[m.sinSlot || "m"] = true;
      const wantHostile = (st.stage === "challenged");
      let made = false;
      if (!have.m && dead.indexOf("m") < 0) { spawnMistress(b, baseId, !wantHostile, false); made = true; }
      if (!have.g1 && dead.indexOf("g1") < 0) { spawnGuard(b, baseId, "g1", !wantHostile); made = true; }
      if (!have.g2 && dead.indexOf("g2") < 0) { spawnGuard(b, baseId, "g2", !wantHostile); made = true; }
      if (made && dp < 30 && (dstOf(d).stage === "calm")) {
        try { window.Game.addDmgNum(bp.x, bp.y - 1, "!", def.tint); } catch (e) {}
        toast(def.emoji + " " + def.name + " holds court beside the throne — approach, and mind your manners (E to parley).", 6000);
      }
      if (made && dp < 30 && (dstOf(d).stage === "challenged")) {
        toast(def.emoji + " “Back for more? Then COME.”", 3500);
      }
      return true;
    } catch (e) { return false; }
  }
  // arrival hook (mirrors Mirage/Grove onEnterFloor): the near-gate inside
  // ensureDungeon decides, so arriving at the stairs is usually a no-op until
  // the hero walks to the throne.
  function onEnterFloor() {
    try {
      const g = G();
      if (!g || !g.dungeon) return false;
      return !!ensureDungeon(g.dungeon);
    } catch (e) { return false; }
  }
  // ---------- provocation ----------
  function setHostileOn(m, src) {
    // flags FIRST: Game.setHostile re-enters Sin.onStruck for the same mob,
    // and the early-return there only bites once these are set (otherwise one
    // challenge wraths the court thousands of times over — deep recursion
    // with a stage write on every level).
    try { m.sinCalm = false; m.sinHostile = true; } catch (e) {}
    try { window.Game.setHostile(m, src, 30); } catch (e) {
      try { m.targetId = (src === P() ? "player" : (src && src.id)) || "player"; m.targetRef = src; m.hostileUntil = performance.now() + 30000; m.aggro = true; } catch (e2) {}
    }
  }
  // struck steel: the whole court answers (called from setHostile)
  function onStruck(src, tgt) {
    try {
      if (!tgt || !tgt.sinTrio || tgt.sinHostile || tgt.corpse || !(tgt.hp > 0)) return;
      const g = G();
      if (!g) return;
      const baseId = tgt.baseId;
      const trio = (g.mobs || []).filter(m => m && m.sinTrio && !m.corpse && (m.hp || 0) > 0 && m.baseId === baseId);
      const foe = (src && src.hp > 0) ? src : P();
      for (const m of trio) setHostileOn(m, foe);
      try { setStageOfMember(tgt, { stage: "challenged" }); } catch (e) {}
      const def = byKind[tgt.kind] || bySin[tgt.sin];
      if (def && foe === P()) toast(def.emoji + " “" + def.say + "” — THE COURT IS WRATHED.", 4500);
      try { sfx("death"); } catch (e) {}
    } catch (e) {}
  }
  // ---------- defeat ----------
  function onKillTrio(src, tgt) {
    try {
      if (!tgt || !tgt.sinTrio) return;
      // the returned victor pays no wage and spends nothing: no stage change.
      if (tgt.sinVictor) { try { tgt.looted = true; tgt.corpseGold = 0; } catch (e) {} return; }
      const g = G();
      if (!g) return;
      const baseId = tgt.baseId;
      const st = (tgt.dungeonId && liveDungeonOf(tgt)) ? dstOf(liveDungeonOf(tgt)) : stOf({ type: tgt.baseType, cx: tgt.baseCx, cy: tgt.baseCy });
      const dead = (st.dead || []).slice();
      const slot = tgt.sinSlot || (tgt.sinMistress ? "m" : "g1");
      if (dead.indexOf(slot) < 0) dead.push(slot);
      const rest = (g.mobs || []).filter(m => m && m.sinTrio && !m.sinVictor && !m.corpse && (m.hp || 0) > 0 && m.baseId === baseId && m !== tgt);
      if (rest.length === 0 && dead.indexOf("m") >= 0 && dead.indexOf("g1") >= 0 && dead.indexOf("g2") >= 0) {
        setStageOfMember(tgt, { stage: "defeated", dead: [] });
        const def = byCastle[tgt.baseType] || bySin[tgt.sin];
        try {
          if (tgt.dungeonId && liveDungeonOf(tgt)) {
            const d = liveDungeonOf(tgt);
            spawnMistress({ type: def.castle, cx: d.bossPos.x, cy: d.bossPos.y, dungeonId: d.id }, d.id, true, true);
          } else {
            const b = { type: tgt.baseType, cx: tgt.baseCx, cy: tgt.baseCy };
            spawnMistress(b, baseId, true, true);
          }
        } catch (e) {}
        if (def) toast(def.emoji + " The halls fall silent… " + def.name + " stands alone among the dead, waiting. (E to speak.)", 7000);
        try { sfx("level"); } catch (e) {}
      } else {
        setStageOfMember(tgt, { stage: "challenged", dead });
      }
    } catch (e) {}
  }

  // ---------- dialogue ----------
  function pseudoFor(m, def) {
    let indName = "";
    try { indName = (m && typeof m.name === "string" && m.name.trim()) ? m.name : courtNameOf(liveDungeonOf(m), def.sin); } catch (e) {}
    if (!indName) indName = def.name;
    return {
      id: "sin_" + def.sin + "_" + (m.id || "wild"),
      name: indName, role: roleForSin(def.sin) + " · " + def.title + " · lv " + ((m && m.lv) || MISTRESS_LV),
      lv: (m && m.lv) || MISTRESS_LV, hp: 100, maxHp: 100, gold: 0,
      memories: { summary: "", tail: [] },
      isSinMistress: true, noTrade: true,
      kind: def.kind, tint: def.tint,
      appearance: null, persona: def.say,
      sinMobId: m && m.id, sinStage: (m.sinVictor || stageOfMember(m) === "defeated") ? "victory" : "challenge",
    };
  }
  function hideChrome() {
    try {
      for (const id of ["chatInput", "chatSend", "recruitBtn", "chatQuestBtn", "chatReportBtn", "healBtn", "giftBtn", "tradeBtn", "allyBtn"]) {
        const el = document.getElementById(id); if (el) el.hidden = true;
      }
      const tp = document.getElementById("npcTradePane"); if (tp) tp.hidden = true;
      const tpp = document.getElementById("tradePanel"); if (tpp) tpp.hidden = true;
    } catch (e) {}
  }
  function mkBtn(log, label, fn) {
    try {
      const b = document.createElement("button");
      b.textContent = label;
      b.style.cssText = "display:block;width:100%;text-align:left;margin:4px 0;padding:8px 10px;";
      b.onclick = () => { try { fn(); } catch (e) {} };
      log.appendChild(b);
    } catch (e) {}
  }
  function sayLine(log, who, text) {
    try {
      log.innerHTML = "";
      const t = document.createElement("div");
      t.className = "msg npc";
      t.innerHTML = "<span><b>" + who + ":</b> " + text + "</span>";
      log.appendChild(t);
      try { log.scrollTop = 0; } catch (e) {}
    } catch (e) {}
  }
  function openChatWith(m, def, build) {
    try {
      const U = window.UI;
      if (!U || !U.openChat) return false;
      try { U.openChat(pseudoFor(m, def)); } catch (e) { return false; }
      setTimeout(() => {
        try {
          const log = document.getElementById("chatLog");
          if (!log) return;
          hideChrome();
          build(log);
        } catch (e) {}
      }, 60);
      try { sfx("talk"); } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  // E-talk entry: challenge audience, or victory audience when defeated.
  function openAudience(m) {
    try {
      if (!m || m.corpse || !(m.hp > 0)) return;
      if (!m.sinMistress || m.sinHostile) return; // steel only now
      const def = byKind[m.kind] || bySin[m.sin];
      if (!def) return;
      const st = stageOfMember(m);
      if (m.sinVictor || st === "defeated") { openVictory(m, def); return; }
      if (st !== "calm") return; // mid-challenge: no parley
      openChatWith(m, def, (log) => {
        sayLine(log, def.name, def.invite);
        mkBtn(log, "⚔️ “I challenge you — you and your guards, all three.”", () => beginFight(m, def));
        mkBtn(log, "🙇 “No quarrel, my lady. I will leave in peace.”", () => {
          try { if (window.UI && window.UI.closeChat) window.UI.closeChat(); } catch (e) {}
          toast(def.emoji + " " + def.refuse, 4000);
        });
      });
    } catch (e) {}
  }
  function beginFight(m, def) {
    try {
      try { if (window.UI && window.UI.closeChat) window.UI.closeChat(); } catch (e) {}
      const g = G(), p = P();
      if (!g || !p) return;
      const baseId = m.baseId;
      const trio = (g.mobs || []).filter(q => q && q.sinTrio && !q.corpse && (q.hp || 0) > 0 && q.baseId === baseId);
      for (const q of trio) setHostileOn(q, p);
      try { setStageOfMember(m, { stage: "challenged" }); } catch (e) {}
      try { window.Game.addDmgNum(m.x, m.y - 0.5, "!", def.tint); } catch (e2) {}
      toast(def.emoji + " “" + def.accept + "”", 5000);
      sfx("death");
    } catch (e) {}
  }
  function openVictory(m, def) {
    try {
      openChatWith(m, def, (log) => {
        sayLine(log, def.name, def.victory);
        mkBtn(log, "😈 “Your sin, then. The fragment is mine.”", () => takeFragment(m, def));
        mkBtn(log, "🤝 “Fight for me instead — join my party.”", () => joinParty(m, def));
        mkBtn(log, "🚶 “Not yet. (Step away.)”", () => { try { if (window.UI && window.UI.closeChat) window.UI.closeChat(); } catch (e) {} });
      });
    } catch (e) {}
  }
  function resolveCastle(m, def) {
    try {
      const g = G();
      setStageOfMember(m, { stage: "resolved", dead: [] });
      if (g) { try { g.mobs = (g.mobs || []).filter(q => q !== m); } catch (e) {} }
      try { if (window.UI && window.UI.closeChat) window.UI.closeChat(); } catch (e) {}
      try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) {}
    } catch (e) {}
  }
  function takeFragment(m, def) {
    try {
      let r = null;
      try { r = window.Hell.claimSinDelveFragment("sin_" + def.sin); } catch (e) { r = null; }
      if (r && !r.dup) toast(def.emoji + " A cold shard of " + def.sin.toUpperCase() + " settles into your pack. She is gone — only the dark remembers.", 6000);
      else if (r && r.dup) toast(def.emoji + " You already carry this sin's mark — she bows, and is gone.", 5000);
      else {
        try { if (window.Items && window.Items.addItem) window.Items.addItem(P(), "sin_fragment", 1); } catch (e) {}
        toast(def.emoji + " A sin fragment settles into your pack. She is gone.", 5000);
      }
      sfx("coin");
      resolveCastle(m, def);
    } catch (e) { try { resolveCastle(m, def); } catch (e2) {} }
  }
  function partyMax() {
    try { if (window.MP && window.MP.partyCap) return window.MP.partyCap(); } catch (e) {}
    try { return (window.CFG && window.CFG.PARTY_MAX) || 4; } catch (e) { return 4; }
  }
  function joinParty(m, def) {
    try {
      const g = G(), p = P();
      if (!g || !p) return;
      const b = { type: m.baseType, cx: m.baseCx, cy: m.baseCy };
      const max = partyMax();
      const room = (p.party || []).length < max;
      const indName = (m && typeof m.name === "string" && m.name.trim()) ? m.name : courtNameOf(liveDungeonOf(m), def.sin);
      let npc = null;
      try {
        npc = window.AIDirector.makeNpcObject({
          id: "npc_sin_" + def.sin + "_" + Math.random().toString(36).slice(2, 9),
          name: indName, role: roleForSin(def.sin),
          gx: (p.x || 0) + 1, gy: (p.y || 0),
          chunkKey: null, placeName: def.castleName || "Castle of Sin",
          dist: Math.hypot(p.x || 0, p.y || 0), lv: m.lv,
          gender: "female", race: "succubus", dim: "hell",
        });
      } catch (e) { return; }
      if (!npc) return;
      // her warlord body, whole: boss stats ride the base, so every future
      // level-up grows FROM the throne, never back to a villager's frame
      // (npcLevelUp skips the curve rebuild for sinMistressJoin).
      try {
        npc.lv = m.lv;
        npc.role = roleForSin(def.sin);
        npc.maxHp = m.maxHp; npc.maxMp = m.maxMp;
        npc.atk = m.atk; npc.matk = m.matk; npc.def = m.def;
        try { npc.sdef = m.sdef; } catch (e) {}
        npc.spd = m.spd;
        npc.hp = npc.maxHp; npc.mp = npc.maxMp;
        npc.xpReward = undefined;
        try { delete npc.xpReward; } catch (e) {}
        npc.abilities = (m.abilities || []).slice();
        // boss-scale bodies overflow 32-bit (| 0 truncates 2.4B HP to
        // negative): round instead, exact up to 2^53.
        npc.baseMaxHp = Math.max(1, Math.round(m.maxHp)); npc.baseMaxMp = Math.max(0, Math.round(m.maxMp));
        npc.baseAtk = Math.max(1, Math.round(m.atk)); npc.baseMatk = Math.max(1, Math.round(m.matk));
        npc.baseDef = Math.max(0, Math.round(m.def)); npc.baseSdef = Math.max(0, Math.round(m.sdef));
        npc.baseSpd = (typeof m.spd === "number" ? m.spd : 3);
        if (m.maxStamina != null) { npc.maxStamina = m.maxStamina; npc.stamina = m.stamina; npc.baseMaxStamina = Math.max(20, Math.round(m.maxStamina)); }
        npc.tint = m.tint; npc.name = indName;
        try { npc._demonNamed = true; } catch (eDN) {}
        npc.sinMistressJoin = def.sin; npc.sin = def.sin;
        npc.mistressWarlord = true; npc._mistressBodyFixed = true;
        npc.recruitable = true;
        npc.memories = { summary: "Enthroned evil of the " + (def.castleName || "Castle of Sin") + ", now walking at your side.", tail: [indName + " (" + roleForSin(def.sin) + "): \"" + def.joinLine + "\""] };
        try { if (window.Entities && window.Entities.invalidateNpcRace) window.Entities.invalidateNpcRace(npc); } catch (e) {}
        try { if (window.Entities && window.Entities.syncNpcRace) window.Entities.syncNpcRace(npc); } catch (e) {}
        try { if (window.Items && window.Items.recalcNpc) window.Items.recalcNpc(npc); } catch (e) {}
        npc.hp = npc.maxHp; npc.mp = npc.maxMp;
      } catch (e) {}
      npc.inParty = false; npc.inInn = false;
      try { g.npcs.push(npc); } catch (e) {}
      try { window.World.saveNpc(npc); } catch (e) {}
      if (room) {
        try {
          p.party = p.party || [];
          p.party.push(npc.id);
          npc.inParty = true;
          try { window.World.saveNpc(npc); } catch (e) {}
          toast(def.emoji + " " + def.joinLine, 6000);
        } catch (e) {}
      } else {
        // the house is full: a new room swings open for her, on the house.
        try {
          p.innRooms = Array.isArray(p.innRooms) ? p.innRooms : [];
          p.innUnlock = Math.max(p.innUnlock | 0 || 0, p.innRooms.length);
          p.innRooms.push(null);
          p.innUnlock = p.innRooms.length;
        } catch (e) {}
        let r = null;
        try { r = window.Game.innFileGuest(npc.id); } catch (e) { r = null; }
        if (r && r.ok) toast(def.emoji + " " + def.joinLine + " 🛏️ Your party is full — a new inn room swings open for her (room " + r.room + ", on the house).", 7000);
        else toast(def.emoji + " " + def.joinLine + " 🛏️ Your party is full — she waits for a room.", 6000);
      }
      try { sfx("level"); } catch (e) {}
      try { if (window.UI && window.UI.updateHUD) window.UI.updateHUD(); } catch (e) {}
      resolveCastle(m, def);
    } catch (e) {}
  }

  // ---------- living auras: tinted motes shimmer over every Mistress ----------
  const AURA_TINT = {
    pride: "#35e0d0", envy: "#a04dff", greed: "#3ddc5f", gluttony: "#4a6aff",
    lust: "#ff4da6", sloth: "#b9cfb0", wrath: "#ff3300",
  };
  // Called from bossTick for sinMistresses, calm AND hostile alike: every
  // ~0.25s a mote of her aura color rises off her (player-near only, so far
  // castles cost nothing). "Always shimmering" without a particle flood.
  function auraShimmer(m, dt) {
    try {
      if (!m || m.corpse || !(m.hp > 0) || !(m.sinMistress || m.sinMistressJoin)) return;
      // Joined Mistresses shimmer via the party tick (game.js calls this for
      // inParty sinMistressJoin too); boss mobs shimmer via bossTick. Same mote.
      if (m.inParty || m.inInn) {
        // inn guests rest: no motes while filed away.
        if (m.inInn && !m.inParty) return;
      }
      m._auraT = (m._auraT == null ? Math.random() * 0.25 : m._auraT) - dt;
      if (m._auraT > 0) return;
      m._auraT = 0.25 + Math.random() * 0.15;
      const g = G(), p = P();
      if (!g || !p) return;
      if (Math.hypot((p.x || 0) - m.x, (p.y || 0) - m.y) > 42) return;
      const c = AURA_TINT[m.sin] || "#ffffff";
      const ox = (Math.random() - 0.5) * 2.4, oy = -Math.random() * 3;
      try { window.Game.addParticles(m.x + ox, m.y + oy, c, 1); } catch (e) {}
    } catch (e) {}
  }
  function isCalm(m) { try { return !!(m && m.sinCalm && !m.sinHostile); } catch (e) { return false; } }
  function isSinLawHolder(ent) { try { return !!(ent && (ent.sinMistress || ent.sinMistressJoin) && ent.sin && bySin[ent.sin]); } catch (e) { return false; } }
  function isPride(ent) { try { return !!(ent && (ent.sinMistress || ent.sinMistressJoin) && ent.sin === "pride"); } catch (e) { return false; } }
  // Pride: no healing, no status, from anyone but herself. srcEnt may be an
  // entity or a srcId string ("player" / mob id); self-passes always.
  function prideBlocks(ent, srcEnt) {
    try {
      if (!isPride(ent)) return false;
      if (!srcEnt) return true;
      const sid = (typeof srcEnt === "string") ? srcEnt : (srcEnt === P() ? "player" : srcEnt.id);
      return sid !== ent.id;
    } catch (e) { return false; }
  }
  function nowMs() { try { return window.Time.nowMs(); } catch (e) { return Date.now(); } }
  function foeNear(m, r) {
    const out = [];
    try {
      const g = G(), p = P();
      if (!g || !p) return out;
      const push = (e) => { if (e && e.hp > 0 && !e.corpse && Math.hypot((e.x ?? e.gx) - m.x, (e.y ?? e.gy) - m.y) <= r) out.push(e); };
      push(p);
      for (const n of (g.npcs || [])) if (n.inParty) push(n);
      try {
        const ts = (window.Entities && window.Entities.activeTames) ? window.Entities.activeTames(p) : (p.tames || []);
        for (const t of (ts || [])) push(t);
      } catch (e) {}
      try { for (const c of (g.shadowClones || [])) push(c); } catch (e) {}
    } catch (e) {}
    return out;
  }
  // per-boss tick for hostile mistresses (called from bossTick), plus the
  // joined-party beat (called from the followers tick): same sin-law, but
  // a walking Mistress hunts MOB foes near her, never her own party.
  function mobFoesNear(m, r) {
    const out = [];
    try {
      const g = G();
      if (!g) return out;
      const mx = m.x ?? m.gx, my = m.y ?? m.gy;
      if (mx == null || my == null) return out;
      const push = (e) => {
        try {
          if (!e || e.hp <= 0 || e.corpse) return;
          if (e === m) return;
          if (e.inParty) return; // never her own party
          if (e === P()) return;
          const ex = e.x ?? e.gx, ey = e.y ?? e.gy;
          if (ex == null || ey == null) return;
          if (Math.hypot(ex - mx, ey - my) <= r) out.push(e);
        } catch (e2) {}
      };
      for (const q of (g.mobs || [])) push(q);
      for (const q of (g.npcs || [])) { if (q && !q.inParty && q !== m) push(q); }
    } catch (e) {}
    return out;
  }
  // Every living entity near m (foes AND allies: player, party, tames,
  // clones, mobs, villagers — herself excluded). Remote-player proxies are
  // skipped: their HP is owned by another machine.
  function allNear(m, r) {
    const out = [], seen = new Set();
    const take = (e) => {
      try {
        if (!e || e === m || e.corpse || !(e.hp > 0)) return;
        if (e.isRemotePlayer || e.isRemoteProxy) return;
        if (seen.has(e)) return;
        seen.add(e);
        out.push(e);
      } catch (e2) {}
    };
    try { for (const e of foeNear(m, r)) take(e); } catch (e) {}
    try { for (const e of mobFoesNear(m, r)) take(e); } catch (e) {}
    return out;
  }
  // Resolve a lust Mistress's claimed victim by stored id (null when gone).
  function lustBoundTarget(src) {
    try {
      const bid = src && src._lustBoundId;
      if (!bid) return null;
      if (bid === "player") {
        const p = P();
        return (p && p.hp > 0 && !p.corpse) ? p : null;
      }
      const g = G();
      if (!g) return null;
      for (const n of (g.npcs || [])) if (n && n.id === bid && n.hp > 0 && !n.corpse) return n;
      for (const q of (g.mobs || [])) if (q && q.id === bid && q.hp > 0 && !q.corpse) return q;
      try {
        const ts = (window.Entities && window.Entities.activeTames) ? window.Entities.activeTames(P()) : [];
        for (const t of (ts || [])) if (t && t.id === bid && t.hp > 0 && !t.corpse) return t;
      } catch (e) {}
      try { for (const c of (g.shadowClones || [])) if (c && c.id === bid && c.hp > 0 && !c.corpse) return c; } catch (e) {}
    } catch (e) {}
    return null;
  }
  // VELVET CLAIM gate (called from dealDamage): while her claimed victim
  // still swoons from her snare, damage from her to anyone else is void —
  // steel, spells, AoEs and her own status ticks alike. True when the blow
  // must be swallowed. The claim lapses with the 5s window, the swoon
  // (cleansed/expired), or the victim (dead/gone) — whichever comes first.
  function lustClaimActive(src, tgt) {
    try {
      if (!src || !tgt || tgt === src) return false;
      if (!src._lustBoundUntil || nowMs() >= src._lustBoundUntil) return false;
      const bound = lustBoundTarget(src);
      if (!bound || bound === tgt) return false;
      try { if (window.Status && window.Status.has(bound, "stun")) return true; } catch (e) {}
      return false;
    } catch (e) { return false; }
  }
  // per-boss tick for hostile mistresses (called from bossTick)
  function mistressTick(m, dt) {
    try {
      if (!m || m.corpse || !(m.hp > 0)) return;
      if (!isSinLawHolder(m)) return;
      // Joined Mistresses never run the calm/hostile gate (no sinCalm in
      // the party) and never tithe their own court: lust binds mob foes,
      // greed feasts on EVERYONE near when a fight is on. Bosses only run
      // this tick while hostile (bossTick returns for calm courts), so no
      // audience is ever tithed.
      const joined = !!(m.inParty || m.sinMistressJoin);
      if (m.sin === "lust") {
        m._lustT = (m._lustT == null ? 5 : m._lustT) - dt;
        if (m._lustT <= 0) {
          m._lustT = 5 + Math.random() * 2;
          const foes = joined ? mobFoesNear(m, 14) : foeNear(m, 14);
          if (foes.length && Math.random() < 0.10) {
            const foe = foes[(Math.random() * foes.length) | 0];
            const until = nowMs() + 5000;
            try {
              const sid = (m.id || "mistress_lust");
              if (window.Status) {
                window.Status.apply(foe, "stun", { duration: 5, srcName: m.name, srcId: sid });
              }
              // VELVET CLAIM: she stays free — only the victim swoons. While
              // the claimed foe still swoons, dealDamage lets her harm no
              // one else (see lustClaimActive). "player" is not a stable id
              // on the hero, so it is stored under its own key.
              m._lustBoundUntil = until;
              try { m._lustBoundId = (foe === P()) ? "player" : (foe.id || null); } catch (e) { m._lustBoundId = null; }
            } catch (e) {}
            try { window.Game.addDmgNum(foe.x ?? foe.gx, (foe.y ?? foe.gy) - 0.8, "💋 claimed!", "#ff3d7f"); } catch (e2) {}
            try { window.Game.addParticles(foe.x ?? foe.gx, foe.y ?? foe.gy, "#ff3d7f", 10); } catch (e3) {}
            toast("💋 The Mistress of Lust claims " + (foe === P() ? "you" : (foe.name || "her foe")) + " — while they swoon, she can harm NO ONE else!", 4000);
          }
        }
      } else if (m.sin === "greed") {
        // MISER'S TITHE (rewritten): every 5s she drinks 10% of current
        // HP from EVERY living entity within 10 tiles — foes and allies
        // alike. Healthy blood (victim at 50%+ HP) mends her for the bite;
        // weak blood (below 50%) is sour and wounds her for the same amount
        // instead, per victim. Victims are floored at 1 HP: the tithe never
        // slays. Overflow turns on her: past max, the excess is damage.
        // A walking Mistress only feasts when a fight is on (mob foes near)
        // so she does not nibble her own party on quiet roads — but once
        // steel is out, the party pays like everyone else.
        m._greedT = (m._greedT == null ? 0 : m._greedT) - dt;
        if (m._greedT <= 0) {
          m._greedT = 5;
          try {
            const R = 10;
            if (joined && !mobFoesNear(m, R).length) {
              // no battle: hold the cup.
            } else {
              const victims = allNear(m, R);
              let heal = 0, sour = 0, nFed = 0, nSour = 0, credit = null;
              for (const v of victims) {
                try {
                  if (!v || v === m || v.corpse || !(v.hp > 0)) continue;
                  const vmax = v.maxHp || 1;
                  const weak = ((v.hp || 0) / vmax) < 0.5;
                  let bite = Math.max(1, Math.round((v.hp || 1) * 0.10));
                  bite = Math.min(bite, (v.hp || 1) - 1); // never slay
                  if (!(bite > 0)) continue;
                  v.hp -= bite;
                  nFed++;
                  if (weak) { sour += bite; nSour++; if (!credit) credit = v; }
                  else heal += bite;
                } catch (e2) {}
              }
              const net = heal - sour;
              if (net !== 0 && (m.hp || 0) > 0 && !m.corpse) {
                let overflow = 0;
                if (net > 0) {
                  const room = Math.max(0, (m.maxHp || 1) - (m.hp || 0));
                  if (net <= room) {
                    m.hp = (m.hp || 0) + net;
                  } else {
                    overflow = net - room;
                    m.hp = (m.maxHp || 1) - overflow; // capped, excess wounds
                  }
                } else {
                  m.hp = (m.hp || 0) + net;
                }
                const hurt = sour + overflow;
                try {
                  if (net > 0 && !overflow) window.Game.addDmgNum(m.x ?? m.gx, (m.y ?? m.gy) - 0.8, "+" + Math.round(net), "#e8b400");
                  else window.Game.addDmgNum(m.x ?? m.gx, (m.y ?? m.gy) - 0.8, "-" + Math.round(overflow > 0 ? overflow : -net), "#ff5b5b");
                } catch (e3) {}
                try { window.Game.addParticles(m.x ?? m.gx, (m.y ?? m.gy) - 0.8, "#e8b400", Math.min(10, 2 + nFed)); } catch (e4) {}
                if ((m.hp || 0) <= 0) {
                  // Sour blood or a glutted overflow can slay her: credit a
                  // sour victim for the kill when there is one, else herself.
                  m.hp = 0;
                  let src = null;
                  try { src = (net < 0 && credit) ? credit : m; } catch (e5) { src = m; }
                  try { window.Game.onKill(src, m); } catch (e6) {}
                } else if (!m._greedToastCd || nowMs() > m._greedToastCd) {
                  m._greedToastCd = nowMs() + 8000;
                  const bits = [];
                  if (heal > 0) bits.push("+" + Math.round(heal) + " HP from " + (nFed - nSour) + " hale");
                  if (sour > 0) bits.push("−" + Math.round(sour) + " HP from " + nSour + " weak");
                  if (overflow > 0) bits.push("−" + Math.round(overflow) + " HP overflow");
                  toast("🪙 The Mistress of Greed drinks deep (" + bits.join("; ") + ").", 3500);
                }
              }
            }
          } catch (e) {}
        }
      } else if (m.sin === "gluttony") {
        // Gluttony's hunger: each status on her mends 2% of her max HP per
        // second, stacking for as many statuses as she carries.
        let n = 0;
        try {
          if (window.Status && window.Status.list) n = window.Status.list(m).length;
          else if (m.status && typeof m.status === "object") n = Object.keys(m.status).filter((k) => !!m.status[k]).length;
        } catch (e) { n = 0; }
        if (n > 0 && (m.hp || 0) > 0 && (m.hp || 0) < (m.maxHp || 1)) {
          try {
            const heal = (m.maxHp || 1) * 0.02 * n * Math.max(0, dt || 0);
            if (heal > 0) {
              m.hp = Math.min(m.maxHp, (m.hp || 0) + heal);
              m._glutAcc = (m._glutAcc || 0) + heal;
              // Occasional mote + toast so the feast reads in combat without
              // spamming (same 8s cadence as Greed's tithe toast).
              try { window.Game.addParticles(m.x ?? m.gx, (m.y ?? m.gy) - 0.8, "#b45fd0", 1); } catch (e2) {}
              if (!m._glutToastCd || nowMs() > m._glutToastCd) {
                m._glutToastCd = nowMs() + 8000;
                const shown = Math.max(1, Math.round(m._glutAcc || heal));
                toast("🍖 The Mistress of Gluttony feasts on her afflictions (+" + shown + " HP).", 3500);
                m._glutAcc = 0;
              }
            }
          } catch (e) {}
        } else {
          try { m._glutAcc = 0; } catch (e) {}
        }
      }
    } catch (e) {}
  }
  // Envy: 10% per attack — the blow rides the VICTIM's steel/spellcraft.
  // Returns the replacement raw amount, or null to keep the caller's.
  function envyAmount(src, tgt, magic) {
    try {
      if (!src || src.sin !== "envy" || !(src.sinMistress || src.sinMistressJoin)) return null;
      if (!tgt || !(tgt.hp > 0)) return null;
      if (Math.random() >= 0.10) return null;
      let v = 1;
      try {
        if (magic) v = (window.Game && window.Game.combatMatk) ? window.Game.combatMatk(tgt) : (tgt.matk || 1);
        else v = window.Game.combatAtk(tgt);
      } catch (e) { v = magic ? (tgt.matk || 1) : (tgt.atk || 1); }
      try { window.Game.addDmgNum(tgt.x ?? tgt.gx, (tgt.y ?? tgt.gy) - 0.8, "💚 borrowed!", "#3ddc5f"); } catch (e) {}
      return Math.max(1, Math.round(v * 1.1));
    } catch (e) { return null; }
  }
  // Gluttony (retired): the old 10% banquet-swap lives here as a no-op so
  // older saves / callers never crash. Her live law is the hunger tick in
  // mistressTick — each status on her mends 2% max HP/sec, stacking.
  function gluttonySwap(src, tgt) {
    try {
      if (!src || src.sin !== "gluttony" || !(src.sinMistress || src.sinMistressJoin)) return false;
      return false;
    } catch (e) { return false; }
  }
  // Sloth: 10% per landed attack — she AND every enemy within 10 tiles nap
  // 5s (stunned: no acts, no steps). Damage immunity rides _slothNapUntil
  // (checked in dealDamage), so the whole scrum dozes untouchable together.
  function slothNap(src, tgt) {
    try {
      if (!src || src.sin !== "sloth" || !(src.sinMistress || src.sinMistressJoin)) return false;
      if (!tgt || !(tgt.hp > 0) || src.hp <= 0) return false;
      if (Math.random() >= 0.10) return false;
      // Her enemies share the frame with Lust/Greed: boss hunts the player
      // party, a walking Mistress hunts mob foes — never her own party.
      const joined = !!(src.inParty || src.sinMistressJoin);
      const foes = joined ? mobFoesNear(src, 10) : foeNear(src, 10);
      const until = nowMs() + 5000;
      let n = 0;
      try {
        const sid = (src.id || "mistress_sloth");
        const nap = (e) => {
          try {
            if (!e || e.corpse || !(e.hp > 0)) return;
            if (e._slothNapUntil && nowMs() < e._slothNapUntil) return;
            if (window.Status) window.Status.apply(e, "stun", { duration: 5, srcName: src.name, srcId: sid });
            e._slothNapUntil = until;
            n++;
          } catch (e2) {}
        };
        nap(src); // herself first: she dozes with her foes, untouchable too
        for (const f of (foes || [])) if (f && f !== src) nap(f);
      } catch (e) {}
      if (!n) return false;
      try { window.Game.addDmgNum(src.x ?? src.gx, (src.y ?? src.gy) - 0.8, "💤 yawn!", "#7a8a99"); } catch (e) {}
      try { window.Game.addParticles(src.x ?? src.gx, src.y ?? src.gy, "#7a8a99", 10); } catch (e3) {}
      toast("💤 The Mistress of Sloth yawns — herself and " + (n - 1) + ((n - 1) === 1 ? " foe" : " foes") + " drift off, untouchable, for 5 seconds.", 4000);
      return true;
    } catch (e) { return false; }
  }
  function slothImmune(tgt) {
    try { return !!(tgt && tgt._slothNapUntil && nowMs() < tgt._slothNapUntil); } catch (e) { return false; }
  }
  // Wrath: 10% per landed attack — shared immolation: both she and her
  // victim take 20% of their own max HP (backlash rides the status path:
  // never misses, pierces DEF/SDEF, never retriggers sin-laws).
  function wrathShare(src, tgt) {
    try {
      if (!src || src.sin !== "wrath" || !(src.sinMistress || src.sinMistressJoin)) return false;
      if (!tgt || !(tgt.hp > 0) || !(src.hp > 0) || src.corpse || tgt.corpse) return false;
      if (Math.random() >= 0.10) return false;
      const selfHit = Math.max(1, Math.round((src.maxHp || 1) * 0.20));
      const foeHit = Math.max(1, Math.round((tgt.maxHp || 1) * 0.20));
      try { window.Game.addDmgNum(tgt.x ?? tgt.gx, (tgt.y ?? tgt.gy) - 0.8, "🔥 WRATH!", "#ff2200"); } catch (e) {}
      try { window.Game.addDmgNum(src.x ?? src.gx, (src.y ?? src.gy) - 0.8, "🔥 WRATH!", "#ff2200"); } catch (e) {}
      // Her own share is attributed to her victim, so a suicide still pays
      // its wage (XP/loot credit to the one who weathered her).
      try { window.Game.dealDamage(src, tgt, foeHit, { isStatus: true, pierce: true, el: "physical", color: "#ff2200" }); } catch (e) {}
      try { window.Game.dealDamage(tgt, src, selfHit, { isStatus: true, pierce: true, el: "physical", color: "#ff2200" }); } catch (e) {}
      toast("🔥 WRATH answers — both burn for 20% of their max HP!", 4000);
      return true;
    } catch (e) { return false; }
  }

  // ---------- old-save migration ----------
  // Pre-role saves carry a Mistress as civilized_succubus (sometimes with a
  // generic "Mistress of {Sin}" name and a villager body). Repair in place:
  // true role, individual name, warlord body, female demon flags.
  function joinSinOf(npc) {
    try {
      if (!npc) return null;
      if (npc.sinMistressJoin && bySin[npc.sinMistressJoin]) return npc.sinMistressJoin;
      const s = sinForRole(npc.role);
      if (s) return s;
      if (npc.sin && bySin[npc.sin] && (npc.mistressWarlord || npc.sinMistress)) return npc.sin;
    } catch (e) {}
    return null;
  }
  function fixupJoined(npc) {
    try {
      if (!npc || npc.kind === "player") return npc;
      const sin = joinSinOf(npc);
      if (!sin) return npc;
      const def = bySin[sin];
      npc.sinMistressJoin = sin; npc.sin = sin;
      npc.mistressWarlord = true;
      // the base was swapped underneath the race snapshots only when the
      // body is rebuilt (or the role changes heritage): resetting the
      // snapshots unconditionally would fold race layers in twice.
      let baseSwapped = false;
      if (npc.role !== roleForSin(sin)) npc.role = roleForSin(sin);
      npc.gender = "female"; npc.race = "succubus";
      try {
        const nm = String(npc.name || "").trim();
        const generic = !nm || nm === def.name || nm === "Mistress of Sin" ||
          /^mistress of /i.test(nm) || nm === ("Mistress " + sin.charAt(0).toUpperCase() + sin.slice(1));
        if (generic) {
          const seed = String(npc.id || (npc.name + sin));
          let nn = "";
          try { nn = mistressNameFor(seed, sin); } catch (e2) {}
          if (nn) npc.name = nn;
          try { npc._demonNamed = true; } catch (eF) {}
        } else if (!npc._demonNamed) {
          // one-time migration: recruited mistresses named by the old
          // pastoral weaver get a demon name once, then keep it.
          const seed = String(npc.id || (npc.name + sin));
          let nn = "";
          try { nn = mistressNameFor(seed, sin); } catch (e2) {}
          if (nn) npc.name = nn;
          try { npc._demonNamed = true; } catch (eF) {}
        }
      } catch (e) {}
      // warlord body: rebuild FROM the throne when the old flag is missing
      // (old saves leveled her as a villager). Keep her current level, union
      // boss abilities with anything she learned since.
      try {
        const hadWarlord = !!npc._mistressBodyFixed;
        if (!hadWarlord && window.Entities && window.Entities.makeMob) {
          const ref = window.Entities.makeMob(def.kind, npc.lv || MISTRESS_LV, 0, 0);
          if (ref) {
            npc.maxHp = ref.maxHp; npc.maxMp = ref.maxMp;
            npc.atk = ref.atk; npc.matk = ref.matk; npc.def = ref.def;
            try { npc.sdef = ref.sdef; } catch (e2) {}
            npc.spd = ref.spd;
            if (ref.maxStamina != null) { npc.maxStamina = ref.maxStamina; npc.stamina = ref.stamina; }
            npc.baseMaxHp = Math.max(1, Math.round(ref.maxHp)); npc.baseMaxMp = Math.max(0, Math.round(ref.maxMp));
            npc.baseAtk = Math.max(1, Math.round(ref.atk)); npc.baseMatk = Math.max(1, Math.round(ref.matk));
            npc.baseDef = Math.max(0, Math.round(ref.def)); npc.baseSdef = Math.max(0, Math.round(ref.sdef));
            npc.baseSpd = (typeof ref.spd === "number" ? ref.spd : 3);
            if (ref.maxStamina != null) npc.baseMaxStamina = Math.max(20, Math.round(ref.maxStamina));
            const have = new Set(npc.abilities || []);
            for (const a of (ref.abilities || [])) have.add(a);
            npc.abilities = [...have];
            npc.hp = Math.min(npc.maxHp, npc.hp > 0 ? npc.hp : npc.maxHp);
            npc.mp = Math.min(npc.maxMp, npc.mp > 0 ? npc.mp : npc.maxMp);
            baseSwapped = true;
          }
          npc._mistressBodyFixed = true;
        }
      } catch (e) {}
      // reset the applied-layer snapshots only when the base moved under
      // them; otherwise syncNpcRace alone idempotently folds any heritage
      // change exactly once.
      try {
        if (baseSwapped && window.Entities && window.Entities.invalidateNpcRace) window.Entities.invalidateNpcRace(npc);
      } catch (e) {}
      try { if (window.Entities && window.Entities.syncNpcRace) window.Entities.syncNpcRace(npc); } catch (e) {}
      try { if (window.Items && window.Items.recalcNpc) window.Items.recalcNpc(npc); } catch (e) {}
      try { if (window.World && window.World.saveNpc) window.World.saveNpc(npc); } catch (e) {}
    } catch (e) {}
    return npc;
  }

  return {
    SINS, castleSpots, castleTypeForRegion, isSinCastle, sinForCastle,
    sinForDungeon, defForDungeon, isSinFloor, ensure, ensureDungeon, onEnterFloor,
    openAudience, beginFight, onStruck, onKillTrio,
    mistressTick, auraShimmer, AURA_TINT, isCalm, isPride, prideBlocks,
    envyAmount, gluttonySwap, slothNap, slothImmune, wrathShare, lustBoundTarget, lustClaimActive,
    roleForSin, sinForRole, mistressNameFor, courtNameOf, joinSinOf, fixupJoined,
  };
})();
