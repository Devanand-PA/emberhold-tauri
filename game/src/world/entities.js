/* Entities: stats, leveling, abilities, perks. window.Entities */
window.Entities = (() => {
  const AB = () => window.CFG.ABILITIES;
  // Pure-stats base: level never feeds combat numbers. Level still exists as
  // a progression counter (XP curve, stat points, unlock gates), but HP/MP,
  // ATK, MATK, DEF, SDEF and SPD come only from attributes + equipment (+ role or
  // kind multipliers below). The lv/mult args stay so old callers keep working.
  function baseStats(lv, mult = 1) {
    return {
      lv: lv || 1, xp: 0,
      maxHp: 40, maxMp: 20,
      atk: 8, matk: 8, def: 3,
      sdef: 3,
      maxStamina: 100, stamina: 100,
      spd: 3.4,
    };
  }
  function defaultStats() { return { str: 5, end: 5, agi: 5, int: 5, cha: 5, luk: 5, for: 5 }; }
  function defaultHotbar(abilities) {
    const n = (window.CFG && window.CFG.HOTBAR_SIZE) || 10;
    const hb = new Array(n).fill(null);
    (abilities || []).slice(0, n).forEach((id, i) => { if (id) hb[i] = { kind: "ability", id }; });
    return hb;
  }
  // ---- races (Nov 2026) ----
  // Racial stat bonuses apply idempotently: p.race tracks which bonus is
  // baked into p.stats, so re-migrations and restyles never stack it.
  const STAT_KEYS = ["str", "end", "agi", "int", "cha", "luk", "for"];
  function raceBonus(race) {
    try {
      const b = (window.Appearance && window.Appearance.RACE_BONUS && window.Appearance.RACE_BONUS[race]) || {};
      const out = {};
      for (const k of STAT_KEYS) out[k] = toStatInt(b[k], 0);
      return out;
    } catch (e) { const o = {}; for (const k of STAT_KEYS) o[k] = 0; return o; }
  }
  function syncRace(p) {
    try {
      if (!p || typeof p !== "object") return p;
      if (!p.stats) p.stats = defaultStats();
      for (const k of STAT_KEYS) if (typeof p.stats[k] !== "number") p.stats[k] = 5;
      let want = "human";
      try {
        if (p.appearance && typeof p.appearance === "object" && window.Appearance) {
          p.appearance = window.Appearance.sanitize(p.appearance, "adventurer");
          if (p.appearance.race) want = p.appearance.race;
        }
      } catch (e) { }
      if (!want || typeof want !== "string") want = "human";
      const have = (typeof p.race === "string" && p.race) ? p.race : null;
      // Snapshot of the bonus values actually baked in, so later definition
      // changes (e.g. grenouille luk->int/agi) migrate instead of stacking.
      const snap = (p.raceBonus && typeof p.raceBonus === "object") ? p.raceBonus : null;
      if (have === want && p.raceBonusApplied) {
        const nb = raceBonus(want);
        // Legacy saves have no snapshot: the values match the current table,
        // so nothing to do — except grenouille, whose definition changed
        // twice (was {agi:4,int:3}, then {luk:4,int:3}; now {int:4,agi:3}).
        // Ancient saves still carry the original spread, so shift one point
        // from agility over to intellect. (Saves that already migrated to the
        // {luk:4,int:3} era carry a snapshot and take the generic diff path.)
        if (!snap && want === "grenouille") {
          p.stats.agi = Math.max(1, toStatInt(p.stats.agi, 5) - 1);
          p.stats.int = Math.max(1, toStatInt(p.stats.int, 5) + 1);
        } else if (!snap && want === "kinnatma") {
          // Kinnatma definition changed (was {luk:4,for:3}; now
          // {str:2,int:2,end:2,for:2,cha:-1}): migrate the baked spread.
          p.stats.luk = Math.max(1, toStatInt(p.stats.luk, 5) - 4);
          p.stats.for = Math.max(1, toStatInt(p.stats.for, 5) - 1);
          p.stats.str = Math.max(1, toStatInt(p.stats.str, 5) + 2);
          p.stats.int = Math.max(1, toStatInt(p.stats.int, 5) + 2);
          p.stats.end = Math.max(1, toStatInt(p.stats.end, 5) + 2);
          p.stats.cha = Math.max(1, toStatInt(p.stats.cha, 5) - 1);
        } else if (snap) {
          for (const k of STAT_KEYS) {
            const diff = toStatInt(nb[k], 0) - toStatInt(snap[k], 0);
            if (diff) p.stats[k] = Math.max(1, toStatInt(p.stats[k], 5) + diff);
          }
        }
        p.race = want; p.raceBonusApplied = true; p.raceBonus = nb;
        return p;
      }
      const nb = raceBonus(want), ob = snap || (have ? raceBonus(have) : null);
      for (const k of STAT_KEYS) {
        const cur = toStatInt(p.stats[k], 5);
        p.stats[k] = Math.max(1, cur + toStatInt(nb[k], 0) - (ob ? toStatInt(ob[k], 0) : 0));
      }
      p.race = want; p.raceBonusApplied = true; p.raceBonus = nb;
    } catch (e) { }
    return p;
  }
  // ---- NPC racial bonuses (Jan 2027) ----
  // Appearance races used to live on heroes only: NPCs rolled a look but
  // their stat blocks ignored it. syncNpcRace bakes the look's bonus into
  // the NPC's body idempotently, so party members, NPCs and slaves all carry
  // their race — and civilized demons / angels carry their role heritage on
  // top of it (see Races.HERITAGE_STATS). Two layers, two snapshots:
  //   p.race/raceBonus (via syncRace): the ATTRIBUTE body (5s + race points),
  //     driving Luck/Charm systems (crit/dodge chorus, usaghito voices).
 //   p.raceDelta: DERIVED deltas (atk/def/HP/...) in hero-formula parity
 //     (str +10 atk/pt, end +10 def +10 stamina +10 HP/pt, agi +0.05 spd/pt,
  //     int +10 matk/pt, for +10 MP/pt — SDEF falls back to DEF for NPCs),
  //     folded into the base* fields
 //     so gear recalc + level-ups preserve them, never stack them.
 //   p.heritage/heritageDelta: role body (% of base, scales with level) +
 //     the signature passive (lives in Races, read live from the role).
  const NPC_RACE_DERIVED = ["maxHp", "maxMp", "atk", "matk", "def", "spd", "maxStamina"];
  function npcRaceDeltaFromBonus(b) {
    const d = { maxHp: 0, maxMp: 0, atk: 0, matk: 0, def: 0, spd: 0, maxStamina: 0 };
    try {
      b = b || {};
      // NPC attribute layers ride the SAME tiered formula as heroes:
      // over = racial bonus points, tier = floor(over/10)+1, unbounded.
      // Small racial bonuses (<=10) sit in tier 1, so live bodies are unchanged;
      // billion-point bodies keep climbing tiers exactly like a hero's.
      d.atk = scaledFlat(toStatInt(b.str, 0), 10);
      d.def = scaledFlat(toStatInt(b.end, 0), 10);
      d.maxStamina = scaledFlat(toStatInt(b.end, 0), 10);
      d.maxHp = scaledFlat(toStatInt(b.end, 0), 10);
      d.spd = +((toStatInt(b.agi, 0) * 0.05).toFixed(3));
      d.matk = scaledFlat(toStatInt(b.int, 0), 10);
      d.maxMp = scaledFlat(toStatInt(b.for, 0), 10);
      // cha/luk grant no flat derived stats — they flow through the
      // stats-based voices (usaghito chorus, crit/dodge) instead.
    } catch (e) { }
    return d;
  }
  // Old-save migration: every persisted entity carries its own MATK/SDEF now
  // (matk = atk, sdef = def — exactly the old fallback values, so behavior is
  // bit-for-bit identical). Run once on load/contact; every later read uses
  // the stats directly with no cross-stat fallback.
  function backfillCombatStats(ent) {
    try {
      if (!ent || typeof ent !== "object") return ent;
      if (typeof ent.matk !== "number" || !(ent.matk >= 0)) ent.matk = (typeof ent.atk === "number" ? ent.atk : 8);
      if (typeof ent.sdef !== "number" || !(ent.sdef >= 0)) ent.sdef = (typeof ent.def === "number" ? ent.def : 0);
    } catch (e) {}
    return ent;
  }
  function npcHeritageDelta(npc) {
    const d = { maxHpPct: 0, maxMpPct: 0, atkPct: 0, matkPct: 0, defPct: 0, spd: 0, maxStaminaPct: 0 };
    try {
      const H = (window.Races && window.Races.HERITAGE_STATS) || {};
      let role = null;
      try { role = (npc && typeof npc.role === "string") ? npc.role : null; } catch (e) { }
      const t = (role && H[role]) || null;
      if (!t) return d;
      for (const k of ["maxHpPct", "maxMpPct", "atkPct", "matkPct", "defPct", "maxStaminaPct"]) {
        const v = +t[k];
        if (isFinite(v) && v !== 0) d[k] = v;
      }
      const sf = +t.spd;
      if (isFinite(sf) && sf !== 0) d.spd = sf;
    } catch (e) { }
    return d;
  }
  function npcDeltaSame(a, b) {
    try {
      for (const k of NPC_RACE_DERIVED) if (((a && a[k]) || 0) !== ((b && b[k]) || 0)) return false;
      return true;
    } catch (e) { return false; }
  }
  function syncNpcRace(npc) {
    // Returns true when it changed the body (callers save then).
    try {
      if (!npc || typeof npc !== "object" || npc.kind === "player" || npc.role === "mob") return false;
      // 1) attribute body: appearance race -> stats (idempotent via syncRace)
      // births pre-stamp npc.race from the look WITHOUT baking anything —
      // that stamp would make syncRace subtract the bonus as "already
      // applied", so clear unearned stamps (no snapshot) before it runs
      try {
        if (npc && (npc.raceBonus == null || typeof npc.raceBonus !== "object") && !npc.raceBonusApplied) {
          try { delete npc.race; } catch (e2) {}
        }
      } catch (e) { }
      try { syncRace(npc); } catch (e) { }
     // 2) derived deltas need a base to fold into (ensureNpcLoadout snapshots
     // it; replicas without one display host numbers and stay untouched)
     if (npc.baseMaxHp == null) return false;
      // old saves predate baseSdef: it mirrors baseDef (the old sdef=def
      // fallback, so identical behavior), then rides every def adjustment
      // below exactly like baseDef does.
      try { if (typeof npc.baseSdef !== "number") npc.baseSdef = (typeof npc.baseDef === "number" ? npc.baseDef : 0); } catch (e) {}
      let wantRace = "human";
      try {
        if (npc.appearance && typeof npc.appearance === "object" && window.Appearance) {
          npc.appearance = window.Appearance.sanitize(npc.appearance, npc.role || "villager");
          if (npc.appearance.race) wantRace = npc.appearance.race;
        } else if (typeof npc.race === "string" && npc.race) wantRace = npc.race;
      } catch (e) { }
      const nb = npcRaceDeltaFromBonus(raceBonus(wantRace));
      const prev = (npc.raceDelta && typeof npc.raceDelta === "object") ? npc.raceDelta : null;
      const hd = npcHeritageDelta(npc);
      const hprev = (npc.heritageDelta && typeof npc.heritageDelta === "object") ? npc.heritageDelta : null;
      const hrole = (window.Races && window.Races.heritageOf) ? window.Races.heritageOf(npc) : null;
      const raceChanged = !prev || !npcDeltaSame(prev, nb);
      const herChanged = (npc.heritage || null) !== (hrole || null) ||
        !hprev || hprev.maxHpPct !== hd.maxHpPct || hprev.maxMpPct !== hd.maxMpPct ||
        hprev.atkPct !== hd.atkPct || hprev.matkPct !== hd.matkPct ||
        hprev.defPct !== hd.defPct || hprev.maxStaminaPct !== hd.maxStaminaPct || (hprev.spd || 0) !== (hd.spd || 0);
      if (!raceChanged && !herChanged) return false;
      const sub = (base, delta) => Math.max(0, Math.round((+base || 0) - (+delta || 0)));
      // strip the old layers off the base, then fold the new ones in
      if (prev) {
        npc.baseMaxHp = sub(npc.baseMaxHp, prev.maxHp);
        npc.baseMaxMp = sub(npc.baseMaxMp, prev.maxMp);
        npc.baseAtk = sub(npc.baseAtk, prev.atk);
        npc.baseMatk = sub(npc.baseMatk, prev.matk);
        npc.baseDef = sub(npc.baseDef, prev.def);
        try { npc.baseSdef = sub(npc.baseSdef, prev.def); } catch (e) {}
        npc.baseSpd = Math.max(1.5, (+npc.baseSpd || 3) - (+prev.spd || 0));
        npc.baseMaxStamina = sub((npc.baseMaxStamina != null ? npc.baseMaxStamina : 100), prev.maxStamina);
      }
      if (hprev) {
        const unpct = (base, frac) => Math.max(0, Math.round((+base || 0) / (1 + (+frac || 0))));
        npc.baseMaxHp = unpct(npc.baseMaxHp, hprev.maxHpPct);
        npc.baseMaxMp = unpct(npc.baseMaxMp, hprev.maxMpPct);
        npc.baseAtk = unpct(npc.baseAtk, hprev.atkPct);
        npc.baseMatk = unpct(npc.baseMatk, hprev.matkPct);
        npc.baseDef = unpct(npc.baseDef, hprev.defPct);
        try { npc.baseSdef = unpct(npc.baseSdef, hprev.defPct); } catch (e) {}
        npc.baseMaxStamina = unpct((npc.baseMaxStamina != null ? npc.baseMaxStamina : 100), hprev.maxStaminaPct);
        npc.baseSpd = Math.max(1.5, (+npc.baseSpd || 3) - (+hprev.spd || 0));
      }
      const add = (base, delta) => Math.max(0, Math.round((+base || 0) + (+delta || 0)));
      npc.baseMaxHp = add(npc.baseMaxHp, nb.maxHp);
      npc.baseMaxMp = add(npc.baseMaxMp, nb.maxMp);
      npc.baseAtk = add(npc.baseAtk, nb.atk);
      npc.baseMatk = add(npc.baseMatk, nb.matk);
      npc.baseDef = add(npc.baseDef, nb.def);
      try { npc.baseSdef = add(npc.baseSdef, nb.def); } catch (e) {}
      npc.baseSpd = Math.max(1.5, (+npc.baseSpd || 3) + (+nb.spd || 0));
      if (npc.baseMaxStamina != null) npc.baseMaxStamina = add(npc.baseMaxStamina, nb.maxStamina);
      const addpct = (base, frac) => Math.max(0, Math.round((+base || 0) * (1 + (+frac || 0))));
      npc.baseMaxHp = addpct(npc.baseMaxHp, hd.maxHpPct);
      npc.baseMaxMp = addpct(npc.baseMaxMp, hd.maxMpPct);
      npc.baseAtk = addpct(npc.baseAtk, hd.atkPct);
      npc.baseMatk = addpct(npc.baseMatk, hd.matkPct);
      npc.baseDef = addpct(npc.baseDef, hd.defPct);
      try { npc.baseSdef = addpct(npc.baseSdef, hd.defPct); } catch (e) {}
      if (npc.baseMaxStamina != null) npc.baseMaxStamina = addpct(npc.baseMaxStamina, hd.maxStaminaPct);
      npc.baseSpd = Math.max(1.5, (+npc.baseSpd || 3) + (+hd.spd || 0));
      npc.raceDelta = nb;
      npc.heritageDelta = hd;
      npc.heritage = hrole || null;
      // keep HP/MP/stamina ratios, never resurrect the dead
      try {
        if (window.Items && window.Items.recalcNpc) window.Items.recalcNpc(npc);
        else {
          npc.maxHp = Math.max(1, Math.round(npc.baseMaxHp));
          npc.maxMp = Math.max(0, Math.round(npc.baseMaxMp));
          npc.atk = Math.max(1, Math.round(npc.baseAtk));
          npc.matk = Math.max(1, Math.round(npc.baseMatk));
          npc.def = Math.max(0, Math.round(npc.baseDef));
          try { if (typeof npc.baseSdef === "number") npc.sdef = Math.max(0, Math.round(npc.baseSdef)); } catch (e) {}
          npc.spd = Math.max(1.5, +npc.baseSpd || 3);
          if (typeof npc.hp === "number") npc.hp = Math.min(npc.maxHp, Math.max(0, npc.hp));
          if (typeof npc.mp === "number") npc.mp = Math.min(npc.maxMp, Math.max(0, npc.mp));
        }
      } catch (e) { }
      return true;
    } catch (e) { return false; }
  }
  // Whoever rebuilds an NPC's base* from a race-free stat block must drop
  // the applied-layer snapshots first (see Items.npcLevelUp) — otherwise
  // syncNpcRace trusts them and the race silently washes out.
  function invalidateNpcRace(npc) {
    try {
      if (!npc || typeof npc !== "object") return npc;
      try { delete npc.raceDelta; } catch (e) { }
      try { delete npc.heritageDelta; } catch (e) { }
    } catch (e) { }
    return npc;
  }
  // Make sure a player object has every progression field (also migrates old saves).
  function ensureProgression(p) {
    if (p && p._coliseum) return p; // coliseum: pinned builds are immutable
    // Circle-enchanted gear (ids like base__bite_m) lives in ITEMS only at
    // runtime — reloads evaporate the defs, leaving ghost stacks the browser
    // hides and the attack sync unwields. Rebuild them from the id BEFORE
    // anything below reads equipment/hotbar (the sync runs in this same pass).
    try { if (window.Shops && window.Shops.restoreCircleProducts) window.Shops.restoreCircleProducts(p); } catch (e) { }
    // heroes predate sexes: existing worlds default male, new heroes pick
    try {
      if (!normalizeGender(p.gender)) p.gender = "male";
    } catch (e) { try { p.gender = "male"; } catch (e2) {} }
    // appearance: old saves predate it — roll once, then it persists.
    try {
      if (window.Appearance) {
        p.appearance = (!p.appearance || typeof p.appearance !== "object")
          ? window.Appearance.defaultAppearance()
          : window.Appearance.sanitize(p.appearance, "adventurer");
      }
    } catch (e) { }
    if (!p.stats) p.stats = defaultStats();    else for (const k of ["str", "end", "agi", "int", "cha", "luk", "for"]) if (typeof p.stats[k] !== "number") p.stats[k] = 5;
    if (!Array.isArray(p.seenPlaces)) p.seenPlaces = [];
    if (typeof p.statPoints !== "number") p.statPoints = 0;
    if (typeof p.skillPoints !== "number") p.skillPoints = 0;
    if (!p.spellPerks) p.spellPerks = {};
    if (!p.weaponPerks || typeof p.weaponPerks !== "object") p.weaponPerks = {};
    // ---- per-tree skill points (earned by USE, never by level-up) ----
    // p.treePts: spendable points per tree id (sword, fireball, backstab,
    // parry, shield...). p.treeProg: progress counters toward the next
    // point in each tree. p.skillPoints is the retired generic pool: old
    // saves keep their unspent points as a legacy balance spendable in any
    // tree, but nothing grants new ones.
    if (!p.treePts || typeof p.treePts !== "object") p.treePts = {};
    else for (const k of Object.keys(p.treePts)) { const v = p.treePts[k] | 0; if (!(v > 0)) delete p.treePts[k]; else p.treePts[k] = v; }
    if (!p.treeProg || typeof p.treeProg !== "object") p.treeProg = {};
    else for (const k of Object.keys(p.treeProg)) { const v = p.treeProg[k] | 0; if (!(v > 0)) delete p.treeProg[k]; else p.treeProg[k] = v; }
    // ---- gear upgrades (per COPY, v235: each stack carries its own up/nick) ----
    // p.equipmentUp/Nick[slot] say which copy is worn. Old saves kept levels
    // per type in p.gearUp[itemId] — the first load stamps them onto every
    // copy of that gear (nothing earned is lost), then drops the old map.
    if (!p.gearUp || typeof p.gearUp !== "object") p.gearUp = {};
    else {
      try {
        const old = p.gearUp;
        for (const k of Object.keys(old)) {
          let v = old[k] | 0;
          if (!(v > 0) || v > 5) { delete old[k]; continue; }
          old[k] = v;
          try {
            for (const s of (p.inventory || [])) {
              if (s && s.id === k && ((s.up | 0) || 0) < v) s.up = v;
            }
          } catch (e) { }
          try {
            for (const slot of ["weapon", "armor", "trinket", "shield", "focus"]) {
              if (p.equipment && p.equipment[slot] === k) {
                p.equipmentUp = (p.equipmentUp && typeof p.equipmentUp === "object") ? p.equipmentUp : {};
                if (((p.equipmentUp[slot] | 0) || 0) < v) p.equipmentUp[slot] = v;
              }
            }
          } catch (e) { }
        }
        // migrated onto the copies — the type map retires
        try { delete p.gearUp; } catch (e) { p.gearUp = {}; }
        p.gearUp = {};
      } catch (e) { }
    }
    // sanitize per-copy identity: stack up 0-5, sin 0-5, nick a short string,
    // worn pointers for slots that exist. Junk is trimmed, gear is never dropped.
    try {
      const clampSinE = (u) => { u = (u | 0) || 0; return u < 0 ? 0 : u > 5 ? 5 : u; };
      for (const s of (p.inventory || [])) {
        if (!s || typeof s !== "object") continue;
        const u = (s.up | 0) || 0;
        if (u !== 0) s.up = u < 0 ? 0 : u > 5 ? 5 : u; else try { delete s.up; } catch (e2) { }
        const sn = (s.sin | 0) || 0;
        if (sn !== 0) s.sin = clampSinE(sn); else try { delete s.sin; } catch (e2) { }
        let nk = "";
        try { nk = String(s.nick == null ? "" : s.nick).trim().replace(/\s+/g, " ").slice(0, 24); } catch (e2) { nk = ""; }
        if (nk) s.nick = nk; else try { delete s.nick; } catch (e2) { }
      }
      if (!p.equipmentUp || typeof p.equipmentUp !== "object") p.equipmentUp = {};
      if (!p.equipmentNick || typeof p.equipmentNick !== "object") p.equipmentNick = {};
      if (!p.equipmentSin || typeof p.equipmentSin !== "object") p.equipmentSin = {};
      for (const slot of ["weapon", "armor", "trinket", "shield", "focus"]) {
        const u = (p.equipmentUp[slot] | 0) || 0;
        p.equipmentUp[slot] = u < 0 ? 0 : u > 5 ? 5 : u;
        const sn2 = (p.equipmentSin[slot] | 0) || 0;
        p.equipmentSin[slot] = sn2 < 0 ? 0 : sn2 > 5 ? 5 : sn2;
        let nk = "";
        try { nk = String(p.equipmentNick[slot] == null ? "" : p.equipmentNick[slot]).trim().replace(/\s+/g, " ").slice(0, 24); } catch (e2) { nk = ""; }
        p.equipmentNick[slot] = nk;
      }
    } catch (e) { }
    // ---- trimmed spell trees refund: ranks bought in removed (useless)
    // nodes come back as spendable points — tree pool up to the new cap,
    // overflow to the generic pool (spendable in any tree). Runs before the
    // cap trim below so refunds are never eaten by it. Idempotent: removed
    // ranks are gone after the first pass, so the toast fires once.
    try {
      const DROP = (window.CFG && window.CFG.SPELL_TREE_DROP) || {};
      if (p && p.kind === "player" && Object.keys(DROP).length) {
        let refundN = 0;
        const refundT = [];
        for (const tid of Object.keys(DROP)) {
          const store = p.spellPerks && p.spellPerks[tid];
          if (!store) continue;
          let got = 0;
          for (const nid of DROP[tid]) {
            const r = (store[nid] | 0) || 0;
            if (r > 0) { got += r; try { delete store[nid]; } catch (e) { } }
          }
          if (got > 0) {
            p.treePts = p.treePts || {};
            p.treePts[tid] = ((p.treePts[tid] | 0) || 0) + got;
            let max = 0, bought = 0;
            try { max = treeRanksMax(tid) || 0; bought = treeRanksBought(p, tid) || 0; } catch (e) { }
            const allow = Math.max(0, max - bought);
            const cur = (p.treePts[tid] | 0) || 0;
            if (cur > allow) {
              const over = cur - allow;
              if (allow > 0) p.treePts[tid] = allow; else try { delete p.treePts[tid]; } catch (e) { }
              p.skillPoints = ((p.skillPoints | 0) || 0) + over;
            }
            refundN += got; refundT.push(tid);
          }
        }
        if (refundN > 0) {
          try { if (window.UI && window.UI.toast) window.UI.toast(`💫 Refunded ${refundN} useless rank${refundN === 1 ? "" : "s"} (${refundT.join(", ")}) — spend them in Character (C).`, 5000); } catch (e) { }
        }
      }
    } catch (e) { }
    // ---- guard-shell refit (robe <-> habitus swap): ranks follow their craft ----
    // Evocation moved to robes (offensive, earns by dealing spell damage) and
    // Wardweave to habitus (defensive, earns by taking hits). Old ranks ride
    // along to the same node ids in the other tree (maxes are identical, so
    // nothing overflows); shared nodes (ambush_ward, mirror_temper) stay put.
    // Idempotent: source ids are gone after the first pass, toast fires once.
    try {
      if (p && p.kind === "player" && p.weaponPerks && (p.weaponPerks.robe || p.weaponPerks.habitus)) {
        const R2H = ["wardweave", "spellward", "deep_font", "mindveil", "archward"];
        const H2R = ["prayer_weave", "empowered", "litany", "clarity", "seraph_voice"];
        const nodeMax = (tid, nid) => {
          try {
            const def = skillTreeDef(tid);
            const n = def && def.nodes.filter(x => x.id === nid)[0];
            return (n && n.max) | 0 || 99;
          } catch (e) { return 99; }
        };
        let moved = 0;
        const mv = (from, to, ids) => {
          const a = p.weaponPerks[from], b = p.weaponPerks[to];
          if (!a || !b) return;
          for (const id of ids) {
            const r = (a[id] | 0) || 0;
            if (r > 0) {
              try { delete a[id]; } catch (e) { }
              b[id] = Math.min(((b[id] | 0) || 0) + r, nodeMax(to, id));
              moved += r;
            }
          }
        };
        p.weaponPerks.robe = p.weaponPerks.robe || {};
        p.weaponPerks.habitus = p.weaponPerks.habitus || {};
        mv("robe", "habitus", R2H);
        mv("habitus", "robe", H2R);
        if (moved > 0) {
          try { if (window.UI && window.UI.toast) window.UI.toast(`🔄 Shell refit: Evocation now burns in robes, Wardweave endures in habitus — ${moved} rank${moved === 1 ? "" : "s"} followed their craft.`, 5000); } catch (e) { }
        }
      }
    } catch (e) { }
    // ---- per-tree caps: a tree can never hold more points (unspent +
    // ranks bought) than it takes to max it out. Trim surplus unspent
    // points and drop progress on capped trees (incl. unknown tree ids,
    // whose points could never be spent anywhere).
    try {
      const seen = {};
      for (const k of Object.keys(p.treePts || {})) seen[k] = 1;
      for (const k of Object.keys(p.treeProg || {})) seen[k] = 1;
      for (const k of Object.keys(seen)) {
        const def = skillTreeDef(k);
        if (!def) { try { delete p.treePts[k]; } catch (e) { } try { delete p.treeProg[k]; } catch (e2) { } continue; }
        const max = treeRanksMax(k);
        if (!(max > 0)) { try { delete p.treePts[k]; } catch (e) { } try { delete p.treeProg[k]; } catch (e2) { } continue; }
        const bought = treeRanksBought(p, k);
        const allow = Math.max(0, max - bought);
        const cur = ((p.treePts && p.treePts[k]) | 0) || 0;
        if (cur > allow) { if (allow > 0) p.treePts[k] = allow; else try { delete p.treePts[k]; } catch (e) { } }
        const held = Math.min(cur, allow);
        if (bought + held >= max) { try { delete p.treeProg[k]; } catch (e) { } }
      }
    } catch (e) { }
    if (!Array.isArray(p.abilities)) p.abilities = ["fireball"];
    if (!p.unlocked) p.unlocked = [...p.abilities];
    // ---- weapon techniques (learnt by deeds, not tomes) ----
    // p.techniques: known technique ids (actives also live in p.abilities so the
    // hotbar casts them). p.techXp: lifetime damage by element/family + kills
    // (+ uses: successful casts of named abilities, for deeds like Eject).
    // p.techFocus: volatile spell-channel state. Fresh loads clear it in
    // loadSlot (perf timestamps reset); here only malformed shapes are dropped
    // so a live channel survives hotbar/HUD refreshes mid-cast.
    if (!Array.isArray(p.techniques)) p.techniques = [];
    if (!p.techXp || typeof p.techXp !== "object") p.techXp = { el: {}, fam: {}, kills: 0, undeadKills: 0, uses: {} };
    if (!p.techXp.el || typeof p.techXp.el !== "object") p.techXp.el = {};
    if (!p.techXp.fam || typeof p.techXp.fam !== "object") p.techXp.fam = {};
    if (typeof p.techXp.kills !== "number") p.techXp.kills = 0;
    if (typeof p.techXp.undeadKills !== "number") p.techXp.undeadKills = 0;
    if (!p.techXp.uses || typeof p.techXp.uses !== "object") p.techXp.uses = {};
    // ---- lifetime taming history (never shrinks) ----
    // p.lifetimeTames counts every beast ever tamed OR bought at a stable;
    // selling or releasing never reduces it. Skill points (Beastmastery) and
    // the Locust Swarm deed read this history, not the current roster.
    // Backfill: old saves take the best evidence available (deed counter,
    // then roster size — released ones can't be reconstructed).
    try {
      const usesTame = ((p.techXp.uses.tame | 0)) || 0;
      let roster = 0;
      try { roster = (p.tames || []).length; } catch (e2) { }
      if (typeof p.lifetimeTames !== "number" || !(p.lifetimeTames >= 0)) {
        p.lifetimeTames = Math.max(usesTame, roster);
      } else {
        p.lifetimeTames = Math.max(p.lifetimeTames, usesTame, roster);
      }
      const insects = ((window.CFG && window.CFG.TAMING && window.CFG.TAMING.INSECT_KINDS) || []);
      let iRoster = 0;
      try { for (const t of (p.tames || [])) if (t && insects.indexOf(t.kind) >= 0) iRoster++; } catch (e2) { }
      const usesBug = ((p.techXp.uses.insect_tame | 0)) || 0;
      if (typeof p.lifetimeInsectTames !== "number" || !(p.lifetimeInsectTames >= 0)) {
        p.lifetimeInsectTames = Math.max(usesBug, iRoster);
      } else {
        p.lifetimeInsectTames = Math.max(p.lifetimeInsectTames, usesBug, iRoster);
      }
    } catch (e) { }
    // genders: saves before sexes roll stable male/female for old tames
    try { for (const t of (p.tames || [])) if (t && !normalizeGender(t.gender)) t.gender = rollGender(t.kind, t.id || (t.kind + ":" + (t.name || ""))); } catch (e) { }
    if (p.techFocus && (typeof p.techFocus !== "object" || typeof p.techFocus.releaseAt !== "number")) p.techFocus = null;
    // ---- bestiary archive (monster compendium, browsed at Hatchery buildings) ----
    // p.bestiary.seen: kinds ever encountered (sighting pass, tames, kills).
    // p.bestiary.slain: kinds -> lifetime kill count (player-faction kills).
    // Old saves start blank and fill in as the hero meets beasts.
    if (!p.bestiary || typeof p.bestiary !== "object" || Array.isArray(p.bestiary)) p.bestiary = { seen: {}, slain: {} };
    else {
      if (!p.bestiary.seen || typeof p.bestiary.seen !== "object" || Array.isArray(p.bestiary.seen)) p.bestiary.seen = {};
      if (!p.bestiary.slain || typeof p.bestiary.slain !== "object" || Array.isArray(p.bestiary.slain)) p.bestiary.slain = {};
      for (const k of Object.keys(p.bestiary.seen)) { if (!k || typeof p.bestiary.seen[k] !== "number" || !(p.bestiary.seen[k] > 0)) { if (!k) delete p.bestiary.seen[k]; else p.bestiary.seen[k] = 1; } }
      for (const k of Object.keys(p.bestiary.slain)) { const v = p.bestiary.slain[k] | 0; if (!k || !(v > 0)) delete p.bestiary.slain[k]; else p.bestiary.slain[k] = v; }
    }
    if (!p.status || typeof p.status !== "object") p.status = {};
    if (!p.tag || typeof p.tag !== "string") {
      try {
        p.tag = "#" + Math.random().toString(16).slice(2, 8).toUpperCase().padEnd(6, "0").slice(0, 6);
      } catch (e) { p.tag = "#EMBER1"; }
    }
   if (typeof p.bossKills !== "number") p.bossKills = 0;
   if (typeof p.chestsOpened !== "number") p.chestsOpened = 0;
   if (typeof p.dungeonsEntered !== "number") p.dungeonsEntered = 0;
   if (typeof p.dungeonLevel !== "number") p.dungeonLevel = 1;
   if (typeof p.deepestDepth !== "number") p.deepestDepth = 0;
   if (typeof p.playTime !== "number") p.playTime = 0;
    // v16 hell progression: distinct delve fragments, sphere key, entry flags.
    if (!p.hellFragments || typeof p.hellFragments !== "object" || Array.isArray(p.hellFragments)) p.hellFragments = {};
    else for (const k of Object.keys(p.hellFragments)) if (!k || typeof k !== "string") delete p.hellFragments[k];
    // sin progression: distinct hell-delve fragments (hell delves pay sin,
    // surface delves pay hell). Mirrors the hell ledger shape exactly.
    if (!p.sinFragments || typeof p.sinFragments !== "object" || Array.isArray(p.sinFragments)) p.sinFragments = {};
    else for (const k of Object.keys(p.sinFragments)) if (!k || typeof k !== "string") delete p.sinFragments[k];
    if (typeof p.hellUnlocked !== "boolean") p.hellUnlocked = !!p.hellUnlocked;
    if (typeof p.hellTowersUnlocked !== "boolean") p.hellTowersUnlocked = !!p.hellTowersUnlocked;
    if (typeof p.hellEntered !== "boolean") p.hellEntered = !!p.hellEntered;
    if (p.hellSpawn && (typeof p.hellSpawn.x !== "number" || typeof p.hellSpawn.y !== "number")) p.hellSpawn = null;
   if (!p.dungeonFloors || typeof p.dungeonFloors !== "object" || Array.isArray(p.dungeonFloors)) p.dungeonFloors = {};
   else {
      // sanitize hand edits / stale shapes: baseId -> max level (number >= 1)
      for (const k of Object.keys(p.dungeonFloors)) {
        const v = p.dungeonFloors[k] | 0;
        if (!(v >= 1)) delete p.dungeonFloors[k];
        else p.dungeonFloors[k] = v;
      }
    }
    // Eject: the emergency escape every hero knows (no tome, no MP, 50s).
    // New heroes start with it beside Fireball; old saves learn it here.
    if (p.kind === "player") {
      if (Array.isArray(p.abilities) && !p.abilities.includes("eject") && AB()["eject"]) p.abilities.push("eject");
      if (Array.isArray(p.unlocked) && !p.unlocked.includes("eject") && AB()["eject"]) p.unlocked.push("eject");
    }
    if (!Array.isArray(p.hotbar)) {
      // Fresh bar (very old / corrupt save): build the new-game loadout
      // (slot 1 sword, slot 2 fireball, slot 3 eject), not a packed
      // ability list. Non-player entities keep the generic packing.
      if (p && p.kind === "player") {
        const n0 = (window.CFG && window.CFG.HOTBAR_SIZE) || 10;
        p.hotbar = new Array(n0).fill(null);
        try { if (window.Items && window.Items.addItem && window.Items.countItem && window.Items.countItem(p, "rusted_sword") < 1) window.Items.addItem(p, "rusted_sword", 1); } catch (e) { }
        if (!p.equipment || typeof p.equipment !== "object") p.equipment = { weapon: null, armor: null, trinket: null, shield: null, focus: null };
        else for (const s of ["weapon", "armor", "trinket", "shield", "focus"]) if (!(s in p.equipment)) p.equipment[s] = null;
        if (!p.equipment.weapon) p.equipment.weapon = "rusted_sword";
        p.hotbar[0] = { kind: "item", id: "rusted_sword" };
        if (Array.isArray(p.abilities) && p.abilities.includes("fireball") && AB()["fireball"]) p.hotbar[1] = { kind: "ability", id: "fireball" };
        if (Array.isArray(p.abilities) && p.abilities.includes("eject") && AB()["eject"] && p.hotbar.length > 2) p.hotbar[2] = { kind: "ability", id: "eject" };
      } else p.hotbar = defaultHotbar(p.abilities);
    }
    else {
      const n = (window.CFG && window.CFG.HOTBAR_SIZE) || 10;
      // normalize entries + length (Space is the 10th slot now, not retired).
      try {
        if (p.hotbar.length > n) {
          const extra = p.hotbar.slice(n);
          p.hotbar.length = n;
          for (const s of extra) {
            if (s && s.kind === "item" && s.id && window.Items && window.Items.addItem) {
              try { window.Items.addItem(p, s.id, 1); } catch (e2) { }
            }
          }
        } else p.hotbar.length = n;
      } catch (e) { try { p.hotbar.length = n; } catch (e2) { } }
      for (let i = 0; i < n; i++) {
        const s = p.hotbar[i];
        if (s && ((s.kind === "ability" && AB()[s.id]) || (s.kind === "item" && s.id))) continue;
        p.hotbar[i] = null;
      }
      // Attack-slot authority heals old saves: equipment.weapon follows the
      // player's default weapon slot (slot 1 until they pick another).
      try {
        if (p && p.kind === "player") {
          let d = (p.defaultWeaponSlot == null) ? 0 : (Number(p.defaultWeaponSlot) === -1 ? -1 : (p.defaultWeaponSlot | 0));
          if (d !== -1 && (!(d >= 0) || d >= p.hotbar.length)) d = 0;
          p.defaultWeaponSlot = d;
          // Off-hand authority heals the same way (slot 4 until picked).
          // -1 ("No slot") is a deliberate bare-fists parry — preserve it.
          let o = (p.offhandSlot == null) ? 3 : (Number(p.offhandSlot) === -1 ? -1 : (p.offhandSlot | 0));
          if (o !== -1 && (!(o >= 0) || o >= p.hotbar.length)) o = 3;
          p.offhandSlot = o;
        }
      } catch (e) { }
      try { if (p && p.kind === "player" && window.Items && window.Items.syncPlayerAttackWeapon) window.Items.syncPlayerAttackWeapon(p); } catch (e) {}
      // Default Eject bind (slot 3): old saves already know Eject from the
      // backfill above — park it in slot 3 when that slot is free and Eject
      // isn't already bound elsewhere, but never when slot 3 IS the player's
      // Attack or Off-hand slot (both may be deliberately empty). Never
      // overwrites a custom bind.
      try {
        if (p && p.kind === "player" && p.hotbar.length > 2 && AB()["eject"] && !p.hotbar[2] && (p.defaultWeaponSlot | 0) !== 2 && (p.offhandSlot == null || (p.offhandSlot | 0) !== 2)) {
          const bound = p.hotbar.some(s => s && s.kind === "ability" && s.id === "eject");
          if (!bound) p.hotbar[2] = { kind: "ability", id: "eject" };
        }
      } catch (e) {}
    }
    if (!p.equipment) p.equipment = { weapon: null, armor: null, trinket: null, shield: null, focus: null };
    else for (const s of ["weapon", "armor", "trinket", "shield", "focus"]) if (!(s in p.equipment)) p.equipment[s] = null;
    if (!Array.isArray(p.inventory)) p.inventory = [];
    // Slash + Quick Shot are fully retired — melee is a real weapon swing and
    // archers loose real arrows now. Strip both, clear their binds, and turn
    // leftover Quick Shot tomes into iron arrows.
    for (const dead of ["slash", "quickshot"]) {
      if (Array.isArray(p.abilities)) p.abilities = p.abilities.filter(a => a !== dead);
      if (Array.isArray(p.unlocked)) p.unlocked = p.unlocked.filter(a => a !== dead);
      if (p.spellPerks && p.spellPerks[dead]) delete p.spellPerks[dead];
      if (p.cooldowns && p.cooldowns[dead]) delete p.cooldowns[dead];
    }
    if (Array.isArray(p.hotbar)) {
      for (let i = 0; i < p.hotbar.length; i++) {
        const s = p.hotbar[i];
        if (s && s.kind === "ability" && s.id === "slash") {
          if (i === 0) {
            try { window.Items.addItem(p, "rusted_sword", 1); } catch (e) { }
            if (!p.equipment.weapon) p.equipment.weapon = "rusted_sword";
            p.hotbar[i] = { kind: "item", id: "rusted_sword" };
          } else p.hotbar[i] = null;
        } else if (s && s.kind === "ability" && s.id === "quickshot") p.hotbar[i] = null;
      }
    }
    try {
      const tq = window.Items && window.Items.countItem ? window.Items.countItem(p, "tome_quickshot") : 0;
      if (tq > 0) {
        window.Items.removeItem(p, "tome_quickshot", tq);
        window.Items.addItem(p, "arrow_iron", tq * 3);
      }
    } catch (e) { }
    // Frostbolt retired (replaced by Frostbite): migrate old saves forward.
    try {
      const swapAb = (from, to) => {
        if (Array.isArray(p.abilities) && p.abilities.includes(from)) {
          p.abilities = p.abilities.filter(a => a !== from);
          if (!p.abilities.includes(to)) p.abilities.push(to);
        }
        if (Array.isArray(p.unlocked) && p.unlocked.includes(from)) {
          p.unlocked = p.unlocked.filter(a => a !== from);
          if (!p.unlocked.includes(to)) p.unlocked.push(to);
        }
        if (p.spellPerks && p.spellPerks[from]) {
          try {
            const q = p.spellPerks[from] || {};
            const t = p.spellPerks[to] || {};
            p.spellPerks[to] = {
              potency: Math.max(t.potency | 0, q.potency | 0),
              efficiency: Math.max(t.efficiency | 0, q.efficiency | 0),
              mastery: Math.max(t.mastery | 0, q.mastery | 0),
              surge: Math.max(t.surge | 0, q.surge | 0),
            };
          } catch (e2) { }
          delete p.spellPerks[from];
        }
        if (p.cooldowns && p.cooldowns[from] != null) delete p.cooldowns[from];
      };
      swapAb("frostbolt", "frostbite");
      if (Array.isArray(p.hotbar)) {
        for (let i = 0; i < p.hotbar.length; i++) {
          const s = p.hotbar[i];
          if (s && s.kind === "ability" && s.id === "frostbolt") p.hotbar[i] = { kind: "ability", id: "frostbite" };
        }
      }
      try {
        const nt = window.Items && window.Items.countItem ? window.Items.countItem(p, "tome_frostbolt") : 0;
        if (nt > 0) { window.Items.removeItem(p, "tome_frostbolt", nt); window.Items.addItem(p, "tome_frostbite", nt); }
      } catch (e2) { }
    } catch (e) { }
    // ---- tames / mounts / stable (Nov 2026) ----
    // player.tames: every tamed beast lives here forever (persisted in psave).
    // {id,kind,name,lv,xp,hp,maxHp,mp,maxMp,atk,def,spd,x,y,inParty,stabled,riding}
    // player.activeMountId: your designated beast (ridden when p.mounted, else
    // standing by loose). p.mounted: actually riding right now.
    if (!Array.isArray(p.tames)) p.tames = [];
    if (p.activeMountId === undefined) p.activeMountId = null;
    if (typeof p.mounted !== "boolean") p.mounted = !!p.activeMountId;
    // backfill + clamp old/broken tame rows (old saves, hand edits)
    try {
      for (const t of p.tames) {
        if (!t || typeof t !== "object") continue;
        if (typeof t.lv !== "number" || !(t.lv >= 1)) t.lv = 1;
        if (typeof t.xp !== "number") t.xp = 0;
        if (typeof t.maxHp !== "number" || !(t.maxHp > 0)) t.maxHp = 40;
        if (typeof t.hp !== "number") t.hp = t.maxHp;
        t.hp = Math.max(0, Math.min(t.maxHp, t.hp));
        if (typeof t.maxMp !== "number") t.maxMp = 0;
        if (typeof t.mp !== "number") t.mp = t.maxMp;
        if (typeof t.atk !== "number") t.atk = 8;
        if (typeof t.def !== "number") t.def = 2;
        // old saves predate MATK/SDEF: backfill once (matk=atk, sdef=def —
        // the old fallback values, so identical behavior), then direct.
        try { backfillCombatStats(t); } catch (e) {}
        if (typeof t.spd !== "number") t.spd = 3;
        try { if (t && t.kind && !t.isTame && window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[t.kind]) t.isTame = true; } catch (ee) {}
        if (typeof t.stabled !== "boolean") t.stabled = !!t.stabled;
        if (typeof t.inParty !== "boolean") t.inParty = !t.stabled;
        // heal positionless tames (e.g. black-market buys saved before the
        // purchase stamped a spawn point): snap them to the hero so they
        // render/follow instead of sitting at NaN
        if (!Number.isFinite(t.x) || !Number.isFinite(t.y)) { try { t.x = p.x; t.y = p.y; } catch (ee) { try { t.x = 0; t.y = 0; } catch (e3) {} } }
        if (!t.id) t.id = "t_" + Math.random().toString(36).slice(2, 9);
        if (!t.kind) t.kind = "wolf";
        // black-market fix: pre-fix stock minted invalid kinds (dire_wolf,
        // jackal, fox, cobra, python, giant_rat, raptor, warg, serpent) with
        // the slime template's name/stats, so they render as humanoid NPCs.
        // Repair them to the blob their name promises.
        try {
          if (t.kind && window.CFG && window.CFG.MOB_TEMPLATES && !window.CFG.MOB_TEMPLATES[t.kind]) {
            t.kind = "slime";
            try { t.tint = (window.CFG.MOB_TEMPLATES.slime || {}).tint || "#5dd66b"; } catch (eTint) {}
            if (!t.name || /dire.?wolf|jackal|^fox$|cobra|python|giant.?rat|^raptor$|^warg$|^serpent$/i.test(String(t.name))) {
              try { t.name = (window.CFG.MOB_TEMPLATES.slime || {}).name || "Slime"; } catch (eN) { t.name = "Slime"; }
            }
          }
        } catch (eKind) {}
        if (!t.name) { try { const tpl = (window.CFG.MOB_TEMPLATES || {})[t.kind]; t.name = (tpl && tpl.name) || t.kind; } catch (e2) { t.name = t.kind; } }
        if (typeof t.breeding !== "boolean") t.breeding = !!t.breeding;
        if (t.breeding) { t.stabled = false; t.inParty = false; }
        if (!t.equipment || typeof t.equipment !== "object") t.equipment = { weapon: null, armor: null, trinket: null, shield: null, focus: null };
        else for (const s of ["weapon", "armor", "trinket", "shield", "focus"]) if (!(s in t.equipment)) t.equipment[s] = null;
        // old-save tames predate war-gear: fit the steel + plate their arts need
        try {
          const hasTech = Array.isArray(t.abilities) && t.abilities.some(a => { try { return window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind === "technique"; } catch (e2) { return false; } });
          if (hasTech && !t.equipment.weapon && !t.equipment.shield) {
            const g = mobTechniqueGear(t.kind, t.lv);
            if (g) {
              if (g.weapon && window.Items && window.Items.ITEMS[g.weapon]) t.equipment.weapon = g.weapon;
              if (g.shield && window.Items && window.Items.ITEMS[g.shield]) t.equipment.shield = g.shield;
            }
          }
          // plate for old catches: same band + track as a fresh wild spawn
          if (!t.equipment.armor) {
            try {
              const Tt = ((window.CFG && window.CFG.MOB_TEMPLATES) || {})[t.kind] || {};
              const tier = mobWarTier(t.lv, false, (Tt.xp | 0) || 0);
              const aid = mobArmorIdForTier(mobArmorTrack(t.kind, Tt), tier);
              if (aid) t.equipment.armor = aid;
            } catch (eA) { }
          }
          // wild-caught weapon for old catches that somehow walk unarmed
          if (!t.equipment.weapon && !t.equipment.shield) {
            try {
              const Tt = ((window.CFG && window.CFG.MOB_TEMPLATES) || {})[t.kind] || {};
              const tier = mobWarTier(t.lv, false, (Tt.xp | 0) || 0);
              const fams = ["sword", "spear", "axe", "hammer", "dagger", "whip", "bow"];
              for (const fam of fams) {
                const id = gearIdForFamTier(fam, tier);
                if (id && window.Items && window.Items.ITEMS[id]) { t.equipment.weapon = id; break; }
              }
            } catch (eW) { }
          }
        } catch (e2) { }
      }
      if (p.activeMountId) {
        const m = p.tames.find(t => t && t.id === p.activeMountId);
        if (!m || m.stabled || !(m.hp > 0)) p.activeMountId = null;
        else {
          try {
            const tpl = (window.CFG.MOB_TEMPLATES || {})[m.kind];
            if (!tpl || !tpl.mount) p.activeMountId = null;
            // lent out since: someone else rides it now, not you
            if (m.riderId) p.activeMountId = null;
            if (m.breeding) p.activeMountId = null;
          } catch (e2) { p.activeMountId = null; }
        }
      }
    } catch (e) { }
    // ---- hatchery breeding jobs (timed hand-over, per settlement) ----
    // p.breedJobs: [{id,aId,bId,bestiaryKey,bestiaryName,startAt,readyAt,cost}]
    // Parents carry breeding=true + breedingJobId while lodged; offspring are
    // minted on collect (see makeBreedOffspring) so old saves need no shape.
    try {
      if (!Array.isArray(p.breedJobs)) p.breedJobs = [];
      else {
        const seen = {};
        try { for (const t of (p.tames || [])) if (t && t.id) seen[t.id] = true; } catch (e2) {}
        p.breedJobs = p.breedJobs.filter(j => j && j.aId && j.bId && seen[j.aId] && seen[j.bId]);
        for (const j of p.breedJobs) {
          if (typeof j.startAt !== "number") j.startAt = Date.now();
          if (typeof j.readyAt !== "number") j.readyAt = j.startAt + 180000;
          if (!j.id) j.id = "b_" + Math.random().toString(36).slice(2, 9);
          if (!j.bestiaryKey) j.bestiaryKey = "wilds";
          if (!j.bestiaryName) j.bestiaryName = "Bestiary";
          if (typeof j.cost !== "number") j.cost = 0;
        }
        // heal orphaned breeding flags (job gone but beast still marked)
        try {
          const jobIds = {};
          for (const j of p.breedJobs) jobIds[j.id] = true;
          for (const t of (p.tames || [])) {
            if (t && t.breeding && (!t.breedingJobId || !jobIds[t.breedingJobId])) {
              t.breeding = false; try { delete t.breedingJobId; } catch (e2) {}
              if (typeof t.stabled !== "boolean") t.stabled = false;
              if (typeof t.inParty !== "boolean") t.inParty = !t.stabled;
            }
          }
        } catch (e2) {}
      }
    } catch (e) { try { if (!Array.isArray(p.breedJobs)) p.breedJobs = []; } catch (e2) {} }
    // ---- inn rooms (global retirement for party members + slaves) ----
    // p.innRooms: array of npcId|null (one cell per room, null = open bed);
    // p.innUnlock: how many rooms are open (the rest are unbought). NPCs
    // themselves persist in the wnpcs store with inInn=true; the game.js
    // inn helpers (innRoomsEnsure/innUnlockEnsure) do the full healing.
    try {
      if (!Array.isArray(p.innRooms)) p.innRooms = [];
      if (!(p.innUnlock >= 1)) {
        let free = 2;
        try { free = (window.CFG && window.CFG.INN_ECON && window.CFG.INN_ECON.FREE_ROOMS) || 2; } catch (e2) {}
        p.innUnlock = Math.max(free, p.innRooms.filter(id => !!id).length);
      }
    } catch (e) { try { if (!Array.isArray(p.innRooms)) p.innRooms = []; } catch (e2) {} }
    // racial stat bonus (idempotent via p.race): old saves gain their race's
    // bonus once here; new heroes already carry it from makePlayer.
    try { syncRace(p); } catch (e) { }
    return p;
  }
  function migratePlayer(p) {
    ensureProgression(p);
    // Delves now end (god-delve 5, ordinary delves deterministic 12-15 —
    // same hash as Game.delveEndLevel, duplicated here so migration never
    // depends on Game load order): truncate charted depths past the bottom,
    // and pull heroes saved deeper than the bottom back to the entrance
    // (level 1 — the load path then loads the entrance floor).
    try {
      const capFor = (bid) => {
        try {
          const b = String(bid || "").replace(/_L\d+$/, "");
          if (b.indexOf("_god") >= 0) return 5;
          let h = 0;
          for (let i = 0; i < b.length; i++) h = (Math.imul(h, 31) + b.charCodeAt(i)) | 0;
          h >>>= 0;
          return 12 + (h % 4);
        } catch (e) { return 12; }
      };
      if (p.dungeonFloors && typeof p.dungeonFloors === "object") {
        for (const k of Object.keys(p.dungeonFloors)) {
          try {
            const cap = capFor(k);
            if (((p.dungeonFloors[k] | 0) || 0) > cap) p.dungeonFloors[k] = cap;
          } catch (e2) {}
        }
      }
      if (p.inDungeon) {
        const base = String(p.inDungeon).replace(/_L\d+$/, "");
        const cap = capFor(base);
        p.inDungeon = base;
        if (((p.dungeonLevel | 0) || 1) > cap) p.dungeonLevel = 1;
      }
    } catch (e) {}
    // v19 parallel universes: hell mirrors the surface at shared coordinates —
    // the old far-off continent (16000,0) is retired. Relocate anyone stranded
    // on the retired ground into the new hell, drop out-of-disc hell positions,
    // and prune stale tower pins. Practice heroes are exempt — the practice
    // grounds allow teleporting into the void on purpose.
    try {
      if (p.dim !== "hell" && p.dim !== "heaven" && p.dim !== "surf") p.dim = "surf";
      if (!p.posByDim || typeof p.posByDim !== "object") p.posByDim = {};
      if (!p.posByDim.surf || !isFinite(+p.posByDim.surf.x)) p.posByDim.surf = { x: p.x, y: p.y };
      if (p.dim === "surf") p.posByDim.surf = { x: p.x, y: p.y };
      else if (p.dim === "heaven") { if (!p.posByDim.heaven || !isFinite(+p.posByDim.heaven.x)) p.posByDim.heaven = { x: p.x, y: p.y }; }
      else if (!p.posByDim.hell || !isFinite(+p.posByDim.hell.x)) p.posByDim.hell = { x: p.x, y: p.y };
      const inHell = (x, y) => { try { return !!(window.Hell && window.Hell.isHellGround && window.Hell.isHellGround(x, y)); } catch (e) { return false; } };
      const onRetired = (x, y) => { try { return Math.hypot(x - 16000, y) < 3550; } catch (e) { return false; } };
      try {
        // legacy hell-continent heroes (saved on the retired ground, with or
        // without a dim flag): carry into the new hell at a fresh entry ring.
        if (!p.practice && onRetired(p.x, p.y)) {
          let C = { x: 0, y: 0 };
          try { if (window.Hell && window.Hell.CENTER) C = window.Hell.CENTER; } catch (e) {}
          const a = Math.random() * Math.PI * 2, r = 2200 + Math.random() * 600;
          const ex = C.x + Math.cos(a) * r, ey = C.y + Math.sin(a) * r;
          p.dim = "hell";
          p.x = ex; p.y = ey;
          p.posByDim.hell = { x: ex, y: ey };
          p.posByDim.surf = { x: 2.5, y: 4.5 };
          try { p.hellSpawn = { x: ex, y: ey }; p.hellEntered = true; } catch (e2) {}
        }
        // hell heroes standing outside the new hell ground (stale positions):
        // fall back to the recorded side, else a fresh entry ring.
        if (!p.practice && p.dim === "hell" && !inHell(p.x, p.y)) {
          const back = p.posByDim && p.posByDim.hell;
          if (back && isFinite(+back.x) && isFinite(+back.y) && inHell(+back.x, +back.y)) {
            p.x = +back.x; p.y = +back.y;
          } else {
            let C = { x: 0, y: 0 };
            try { if (window.Hell && window.Hell.CENTER) C = window.Hell.CENTER; } catch (e) {}
            const a = Math.random() * Math.PI * 2, r = 2200 + Math.random() * 600;
            p.x = C.x + Math.cos(a) * r; p.y = C.y + Math.sin(a) * r;
            p.posByDim.hell = { x: p.x, y: p.y };
          }
        }
        // stale hell-side memories outside the new disc resolve nowhere —
        // drop them so tower travel recomputes instead of stranding.
        try {
          const hb = p.posByDim && p.posByDim.hell;
          if (hb && isFinite(+hb.x) && !inHell(+hb.x, +hb.y)) p.posByDim.hell = null;
        } catch (e) {}
        try {
          if (p.hellSpawn && isFinite(+p.hellSpawn.x) && !inHell(+p.hellSpawn.x, +p.hellSpawn.y)) p.hellSpawn = null;
        } catch (e) {}
      } catch (e) {}
      // stale tower pins (old 16xxx,0 numbers) never match the current lists.
      try {
        const validPins = new Set();
        try {
          const H = window.Hell;
          for (const tw of ((H && H.SURFACE_TOWERS) || []).concat((H && H.HELL_TOWERS) || [])) {
            validPins.add("Hell Tower 🗼 " + (tw.x | 0) + "," + (tw.y | 0));
          }
        } catch (e2) {}
        if (Array.isArray(p.seenPlaces)) {
          p.seenPlaces = p.seenPlaces.filter(nm => {
            if (typeof nm !== "string") return true;
            if (nm.indexOf("Hell Tower 🗼") !== 0) return true;
            return validPins.has(nm);
          });
        }
      } catch (e) {}
    } catch (e2) {}
    // retired dawnstone shards (removed from the game): purge leftover
    // stacks + hotbar binds from the hero and their tames.
    try {
      const holders = [p].concat((Array.isArray(p.tames) ? p.tames : []).filter(h => h && typeof h === "object"));
      for (const h of holders) {
        if (Array.isArray(h.inventory) && h.inventory.some(s => s && s.id === "dawnstone_shard")) {
          h.inventory = h.inventory.filter(s => s && s.id !== "dawnstone_shard");
        }
        if (Array.isArray(h.hotbar) && h.hotbar.some(b => b && b.id === "dawnstone_shard")) {
          h.hotbar = h.hotbar.filter(b => !b || b.id !== "dawnstone_shard");
        }
      }
    } catch (eShard) {}
    recalcDerived(p, true); return p;
  }
  function equipBonuses(p) {
    const out = { atk: 0, matk: 0, def: 0, sdef: 0, maxHp: 0, maxMp: 0, maxStamina: 0, spd: 0 };
    try {
      if (!window.Items || !p.equipment) return out;
      for (const slot of ["weapon", "armor", "trinket", "shield", "focus"]) {
        const id = p.equipment[slot];
        const it = id && window.Items.ITEMS[id];
        // gear upgrades: the hero's smith/arcane/altar/dojo work boosts every
        // flat stat the piece grants (+50% of base per level, 5 max), and hell
        // sin work multiplies it again (2x..6x). Work is
        // per COPY — the worn copy's own levels count (see equipmentUp/Sin).
        // Trinkets have no upgrade venue and always count unboosted.
        let upMult = 1;
        if (slot !== "trinket" && window.Items && window.Items.gearSlotMult) {
          try { upMult = window.Items.gearSlotMult(p, slot) || 1; } catch (e) { upMult = 1; }
          try { if (window.Items.gearSinSlotMult) upMult *= (window.Items.gearSinSlotMult(p, slot) || 1); } catch (e2) { }
        }
        if (it && it.bonus) for (const k of Object.keys(out)) if (it.bonus[k]) out[k] += it.bonus[k] * upMult;
        // legacy armor DEF also guards against spells (keeps old armor useful
        // now that physical/spell defence are split)
        if (it && it.bonus && it.bonus.def && slot === "armor") out.sdef += it.bonus.def * upMult;
      }
      // Shield Guard: a worn shield guards harder with every rank
      try {
        if (p && p.kind === "player" && p.equipment && p.equipment.shield) {
          const g = wrank(p, "shield", "guard") | 0;
          if (g > 0) { out.def += g; out.sdef += g; }
          if (wrank(p, "shield", "aegis") > 0) { out.def += 2; out.sdef += 2; }
        }
      } catch (e2) { }
      // Guard shells: Stoneskin / Zephyr / Wardweave ranks harden the worn
      // shell, Evocation ranks sharpen it (robes are the offensive caster
      // shell, habitus the defensive one — the spell mirror of kasaya vs
      // armor; light garb splits the middle).
      try {
        if (p && p.kind === "player") {
          out.def += armorDefBonus(p) || 0;
          out.sdef += habitusSdefBonus(p) || 0;
          out.def += lightDefBonus(p) || 0;
          out.sdef += lightSdefBonus(p) || 0;
          try { out.spd += lightSpdBonus(p) || 0; } catch (eSpd) { }
          out.maxHp += armorHpBonus(p) || 0;
          try { out.maxHp += lightHpBonus(p) || 0; } catch (eLh) { }
          out.maxMp += robeMpBonus(p) || 0;
          out.matk += robeMatkBonus(p) || 0;
          out.atk += kasayaAtkBonus(p) || 0;
          out.maxMp += habitusMpBonus(p) || 0;
          out.maxStamina += kasayaStaminaBonus(p) || 0;
        }
      } catch (e2) { }
    } catch (e) { }
    return out;
  }
 // Recompute derived stats from level + attributes + equipment. Keeps current hp/mp/stamina (clamped).
  // Recompute derived stats from level + attributes + equipment. Keeps current hp/mp/stamina (clamped).
  // Escalating tiers (unbounded, pure formula — no caps, no tables):
  //   over = stat - 5 (invested points; can be billions — never truncated)
  //   tier(over) = floor(max(0, over) / 10) + 1  (points 0-9 ride tier 1, 10-19 tier 2, ...)
  //   marginal gain of point number (over+1) = per * tier(over)
  //   total bonus = per * units(over),
  //     units(over) = 10*full*(full+1)/2 + rem*(full+1),
  //     full = floor(over/10), rem = over - full*10.
  // Stat coverage (the lines below + charm/regen helpers are the authority):
  //  STR: ATK scales (melee % + stamina regen stay linear per pt)
  //  END: DEF + max stamina + max HP scale
  //  INT: MATK scales (spell % + MP regen stay linear per pt)
  //  FOR: SDEF + max MP + HP regen scale
  //  CHA: every charm boost scales (party +1s, loyalty, XP, tame, stealth)
  //  LUK/AGI stay linear per pt (dodge caps at 33% total).
  // Negative/zero over stays linear (over * per). NPC racial layers use the
  // exact same helpers (see npcRaceDeltaFromBonus), so both sides ride one formula.
  // Coerce any numeric stat (even billions) without 32-bit truncation:
  // bitwise |0 wraps past 2^31, so billions would go negative — Math.floor keeps them.
  function toStatInt(v, fallback) {
    try {
      const n = Math.floor(Number(v));
      if (!Number.isFinite(n)) return fallback;
      return n;
    } catch (e) { return fallback; }
  }
  function statOverOf(statVal) { return toStatInt(statVal, 5) - 5; }
  function statTierFor(over) {
    try {
      const o = Math.floor(Number(over));
      if (!Number.isFinite(o) || o <= 0) return 1;
      return Math.floor(o / 10) + 1;
    } catch (e) { return 1; }
  }
  function statTierUnits(over) {
    try {
      let o = Math.floor(Number(over));
      if (!Number.isFinite(o)) return 0;
      if (o <= 0) return o;
      const full = Math.floor(o / 10), rem = o - full * 10;
      return 5 * full * (full + 1) + rem * (full + 1);
    } catch (e) { return 0; }
  }
  function scaledFlat(over, per) {
    try {
      const p = Number(per) || 0;
      let o = Math.floor(Number(over));
      if (!Number.isFinite(o)) return 0;
      if (o <= 0) return o * p;
      return statTierUnits(o) * p;
    } catch (e) { return 0; }
  }
  function maxStaminaFor(p) {
    try {
      const end = toStatInt(p && p.stats && p.stats.end, 5);
        return Math.max(20, Math.round(100 + scaledFlat(end - 5, 10)));
    } catch (e) { return 100; }
  }
  function recalcDerived(p, keepCurrent = true) {
    if (p && p._coliseum) return p; // coliseum: pinned builds are immutable
    ensureProgression(p);
    const s = p.stats;
    const hp = p.hp, mp = p.mp, st = p.stamina;
    // Pure stats: flat bases, no level term. Levels grant stat points (see
    // gainXp); the points do the work, never the level number itself.
    const baseHp = 40, baseMp = 20;
    const baseAtk = 8, baseMatk = 8, baseDef = 3, baseSdef = 3;
    const baseSpd = 3.4;
   const eq = equipBonuses(p);
    p.maxHp = Math.max(1, Math.round(baseHp + scaledFlat(s.end - 5, 10) + (eq.maxHp || 0)));
    p.maxMp = Math.max(0, Math.round(baseMp + scaledFlat(s.for - 5, 10) + (eq.maxMp || 0)));
    p.atk = Math.max(1, Math.round(baseAtk + scaledFlat(s.str - 5, 10) + (eq.atk || 0)));
    // MATK mirrors ATK for magic: INT + gear, mitigated by SDEF instead of DEF.
    p.matk = Math.max(1, Math.round(baseMatk + scaledFlat(s.int - 5, 10) + (eq.matk || 0)));
    p.def = Math.max(0, Math.round(baseDef + scaledFlat(s.end - 5, 10) + (eq.def || 0)));
    p.sdef = Math.max(0, Math.round(baseSdef + scaledFlat(s.for - 5, 10) + (eq.sdef || 0)));
   let spdBonus = (eq.spd || 0);
    // Fleetfoot: faster feet while a dagger is wielded
    try {
      if (p.kind === "player" && wieldedFamily(p) === "dagger") spdBonus += baseSpd * 0.04 * wrank(p, "dagger", "fleet");
    } catch (e) { }
    p.spd = Math.max(1.5, baseSpd + (s.agi - 5) * 0.05 + spdBonus);
    p.maxStamina = Math.max(20, maxStaminaFor(p) + (eq.maxStamina || 0));
    if (typeof p.stamina !== "number" || !(p.stamina >= 0)) p.stamina = p.maxStamina;
    p.stamina = Math.max(0, Math.min(p.maxStamina, p.stamina));
    if (typeof p.sdef !== "number" || !(p.sdef >= 0)) p.sdef = Math.max(0, Math.round(baseSdef + scaledFlat(s.for - 5, 10) + (eq.sdef || 0)));
    if (keepCurrent) {
      if (typeof hp === "number") p.hp = Math.min(p.maxHp, Math.max(0, hp));
      if (typeof mp === "number") p.mp = Math.min(p.maxMp, Math.max(0, mp));
      if (typeof st === "number") p.stamina = Math.min(p.maxStamina, Math.max(0, st));
    } else { p.hp = p.maxHp; p.mp = p.maxMp; p.stamina = p.maxStamina; }
    return p;
  }
  function makePlayer(name = "Wanderer", appearance = null, tint = null, gender = null) {
    const s = baseStats(1);
    const p = {
      id: "player", kind: "player", name, role: "adventurer", tint: tint || "#4da3ff",
      gender: normalizeGender(gender) || "male",
      ...s, hp: s.hp, mp: s.mp,
      x: 2.5, y: 4.5, px: 0, py: 0, face: 1, inDungeon: null,
      // v18 dimension: surf/hell/heaven; posByDim remembers each side.
      dim: "surf", posByDim: { surf: { x: 2.5, y: 4.5 }, hell: null, heaven: null },
      abilities: ["fireball", "eject"], unlocked: ["fireball", "eject"],
      gold: 100, inventory: [{ id: "potion", n: 3 }, { id: "rusted_sword", n: 1 }],
      equipment: { weapon: "rusted_sword", armor: null, trinket: null, shield: null },
      party: [], cooldowns: {}, buffs: {}, kills: 0, deaths: 0, playTime: 0,
    };
    ensureProgression(p);
    // chosen look (creator modal) wins over the default backfill above
    try {
      if (window.Appearance && appearance && typeof appearance === "object") {
        p.appearance = window.Appearance.sanitize(appearance, "adventurer");
      }
    } catch (e) { }
    // racial bonus follows the final look (idempotent: default human bonus
    // from ensureProgression is swapped, never stacked)
    try { syncRace(p); } catch (e) { }
    p.hotbar[0] = { kind: "item", id: "rusted_sword" };
    p.hotbar[1] = { kind: "ability", id: "fireball" };
    p.hotbar[2] = { kind: "ability", id: "eject" };
    recalcDerived(p, false);
    return p;
  }
  // ---- celestial townsfolk: angels + civilized demons run hotter ----
  // High-level by design (angel role floors 40-55, hell-born bulk on top),
  // and on top of that a role-based celestial frame so they out-stat surf
  // folk even off-plane. Heavendwellers are ordinary folk living upstairs —
  // no frame, only their heaven-dim bulk.
  function isAngelRole(role) {
    try { return ((window.CFG && window.CFG.ANGEL_ROLES) || []).indexOf(role) >= 0; } catch (e) { return false; }
  }
  function isCivDemonRole(role) {
    try { return ((window.CFG && window.CFG.CIV_DEMON_ROLES) || []).indexOf(role) >= 0; } catch (e) { return false; }
  }
  function isMistressRole(role) {
    try { return typeof role === "string" && role.indexOf("mistress of ") === 0; } catch (e) { return false; }
  }
  function celestialMult(role) {
    if (isAngelRole(role)) return { hp: 1.45, mp: 1.4, atk: 1.3, matk: 1.3, def: 1.3, sdef: 1.3 };
    if (isCivDemonRole(role)) return { hp: 1.4, mp: 1.3, atk: 1.25, matk: 1.25, def: 1.25, sdef: 1.25 };
    return null;
  }
  function roleMult(role) {
    let base;
    switch (role) {
      case "warrior": case "guard": return withCelestial(role, { hp: 1.35, mp: 0.7, atk: 1.25, matk: 0.8, def: 1.3, sdef: 1.3 });
      case "mage": case "scholar": return withCelestial(role, { hp: 0.8, mp: 1.6, atk: 1.3, matk: 1.6, def: 0.8, sdef: 0.8 });
      case "healer": return withCelestial(role, { hp: 1.0, mp: 1.5, atk: 0.85, matk: 1.5, def: 1.0, sdef: 1.0 });
      case "rogue": case "hunter": case "ninja": case "thief": return withCelestial(role, { hp: 0.95, mp: 0.9, atk: 1.1, matk: 0.9, def: 0.9, sdef: 0.9 });
      case "seraph_guard": case "angel_guard": case "hell_guard": base = { hp: 1.35, mp: 0.8, atk: 1.25, matk: 0.9, def: 1.3, sdef: 1.3 }; break;
      case "dawn_angel": case "scroll_angel": base = { hp: 1.0, mp: 1.5, atk: 1.0, matk: 1.5, def: 1.0, sdef: 1.0 }; break;
      case "choir_angel": case "angel_priest": case "hell_priest": base = { hp: 1.0, mp: 1.5, atk: 0.85, matk: 1.5, def: 1.0, sdef: 1.0 }; break;
      case "civilized_succubus": base = { hp: 0.9, mp: 1.4, atk: 1.0, matk: 1.4, def: 0.9, sdef: 0.9 }; break;
      case "mistress of pride": case "mistress of envy": case "mistress of greed": case "mistress of gluttony": case "mistress of lust": case "mistress of sloth": case "mistress of wrath": base = { hp: 0.9, mp: 1.4, atk: 1.0, matk: 1.4, def: 0.9, sdef: 0.9 }; break;
      case "civilized_infernal": case "civilized_doom": base = { hp: 1.3, mp: 0.8, atk: 1.2, matk: 0.9, def: 1.25, sdef: 1.25 }; break;
      case "civilized_hellbeast": base = { hp: 1.1, mp: 0.8, atk: 1.2, matk: 0.8, def: 1.1, sdef: 1.1 }; break;
      case "angel_merchant": case "hell_merchant": base = { hp: 1.0, mp: 1.1, atk: 1.0, matk: 1.0, def: 1.0, sdef: 1.0 }; break;
      case "runesmith": case "tidewarden": base = { hp: 0.9, mp: 1.4, atk: 1.1, matk: 1.4, def: 0.9, sdef: 0.9 }; break;
      case "priest": case "cleric": case "highpriest": case "mesa_shaman": case "frost_skald": base = { hp: 1.0, mp: 1.5, atk: 0.85, matk: 1.5, def: 1.0, sdef: 1.0 }; break;
      case "knight": case "samurai": case "marshal": base = { hp: 1.3, mp: 0.8, atk: 1.2, matk: 0.85, def: 1.25, sdef: 1.25 }; break;
      case "maid": base = { hp: 0.95, mp: 1.2, atk: 1.05, matk: 1.1, def: 0.9, sdef: 0.9 }; break;
      default: base = { hp: 1, mp: 1, atk: 1, matk: 1, def: 1, sdef: 1 };
    }
    return withCelestial(role, base);
  }
  function withCelestial(role, m) {
    try {
      const c = celestialMult(role);
      if (!c) return m;
      return { hp: m.hp * c.hp, mp: m.mp * c.mp, atk: m.atk * c.atk, matk: m.matk * c.matk, def: m.def * c.def, sdef: m.sdef * c.sdef };
    } catch (e) { return m; }
  }
  // ---- how an NPC fights shapes the body it grows ----
  // Sword/axe/hammer/spear/dagger/unarmed steel -> ATK + stamina; bows ->
  // ATK + a little speed; wands/staves + attack magic -> MATK + mana;
  // plate/shield/shieldwall -> DEF + HP; robes/habitus -> mana + spell power;
  // light garb -> speed. The mix is read from role + kit + main weapon +
  // main attire, so a sword-and-plate guard and a robe-and-wand scholar at
  // the same level end up in very different bodies.
  function npcWeaponFamOf(itemId) {
    try {
      const it = window.Items && window.Items.ITEMS ? window.Items.ITEMS[itemId] : null;
      if (!it) return null;
      if (it.bow || it.wtype === "bow") return "bow";
      if (it.wand || it.staff || it.wtype === "wand" || it.wtype === "staff") return "focus";
      if (it.wtype) return it.wtype;
      return null;
    } catch (e) { return null; }
  }
  function npcArmorTrackOf(itemId) {
    try {
      if (!itemId) return null;
      const TR = MOB_ARMOR_TRACKS || {};
      for (const k of Object.keys(TR)) { if ((TR[k] || []).indexOf(itemId) >= 0) return k; }
      if (window.Items && window.Items.ROBE_IDS && window.Items.ROBE_IDS[itemId]) return "robe";
      if (window.Items && window.Items.KASAYA_IDS && window.Items.KASAYA_IDS[itemId]) return "kasaya";
      return null;
    } catch (e) { return null; }
  }
  function npcStyleFor(role, abilities, weaponId, armorId) {
    try {
      let caster = 0.15, physical = 0.3, tanky = 0.15, speedy = 0.1;
      const R = String(role || "");
      if (/mage|scholar|runesmith|tidewarden/.test(R)) { caster = 0.8; physical = 0.1; }
      else if (/healer|priest|cleric|highpriest|shaman|skald/.test(R)) { caster = 0.65; physical = 0.1; tanky = 0.2; }
      else if (/warrior|guard|knight|samurai|marshal|monarch/.test(R)) { physical = 0.8; tanky = 0.5; caster = 0.05; }
      else if (/rogue|hunter|ninja|thief|adventurer|rider|nomad/.test(R)) { physical = 0.6; speedy = 0.5; }
      else if (/angel|seraph|choir|scroll/.test(R)) {
        if (/guard/.test(R)) { physical = 0.75; tanky = 0.5; caster = 0.25; }
        else { caster = 0.7; physical = 0.2; tanky = 0.2; }
      } else if (/infernal|doom|hellbeast|succubus|hell_|mistress/.test(R)) {
        if (/priest/.test(R)) { caster = 0.6; physical = 0.15; }
        else if (/guard/.test(R)) { physical = 0.75; tanky = 0.45; }
        else if (/succubus|mistress/.test(R)) { caster = 0.65; speedy = 0.25; }
        else { physical = 0.6; tanky = 0.3; }
      }
      const AB = (window.CFG && window.CFG.ABILITIES) || {};
      let combat = 0, sup = 0, brawl = 0;
      for (const a of (abilities || [])) {
        const k = AB[a] && AB[a].kind;
        if (!k) continue;
        if (k === "projectile" || k === "aoe" || k === "cataclysm") combat++;
        else if (k === "heal" || k === "support" || k === "revive" || k === "buff") sup++;
        else if (a === "whirlwind" || a === "shieldwall" || a === "warcry" || a === "grapple") brawl++;
        else if (k === "technique" || k === "shallow") brawl++;
      }
      caster = Math.min(1, caster + combat * 0.15 + sup * 0.08);
      physical = Math.min(1, physical + brawl * 0.12 + (combat > 0 && brawl === 0 ? -0.1 : 0));
      tanky = Math.min(1, tanky + brawl * 0.06);
      const wf = typeof weaponId === "string" && !((window.Items && window.Items.ITEMS || {})[weaponId]) ? weaponId : npcWeaponFamOf(weaponId);
      if (wf === "sword" || wf === "axe" || wf === "hammer" || wf === "spear" || wf === "dagger" || wf === "unarmed" || wf === "whip") physical = Math.min(1, physical + 0.3);
      else if (wf === "bow") { physical = Math.min(1, physical + 0.25); speedy = Math.min(1, speedy + 0.3); }
      else if (wf === "focus") caster = Math.min(1, caster + 0.35);
      else if (wf === "shield") tanky = Math.min(1, tanky + 0.3);
      let tr = typeof armorId === "string" && MOB_ARMOR_TRACKS[armorId] ? armorId : npcArmorTrackOf(armorId);
      if (tr === "robe") caster = Math.min(1, caster + 0.3);
      else if (tr === "habitus") { caster = Math.min(1, caster + 0.2); tanky = Math.min(1, tanky + 0.1); }
      else if (tr === "kasaya") { physical = Math.min(1, physical + 0.2); tanky = Math.min(1, tanky + 0.1); }
      else if (tr === "light") speedy = Math.min(1, speedy + 0.3);
      else if (tr === "heavy") { tanky = Math.min(1, tanky + 0.3); physical = Math.min(1, physical + 0.1); }
      physical = Math.max(0, Math.min(1, physical)); caster = Math.max(0, Math.min(1, caster));
      tanky = Math.max(0, Math.min(1, tanky)); speedy = Math.max(0, Math.min(1, speedy));
      return { caster, physical, tanky, speedy };
    } catch (e) { return { caster: 0.2, physical: 0.4, tanky: 0.2, speedy: 0.15 }; }
  }
  // ---- NPC power-law growth (v299): bodies ride lv^1.3, celestials lv^1.5 ----
  // Normal folk climb as level^1.3, civilized demons + angels as level^1.5.
  // Level 1 is exactly the old body (SN == 0), so early towns and old saves
  // backfill identically — the curve only bends upward from there.
  // Damage stats are anchored to warlord tiers: a lv100 guard lands on the
  // tier-2 warlord average at 125 (ATK 701 / MATK 900 / DEF 366 / MP 3156)
  // and a lv100 dawn-angel on the tier-4 average at 125 (ATK 1667 / MATK
  // 2408 / DEF 3357 / MP ~95k). Style still bends each body (steel leans
  // ATK, spells MATK, plate DEF), so those are the reference-role landings;
  // other roles land nearby in proportion to their own rates (clamped).
  // HP deliberately does NOT chase sponge parity (a tier-2 lord carries
  // ~4M HP — handing that to a lv3 villager would make kill contracts and
  // revealed doppelgangers unkillable): bodies run 100x (normal) / 400x
  // (celestial) at 100 — ~7x/35x tougher than the old curve, mortal all
  // the way up. SPD + stamina keep their old curves (see below).
  const NPC_POW_NORM = 1.3, NPC_POW_CELEST = 1.5;
  const NPC_SN100_NORM = Math.pow(100, NPC_POW_NORM) - 1;
  const NPC_SN100_CELEST = Math.pow(100, NPC_POW_CELEST) - 1;
  // per-stat target multiples at lv100 for the reference roles
  // (guard -> tier-2 avg @125; dawn-angel -> tier-4 avg @125; HP capped)
  const NPC_T_NORM = { hp: 100, mp: 225.4, atk: 70.1, matk: 150, def: 91.5 };
  const NPC_T_CELEST = { hp: 400, mp: 2278, atk: 166.7, matk: 150.5, def: 839.25 };
  function npcIsCelestial(role) {
    try { return isAngelRole(role) || isCivDemonRole(role); } catch (e) { return false; }
  }
  function npcRatesFor(style) {
    return {
      hp: 0.022 * (1 + 0.45 * style.tanky + 0.15 * style.physical),
      mp: 0.020 * (1 + 0.90 * style.caster),
      atk: 0.018 * (1 + 0.85 * style.physical),
      matk: 0.018 * (1 + 1.00 * style.caster),
      def: 0.015 * (1 + 0.70 * style.tanky),
    };
  }
  let _npcRefNorm = null, _npcRefCel = null;
  function npcRefRatesNorm() {
    if (!_npcRefNorm) {
      try { _npcRefNorm = npcRatesFor(npcStyleFor("guard", ((window.CFG && window.CFG.ROLE_KIT && window.CFG.ROLE_KIT.guard) || []), null, null)); }
      catch (e) { _npcRefNorm = { hp: 0.03144, mp: 0.02504, atk: 0.0333, matk: 0.02304, def: 0.02151 }; }
    }
    return _npcRefNorm;
  }
  function npcRefRatesCel() {
    if (!_npcRefCel) {
      try { _npcRefCel = npcRatesFor(npcStyleFor("dawn_angel", ((window.CFG && window.CFG.ROLE_KIT && window.CFG.ROLE_KIT.dawn_angel) || []), null, null)); }
      catch (e) { _npcRefCel = { hp: 0.02563, mp: 0.038, atk: 0.0229, matk: 0.036, def: 0.01773 }; }
    }
    return _npcRefCel;
  }
  function makeNpcStatBlock(lv, role, dist, opts) {
    const m = roleMult(role);
    // Role shapes the body AND level grows it: frontier folk are tougher than
    // villagers (power-law curve family now, caps open past 100 for
    // exceptional spawns). Level 1 is exactly the old body, so early towns and
    // old saves backfill identically — higher levels climb from there.
    // Fight style bends the RATES (see npcStyleFor): steel leans ATK+stamina,
    // spells lean MATK+mana, plate leans DEF+HP, light garb leans speed. The
    // style reads role + kit + main weapon + main attire, so two lv-60 NPCs
    // in different gear end up in different bodies.
    lv = Math.max(1, Math.round(lv || 1));
    let style = null;
    try {
      const o = opts || {};
      const abs = o.abilities || ((window.CFG && window.CFG.ROLE_KIT && window.CFG.ROLE_KIT[role]) || []);
      style = npcStyleFor(role, abs, o.weapon || o.weaponFam || null, o.armor || o.armorTrack || null);
    } catch (e2) { style = null; }
    if (!style) style = { caster: 0.2, physical: 0.4, tanky: 0.2, speedy: 0.15 };
    const cel = npcIsCelestial(role);
    const SN = Math.pow(lv, cel ? NPC_POW_CELEST : NPC_POW_NORM) - 1;
    const SN100 = cel ? NPC_SN100_CELEST : NPC_SN100_NORM;
    const rAll = npcRatesFor(style);
    const refAll = cel ? npcRefRatesCel() : npcRefRatesNorm();
    const TT = cel ? NPC_T_CELEST : NPC_T_NORM;
    const gg = (stat) => {
      const rr = rAll[stat] || 0.02, rf = (refAll && refAll[stat]) || rr;
      const scale = Math.max(0.25, Math.min(3, rr / rf));
      return 1 + (TT[stat] - 1) * (SN / SN100) * scale;
    };
    const s = baseStats(1, 1);
    // stamina + SPD keep their old curves (pools, not power stats)
    const lf = mobLevelFactor(lv);
    const rStam = 0.015 + 0.012 * style.physical + 0.004 * style.tanky;
    const stamMax = Math.max(100, Math.round(100 * Math.min(4, 1 + rStam * lf)));
    let spd = s.spd;
    try { spd = Math.round((s.spd + Math.min(1.0, 0.008 * lv * style.speedy)) * 10) / 10; } catch (e3) { }
    return {
      lv, xp: 0,
      maxHp: Math.max(1, Math.round(s.maxHp * m.hp * gg("hp"))),
      maxMp: Math.max(0, Math.round(s.maxMp * m.mp * gg("mp"))),
      atk: Math.max(1, Math.round(s.atk * m.atk * gg("atk"))),
      matk: Math.max(1, Math.round(s.matk * m.matk * gg("matk"))),
      def: Math.max(0, Math.round(s.def * m.def * gg("def"))),
      // every NPC carries its own spell defence now (same body as DEF —
      // tune m.sdef per role to part them); combatSdef still adds worn
      // gear on top, exactly as before.
      sdef: Math.max(0, Math.round(s.sdef * m.sdef * gg("def"))),
      spd: spd,
      maxStamina: stamMax, stamina: stamMax,
    };
  }
  // ---- NPC spell ceiling: level tiers the bonus kit, never cataclysms ----
  // (angels exempt — their guarantee lives in ensureAngelPower). Kits always
  // stay (a lv-1 healer keeps her panacea: it is her job); the ceiling gates
  // only the BONUS spells a higher level adds on top.
  function npcSpellMaxTier(role, lv) {
    try {
      // angels reach cataclysms at war level like apex mobs; the angel vow
      // (ensureAngelPower) still grants its cataclysm/deep art at any level
      if (isAngelRole(role)) { const L0 = Math.max(1, lv | 0 || 1); return L0 >= 40 ? 4 : L0 >= 15 ? 2 : 1; }
      const G = (window.CFG && window.CFG.NPC_SPELL_GATE) || (window.CFG && window.CFG.MOB_SPELL_GATE) || {};
      const LV_B = G.LV_BASIC != null ? G.LV_BASIC : 15;
      const LV_W = G.LV_WAR != null ? G.LV_WAR : 40;
      const L = Math.max(1, lv | 0 || 1);
      if (L >= LV_W) return 3;
      if (L >= LV_B) return 2;
      return 1;
    } catch (e) { return 1; }
  }
  // Role-fitting bonus attack/support for a level: casters earn battle magic
  // at 15+, everyone martial earns warcries/ember steel, healers earn cleanse
  // early, and lv-40s earn the war tier (blessed_weapon for steel hands,
  // panacea for menders). Never cataclysms — angels get those separately.
  function npcBonusSpells(role, lv, have) {
    try {
      const maxTier = npcSpellMaxTier(role, lv);
      if (maxTier < 2) return [];
      const has = new Set(have || []);
      const R = String(role || "");
      const casterLean = /mage|scholar|runesmith|tidewarden|succubus|mistress|scroll|dawn_angel/.test(R) || /healer|priest|cleric|highpriest|shaman|skald|choir/.test(R);
      const martial = /warrior|guard|knight|samurai|marshal|rogue|ninja|thief|hunter|adventurer|monarch|seraph|infernal|doom|hellbeast/.test(R);
      const mender = /healer|priest|cleric|highpriest|shaman|skald|choir|herbalist/.test(R);
      const T2_ATK = ["lightning", "glacier", "thunder_hex", "smite", "tideburst", "wind_cutter", "whirlpool", "line_of_fire", "icicle_line", "toxic_stab", "tamisra", "life_drain", "immolate", "tornado"];
      const T2_SUP = ["cleanse", "warcry", "ember_weapon"];
      const out = [];
      const take = (id) => {
        try {
          if (!id || has.has(id) || out.indexOf(id) >= 0) return;
          const ab = window.CFG.ABILITIES[id];
          if (!ab) return;
          out.push(id); has.add(id);
        } catch (e2) { }
      };
      const pick = (arr) => {
        const c = arr.filter(a => !has.has(a) && out.indexOf(a) < 0 && window.CFG.ABILITIES[a]);
        if (!c.length) return null;
        return c[(Math.random() * c.length) | 0];
      };
      if (casterLean) {
        const n = lv >= 40 ? 2 : 1;
        for (let i = 0; i < n; i++) { const p = pick(T2_ATK); if (p) take(p); }
        if (mender && !has.has("cleanse")) take("cleanse");
      } else if (martial) {
        const p = pick(["warcry", "ember_weapon", "tornado", "smite", "lightning", "tideburst"]);
        if (p) take(p);
        if (lv >= 40) { const p2 = pick(T2_ATK); if (p2) take(p2); }
      } else {
        const p = pick(["cleanse", "warcry", "lightning", "tideburst", "smite"]);
        if (p && lv >= 15) take(p);
      }
      if (maxTier >= 3) {
        if ((martial || /angel|priest|cleric|guard|knight/.test(R)) && !has.has("blessed_weapon")) take("blessed_weapon");
        if ((mender || casterLean) && !has.has("panacea")) take("panacea");
      }
      return out.filter(a => { try { return (spellTierOf(a) || 0) <= maxTier; } catch (e3) { return true; } });
    } catch (e) { return []; }
  }
  // Deep/shallow art matching a weapon family + level: shallow crafts early,
  // T1 deep at LV_ART1, T2 deep at LV_WAR, T3 deep at LV_ART3. Focus wands
  // and bare civilian hands earn nothing — casters cast, brawlers brawl.
  function npcArtFor(weaponFam, lv, isAngel) {
    try {
      const G = (window.CFG && window.CFG.NPC_SPELL_GATE) || {};
      const A1 = G.LV_ART1 != null ? G.LV_ART1 : 20;
      const W = G.LV_WAR != null ? G.LV_WAR : 40;
      const A3 = G.LV_ART3 != null ? G.LV_ART3 : 60;
      const L = Math.max(1, lv | 0 || 1);
      const SHALLOW = { sword: "glancing_arc", axe: "splinter_hewn", dagger: "wasp_sting", hammer: "knockback_tap", spear: "short_lunge", bow: "twin_nock", whip: "wrist_snap", unarmed: "flowing_strikes", shield: "brace_bash" };
      const T1 = { dagger: "viper_flurry", unarmed: "iron_palm" };
      const T2 = { sword: "cinder_edge", axe: "skullsplitter", hammer: "avalanche", spear: "spiral_pike", bow: "thorn_reign", dagger: "viper_flurry", unarmed: "iron_palm", shield: "stalwart_reflector" };
      const T3 = { hammer: "hammerfell_impact", whip: "thundering_crack", spear: "spiral_pike", bow: "thorn_reign" };
      if (!weaponFam || weaponFam === "focus") return null;
      if (weaponFam === "sword" && isAngel && L >= W) return "holy_sword";
      if (L >= A3 && T3[weaponFam]) return T3[weaponFam];
      if (L >= W && T2[weaponFam]) return T2[weaponFam];
      if (L >= A1 && T1[weaponFam]) return T1[weaponFam];
      if (L >= 10 && SHALLOW[weaponFam]) return SHALLOW[weaponFam];
      return null;
    } catch (e) { return null; }
  }
  // Every angel carries at least one cataclysm or deep art: martial angels
  // earn the Holy Sword (needs the sword they already wield), casters earn
  // Burning Light (holy skyfire). Idempotent — never doubles a kit that
  // already fields one. Callers top up the MP pool after.
  function ensureAngelPower(npc) {
    try {
      if (!npc || !isAngelRole(npc.role)) return npc;
      npc.abilities = npc.abilities || [];
      const AB = (window.CFG && window.CFG.ABILITIES) || {};
      const hasCata = npc.abilities.some(a => { try { return AB[a] && AB[a].kind === "cataclysm"; } catch (e2) { return false; } });
      // deep arts only (kind "technique") — shallow crafts don't satisfy the vow
      const hasDeep = npc.abilities.some(a => { try { return AB[a] && AB[a].kind === "technique"; } catch (e2) { return false; } });
      if (hasCata || hasDeep) return npc;
      const martial = /guard/.test(String(npc.role || ""));
      if (martial) {
        npc.abilities.push("holy_sword");
        try {
          if (npc.equipment && !npc.equipment.weapon && window.Items && window.Items.ITEMS) {
            const lv = npc.lv || 1;
            const id = lv >= 85 ? "dragonbone_sword" : lv >= 65 ? "mythril_sword" : lv >= 45 ? "steel_sword" : lv >= 25 ? "iron_sword" : "rusted_sword";
            if (window.Items.ITEMS[id]) { npc.equipment.weapon = id; try { window.Items.addItem(npc, id, 1); } catch (e3) { } }
          }
        } catch (e3) { }
      } else {
        const pick = AB["burning_light"] ? "burning_light" : "smite";
        npc.abilities.push(pick);
      }
      npc.disabledAbilities = (npc.disabledAbilities || []).filter(a => a !== "holy_sword" && a !== "burning_light" && a !== "smite");
      return npc;
    } catch (e) { return npc; }
  }
  // ---- Hell-tower shin mages: same role/kits/schedule/trade as any mage,
  // but a far hotter body — especially MATK. Idempotent via
  // npc.towerMageBulk: level-ups rebuild the base curve from scratch, so
  // Items.npcLevelUp resets the flag and re-applies (see its tail).
  const TOWER_MAGE_BULK = { hp: 2.2, mp: 2.6, atk: 2.0, matk: 4.0, def: 2.0, sdef: 2.2, spd: 0.3 };
  function applyTowerMageBulk(npc, refill) {
    try {
      if (!npc || !npc.towerMage || npc.towerMageBulk) return npc;
      // base fields always exist after ensureNpcLoadout, but tolerate callers
      // that skipped it (old-scratch records) by snapshotting first.
      try {
        if ((npc.baseMaxHp == null || npc.baseMatk == null) && window.Items && window.Items.ensureNpcLoadout) {
          window.Items.ensureNpcLoadout(npc);
        }
      } catch (e) { }
      const mult = (v, m) => Math.max(1, Math.round((+v || 0) * m));
      if (npc.baseMaxHp == null) npc.baseMaxHp = Math.max(1, npc.maxHp | 0 || 40);
      if (npc.baseMaxMp == null) npc.baseMaxMp = Math.max(0, npc.maxMp | 0 || 0);
      if (npc.baseAtk == null) npc.baseAtk = Math.max(1, npc.atk | 0 || 1);
      if (npc.baseMatk == null) npc.baseMatk = Math.max(1, npc.matk | 0 || 1);
      if (npc.baseDef == null) npc.baseDef = Math.max(0, npc.def | 0 || 0);
      if (npc.baseSdef == null) npc.baseSdef = Math.max(0, (typeof npc.sdef === "number" ? npc.sdef : npc.def) | 0 || 0);
      npc.baseMaxHp = mult(npc.baseMaxHp, TOWER_MAGE_BULK.hp);
      npc.baseMaxMp = mult(npc.baseMaxMp, TOWER_MAGE_BULK.mp);
      npc.baseAtk = mult(npc.baseAtk, TOWER_MAGE_BULK.atk);
      npc.baseMatk = mult(npc.baseMatk, TOWER_MAGE_BULK.matk);
      npc.baseDef = mult(npc.baseDef, TOWER_MAGE_BULK.def);
      npc.baseSdef = mult(npc.baseSdef, TOWER_MAGE_BULK.sdef);
      if (typeof npc.baseSpd === "number") npc.baseSpd = +((+npc.baseSpd) + TOWER_MAGE_BULK.spd).toFixed(2);
      npc.towerMageBulk = 1;
      try { if (window.Items && window.Items.recalcNpc) window.Items.recalcNpc(npc); } catch (e) { }
      if (refill) {
        try { npc.hp = npc.maxHp; npc.mp = npc.maxMp; if (npc.maxStamina) npc.stamina = npc.maxStamina; } catch (e) { }
      }
      return npc;
    } catch (e) { return npc; }
  }
  // Level-appropriate kit top-up for a spawn or a level-up: bonus spells by
  // tier (never cataclysms for surf/hell folk), one art matching the main
  // weapon, the angel guarantee, and an MP pool that can actually cast it.
  function augmentNpcKit(npc) {
    try {
      if (!npc || npc.role === "mob") return npc;
      npc.abilities = npc.abilities || [];
      const before = new Set(npc.abilities);
      const bonus = npcBonusSpells(npc.role, npc.lv || 1, npc.abilities);
      for (const a of bonus) if (!npc.abilities.includes(a)) npc.abilities.push(a);
      try {
        // angels skip the common steel-arts (cinder edges on choirbooks);
        // their holy power comes from the vow below: Holy Sword for guards,
        // Burning Light for the rest.
        var wf_skip_angel_arts = isAngelRole(npc.role);
        let wf = null;
        try {
          const w = npc.equipment && npc.equipment.weapon;
          wf = npcWeaponFamOf(w) || null;
          if (!wf && /hunter|rogue|samurai|adventurer/.test(String(npc.role || ""))) wf = "bow";
          else if (!wf) wf = "sword";
        } catch (e2) { wf = "sword"; }
        // tower shin mages are pure casters (oblivion focus, never steel):
        // force the focus line so no physical weapon art ever joins the kit.
        try { if (npc && npc.towerMage) wf = "focus"; } catch (e3) { }
        const art = wf_skip_angel_arts ? null : npcArtFor(wf, npc.lv || 1, false);
        if (art && !npc.abilities.includes(art)) {
          const tier = spellTierOf(art) || 0;
          const maxT = isAngelRole(npc.role) ? 4 : (npc.lv >= 60 ? 3 : npc.lv >= 40 ? 2 : 1);
          if (tier <= 0 || tier <= maxT) npc.abilities.push(art);
          else if (!isAngelRole(npc.role) && tier > maxT) { /* steel gated: art waits for level */ }
        }
      } catch (e2) { }
      ensureAngelPower(npc);
      try {
        let dearest = 0;
        for (const a of npc.abilities) { const ab = window.CFG.ABILITIES[a]; if (ab && ab.mp > dearest) dearest = ab.mp; }
        if (dearest > 0) {
          const want = wantMpFor(npc.maxMp || 0, dearest, false);
          if ((npc.maxMp | 0) < want) { npc.maxMp = want; if ((npc.mp | 0) < want) npc.mp = want; }
        }
      } catch (e3) { }
      try {
        if (npc.maxStamina == null || npc.stamina == null) {
          const st = makeNpcStatBlock(npc.lv || 1, npc.role, 0, { abilities: npc.abilities, weapon: (npc.equipment && npc.equipment.weapon) || null, armor: (npc.equipment && npc.equipment.armor) || null });
          if (st && st.maxStamina) { npc.maxStamina = st.maxStamina; npc.stamina = st.stamina; }
          else { npc.maxStamina = npc.maxStamina || 100; npc.stamina = npc.stamina != null ? npc.stamina : npc.maxStamina; }
        }
      } catch (e4) { }
      return npc;
    } catch (e) { return npc; }
  }
  // ---- per-mob growth roles (Nov 2026) ----
  // Every kind scales differently: its template is the level-1 body and each
  // stat grows with its own initial rate, ACCELERATING with level so gains
  // keep the same proportions but get bigger (a 32->33 bump grants ~3x what
  // 2->3 did). Canonically stronger kinds (higher xp) scale harder; bosses
  // scale hardest. Casters pour growth into MP + spell power (matk),
  // bruisers into ATK + HP, tanks into DEF, speedsters into SPD — so each of
  // the 90+ kinds has its own distribution. Ordinary kinds climb to their
  // 100 ceiling, warlords to 125 (see mobGrowth).
  const MOB_ACCEL_D = 30; // shared accel divisor: gain proportions stay constant across levels
  function mobLevelFactor(lv) { const n = Math.max(0, (lv | 0) - 1); return n * (1 + n / MOB_ACCEL_D); }
  const MOB_SPELL_KINDS = new Set(["projectile", "aoe", "cataclysm", "heal", "support", "revive", "buff"]);
  function mobArchetype(kind, t) {
    try {
      t = t || {};
      const abs = Array.isArray(t.abilities) ? t.abilities : [];
      let combat = 0, sup = 0;
      for (const a of abs) {
        if (PHYSICAL.has(a)) continue; // whirlwind/strike/bowshot are physical vehicles
        let k = null;
        try { k = window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind; } catch (e2) { }
        if (k === "projectile" || k === "aoe" || k === "cataclysm") combat++;
        else if (MOB_SPELL_KINDS.has(k)) sup++;
      }
      const caster = Math.min(1, combat * 0.35 + sup * 0.15);
      const body = t.body || "";
      const bodyPhys = (body === "brute" || body === "beast" || body === "swarm" || body === "construct") ? 0.45
        : (body === "serpent" || body === "blob" || body === "winged") ? 0.25 : 0.15;
      const physical = Math.min(1, bodyPhys + (abs.indexOf("whirlwind") >= 0 ? 0.25 : 0) + ((((t.mp | 0) || 0) === 0) ? 0.3 : 0) + (caster < 0.3 ? 0.15 : 0));
      const tanky = Math.min(1, Math.max(0, ((((t.def | 0) || 0)) - 2) / 8));
      const speedy = Math.min(1, Math.max(0, (((t.spd || 3)) - 3.2) / 1.8));
      const strength = 0.35 + Math.sqrt(Math.max(0, (((t.xp | 0) || 10)) / 50)) * 0.5;
      return { caster, physical, tanky, speedy, strength };
    } catch (e) { return { caster: 0, physical: 0.5, tanky: 0, speedy: 0, strength: 0.6 }; }
  }
  function mobGrowth(kind, t) {
    const a = mobArchetype(kind, t);
    let isBoss = false;
    try { isBoss = !!(t && (t.boss || (window.CFG.BOSS_KINDS || []).indexOf(kind) >= 0)); } catch (e) { }
    // v251 tiered warlord growth (experiment): unlock tier paces level
    // scaling — low tiers barely compound, mid tiers climb, high tiers climb
    // harder, hell tiers harder still, Peter/goddess steepest. The 0.15 base
    // tames the old runaway (boss pools used to 60-180x by the cap); flat
    // bulk below carries boss identity instead.
    let bossTier = 0;
    try { bossTier = isBoss ? (((window.CFG.BOSS_MIN_EFF || {})[kind] | 0) || 1) : 0; } catch (e) { bossTier = isBoss ? 1 : 0; }
    let tierG = isBoss ? 0.15 * (1 + Math.max(0, bossTier - 1) * 0.35) : 1;
    // v299: tiers 6-8 compound harder still (x1.7), so the deep horrors keep
    // beating the Threshold's quadratic even at the 125 cap. Peter/goddess
    // (12) and the marrow sovereign (10) are untouched — already above all.
    try { if (isBoss && bossTier >= 6 && bossTier <= 8) tierG *= 1.7; } catch (e) { }
    // v299: the Threshold Devourer hits 3x harder than its old tier-1 rate —
    // its claws/hexes stay Maul-grade at every level (the sponge itself is
    // quadratic on top — see makeMob/wildBody).
    try { if (isBoss && kind === "portal_devourer") tierG = 0.45; } catch (e) { }
    const s = a.strength + (isBoss ? 0.25 : 0);
    // Per-stat growth rates: the template is the level-1 body; gains keep
    // the same proportions but get bigger with level via mobLevelFactor.
    const rHp = (0.030 + 0.030 * s) * (1 + 0.30 * a.tanky) * tierG;
    const rMp = (0.030 + 0.030 * s) * (1 + 0.90 * a.caster) * tierG;
    const rAtk = (0.020 + 0.020 * s) * (1 + 0.70 * a.physical) * tierG;
    const rMatk = (0.020 + 0.020 * s) * (1 + 1.00 * a.caster) * tierG;
    const rDef = (0.025 + 0.020 * s) * (1 + 0.60 * a.tanky) * tierG;
    const rSdef = (0.025 + 0.020 * s) * (1 + 0.60 * Math.max(a.caster, a.tanky * 0.5)) * tierG;
    // Stat ceilings. Ordinary kinds climb all the way to their 100 ceiling
    // and warlords to 125 (high-tier gear carries heroes past 60: a lv120
    // ancient should not wear the same body as its lv60 self). Caps are
    // tuned per stat so each curve binds exactly at its kind's ceiling —
    // identical to before at every level below the old plateau, climbing
    // after. SPD gets limited headroom instead of a full uncap so turn
    // order never runs away (+1.5 boss, +1.0 ordinary).
    const LFCAP125 = mobLevelFactor(125);
    const LFCAP100 = mobLevelFactor(100);
    return {
      hp: rHp,
      mp: rMp,
      atk: rAtk,
      matk: rMatk,
      def: rDef,
      sdef: rSdef,
      stam: 0.015 + 0.010 * s + (isBoss ? 0.015 : 0),
      spdRate: 0.003 + 0.025 * a.speedy + 0.002 * s,
      spdCap: (0.4 + 1.1 * a.speedy) + (isBoss ? 1.5 : 1.0),
      hpCap: 1 + rHp * (isBoss ? LFCAP125 : LFCAP100),
      mpCap: 1 + rMp * (isBoss ? LFCAP125 : LFCAP100),
      atkCap: 1 + rAtk * (isBoss ? LFCAP125 : LFCAP100),
      matkCap: 1 + rMatk * (isBoss ? LFCAP125 : LFCAP100),
      defCap: 1 + rDef * (isBoss ? LFCAP125 : LFCAP100),
      sdefCap: 1 + rSdef * (isBoss ? LFCAP125 : LFCAP100),
      stamCap: isBoss ? 30 : Math.max(10, 1 + (0.015 + 0.010 * s) * LFCAP100),
      isBoss: isBoss,
    };
  }
 function mobScaledStat(base, rate, lf, cap) {
   base = base | 0;
   if (!(base > 0)) return 0;
   const mult = Math.min(cap, 1 + rate * lf);
   return Math.max(1, Math.round(base * mult));
 }
  // ---- ordinary-mob + hell-fiend + apex bulk (Dec 2026) ----
  // Bosses carry kind-tier bulk (BOSS_TIER_BULK) and are untouched here.
  // Ordinary wilds used to ride growth alone, so a lv12 hero one-shot lv40
  // mobs: gear + stat points outran their HP by ~40x at high levels.
  // They now carry a level-scaled bulk that sleeps through the early game
  // (lv<=15 identical) and climbs after: ~1.7x HP at 20, ~4.5x at 40,
  // ~7.3x at 60, ~12.9x at 100 (ATK/MATK gentler, DEF/SDEF between).
  // Hell fiends (demon-flagged non-bosses) fight at tier-3 warlord bulk
  // instead — same table the spawner and codex already read for bosses.
  // Dragons and other high-level horrors fight at tier-5 warlord bulk once
  // grown (lv>=50): true dragons anywhere (surface apex, hell roosts,
  // heaven mists) plus apex-listed / high-XP (150+, the game's own
  // apex-horror line) surface and dungeon wilds. The lv50 gate keeps common
  // low-level drakes (fledglings, lindworms) and mid-depth dungeon horrors
  // huntable — tier-5 bulk wakes where the highlands and deep delves live.
  // Heaven's serene wilds and civilized kinds never take it (docile
  // healers, not walls). Bosses never reach here.
  function mobBulk(kind, lv, isBossKind, t) {
    try {
      if (isBossKind) return { hp: 1, mp: 1, atk: 1, matk: 1, def: 1, sdef: 1, xp: 1 };
      const L = Math.max(1, Math.round(lv || 1));
      let TB = null;
      try { TB = (window.CFG && window.CFG.BOSS_TIER_BULK) || null; } catch (e2) { TB = null; }
      const tierB = (n) => {
        const hpB = (TB && TB.HP && TB.HP[n] != null) ? TB.HP[n] : (n === 5 ? 4750 : 475);
        const atkB = (TB && TB.ATK && TB.ATK[n] != null) ? TB.ATK[n] : 1.65;
        const matkB = (TB && TB.MATK && TB.MATK[n] != null) ? TB.MATK[n] : 1.67;
        const defB = (TB && TB.DEF && TB.DEF[n] != null) ? TB.DEF[n] : 2.2;
        return { hp: hpB, mp: 1 + (n - 1) * 0.15, atk: atkB, matk: matkB, def: defB, sdef: defB, xp: 1 + (n - 1) * 0.25 };
      };
      // dragons outrank everything (hell-roost dragons upgrade past tier-3)
      try {
        if (L >= 50 && isDragonKind(kind)) return tierB(5);
      } catch (e) { }
      try {
        if (t && t.demon) return tierB(3);
      } catch (e) { }
      try {
        if (L >= 50 && t && !t.heavenMech && !t.heavenBoss && !t.civilized) {
          const xp = (t.xp | 0) || 0;
          let apexListed = false;
          try { apexListed = !!(window.CFG && window.CFG.APEX_BULK && window.CFG.APEX_BULK[kind]); } catch (eA) { }
          let apexXp = 150;
          try {
            const PA = (window.CFG && window.CFG.MOB_ARSENAL) || {};
            if (PA.APEX_XP != null) apexXp = PA.APEX_XP;
          } catch (eP) { }
          if (apexListed || xp >= apexXp) return tierB(5);
        }
      } catch (e) { }
      const over = Math.max(0, L - 15);
      if (!(over > 0)) return { hp: 1, mp: 1, atk: 1, matk: 1, def: 1, sdef: 1, xp: 1 };
      return {
        hp: 1 + over * 0.14,
        mp: 1 + over * 0.03,
        atk: 1 + over * 0.03,
        matk: 1 + over * 0.03,
        def: 1 + over * 0.05,
        sdef: 1 + over * 0.05,
        xp: 1 + over * 0.02,
      };
    } catch (e) { return { hp: 1, mp: 1, atk: 1, matk: 1, def: 1, sdef: 1, xp: 1 }; }
  }
 function makeMob(kind, lv, dist = 50, depth = 0) {
    const t = window.CFG.MOB_TEMPLATES[kind] || window.CFG.MOB_TEMPLATES.slime;
    // level cap 100 for ordinary mobs; mythic bosses may rise to 125 (ancient ground)
    const isBossKind = !!(t.boss || (window.CFG.BOSS_KINDS && window.CFG.BOSS_KINDS.includes(kind)));
    lv = Math.max(1, Math.round(lv || 1));
    lv = isBossKind ? Math.min(125, lv) : Math.min(100, lv);
    // Per-kind accelerating growth (Nov 2026): the template is the level-1
    // body; each stat grows by its own rate from mobGrowth (casters favor
    // MP/matk, bruisers ATK/HP, tanks DEF, speedsters SPD; stronger kinds
    // and bosses scale harder). Gains keep the same proportions but get
    // bigger with level (32->33 grants ~3x what 2->3 did). XP still scales
    // with the old curve so deep/high-level kills fund the stat points that
    // answer that toughness. Boss KIND tiers apply below (a warlord is a
    // tougher body than its foot soldiers, on top of its own growth).
   const g = mobGrowth(kind, t);
   const lf = mobLevelFactor(lv);
   const n = Math.max(0, (lv | 0) - 1);
   const xpMult = (1 + dist / 110 + depth * 0.45) * (1 + (lv - 1) * 0.22);
   const stamMax = Math.max(20, Math.round(100 * Math.min(g.stamCap != null ? g.stamCap : (isBossKind ? 30 : 10), 1 + g.stam * lf)));
    // Templates missing matk/sdef (hell/heaven wilds + warlords) fall back to
    // atk/def — the same fallback old saves backfill to — so spells have a
    // body to ride and spell defence is never 0.
    const tMatk = (t.matk != null ? t.matk : t.atk) | 0;
    const tSdef = (t.sdef != null ? t.sdef : t.def) | 0;
   const mob = {
     id: "m_" + Math.random().toString(36).slice(2, 9), kind, name: t.name, role: "mob",
     tint: t.tint, lv, xp: 0, xpReward: Math.round(t.xp * xpMult),
     maxHp: mobScaledStat(t.hp, g.hp, lf, g.hpCap),
     maxMp: mobScaledStat(t.mp, g.mp, lf, g.mpCap != null ? g.mpCap : g.hpCap),
    atk: mobScaledStat(t.atk, g.atk, lf, g.atkCap),
      // spell power: casters grow this faster than their claws (see
      // abilityDmg — mob spells ride matk, physical rides atk). matk and
      // sdef fall back to atk/def when the template omits them.
      matk: mobScaledStat(tMatk, g.matk, lf, g.matkCap != null ? g.matkCap : g.atkCap),
    def: mobScaledStat(t.def, g.def, lf, g.defCap != null ? g.defCap : g.atkCap),
      sdef: mobScaledStat(tSdef, g.sdef, lf, g.sdefCap != null ? g.sdefCap : g.atkCap),
     spd: Math.round(((t.spd || 3) + Math.min(g.spdCap, g.spdRate * n * (1 + n / 60))) * 10) / 10,
      // stamina pools grow too (bosses sprint/flurry/parry off them); the
      // field must exist so the guard never routes a mob through the player
      // derived-stat sheet
      maxStamina: stamMax, stamina: stamMax,
      hp: 0, mp: 0, abilities: [...t.abilities],
      x: 0, y: 0, face: 1, cooldowns: {}, buffs: {}, slowUntil: 0, burnUntil: 0, burnTick: 0, status: {},
      homeX: 0, homeY: 0, aggro: false,
    };
    // sex: fixed kinds (matriarchs, kings, mimics, ...) are set by name;
    // everyone else rolls male/female per individual, stable per id.
    mob.gender = rollGender(kind, mob.id);
    // Boss identity (kind-based, on top of level growth): warlords are a
    // tougher body than their kind's template. Tier = BOSS_MIN_EFF (the
    // lying-gate portal_devourer has none, so it tiers 1). Per-tier bulk
    // from CFG.BOSS_TIER_BULK (v252 fit to the distribution table): low tiers
    // pool UP, hell tiers pool down, Peter/goddess (12) pool modestly — the
    // old 100x band and the v251 HP_T are both gone; the table IS the bulk
   // now. SDEF is its own baked stat: every template row carries sdef
    // (warlord rows bake band x frail), so every spawn reads it directly —
    // no derivation off DEF anywhere.
   if (isBossKind) {
      try {
        const tier = (window.CFG.BOSS_MIN_EFF && window.CFG.BOSS_MIN_EFF[kind]) || 1;
        const t = Math.max(0, (tier | 0) - 1);
        // v252 tier bulk (fit to the boss distribution table) — per-tier
        // multipliers from CFG.BOSS_TIER_BULK. HP carries tier identity
        // (low tiers pool up, hell tiers pool DOWN vs the old 100x band);
        // ATK/MATK climb gently, DEF is flat per band. SDEF arrives baked
        // in the template row (band x frail), so it needs no bulk here.
        const TB = (window.CFG && window.CFG.BOSS_TIER_BULK) || null;
        const hpB = (TB && TB.HP[tier] != null) ? TB.HP[tier] : 12.5;
        const atkB = (TB && TB.ATK[tier] != null) ? TB.ATK[tier] : (1 + t * 0.08);
        const matkB = (TB && TB.MATK[tier] != null) ? TB.MATK[tier] : (1 + t * 0.08);
        const defB = (TB && TB.DEF[tier] != null) ? TB.DEF[tier] : (tier <= 2 ? 2.5 : tier >= 12 ? 3.4 : 3.0);
        mob.maxHp = Math.round(mob.maxHp * hpB * ((((window.CFG && window.CFG.BOSS_HP_TRIM) || {})[kind]) || 1));
        mob.atk = Math.round(mob.atk * atkB);
        mob.matk = Math.round(mob.matk * matkB);
        mob.def = Math.round(mob.def * defB);
        mob.maxMp = Math.round(mob.maxMp * (1 + t * 0.15));
        mob.xpReward = Math.round(mob.xpReward * (1 + t * 0.25));
      } catch (e) { }
    }
    // v299: the Threshold Devourer bulks QUADRATICALLY past level 70 — its
    // HP/MP ride 1 + 0.018*(lv-70)^2 over the grown body (~55x at the 125
    // cap: high-tier-4/low-tier-5-grade sponge, a league below boosted
    // tier 6-8). The quadratic sleeps under 70 so early lying gates + low
    // floors gate almost like before (only the gentle 3x rate lift); portal
    // traps turn monstrous where the delves do. (Claws ride the 3x tierG
    // above instead — sponge grows, one-shots don't.)
   try {
     if (kind === "portal_devourer") {
       const over = Math.max(0, lv - 70);
       if (over > 0) {
         const q = 1 + 0.018 * over * over;
         mob.maxHp = Math.round(mob.maxHp * q);
         mob.maxMp = Math.round(mob.maxMp * q);
       }
     }
   } catch (e) { }
    // Ordinary-mob + hell-fiend + apex bulk (Dec 2026): bosses already carry
    // their kind-tier bulk above and skip this. Ordinary wilds scale with
    // level (sleeps at lv<=15); hell fiends ride tier-3 warlord bulk;
    // grown (lv>=50) dragons and other high-level horrors ride tier-5
    // (see mobBulk).
    try {
      if (!isBossKind) {
        const b = mobBulk(kind, lv, false, t);
        if (b && (b.hp !== 1 || b.atk !== 1 || b.def !== 1 || b.xp !== 1)) {
          mob.maxHp = Math.max(1, Math.round(mob.maxHp * (b.hp || 1)));
          mob.maxMp = Math.max(0, Math.round(mob.maxMp * (b.mp || 1)));
          mob.atk = Math.max(1, Math.round(mob.atk * (b.atk || 1)));
          mob.matk = Math.max(1, Math.round((mob.matk || mob.atk) * (b.matk || 1)));
          mob.def = Math.max(0, Math.round(mob.def * (b.def || 1)));
          mob.sdef = Math.max(0, Math.round(mob.sdef * (b.sdef || 1)));
          mob.xpReward = Math.max(1, Math.round(mob.xpReward * (b.xp || 1)));
        }
      }
    } catch (e) { }
   // Individual deviation (Dec 2026): every wild/dungeon spawn rolls its
   // own body — same kind + level are siblings, not clones. Slight, so the
   // template stays honest: HP/MP/ATK ±~8%, DEF/SDEF ±1, SPD ±0.2, XP ±10%.
    // Tames copy the mob they were caught from (see makeTameFromMob), so no
    // two wolves are alike — which is what makes same-kind breeding worth
    // doing (combine a high-HP wolf with a high-ATK one).
    try {
      const V = (window.CFG && window.CFG.MOB_VAR) || {};
      // v251: warlords roll near-template (tamed jitter) — the old ±8%/±1
      // swing on small low-tier bodies was the low-boss coin-flip.
      const bossTame = isBossKind ? 0.4 : 1;
      const fH = ((V.HP != null ? V.HP : 0.08)) * bossTame, fM = ((V.MP != null ? V.MP : 0.10)) * bossTame;
      const fA = ((V.ATK != null ? V.ATK : 0.08)) * bossTame, fX = (V.XP != null ? V.XP : 0.10);
      const sJ = (V.SPD != null ? V.SPD : 0.2);
      const j = (v, f) => Math.max(0, Math.round(v * (1 + (Math.random() * 2 - 1) * f)));
      mob.maxHp = Math.max(1, j(mob.maxHp, fH));
      if (mob.maxMp > 0) mob.maxMp = Math.max(1, j(mob.maxMp, fM));
      mob.atk = Math.max(1, j(mob.atk, fA));
      mob.matk = Math.max(1, j(mob.matk, fA));
      if (!isBossKind) {
        mob.def = Math.max(0, (mob.def | 0) + (Math.floor(Math.random() * 3) - 1));
        mob.sdef = Math.max(0, (mob.sdef | 0) + (Math.floor(Math.random() * 3) - 1));
      }
      mob.spd = Math.max(1.0, Math.round(((mob.spd || 3) + (Math.random() * 2 - 1) * sJ) * 10) / 10);
      mob.xpReward = Math.max(1, j(mob.xpReward, fX));
      mob.statVaried = true;
    } catch (e) {}
   try { augmentMobSpells(mob, t, isBossKind); } catch (e) { }
    try { if (!isBossKind) equipMobTechniqueGear(mob); } catch (e) { }
    try { equipMobWarGear(mob, isBossKind); } catch (e) { }
    // Missable-tame window: each tamable beast submits at its own random point
    // below SUBMIT_MAX (default 25%) HP. Rolled once at spawn so the window is
    // fixed per beast; Beastfriend (CHA) widens it at check time.
    try {
      if (t && t.tamable && !(mob.tameSubmitBase >= 0)) {
        const T = (window.CFG && window.CFG.TAME) || {};
        const mn = (T.SUBMIT_MIN != null ? T.SUBMIT_MIN : 0);
        const mx = (T.SUBMIT_MAX != null ? T.SUBMIT_MAX : (T.OFFER_HP_FRAC || 0.25));
        mob.tameSubmitBase = mn + Math.random() * Math.max(0, mx - mn);
      }
    } catch (e) {}
    return mob;
  }
  // ---- tiered arsenals: theoretical movepools + spawn loadouts ----
  // Max spell/tech tier for a roster warlord by unlock depth (eff): 1->hedge,
  // 2-3->battle, 4->war, 5+->everything. The Threshold Devourer wears no roster
  // depth (it lies on any delve's way down), so it tiers by its spawn level.
  function bossMagicTier(kind, lv) {
    try {
      if (kind === "portal_devourer") {
        const L = Math.max(1, lv | 0 || 1);
        return L >= 50 ? 4 : L >= 35 ? 3 : L >= 20 ? 2 : 1;
      }
      const eff = (window.CFG.BOSS_MIN_EFF || {})[kind] || 1;
      const T = window.CFG.BOSS_MAGIC_TIER || {};
      return T[eff] || T[Math.max(1, Math.min(6, eff))] || (eff >= 5 ? 4 : eff >= 4 ? 3 : eff >= 2 ? 2 : 1);
    } catch (e) { return 1; }
  }
  function isMimicKindLocal(kind) {
    try { return (window.CFG.MIMIC_KINDS || []).indexOf(kind) >= 0; } catch (e) { return false; }
  }
 function bodyPoolFor(body) {
   const POOLS = {
      blob: ["water_jet", "whirlpool", "venom", "toxic_stab", "glacier", "dazzle"],
      winged: ["lightning", "dazzle", "thunder_hex", "water_jet", "wind_cutter"],
      humanoid: ["fireball", "line_of_fire", "frostbite", "icicle_line", "dazzle", "tamisra", "venom", "toxic_stab", "thunder_hex", "wind_cutter", "life_drain"],
      beast: ["venom", "toxic_stab", "water_jet", "dazzle", "whirlwind", "wind_cutter", "life_drain"],
      brute: ["immolate", "fireball", "line_of_fire", "shieldwall", "whirlwind", "wind_cutter", "thunder_hex"],
      serpent: ["venom", "toxic_stab", "glacier", "icicle_line", "lightning", "water_jet", "whirlpool", "dazzle"],
      ghost: ["frostbite", "icicle_line", "glacier", "thunder_hex", "dazzle", "tamisra", "venom", "life_drain"],
      swarm: ["venom", "toxic_stab", "whirlwind", "wind_cutter", "dazzle"],
      construct: ["smite", "shieldwall", "fireball", "line_of_fire", "glacier", "icicle_line", "lightning"],
      undead: ["thunder_hex", "frostbite", "icicle_line", "venom", "toxic_stab", "smite", "glacier", "life_drain"],
   };
   return (POOLS[body] || POOLS.humanoid).filter(a => window.CFG.ABILITIES[a]);
 }
 // Theoretical movepool for a kind: every spell + technique it may draw on.
 // No cap — the spawn loadout below is where the 12-pick limit lives. Bosses:
 // template signatures + every pooled spell/tech at/below their depth tier.
  // Ordinary mobs: signatures + body pool, seasoned killers (xp>=100) + war
  // spins (tornado) + T1-2 arts, apex dragons (xp>=150) + cataclysms + T3 arts —
  // all of it under the level + kind-power spell ceiling (mobSpellMaxTier):
  // under lv 15 hedge only, under lv 40 battle, lv 40+ up to the kind's cap,
  // and weak kinds (xp<40) never rise above hedge. Bosses ignore the ceiling.
  // Mimics keep teeth only (no tier bonuses — ambush + skyfall is unfair).
  // Boss compatibility: a warlord only fields attack magic sharing an element
  // with its template signatures (fire bosses breathe fire, water bosses the
  // deep, holy bosses the light). Support/buffs (heal/cleanse/panacea/shield/
  // warcries/weapon blessings) stay universal; signatures always stay.
  // Peter the Dejected is the one exception — he fields the entire pool.
  function bossSignatureElements(kind) {
    try {
      const T = (window.CFG.MOB_TEMPLATES || {})[kind] || {};
      const AB = window.CFG.ABILITIES || {};
      const els = new Set();
      for (const a of (T.abilities || [])) {
        const ab = AB[a];
        if (ab && ab.element) els.add(String(ab.element).toLowerCase());
      }
      return els;
    } catch (e) { return new Set(); }
  }
  function bossSpellAllowed(kind, spellId) {
    try {
      if (!spellId) return false;
      if (kind === "peter_the_fallen") return true;
      const AB = window.CFG.ABILITIES || {};
      const ab = AB[spellId];
      if (!ab) return false;
      const T = (window.CFG.MOB_TEMPLATES || {})[kind] || {};
      if ((T.abilities || []).includes(spellId)) return true;
      const k = ab.kind;
      if (k === "heal" || k === "support" || k === "revive" || k === "buff" || k === "blink" || k === "eject" || k === "pull") return true;
      if (k === "technique") return true;
      if (k !== "projectile" && k !== "aoe" && k !== "cataclysm") return true;
      const els = bossSignatureElements(kind);
      if (!els.size) return true;
      const el = String(ab.element || "physical").toLowerCase();
      if (els.has(el)) return true;
      return false;
    } catch (e) { return true; }
  }
 // Spell ceiling for a wild mob (bosses exempt): the LOWER of the level
  // tier (under LV_BASIC hedge only, under LV_WAR battle, LV_WAR+ uncapped)
  // and the kind tier (template XP: XP_MID+ battle, POWER_XP+ war,
  // APEX_XP+ cataclysms — dragons only; weaker kinds cap at hedge whatever
  // their level, other apex regulars at war).
  function mobSpellMaxTier(kind, lv) {
    try {
      const T = ((window.CFG && window.CFG.MOB_TEMPLATES) || {})[kind] || {};
      const xp = (T.xp | 0) || 0;
      const PA = (window.CFG && window.CFG.MOB_ARSENAL) || {};
      const APEX = PA.APEX_XP != null ? PA.APEX_XP : 150;
      const POWER = PA.POWER_XP != null ? PA.POWER_XP : 100;
      const G = (window.CFG && window.CFG.MOB_SPELL_GATE) || {};
      const LV_B = G.LV_BASIC != null ? G.LV_BASIC : 15;
      const LV_W = G.LV_WAR != null ? G.LV_WAR : 40;
      const XM = G.XP_MID != null ? G.XP_MID : 40;
      const L = Math.max(1, lv | 0 || 1);
      const levelTier = L >= LV_W ? 4 : L >= LV_B ? 2 : 1;
      const kindTier = xp >= APEX ? 4 : xp >= POWER ? 3 : xp >= XM ? 2 : 1;
      const tier = Math.min(levelTier, kindTier);
      // bosses keep their depth-tiered ceiling; only dragons may field T4.
      try {
        const isBoss = !!(T.boss || (window.CFG.BOSS_KINDS || []).indexOf(kind) >= 0);
        if (!isBoss && !isDragonKind(kind)) return Math.min(3, tier);
      } catch (eB) {}
      return tier;
    } catch (e) { return 1; }
  }
  // ---- martial vs caster: only lore-sensible kinds cast attack magic ----
  // Martial kinds (brawlers, beasts, archers, teeth) fight with steel +
  // shallow/deep arts + physical spins/bites; they never learn projectile /
  // aoe / cataclysm magic. Everyone else (shamans, ghosts, dragons, fiend
  // casters, serenes) keeps the old spell pools. Bosses are exempt — the
  // boss branch below tiers them by depth instead.
  const MOB_MARTIAL = new Set([
    "slime", "bat", "goblin", "wolf", "mushroom", "wild_horse",
    "stable_pony", "stable_courser", "stable_destrier", "stable_zephyr", "stable_aegis",
    "tide_turtle", "cinder_steed", "skeleton", "velociraptor",
    "minotaur_calf", "harpy", "cyclops_whelp", "satyr", "centaur_foal",
    "stymphalian", "gorgon_spawn", "hydra_spawn", "kobold", "draugr",
    "troll_whelp", "fenrir_pup", "lindworm", "anubite", "scarab_swarm",
    "mummy", "sobek_spawn", "khepri_beetle", "gasha_skull", "nurikabe",
    "redcap", "dullahan_herald", "leshy", "striga", "domovoi_rogue",
    "jiangshi", "goblin_brute", "orc_grunt", "gnoll", "gnoll_hunter",
    "bandit", "outlaw", "murderer", "gloomspinner", "sandmaw",
    "burrow_mole", "giant_tarantula", "tomb_scorpion", "siege_ant",
    "hive_hornet", "coral_crab", "mire_lurker", "abyss_tentacle",
    "lesser_mimic", "mimic", "greater_mimic", "mimic_devourer", "doppelganger",
    "crag_fiend", "ash_hound", "charred_colossus", "soot_stalker",
    "gore_hound", "sanguine_horror", "vein_lurker", "clot_brute",
    "coagulus", "hemorrhage", "obsidian_shard", "glass_maw",
    "obsidian_golem", "shard_ravager", "glass_spider", "marrow_eater",
    "ossuary_crawler", "ossuary_hound", "ribcage_walker", "ivory_tyrantkin",
    "flesh_mound", "gut_lurker", "sinew_stalker", "maw_walker",
    "bile_spitter", "organ_swarm", "gullet_worm", "muscle_brute",
    "pulse_mass", "demon_warden",
  ]);
  // Draconic kinds — the ONLY regular mobs allowed a cataclysm, each its
  // element's own (see thematicCataclysm): the apex dragon roster (peak,
  // frost, mire, roc, colossus, umbral + second-wave + dawn) and the lesser
  // drakes. Bosses are unaffected (warlords keep their template kits +
  // depth-tiered arsenals, dragon or not).
  const DRAGON_KINDS = new Set([
    "peak_dragon", "frostwyrm", "mire_hydra", "tempest_roc",
    "prism_colossus", "umbral_wyrm", "black_dragon", "bone_dragon",
    "void_dragon", "cloud_dragon", "ground_dragon", "divine_dragon",
    "lesser_wyvern", "wyvern_fledgling", "lindworm", "hydra_spawn",
  ]);
  function isDragonKind(kind) {
    try { return DRAGON_KINDS.has(kind); } catch (e) { return false; }
  }
  function isSpellcasterKind(kind) {
    try {
      const T = ((window.CFG && window.CFG.MOB_TEMPLATES) || {})[kind] || {};
      if (T.boss || (window.CFG.BOSS_KINDS || []).indexOf(kind) >= 0) return true;
      return !MOB_MARTIAL.has(kind);
    } catch (e) { return true; }
  }
  function isShallowAb(a) {
    try { return !!(window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind === "shallow"); } catch (e) { return false; }
  }
  function isDeepAb(a) {
    try { return !!(window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind === "technique"); } catch (e) { return false; }
  }
  function shallowIdsAll() {
    try {
      const AB = window.CFG.ABILITIES || {};
      const out = Object.keys(AB).filter(a => AB[a] && AB[a].kind === "shallow");
      if (out.length) return out;
    } catch (e) { }
    return ["flowing_strikes", "faux_chop", "one_armed_guard", "glancing_arc", "splinter_hewn", "wasp_sting", "knockback_tap", "short_lunge", "twin_nock", "wrist_snap", "palm_star", "brace_bash"];
  }
  // Weapon-matched shallow for a martial kind (body + archer + shieldwall).
  function martialShallowsFor(kind, Tpl) {
    try {
      const T = Tpl || {};
      const out = [];
      if (T.archer) out.push("twin_nock");
      else {
        const body = T.body || "";
        if (body === "brute") out.push("splinter_hewn");
        else if (body === "beast" || body === "serpent" || body === "swarm" || body === "blob" || body === "winged" || body === "ghost") out.push("flowing_strikes");
        else out.push("faux_chop");
      }
      try {
        const sig = (T.abilities || []);
        if (sig.indexOf("shieldwall") >= 0 && out.indexOf("brace_bash") < 0) out.push("brace_bash");
      } catch (e2) { }
      return out.filter(a => { try { return !!window.CFG.ABILITIES[a]; } catch (e3) { return false; } });
    } catch (e) { return ["faux_chop"]; }
  }
  // Family-matched deep arts for a martial kind (share steel with the shallow).
  function martialTechsFor(kind, Tpl) {
    try {
      const T = Tpl || {};
      if (T.archer) return ["thorn_reign", "comet_shot"].filter(a => { try { return !!window.CFG.ABILITIES[a]; } catch (e) { return false; } });
      const body = T.body || "";
      if (body === "beast" || body === "serpent" || body === "swarm" || body === "blob" || body === "winged" || body === "ghost") {
        const out = ["iron_palm"];
        try { if ((T.abilities || []).indexOf("shieldwall") >= 0) out.push("stalwart_reflector"); } catch (e2) { }
        return out.filter(a => { try { return !!window.CFG.ABILITIES[a]; } catch (e3) { return false; } });
      }
      if (body === "brute") return ["skullsplitter"].filter(a => { try { return !!window.CFG.ABILITIES[a]; } catch (e) { return false; } });
      return ["skullsplitter", "cinder_edge", "viper_flurry", "feint_attack"].filter(a => { try { return !!window.CFG.ABILITIES[a]; } catch (e) { return false; } });
    } catch (e) { return []; }
  }
  // Appropriate shallows for a boss: match the families of its deep techs,
  // fall back to the martial body mapping so every warlord gets steel-arts.
  function bossShallowsFor(kind, Tpl, techs) {
    try {
      const famToShallow = { sword: "glancing_arc", axe: "splinter_hewn", dagger: "wasp_sting", hammer: "knockback_tap", spear: "short_lunge", bow: "twin_nock", whip: "wrist_snap", unarmed: "flowing_strikes", shield: "brace_bash", thrown: "palm_star" };
      const out = [];
      const push = (a) => { try { if (a && window.CFG.ABILITIES[a] && out.indexOf(a) < 0) out.push(a); } catch (e2) { } };
      try {
        for (const a of (techs || [])) {
          let fams = [];
          try { if (window.Entities && window.Entities.techWeaponFams) fams = window.Entities.techWeaponFams(a) || []; } catch (e2) { }
          if (!fams.length) { try { const f0 = (typeof techWeaponFam === "function") ? techWeaponFam(a) : null; if (f0) fams = [f0]; } catch (e3) { } }
          if (!fams.length && a === "palm_star") fams = ["thrown"];
          for (const f of fams) { const s = famToShallow[f]; if (s) push(s); }
          if (out.length >= 2) break;
        }
      } catch (e2) { }
      try {
        for (const s of martialShallowsFor(kind, Tpl || {})) { push(s); if (out.length >= 2) break; }
      } catch (e2) { }
      if (!out.length) push("faux_chop");
      if (out.length < 2) push(out[0] === "flowing_strikes" ? "brace_bash" : "flowing_strikes");
      return out.slice(0, 3);
    } catch (e) { return ["faux_chop", "flowing_strikes"]; }
  }
  function movepoolFor(kind) {
   try {
     const T = (window.CFG.MOB_TEMPLATES || {})[kind] || {};
     const AB = window.CFG.ABILITIES || {};
     const ST = window.CFG.SPELL_TIER || {}, TT = window.CFG.TECH_TIER || {};
     const isBoss = !!(T.boss || (window.CFG.BOSS_KINDS || []).indexOf(kind) >= 0);
     const spells = [], techs = [];
     const seen = new Set();
     const add = (a) => {
       if (!a || seen.has(a)) return;
       const ab = AB[a];
       if (!ab) return;
       seen.add(a);
       if (ab.kind === "technique" || ab.kind === "shallow") techs.push(a);
       else spells.push(a);
     };
     for (const a of (T.abilities || [])) add(a);
     if (isBoss) {
       const maxTier = bossMagicTier(kind, 100);
        for (const a of Object.keys(ST)) { try { if (ST[a] <= maxTier && bossSpellAllowed(kind, a)) add(a); } catch (e2) { } }
        for (const a of Object.keys(TT)) { try { if (TT[a] <= maxTier) add(a); } catch (e2) { } }
        for (const a of shallowIdsAll()) { try { if (bossSpellAllowed(kind, a)) add(a); } catch (e2) { } }
       return { spells, techs, maxTier, isBoss: true };
     }
      const casterKind = isSpellcasterKind(kind);
      if (!casterKind) {
        for (const s of martialShallowsFor(kind, T)) add(s);
        for (const a of martialTechsFor(kind, T)) add(a);
        if (!isMimicKindLocal(kind)) {
          const xpM = T.xp | 0 || 0;
          const PAM = (window.CFG.MOB_ARSENAL || {});
          const APEXM = PAM.APEX_XP != null ? PAM.APEX_XP : 150;
          if (xpM >= APEXM) {
            for (const a of Object.keys(TT)) { try { if (TT[a] === 3) add(a); } catch (e2) { } }
          }
          return { spells, techs, maxTier: 1, isBoss: false };
        }
        return { spells, techs, maxTier: 1, isBoss: false };
      }
      for (const a of bodyPoolFor(T.body)) add(a);
      if (!isMimicKindLocal(kind)) {
        const xp = T.xp | 0 || 0;
        const PA = (window.CFG.MOB_ARSENAL || {});
        const APEX = PA.APEX_XP != null ? PA.APEX_XP : 150;
        const POWER = PA.POWER_XP != null ? PA.POWER_XP : 100;
        if (xp >= POWER) {
          for (const a of Object.keys(ST)) { try { if (ST[a] === 3 && AB[a] && (AB[a].kind === "projectile" || AB[a].kind === "aoe")) add(a); } catch (e2) { } }
          for (const a of Object.keys(TT)) { try { if (TT[a] <= 2) add(a); } catch (e2) { } }
        }
        if (xp >= APEX && isDragonKind(kind)) {
          for (const a of Object.keys(ST)) { try { if (ST[a] === 4) add(a); } catch (e2) { } }
          for (const a of Object.keys(TT)) { try { if (TT[a] === 3) add(a); } catch (e2) { } }
        }
        return { spells, techs, maxTier: (xp >= APEX && isDragonKind(kind)) ? 4 : xp >= POWER ? 3 : 1, isBoss: false };
      }
      return { spells, techs, maxTier: 1, isBoss: false };
    } catch (e) { return { spells: [], techs: [], maxTier: 1, isBoss: false }; }
  }
 // Fixed sky per drake — each dragon fields exactly its own cataclysm
 // (fire drakes skyfire, ice drakes the whiteout, the hydra the wave, the
 // storm bird the hurricane, crystal the prison, void/umbral the hole,
 // the burrower an eruption, dawn the burning light).
 const DRAGON_CATACLYSM = {
   peak_dragon: "meteorfall", frostwyrm: "whiteout", mire_hydra: "tidal_wave",
   tempest_roc: "hurricane", prism_colossus: "crystal_prison",
   umbral_wyrm: "void_hole", black_dragon: "meteorfall",
   bone_dragon: "crystal_prison", void_dragon: "void_hole",
   cloud_dragon: "whiteout", ground_dragon: "raging_volcano",
   divine_dragon: "burning_light", lesser_wyvern: "meteorfall",
   wyvern_fledgling: "meteorfall", lindworm: "barbed_plague",
   hydra_spawn: "tidal_wave",
 };
 // Thematic cataclysm for an apex DRAGON (non-boss): its fixed sky above,
 // else match its signature element (steel skipped — a frost wyrm's
 // whirlwind must not conjure a hurricane), else roll.
 function thematicCataclysm(t, poolSpells, kind) {
   try {
     const AB = window.CFG.ABILITIES || {};
     // fixed sky first — exact, no rolls.
     try {
       const fixed = (typeof DRAGON_CATACLYSM !== "undefined" && kind) ? DRAGON_CATACLYSM[kind] : null;
       if (fixed && AB[fixed]) return fixed;
     } catch (eF) {}
     const els = new Set();
     // steel isn't breath: skip weapon-arts when reading the dragon's own
     // element (a frost wyrm's whirlwind must not conjure a hurricane).
     try {
       for (const a of ((t && t.abilities) || [])) {
         const ab = AB[a];
         if (!ab || ab.kind === "technique" || ab.kind === "shallow") continue;
         if (ab.element) els.add(ab.element);
       }
     } catch (eS) {}
     if (!els.size) {
       for (const a of (poolSpells || [])) { const ab = AB[a]; if (ab && ab.element) els.add(ab.element); }
     }
      const byEl = { fire: ["meteorfall", "raging_volcano"], water: ["tidal_wave", "primordial_sea"], ice: ["whiteout", "crystal_prison"], electric: ["energy_beam"], physical: ["hurricane", "storm_of_blades"], holy: ["burning_light", "void_hole", "blood_hole"], nature: ["barbed_plague", "blood_hole"] };
      const keys = ["fire", "water", "ice", "electric", "physical", "holy", "nature"].filter(e => els.has(e));
      const opts = [];
      for (const e of keys) for (const a of (byEl[e] || [])) if (AB[a]) opts.push(a);
      if (opts.length) return opts[(Math.random() * opts.length) | 0];
      const all = ["meteorfall", "tidal_wave", "whiteout", "energy_beam", "hurricane", "storm_of_blades", "primordial_sea", "raging_volcano", "crystal_prison", "burning_light", "barbed_plague", "void_hole", "blood_hole"].filter(a => AB[a]);
     return all[(Math.random() * all.length) | 0];
   } catch (e) { return "meteorfall"; }
 }
  function spellTierOf(a) {
    try {
      const AB = window.CFG.ABILITIES || {};
      const ab = AB[a];
      if (!ab) return 0;
      if (ab.kind === "technique") return (window.CFG.TECH_TIER || {})[a] || 0;
      if (ab.kind === "shallow") return 1;
      return (window.CFG.SPELL_TIER || {})[a] || 0;
    } catch (e) { return 0; }
  }
  function isAttackAb(a) {
    try {
      const k = window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind;
      return k === "projectile" || k === "aoe" || k === "cataclysm" || k === "technique";
    } catch (e) { return false; }
  }
  function shuffleIn(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }
  // Random thematic bonus spells so attack patterns vary per spawn, plus a
  // guaranteed self-care kit (bosses always heal HP + statuses). Bosses draw
  // up to 12 from their (uncapped) movepool: at least 3 of the highest-tier
  // SPELLS they can field (shortfall cascades a tier down) plus at least 2
  // TECHNIQUES (shortfall substitutes another high-tier spell, per spec);
  // powerful mobs guarantee war-magic (tornado, lv 15+), apex dragons a
  // cataclysm (lv 40+ apex only) + an art.
  function augmentMobSpells(mob, t, isBossKind) {
    const pool = movepoolFor(mob.kind);
    const has = (a) => mob.abilities.includes(a);
    const isTechAb = (a) => { try { return window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind === "technique"; } catch (e) { return false; } };
    const isShallowAbL = (a) => { try { return window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind === "shallow"; } catch (e) { return false; } };
    if (isBossKind) {
      if (mob.kind === "peter_the_fallen") {
        try {
          const ABP = window.CFG.ABILITIES || {};
          const full = [];
          for (const a of Object.keys(ABP)) {
            try {
              if (a === "angel_of_life" || a === "eject" || a === "grapple" || a === "revive") continue;
              const k = ABP[a] && ABP[a].kind;
              if (k === "projectile" || k === "aoe" || k === "cataclysm" || k === "heal" || k === "support" || k === "buff" || k === "blink" || k === "technique" || k === "shallow") full.push(a);
            } catch (eP) { }
          }
          const seenP = new Set();
          mob.abilities = full.filter(a => { if (seenP.has(a)) return false; seenP.add(a); return true; });
        } catch (eP) { }
        let dearP = 0;
        for (const a of mob.abilities) { try { const ab = window.CFG.ABILITIES[a]; if (ab && ab.mp > dearP) dearP = ab.mp; } catch (eP2) { } }
        try { const wantP = wantMpFor(t.mp, dearP, true); if (mob.maxMp < wantP) mob.maxMp = wantP; } catch (eP3) { }
        return;
      }
      if (!has("heal")) mob.abilities.push("heal");
      if (!has("panacea") && !has("cleanse")) mob.abilities.push("panacea");
      // effective tier (the lying gate scales with its spawn level, not depth)
      let effTier = pool.maxTier;
      try { effTier = bossMagicTier(mob.kind, mob.lv); } catch (e2) { }
      const allowed = [...pool.spells, ...pool.techs].filter(a => {
        if (has(a)) return false;
        const tier = spellTierOf(a);
        return tier > 0 && tier <= effTier;
      });
      const take = (a) => {
        if (mob.abilities.length >= 14) return false;
        mob.abilities.push(a);
        const ix = allowed.indexOf(a);
        if (ix >= 0) allowed.splice(ix, 1);
        return true;
      };
      // at least 3 of the highest-tier SPELLS fieldable (cascade down if short)
      let needSpells = 3;
      for (const a of mob.abilities) {
        try { if (!isTechAb(a) && spellTierOf(a) === effTier && isAttackAb(a)) needSpells--; } catch (e3) { }
      }
      needSpells = Math.max(0, needSpells);
      for (let tier = effTier; tier >= 1 && needSpells > 0; tier--) {
        const cands = shuffleIn(allowed.filter(a => !isTechAb(a) && spellTierOf(a) === tier && isAttackAb(a)));
        for (const a of cands) {
          if (needSpells <= 0 || mob.abilities.length >= 14) break;
          take(a);
          needSpells--;
        }
      }
      // at least 2 techniques; a thin tech pool substitutes high-tier spells
      let needTechs = 2;
      for (const a of mob.abilities) {
        try { if (isTechAb(a)) needTechs--; } catch (e3) { }
      }
      needTechs = Math.max(0, needTechs);
      for (let tier = effTier; tier >= 1 && needTechs > 0; tier--) {
        const cands = shuffleIn(allowed.filter(a => isTechAb(a) && spellTierOf(a) === tier));
        for (const a of cands) {
          if (needTechs <= 0 || mob.abilities.length >= 14) break;
          take(a);
          needTechs--;
        }
      }
      if (needTechs > 0) {
        // not enough techniques to draw: substitute high-tier spells instead
        for (let tier = effTier; tier >= 1 && needTechs > 0; tier--) {
          const cands = shuffleIn(allowed.filter(a => !isTechAb(a) && spellTierOf(a) === tier && isAttackAb(a)));
          for (const a of cands) {
            if (needTechs <= 0 || mob.abilities.length >= 14) break;
            take(a);
            needTechs--;
          }
        }
      }
      try {
        let needShallow = 2;
        for (const a of mob.abilities) { try { if (isShallowAbL(a)) needShallow--; } catch (eS) { } }
        needShallow = Math.max(0, needShallow);
        if (needShallow > 0) {
          let pref = [];
          try { pref = bossShallowsFor(mob.kind, t, mob.abilities.filter(a => isTechAb(a))) || []; } catch (eS2) { pref = []; }
          for (const s of pref) { if (needShallow <= 0 || mob.abilities.length >= 14) break; if (!has(s) && allowed.indexOf(s) >= 0) { take(s); needShallow--; } }
          if (needShallow > 0) {
            const cands = shuffleIn(allowed.filter(a => isShallowAbL(a)));
            for (const a of cands) { if (needShallow <= 0 || mob.abilities.length >= 14) break; take(a); needShallow--; }
          }
        }
      } catch (eS) { }
      // random fill to the 14-pick cap (care + signatures + top-tier first;
      // shallows already guaranteed above, so fill with spells/deeps only —
      // and never more than 3 shallows total (variety, not an art lecture)
      for (const a of shuffleIn(allowed.filter(a => !isShallowAbL(a)))) {
        if (mob.abilities.length >= 14) break;
        mob.abilities.push(a);
      }
      try {
        let nSh = mob.abilities.filter(a => isShallowAbL(a)).length;
        for (const a of shuffleIn(allowed)) {
          if (mob.abilities.length >= 14) break;
          if (mob.abilities.includes(a)) continue;
          if (isShallowAbL(a) && nSh >= 3) continue;
          mob.abilities.push(a);
          if (isShallowAbL(a)) nSh++;
        }
      } catch (eF) { }
    } else {
      // 1-2 random bonus attack spells (projectiles/status), never duplicates
      // level + kind-power ceiling for this spawn's spells (bosses exempt;
      // weapon arts are untouched — steel is gated separately)
      const maxTier = mobSpellMaxTier(mob.kind, mob.lv);
      // strip signatures above the ceiling (unlisted utility — blinks, pulls —
      // and weapon arts always stay; a stripped blaster falls back on melee)
      try {
        mob.abilities = mob.abilities.filter(a => {
          try {
            const ab = window.CFG.ABILITIES[a];
            if (!ab || ab.kind === "technique" || ab.kind === "shallow") return true;
            const tier = spellTierOf(a) || 0;
            return tier <= 0 || tier <= maxTier;
          } catch (e2) { return true; }
        });
      } catch (e2) { }
      let casterSpawn = true;
      try { casterSpawn = isSpellcasterKind(mob.kind); } catch (eM) { casterSpawn = true; }
      if (!casterSpawn) {
        try {
          const aq = !!(t && t.aquatic);
          mob.abilities = mob.abilities.filter(a => {
            try {
              const ab = window.CFG.ABILITIES[a];
              if (!ab) return true;
              const k = ab.kind;
              if (k === "technique" || k === "shallow" || k === "heal" || k === "support" || k === "revive" || k === "buff" || k === "blink" || k === "eject" || k === "pull") return true;
              if (a === "whirlwind" || a === "tornado") return true;
              if (a === "venom" || a === "toxic_stab") return true;
              if ((a === "water_jet" || a === "whirlpool" || a === "tideburst") && aq) return true;
              return false;
            } catch (eM2) { return true; }
          });
        } catch (eM3) { }
      }
      const tplAttacks = mob.abilities.filter(isAttackAb).length;
      const targetAttacks = Math.min(4, tplAttacks + 2);
      const bodyPool = bodyPoolFor((t && t.body) || "");
      const countAttacks = () => mob.abilities.filter(a => { const ab = window.CFG.ABILITIES[a]; return ab && (ab.kind === "projectile" || ab.kind === "aoe"); }).length;
      let guard = 0;
      // cap the kit BEFORE pushing (a signature-heavy drake must not blow
      // past 7 here — its own cataclysm still has to fit below).
      if (casterSpawn) while (countAttacks() < targetAttacks && mob.abilities.length < 7 && guard++ < 10) {
        const pick = bodyPool[(Math.random() * bodyPool.length) | 0];
        if (!pick || mob.abilities.includes(pick)) continue;
        const ab = window.CFG.ABILITIES[pick];
        if (!ab || ab.kind === "heal" || ab.kind === "support" || ab.kind === "revive" || ab.kind === "buff") continue;
        if ((spellTierOf(pick) || 0) > maxTier) continue;
        mob.abilities.push(pick);
        if (countAttacks() >= 3 && Math.random() < 0.5) break;
        if (mob.abilities.length >= 7) break;
      }
      // power bands (never mimics), all under the spell ceiling:
      // war-magic for seasoned killers (lv 15+), a thematic cataclysm + an
      // art for apex DRAGONS (lv 40+ apex only — other regular mobs never
      // touch cataclysms, whatever their power)
      try {
        if (!isMimicKindLocal(mob.kind)) {
          const xp = (t && t.xp | 0) || 0;
          const PA = (window.CFG.MOB_ARSENAL || {});
          const APEX = PA.APEX_XP != null ? PA.APEX_XP : 150;
          const POWER = PA.POWER_XP != null ? PA.POWER_XP : 100;
          if (xp >= POWER && maxTier >= 2 && !has("tornado") && mob.abilities.length < 7) mob.abilities.push("tornado");
          if (!casterSpawn) {
            const mLv = Math.max(1, mob.lv | 0 || 1);
            if (mLv >= 10) { for (const s of martialShallowsFor(mob.kind, t)) { if (mob.abilities.length >= 7) break; if (!has(s)) mob.abilities.push(s); } }
          }
          if (xp >= APEX && maxTier >= 4 && casterSpawn && isDragonKind(mob.kind)) {
            // a dragon always flies its own sky: the grant may push a full
            // kit to 8 so a signature-heavy drake (black) isn't skipped.
            if (!mob.abilities.some(a => { const ab = window.CFG.ABILITIES[a]; return ab && ab.kind === "cataclysm"; }) && mob.abilities.length < 8)
              mob.abilities.push(thematicCataclysm(t, mob.abilities, mob.kind));
            const techs = (pool.techs || []).filter(a => !has(a) && window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind === "technique");
            // apex horror leads with its deepest art (cascade down if none)
            techs.sort((a, b) => spellTierOf(b) - spellTierOf(a));
            if (techs.length && !mob.abilities.some(a => window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind === "technique") && mob.abilities.length < 7)
              mob.abilities.push(techs[(Math.random() * Math.min(techs.length, 5)) | 0]);
          } else if (xp >= POWER) {
            const techs = (pool.techs || []).filter(a => !has(a) && spellTierOf(a) <= 2 && window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind === "technique");
            if (techs.length && !mob.abilities.some(a => window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind === "technique") && mob.abilities.length < 7)
              mob.abilities.push(techs[(Math.random() * techs.length) | 0]);
          }
        }
      } catch (e2) { }
    }
    // ensure the MP pool can actually cast the kit (spawn fills mp=maxMp)
    let dearest = 0;
    for (const a of mob.abilities) { const ab = window.CFG.ABILITIES[a]; if (ab && ab.mp > dearest) dearest = ab.mp; }
    const wantMp = wantMpFor(t.mp, dearest, isBossKind);
    if (mob.maxMp < wantMp) {
      mob.maxMp = wantMp;
    }
  }
  // ---- mob war-gear: technique users wield the steel ----
  // Bosses need no weapon (the cast gate exempts them), but every powerful
  // non-boss mob that fields a technique spawns carrying the matching
  // weapon — tiered by spawn level, floored by power band (seasoned killers
  // steel+, apex horrors mythril+). The wield check in game.js castAbility
  // then passes, and techWeaponScale bites by tier. Mob basic strikes ride
  // the steel too (meleeMult reads it) — which is what wielding a
  // dragonbone blade should mean.
  const MOB_GEAR_MATS = ["rusted", "iron", "steel", "silver", "mythril", "dragonbone"];
  const MOB_GEAR_SWORDS = ["rusted_sword", "iron_sword", "steel_sword", "silver_sword", "mythril_sword", "dragonbone_sword"];
  const MOB_GEAR_BOWS = ["old_bow", "oak_bow", "yew_bow", "wardens_bow", "frostwood_bow", "yggdrasil_bow"];
  const MOB_GEAR_SHIELDS = ["wooden_buckler", "iron_shield", "steel_shield", "silver_shield", "mythril_shield", "dragonbone_shield"];
  function mobGearTierFor(lv) {
    const L = Math.max(1, lv | 0 || 1);
    if (L >= 60) return 5;
    if (L >= 40) return 4;
    if (L >= 28) return 3;
    if (L >= 16) return 2;
    if (L >= 6) return 1;
    return 0;
  }
  function gearIdForFamTier(fam, tier) {
    try {
      const i = Math.max(0, Math.min(5, tier | 0 || 0));
      if (fam === "sword") return MOB_GEAR_SWORDS[i];
      if (fam === "bow") return MOB_GEAR_BOWS[i];
      if (fam === "shield") return MOB_GEAR_SHIELDS[i];
      if (fam === "dagger" || fam === "axe" || fam === "hammer" || fam === "spear" || fam === "whip")
        return MOB_GEAR_MATS[i] + "_" + fam;
    } catch (e) { }
    return null;
  }
  // Deterministic preview for the Codex: the kind's deepest movepool art
  // picks the family (ties broken by id so every client shows the same).
  function mobTechniqueGear(kind, lv) {
    try {
      const mp = movepoolFor(kind) || {};
      const techs = [...(mp.techs || [])];
      if (!techs.length) return { weapon: null, shield: null, fam: null };
      techs.sort((a, b) => { try { const ka = window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind; const kb = window.CFG.ABILITIES[b] && window.CFG.ABILITIES[b].kind; const da = ka === "technique" ? 1 : 0, db = kb === "technique" ? 1 : 0; if (da !== db) return db - da; } catch (eS) { } return (spellTierOf(b) - spellTierOf(a)) || (a < b ? -1 : a > b ? 1 : 0); });
      const fam = techWeaponFam(techs[0]);
      let tier = 0;
      try {
        const xp = (((window.CFG.MOB_TEMPLATES || {})[kind] || {}).xp | 0) || 0;
        tier = mobWarTier(lv, false, xp);
      } catch (e2) { tier = mobWarTier(lv, false, 0); }
      if (fam === "shield") return { weapon: null, shield: gearIdForFamTier("shield", tier), fam };
      if (!fam || fam === "unarmed") return { weapon: null, shield: null, fam: fam || null };
      return { weapon: gearIdForFamTier(fam, tier), shield: null, fam };
    } catch (e) { return { weapon: null, shield: null, fam: null }; }
  }
  // Distinct weapon families a kind's movepool may draw (Codex "Wields" line).
  function mobTechniqueFams(kind) {
    try {
      const mp = movepoolFor(kind) || {};
      const out = [];
      for (const a of (mp.techs || [])) {
        let fs = [];
        try { if (typeof techWeaponFams === "function") fs = techWeaponFams(a) || []; } catch (e2) { }
        if (!fs.length) { const f0 = techWeaponFam(a) || "unarmed"; fs = [f0]; }
        for (const f of fs) if (out.indexOf(f) < 0) out.push(f);
      }
      return out;
    } catch (e) { return []; }
  }
  // Spawn-time fitting: the mob's ACTUAL drawn art picks the steel (mobs
  // draw at most one art, so one weapon always covers the whole kit; a
  // shield art adds a shield alongside whatever the weapon art needs).
  function equipMobTechniqueGear(mob) {
    try {
      if (!mob || isBossMobKind(mob.kind)) return mob;
      const abs = mob.abilities || [];
      const techs = abs.filter(a => { try { const k = window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind; return k === "technique" || k === "shallow"; } catch (e) { return false; } });
      if (!techs.length) return mob;
      if (!mob.equipment || typeof mob.equipment !== "object") mob.equipment = { weapon: null, armor: null, trinket: null, shield: null };
      let tier = 0;
      try {
        const T = ((window.CFG && window.CFG.MOB_TEMPLATES) || {})[mob.kind] || {};
        tier = mobWarTier(mob.lv, false, (T.xp | 0) || 0);
      } catch (e2) { try { tier = mobWarTier(mob.lv, false, 0); } catch (e3) { tier = 0; } }
      tier = Math.max(0, Math.min(5, tier));
      techs.sort((a, b) => { try { const ka = window.CFG.ABILITIES[a] && window.CFG.ABILITIES[a].kind; const kb = window.CFG.ABILITIES[b] && window.CFG.ABILITIES[b].kind; const da = ka === "technique" ? 1 : 0, db = kb === "technique" ? 1 : 0; if (da !== db) return db - da; } catch (eS) { } return (spellTierOf(b) - spellTierOf(a)) || (a < b ? -1 : a > b ? 1 : 0); });
      let weapon = null, shield = null;
      for (const a of techs) {
        const f = techWeaponFam(a);
        if (f === "shield") {
          const id = gearIdForFamTier("shield", tier);
          if (id && window.Items && window.Items.ITEMS[id]) shield = id;
        } else if (f && f !== "unarmed" && !weapon) {
          const id = gearIdForFamTier(f, tier);
          if (id && window.Items && window.Items.ITEMS[id]) weapon = id;
        }
      }
      if (weapon) mob.equipment.weapon = weapon;
      if (shield) mob.equipment.shield = shield;
    } catch (e) { }
    return mob;
  }
  // ---- mob war-gear: every wild fighter spawns armed AND armored ----
  // Level-appropriate steel, by band (low: lv<20, mid: 20-49, high: 50+):
  // low mobs draw RUSTY, low bosses STEEL; mid mobs draw STEEL or MYTHRIL
  // (coin flip per spawn), mid bosses DRAGONBONE; high mobs AND high bosses
  // draw DRAGONBONE. Seasoned killers (template XP 100+) floor at steel,
  // apex horrors (XP 150+) at mythril — a weak body with a feared name still
  // carries real steel. Technique wielders already hold their art's steel
  // (see above — never replace it); everyone else draws a random melee weapon
  // or bow, tiered the same way. Template archers always take the bow; other
  // kinds take a bow ~22% of the time, steel otherwise (swords and spears
  // weighted, with axes, hammers, daggers and whips in the mix). Bosses draw
  // too (their cast gate stays exempt — a warlord IS the weapon — but their
  // basic strikes ride the steel via meleeMult, same as any wild mob).
  // Armor rides the same tier: battle-casters the robe track, restorative
  // chanters habitus, martial-form fighters kasaya, speedsters the light
  // track, everyone else the heavy track — high bands wear the top of
  // their track (wyrmshroud / seraph habit / dragonhide kasaya /
  // shadowweave / dragonbone plate). Armor counts in combat (see
  // combatDef/combatSdef in game.js) plus resists.
  // Mobs with bows fire infinite arrows (see shootBow in game.js): no quiver,
  // no pack, no stock — the bow just looses.
  // War bands: 0 low (lv<20), 1 mid (20-49), 2 high (50+).
  function mobWarBand(lv) {
    const L = Math.max(1, lv | 0 || 1);
    if (L >= 50) return 2;
    if (L >= 20) return 1;
    return 0;
  }
  // Tier for a spawn's steel: bosses sit a full ladder above mobs (a low
  // warlord still draws steel, mid+ warlords dragonbone).
  function mobWarTier(lv, isBoss, xp) {
    const band = mobWarBand(lv);
    let tier;
    if (isBoss) tier = band === 0 ? 2 : 5;
    else if (band === 2) tier = 5;
    else if (band === 1) tier = Math.random() < 0.5 ? 2 : 4;
    else tier = 0;
    if (!isBoss) {
      try {
        const x = (xp | 0) || 0;
        if (x >= 150) tier = Math.max(tier, 4);
        else if (x >= 100) tier = Math.max(tier, 2);
      } catch (e2) { }
    }
    return Math.max(0, Math.min(5, tier));
  }
  const MOB_ARMOR_TRACKS = {
    robe: ["cloth_robe", "mage_robe", "archmage_robe", "tideward_robe", "holy_vestments", "wyrmshroud_robe"],
    habitus: ["novice_habit", "canon_habit", "canon_habit", "vesper_habit", "vesper_habit", "seraph_habit"],
    light: ["leather_armor", "wayfarer_garb", "ranger_garb", "shadowweave_garb", "shadowweave_garb", "dragonscale_vest"],
    heavy: ["leather_armor", "iron_armor", "steel_plate", "mythril_plate", "mythril_plate", "dragonbone_plate"],
    kasaya: ["patched_kasaya", "ironthread_kasaya", "ironthread_kasaya", "sunsilk_kasaya", "sunsilk_kasaya", "dragonhide_kasaya"],
  };
  // Which armor track a kind wears: battle-casters robe, restorative
  // chanters habitus, martial-form fighters kasaya, speedsters leather,
  // everything else plate. Habitus = restorative-rite chanters (heal/
  // panacea/revive/cleanse at least matching their attack magic);
  // Ascetic = a whirlwind / iron-palm form in the base kit (warlords wear
  // the gi whatever their bulk, rank-and-file only while still light).
  function mobArmorTrack(kind, Tpl) {
    try {
      const T = Tpl || {};
      const AB = (window.CFG && window.CFG.ABILITIES) || {};
      let combat = 0, sup = 0;
      for (const a of (T.abilities || [])) {
        if (PHYSICAL.has(a)) continue; // whirlwind/strike/bowshot are physical vehicles
        let k = null;
        try { k = AB[a] && AB[a].kind; } catch (e2) { }
        if (k === "projectile" || k === "aoe" || k === "cataclysm") combat++;
        else if (MOB_SPELL_KINDS.has(k)) sup++;
      }
      const a = mobArchetype(kind, T);
      const casterLean = a.caster >= 0.5 && a.caster >= a.physical;
      if (casterLean && sup > 0 && sup >= combat) return "habitus";
      if (casterLean) return "robe";
      const forms = (T.abilities || []).some(x => x === "whirlwind" || x === "iron_palm");
      if (forms) {
        let isBoss = false;
        try { isBoss = !!((T && T.boss) || ((window.CFG.BOSS_KINDS || []).indexOf(kind) >= 0)); } catch (eB) { }
        if (isBoss || a.tanky < 0.75) return "kasaya";
      }
      if (a.speedy >= 0.45 && a.speedy > a.tanky) return "light";
      return "heavy";
    } catch (e) { return "heavy"; }
  }
  function mobArmorIdForTier(track, tier) {
    try {
      const t = MOB_ARMOR_TRACKS[track] || MOB_ARMOR_TRACKS.heavy;
      const id = t[Math.max(0, Math.min(5, tier | 0 || 0))];
      if (id && window.Items && window.Items.ITEMS[id]) return id;
    } catch (e) { }
    return null;
  }
  // Fit one mob's plate (never replaces worn armor — art steel stays).
  function fitMobArmor(mob, tier) {
    try {
      if (!mob || mob.isTame || mob.inParty) return mob;
      if (!mob.equipment || typeof mob.equipment !== "object") mob.equipment = { weapon: null, armor: null, trinket: null, shield: null };
      if (mob.equipment.armor) return mob;
      let Tpl = null;
      try { Tpl = ((window.CFG && window.CFG.MOB_TEMPLATES) || {})[mob.kind] || null; } catch (e2) { Tpl = null; }
      const track = mobArmorTrack(mob.kind, Tpl);
      const id = mobArmorIdForTier(track, tier);
      if (id) mob.equipment.armor = id;
    } catch (e) { }
    return mob;
  }
  function equipMobWarGear(mob, isBossKind) {
    try {
      if (!mob || mob.isTame || mob.inParty) return mob;
      if (!mob.equipment || typeof mob.equipment !== "object") mob.equipment = { weapon: null, armor: null, trinket: null, shield: null };
      let Tpl = null;
      try { Tpl = ((window.CFG && window.CFG.MOB_TEMPLATES) || {})[mob.kind] || null; } catch (e2) { Tpl = null; }
      const xp = (Tpl && (Tpl.xp | 0)) || 0;
      const tier = mobWarTier(mob.lv, !!isBossKind, xp);
      // plate first: art-wielders keep their steel but still dress for band
      try { fitMobArmor(mob, tier); } catch (eA) { }
      if (mob.equipment.weapon) return mob; // art steel already fitted
      try {
        const absU = mob.abilities || [];
        const hasUnarmedArt = absU.some(a => { try { const ab = window.CFG.ABILITIES[a]; if (!ab) return false; if (ab.kind !== "technique" && ab.kind !== "shallow") return false; let fs = []; try { if (window.Entities && window.Entities.techWeaponFams) fs = window.Entities.techWeaponFams(a) || []; } catch (eU) { }
          if (!fs.length) { try { const f0 = techWeaponFam(a); fs = f0 ? [f0] : []; } catch (eU2) { } }
          if (!fs.length) return true; return fs.length === 1 && fs[0] === "unarmed"; } catch (eU3) { return false; } });
        if (hasUnarmedArt) return mob;
      } catch (eU) { }
      const isArcherTpl = !!(Tpl && Tpl.archer);
      const takeBow = isArcherTpl || Math.random() < 0.22;
      if (takeBow) {
        const id = gearIdForFamTier("bow", tier);
        if (id && window.Items && window.Items.ITEMS[id]) mob.equipment.weapon = id;
        return mob;
      }
      const fams = ["sword", "sword", "spear", "spear", "axe", "hammer", "dagger", "whip"];
      // shuffle a copy so the draw order is random per spawn
      for (let i = fams.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        const tmp = fams[i]; fams[i] = fams[j]; fams[j] = tmp;
      }
      for (const fam of fams) {
        const id = gearIdForFamTier(fam, tier);
        if (id && window.Items && window.Items.ITEMS[id]) { mob.equipment.weapon = id; break; }
      }
    } catch (e) { }
    return mob;
  }
  function xpFor(lv) { return window.CFG.xpNext(lv); }
  // returns {leveled:boolean, newAbilities:[], statPoints, skillPoints}
  // NOTE (per-tree skill points): level-ups grant stat points only. Skill
  // points are earned per tree by USING that tree (hits, casts, parries...),
  // so skills grow with practice, not with levels. The first point in any
  // tree is cheapest; each further point in that tree needs more (see TREE_EARN).
  // skillPoints stays 0 here
  // to keep the call shape; p.skillPoints is a legacy pool for old saves.
  function gainXp(ent, amount) {
    ent.xp += amount;
    let leveled = false; const newAbs = [];
    let sp = 0; const skp = 0;
    // level cap 100 for everyone but the player (ancient bosses are spawned,
    // never leveled, but exempt them too for safety)
    if (ent.kind !== "player" && !ent.isAncient && ent.lv >= 100) {
      ent.xp = Math.min(ent.xp, xpFor(ent.lv) - 1);
      return { leveled, newAbilities: newAbs, statPoints: sp, skillPoints: skp };
    }
    while (ent.xp >= xpFor(ent.lv)) {
      ent.xp -= xpFor(ent.lv); ent.lv++;
      leveled = true;
      if (ent.kind === "player") {
        ensureProgression(ent);
        ent.statPoints += window.CFG.STAT_POINTS_PER_LEVEL;
        sp += window.CFG.STAT_POINTS_PER_LEVEL;
        recalcDerived(ent, true);
        ent.hp = Math.min(ent.maxHp, ent.hp + Math.round(ent.maxHp * 0.5));
        ent.mp = Math.min(ent.maxMp, ent.mp + Math.round(ent.maxMp * 0.5));
        // NOTE: players learn new spells from spellbooks only — no auto-unlock.
      } else {
        // NPCs / war parties: the base body climbs the NPC level curve
        // inside npcLevelUp (gear re-applied on top), plus ability unlocks.
        // Party loadouts re-apply gear so nothing is lost.
        try {
          const hb = ent.hp, mb = ent.mp;
          if (ent.baseMaxHp != null && window.Items && window.Items.npcLevelUp) window.Items.npcLevelUp(ent);
          ent.hp = Math.min(ent.maxHp, hb + Math.round(ent.maxHp * 0.5));
          ent.mp = Math.min(ent.maxMp, mb + Math.round(ent.maxMp * 0.5));
        } catch (e) {
          ent.hp = Math.min(ent.maxHp, ent.hp + Math.round(ent.maxHp * 0.5));
          ent.mp = Math.min(ent.maxMp, ent.mp + Math.round(ent.maxMp * 0.5));
        }
        const unlock = abilityUnlockFor(ent);
        if (unlock && !ent.abilities.includes(unlock)) { ent.abilities.push(unlock); newAbs.push(unlock); }
      }
    }
    return { leveled, newAbilities: newAbs, statPoints: sp, skillPoints: skp };
  }
  function abilityUnlockFor(ent) {
    // Kits no longer contain the old slash spell (NPCs swing their wielded
    // blade instead), so the level gates moved up one slot to keep unlocking
    // the same spells as before: lv2 → first spell, lv4 → second, lv6 → third.
    const kit = (window.CFG.ROLE_KIT[ent.role] || window.CFG.ROLE_KIT.villager).filter(a => a !== "slash");
    if (ent.lv >= 2 && kit[0] && !ent.abilities.includes(kit[0])) return kit[0];
    if (ent.lv >= 4 && kit[1] && !ent.abilities.includes(kit[1])) return kit[1];
    if (ent.lv >= 6 && kit[2] && !ent.abilities.includes(kit[2])) return kit[2];
    // legacy player catch-up (pre-spellbook saves that never found books)
    if (ent.kind === "player") {
      for (const id of ["whirlwind", "heal", "frostbite", "shieldwall"]) {
        if (!ent.abilities.includes(id) && ent.lv >= 3) return id;
      }
    }
    return null;
  }
  // ---------- perks / scaling ----------
  // internal melee ("strike") + bow ("bowshot") vehicles ride here so they
  // scale with Strength like the old weapon spells did
  const PHYSICAL = new Set(["strike", "whirlwind", "bowshot"]);
  // ---------- technique weapon requirement + spell tiers ----------
  // Every deep-art technique demands its weapon family as the default weapon
  // (default weapon slot / equipment.weapon; "unarmed" = bare fists).
  // Shallow arts need no weapon at all (any build casts any of them).
  function techWeaponFam(techId) {
    try {
      // thrown arts need no weapon wielded — the star leaves from the hand
      if (techId === "exploding_shuriken" || techId === "slime_shuriken" || techId === "palm_star") return null;
      if (window.CFG && window.CFG.TECH_WEAPON_FAM && Object.prototype.hasOwnProperty.call(window.CFG.TECH_WEAPON_FAM, techId)) {
        const v = window.CFG.TECH_WEAPON_FAM[techId];
        if (v == null) return null;
        if (Array.isArray(v)) return v[0] || null;
        return v;
      }
      const t = window.CFG && window.CFG.TECHNIQUES && window.CFG.TECHNIQUES[techId];
      if (t && t.req && t.req.fam) { const k = Object.keys(t.req.fam); if (k.length) return k[0]; }
    } catch (e) { }
    return null;
  }
  // Shallow arts may accept several families (Faux Chop: axe/sword/dagger).
  // Returns the full accepted list; single-family arts return one entry.
  function techWeaponFams(techId) {
    try {
      if (techId === "exploding_shuriken" || techId === "slime_shuriken" || techId === "palm_star") return [];
      if (window.CFG && window.CFG.TECH_WEAPON_FAM && Object.prototype.hasOwnProperty.call(window.CFG.TECH_WEAPON_FAM, techId)) {
        const v = window.CFG.TECH_WEAPON_FAM[techId];
        if (v == null) return [];
        if (Array.isArray(v)) return v.slice();
        return [v];
      }
      const tt = window.CFG && window.CFG.TECHNIQUES && window.CFG.TECHNIQUES[techId];
      if (tt && tt.req && tt.req.fam) { const k = Object.keys(tt.req.fam); if (k.length) return [k[0]]; }
    } catch (e) { }
    return [];
  }
  function techWeaponName(fam) {
    try {
      if (!fam) return "?";
      if (fam === "unarmed") return "bare fists";
      const t = window.CFG && window.CFG.SKILL_TREES && window.CFG.SKILL_TREES[fam];
      if (t && t.name) return t.name.toLowerCase().replace(/play|ing$/i, "").trim() || fam;
      return fam;
    } catch (e) { return fam || "?"; }
  }
  // One-way spell inheritance: child gains every unlocked rank of its parent
  // chain (transitively). Parents never gain from children.
  function spellParent(abId) {
    try { if (window.CFG && window.CFG.SPELL_PARENTS) return window.CFG.SPELL_PARENTS[abId] || null; } catch (e) { }
    return null;
  }
  function spellAncestors(abId) {
    const out = [];
    try {
      let cur = spellParent(abId);
      let guard = 0;
      while (cur && guard++ < 8) {
        out.push(cur);
        cur = spellParent(cur);
      }
    } catch (e) { }
    return out;
  }
  function spellLineage(abId) {
    try { return [abId].concat(spellAncestors(abId)); } catch (e) { return [abId]; }
  }
  function spellLineageLabel(abId) {
    try {
      const chain = spellAncestors(abId).slice().reverse();
      if (!chain.length) return null;
      const nm = (id) => { try { const a = window.CFG.ABILITIES[id]; return a ? a.name : id; } catch (e) { return id; } };
      return chain.map(nm).join(" → ");
    } catch (e) { return null; }
  }
  // Channeling: higher spells gather power before release (1.5-2.5s
  // by chain depth); base spells and ALL techniques are instantaneous.
  // Depth = number of ancestors in SPELL_PARENTS (frostbite 1, glacier 2,
  // ...). Cataclysms use the same depth scale so the chain reads
  // consistently (tidal/meteor/energy/whiteout/hurricane all ride at 2.0s).
  function spellChannelTime(abId) {
    try {
      const ab = window.CFG && window.CFG.ABILITIES ? window.CFG.ABILITIES[abId] : null;
      if (!ab) return 0;
      if (ab.kind === "technique" || ab.kind === "shallow") return 0;
      // Explicit per-spell override (cleanse 0.75s, panacea 1.0s): reads
      // before the depth scale so the value stays put whatever the chain does.
      if (ab.chan > 0) return ab.chan;
      const depth = spellAncestors(abId).length;
      if (depth <= 0) return 0;
      if (ab.kind !== "projectile" && ab.kind !== "support" && ab.kind !== "cataclysm") return 0;
      if (depth === 1) return 1.5;
      if (depth === 2) return 2.0;
      return 2.5;
    } catch (e) { return 0; }
  }
  // Flow ranks gather power faster: −15% channel time per rank (capped at
  // 3 ranks' worth, never below 0.4s). Summed across the spell's lineage
  // like Surge, so a Glacier inherits its Frostbite Flow. Mobs and allies
  // read zero Flow (getPerks is hero-only), so wild channels never shorten.
  function effectiveChannelTime(caster, abId) {
    try {
      const base = spellChannelTime(abId);
      if (!(base > 0)) return 0;
      let flow = 0;
      try { flow = getPerks(caster, abId).flow | 0; } catch (e) { flow = 0; }
      if (flow > 3) flow = 3;
      let t = base;
      if (flow > 0) t = Math.max(0.4, t * (1 - 0.15 * flow));
      // Agility: -0.05% channel time per pt (same curve as weapon speed).
      // Explicitly NOT cooldown — cooldowns ignore Agility now.
      try { t *= agiChannelMult(caster); } catch (e) { }
      return Math.max(0.4, t);
    } catch (e) {
      try { return spellChannelTime(abId) || 0; } catch (e2) { return 0; }
    }
  }
  // Disciples of Shadow: clone count / lifetime / damage from the art's own
  // ranks. Count: 2 base, +1 with Mastery, +1 at Surge 3 (max 4).
  // Lifetime: 10s + 2s per Surge rank. Damage: 50% x the art's own
  // Potency/Surge mult (techArtMult), so the standard tree sharpens clones.
  function shadowCloneStats(p) {
    try {
      const q = getPerks(p, "shadow_disciples");
      const potency = Math.min(5, q.potency | 0), surge = Math.min(3, q.surge | 0);
      const mastery = (q.mastery | 0) > 0;
      let count = 2 + (mastery ? 1 : 0) + (surge >= 3 ? 1 : 0);
      if (count > 4) count = 4;
      return {
        count,
        lifeSec: 10 + 2 * surge,
        dmgMult: 0.5 * (1 + 0.15 * potency + 0.08 * surge),
        potency, surge, mastery,
      };
    } catch (e) { return { count: 2, lifeSec: 10, dmgMult: 0.5, potency: 0, surge: 0, mastery: false }; }
  }
  // Summed ranks across self + all ancestors (mastery ORs: any mastered tier counts).
  function effectiveSpellPerks(caster, abId) {
    try {
      if (!caster || caster.kind !== "player" || !caster.spellPerks) return { potency: 0, efficiency: 0, mastery: 0, surge: 0, flow: 0 };
      let pot = 0, eff = 0, sur = 0, mas = 0, flo = 0;
      for (const id of spellLineage(abId)) {
        const q = caster.spellPerks[id] || {};
        pot += (q.potency | 0); eff += (q.efficiency | 0); sur += (q.surge | 0); flo += (q.flow | 0);
        if ((q.mastery | 0) > 0) mas = 1;
      }
      return { potency: pot, efficiency: eff, mastery: mas, surge: sur, flow: flo };
    } catch (e) { return { potency: 0, efficiency: 0, mastery: 0, surge: 0 }; }
  }
  // Strength of the wielded default weapon for a technique: weapon-tree damage
  // ranks (weaponBaseMult) x tierMult for melee families (iron > rusted),
  // bowPower (+ tier) for bows, 1x unarmed. Multiplied into projectile
  // technique damage at cast time (melee techniques already ride all of it
  // through combatDmg("strike") → meleeMult + weaponMeleeMult).
  // Per-family weapon damage mult (no wield requirement): +8%/rank on the
  // family's base node, spear phalanx guard-bonus, capstone on top. Lets
  // multi-family arts (Faux Chop) gain EVERY listed tree at once.
  function weaponBaseMultFor(p, fam) {
    try {
      if (!p || p.kind !== "player") return 1;
      const base = { sword: "edge", axe: "hewn", hammer: "crush", dagger: "fang", whip: "lash", spear: "point", bow: "draw", wand: "focus", staff: "power", unarmed: "stance" }[fam];
      if (!base) return 1;
      let m = 1 + 0.08 * wrank(p, fam, base);
      if (fam === "spear") m *= 1 + 0.05 * wrank(p, "spear", "phalanx");
      const cap = { sword: "master", axe: "reaver", hammer: "juggernaut", dagger: "assassin", whip: "crackmaster", spear: "lancer", bow: "huntsmaster", unarmed: "grandmaster" }[fam];
      if (cap && wrank(p, fam, cap) > 0) m *= fam === "axe" ? 1.3 : 1.25;
      return m;
    } catch (e) { return 1; }
  }
  // Deep-art cross-tree inheritance: which spell / shallow-art trees an
  // active art gains every unlocked rank of (one-way — the parent never
  // gains from the art). Spell entries name the TOP of the chain; the art
  // gains the whole lineage via spellLineage.
  function techSpellInherit(techId) {
    try { const v = window.CFG && window.CFG.TECH_SPELL_INHERIT && window.CFG.TECH_SPELL_INHERIT[techId]; return Array.isArray(v) ? v.slice() : []; } catch (e) { return []; }
  }
  function techShallowInherit(techId) {
    try { const v = window.CFG && window.CFG.TECH_SHALLOW_INHERIT && window.CFG.TECH_SHALLOW_INHERIT[techId]; return Array.isArray(v) ? v.slice() : []; } catch (e) { return []; }
  }
  // Summed ranks across a deep art's own tree + its spell lineage (union,
  // so Glacier + Frostbite never double-counts) + its shallow-art trees.
  // Mastery ORs: any mastered tree in the web counts as mastered.
  function effectiveTechPerks(caster, abId) {
    try {
      if (!caster || caster.kind !== "player" || !caster.spellPerks) return { potency: 0, efficiency: 0, mastery: 0, surge: 0, flow: 0 };
      const own = caster.spellPerks[abId] || {};
      let pot = (own.potency | 0), eff = (own.efficiency | 0), sur = (own.surge | 0), mas = ((own.mastery | 0) > 0) ? 1 : 0, flo = (own.flow | 0);
      const seen = {};
      seen[abId] = true;
      try {
        for (const top of techSpellInherit(abId)) {
          for (const lid of spellLineage(top)) {
            if (seen[lid]) continue;
            seen[lid] = true;
            const q = caster.spellPerks[lid] || {};
            pot += (q.potency | 0); eff += (q.efficiency | 0); sur += (q.surge | 0); flo += (q.flow | 0);
            if ((q.mastery | 0) > 0) mas = 1;
          }
        }
      } catch (e2) { }
      try {
        for (const sid of techShallowInherit(abId)) {
          if (seen[sid]) continue;
          seen[sid] = true;
          const q = caster.spellPerks[sid] || {};
          pot += (q.potency | 0); eff += (q.efficiency | 0); sur += (q.surge | 0); flo += (q.flow | 0);
          if ((q.mastery | 0) > 0) mas = 1;
        }
      } catch (e3) { }
      return { potency: pot, efficiency: eff, mastery: mas, surge: sur, flow: flo };
    } catch (e) { return { potency: 0, efficiency: 0, mastery: 0, surge: 0 }; }
  }
  function techWeaponScale(caster, techId) {
    try {
      const fams = techWeaponFams(techId);
      if (!fams.length || !caster) return 1;
      let wield = null;
      try { wield = wieldedFamily(caster); } catch (e) { return 1; }
      // Shallow arts need no weapon: every listed tree sharpens the art
      // whatever is wielded. Deep arts still demand their family.
      let shallow = false;
      try { shallow = !!(window.CFG && window.CFG.ABILITIES && window.CFG.ABILITIES[techId] && window.CFG.ABILITIES[techId].kind === "shallow"); } catch (e) { }
      if (!shallow && fams.indexOf(wield) < 0) return 1;
      // every listed weapon tree sharpens the art at once (Faux Chop gains
      // axe + sword + dagger ranks together); tier still rides the wielded steel.
      let m = 1;
      try { for (const f of fams) m *= weaponBaseMultFor(caster, f) || 1; } catch (e) { }
      try {
        const w = window.Items && window.Items.equippedWeapon ? window.Items.equippedWeapon(caster) : null;
        if (fam === "bow") {
          if (w && w.bow) {
            m *= (w.bowPower || 1);
            try { m *= (window.Items.weaponTierMult ? window.Items.weaponTierMult(w, caster && caster.equipment && caster.equipment.weapon) : 1) || 1; } catch (e2) { }
          }
        } else if (fam !== "unarmed") {
          try { m *= (window.Items.weaponTierMult ? window.Items.weaponTierMult(w, caster && caster.equipment && caster.equipment.weapon) : 1) || 1; } catch (e2) { }
          try { if (window.Items && window.Items.famDmgMult && w && w.wtype) m *= window.Items.famDmgMult(w.wtype) || 1; } catch (e2) { }
        }
      } catch (e) { }
      return Math.max(0.2, m);
    } catch (e) { return 1; }
  }
  function getPerks(caster, abId) {
    // Spell tiers inherit previous tiers (summed); deep arts with
    // cross-tree links also gain their spell + shallow-art trees.
    try { if (spellParent(abId)) return effectiveSpellPerks(caster, abId); } catch (e) { }
    try {
      if (caster && caster.kind === "player") {
        const si = (window.CFG && window.CFG.TECH_SPELL_INHERIT && window.CFG.TECH_SPELL_INHERIT[abId]) || [];
        const hi = (window.CFG && window.CFG.TECH_SHALLOW_INHERIT && window.CFG.TECH_SHALLOW_INHERIT[abId]) || [];
        if ((Array.isArray(si) && si.length) || (Array.isArray(hi) && hi.length)) return effectiveTechPerks(caster, abId);
      }
    } catch (e) { }
    if (!caster || caster.kind !== "player" || !caster.spellPerks) return { potency: 0, efficiency: 0, mastery: 0, surge: 0, flow: 0 };
    const q = caster.spellPerks[abId] || {};
    return {
      potency: Math.min(5, q.potency | 0),
      efficiency: Math.min(3, q.efficiency | 0),
      mastery: Math.min(1, q.mastery | 0),
      surge: Math.min(3, q.surge | 0),
      flow: Math.min(3, q.flow | 0),
    };
  }
  function getOwnPerks(caster, abId) {
    if (!caster || caster.kind !== "player" || !caster.spellPerks) return { potency: 0, efficiency: 0, mastery: 0, surge: 0, flow: 0 };
    const q = caster.spellPerks[abId] || {};
    return {
      potency: Math.min(5, q.potency | 0),
      efficiency: Math.min(3, q.efficiency | 0),
      mastery: Math.min(1, q.mastery | 0),
      surge: Math.min(3, q.surge | 0),
      flow: Math.min(3, q.flow | 0),
    };
  }
  function hasMastery(caster, abId) { return getPerks(caster, abId).mastery > 0; }
  function strOver(p) {
    try { return Math.max(0, toStatInt(p && p.stats && p.stats.str, 5) - 5); } catch (e) { return 0; }
  }
  function intOver(p) {
    try { return Math.max(0, toStatInt(p && p.stats && p.stats.int, 5) - 5); } catch (e) { return 0; }
  }
  function lukOver(p) {
    try { return Math.max(0, toStatInt(p && p.stats && p.stats.luk, 5) - 5); } catch (e) { return 0; }
  }
  function agiOver(p) {
    try { return Math.max(0, toStatInt(p && p.stats && p.stats.agi, 5) - 5); } catch (e) { return 0; }
  }
  function endOver(p) {
    try { return Math.max(0, toStatInt(p && p.stats && p.stats.end, 5) - 5); } catch (e) { return 0; }
  }
  function forOver(p) {
    try { return Math.max(0, toStatInt(p && p.stats && p.stats.for, 5) - 5); } catch (e) { return 0; }
  }
  // +1% melee damage per STR point (chop no longer scales)
  function meleeDmgMult(p) {
    try {
      if (!p || p.kind !== "player" || !p.stats) return 1;
      let m = 1 + strOver(p) * 0.01;
      try { if (p.buffs && p.buffs.drugRageUntil && window.Time.liveMs(p.buffs.drugRageUntil, 180000)) m *= 1.6; } catch (e) { }
      try { m *= kasayaPhysMult(p) || 1; } catch (e) { }
      return m;
    } catch (e) { return 1; }
  }
  // Flurry damage bonus retired: STR now grants stamina regen instead of
  // flurry damage. Kept for compatibility — always 1 so old callers don't double-count.
  function flurryDmgMult(p) {
    return 1;
  }
  // +1% spell damage per INT point — the magic mirror of meleeDmgMult.
  // Spells ride MATK flat (INT + gear) the way strikes ride ATK flat,
  // and this % rides on top the way Strength's % rides on strikes.
  function magicDmgMult(p) {
    try {
      if (!p || p.kind !== "player" || !p.stats) return 1;
      let m = 1 + intOver(p) * 0.01;
      try { if (p.buffs && p.buffs.drugMindUntil && window.Time.liveMs(p.buffs.drugMindUntil, 180000)) m *= 1.6; } catch (e) { }
      try { m *= robeSpellMult(p) || 1; } catch (e) { }
      return m;
    } catch (e) { return 1; }
  }
  // +0.1% of max stamina regen per STR point over 5 (stacks on top of the
  // 5/s base rate in game.js: total = 5 + maxStamina * 0.001 * STRover)
  function staminaRegenBonus(p) {
    try {
      if (!p || p.kind !== "player" || !p.stats) return 0;
      const over = strOver(p);
      if (!(over > 0)) {
        let b0 = 0;
        try { b0 += kasayaRegenBonus(p) || 0; } catch (e) { }
        try { b0 += kasayaItemRegen(p) || 0; } catch (e) { }
        return b0;
      }
      const maxS = (p && p.maxStamina) || 100;
      let b = maxS * 0.001 * over;
      try { b += kasayaRegenBonus(p) || 0; } catch (e) { }
      try { b += kasayaItemRegen(p) || 0; } catch (e) { }
      return b;
    } catch (e) { return 0; }
  }
  // Deprecated alias — always 1 so any stale caller doesn't double-apply.
  function staminaRegenMult(p) { return 1; }
 // +0.1% of max HP regen per FOR point over 5 (stacks on top of the
  // 5/s base rate in game.js: total = 5 + maxHp * 0.001 * tieredFORunits.
  // FOR HP regen tiers up like other flat FOR boosts (first 10 at 1x, next at 2x, ...).
 function hpRegenBonus(p) {
   try {
     if (!p || p.kind !== "player" || !p.stats) return 0;
     const over = forOver(p);
     const maxH = (p && p.maxHp) || 40;
      let b = (over > 0) ? maxH * 0.001 * statTierUnits(over) : 0;
     try { b += armorRegenBonus(p) || 0; } catch (e) { }
     return b;
   } catch (e) { return 0; }
 }
  // Deprecated alias — always 1 so any stale caller doesn't double-apply.
  function hpRegenMult(p) { return 1; }
  // +0.1% of max MP regen per INT point over 5 (stacks on top of the
  // 5/s base rate in game.js: total = 5 + maxMp * 0.001 * INTover)
  function mpRegenBonus(p) {
    try {
      if (!p || p.kind !== "player" || !p.stats) return 0;
      const over = intOver(p);
      const maxM = (p && p.maxMp) || 20;
      let b = (over > 0) ? maxM * 0.001 * over : 0;
      try { b += robeRegenBonus(p) || 0; } catch (e) { }
      try { b += habitusRegenBonus(p) || 0; } catch (e) { }
      try { b += habitusItemRegen(p) || 0; } catch (e) { }
      return b;
    } catch (e) { return 0; }
  }
  // Deprecated alias — always 1 so any stale caller doesn't double-apply.
  function mpRegenMult(p) { return 1; }
  // +0.05% weapon & flurry speed per AGI point: cooldown multiplier (<1 = faster).
  // Spell cooldowns NO LONGER read this — only swing/flurry cadence does.
  // Spell channeling reads agiChannelMult (same 0.05% curve) instead.
  function agiCdMult(p) {
    try {
      if (!p || p.kind !== "player" || !p.stats) return 1;
      return 1 / (1 + agiOver(p) * 0.0005);
    } catch (e) { return 1; }
  }
  // -0.05% spell channel time per AGI point (not cooldown): same 0.05%
  // curve as weapon speed, applied in effectiveChannelTime only.
  function agiChannelMult(p) {
    try {
      if (!p || p.kind !== "player" || !p.stats) return 1;
      return 1 / (1 + agiOver(p) * 0.0005);
    } catch (e) { return 1; }
  }
  // Deprecated: INT now lives in MATK flat (recalcDerived), like STR in ATK.
  // Kept for compatibility — always 0 so old callers don't double-count.
  function spellFlatBonus(p) {
    return 0;
  }
  // Spell cost reduction retired (Nov 2026: INT gives MP regen instead).
  // Kept for compatibility — always 1 so old saves don't get a discount.
  function spellCostMult(p) {
    return 1;
  }
  function spellPowerMult(caster, abId) {
    const q = getPerks(caster, abId);
    let m = 1 + 0.15 * q.potency + 0.08 * (q.surge | 0);
    // weapon techniques + melee ride Strength; pure spells ride Intellect
    // (+1%/pt via magicDmgMult) — the exact mirror of meleeDmgMult.
    let tech = false;
    try { const k = window.CFG && window.CFG.ABILITIES[abId] && window.CFG.ABILITIES[abId].kind; tech = (k === "technique" || k === "shallow"); } catch (e) { }
    if (caster && caster.kind === "player" && caster.stats) {
      if (PHYSICAL.has(abId) || tech) m *= meleeDmgMult(caster);
      else m *= magicDmgMult(caster);
    }
    // wand / staff trees amplify while their focus is wielded
    try {
      const fam = focusKind(caster);
      if (fam === "wand") m *= wandPowerMult(caster);
      else if (fam === "staff") m *= staffPowerMult(caster);
    } catch (e) { }
    // staves amplify (first staff in hotbar order), rings match the element
    try {
      if (window.Items && window.Items.staffPowerMult) m *= window.Items.staffPowerMult(caster, abId);
    } catch (e) { }
    try {
      if (window.Items && window.Items.ringMult && window.CFG && window.CFG.ABILITIES[abId]) {
        const el = window.CFG.ABILITIES[abId].element || "physical";
        m *= window.Items.ringMult(caster, el);
        // holy vestments hum with holy spells
        if (el === "holy" && caster && caster.equipment) {
          const aid = caster.equipment.armor;
          if (aid === "holy_vestments") m *= 1.25;
          else if (aid === "archmage_robe") m *= 1.1;
        }
      }
    } catch (e) { }
    // Smite (and holy focus) bites undead — handled per-target in abilityDmg via target
    return Math.max(0.2, m);
  }
  // Shared mana-discount math (efficiency ranks + wand discounts). The
  // listed base IS the spell's MP cost; Deep Arts additionally pay their
  // own listed stamina (effectiveStamCost), independently like Shallow Arts.
  function abilityCostBase(caster, abId) {
    const ab = AB()[abId]; if (!ab) return null;
    if (!ab.mp) return null;
    const q = getPerks(caster, abId);
    let cost = ab.mp * (1 - 0.1 * q.efficiency);
    // (INT spell-cost reduction retired: INT now gives MP regen instead)
    // wand tree discounts while a wand sits in the focus slot
    try { if (focusKind(caster) === "wand") cost *= wandCostMult(caster); } catch (e) { }
    // wands discount (first wand in hotbar order; holy bead loves holy magic)
    try {
      if (window.Items && window.Items.wandManaMult) cost *= window.Items.wandManaMult(caster, abId);
    } catch (e) { }
    return { ab, cost };
  }
  // Spells cost their listed base MP (discounts only) — and so does the
  // mana half of a Deep Art or shallow art.
  function effectiveMpCost(caster, abId) {
    const r = abilityCostBase(caster, abId);
    if (!r) return 0;
    return Math.max(1, Math.round(r.cost));
  }
  // Deep Arts with their own listed stamina pay it (Efficiency-discounted),
  // independently of their mana half. Anything without one keeps the legacy
  // 1.5x-mana stamina rate.
  function effectiveStamCost(caster, abId) {
    try {
      const ab0 = AB()[abId];
      if (ab0 && ab0.kind === "technique" && ab0.st) {
        const q0 = getPerks(caster, abId);
        return Math.max(1, Math.round(ab0.st * (1 - 0.1 * q0.efficiency)));
      }
    } catch (e) { }
    const r = abilityCostBase(caster, abId);
    if (!r) return 0;
    return Math.max(1, Math.round(r.cost * 1.5));
  }
  // Shallow arts pay a little of BOTH: listed MP (discounted like a spell)
  // plus listed stamina (discounted by Efficiency, min 1 each).
  function shallowBase(caster, abId) {
    try {
      const ab = (window.CFG && window.CFG.ABILITIES && window.CFG.ABILITIES[abId]) || null;
      if (!ab || ab.kind !== "shallow") return null;
      const q = getPerks(caster, abId);
      const effM = 1 - 0.1 * (q.efficiency | 0);
      let mp = Math.max(0, (ab.mp | 0) || 0) * effM;
      let st = Math.max(0, (ab.st | 0) || 0) * effM;
      try { if (focusKind(caster) === "wand") mp *= wandCostMult(caster); } catch (e) { }
      try { if (window.Items && window.Items.wandManaMult) mp *= window.Items.wandManaMult(caster, abId); } catch (e) { }
      return { ab, mp, st };
    } catch (e) { return null; }
  }
  function effectiveShallowMpCost(caster, abId) {
    const r = shallowBase(caster, abId);
    if (!r) return 0;
    if (!(r.mp > 0)) return 0;
    return Math.max(1, Math.round(r.mp));
  }
  function effectiveShallowStamCost(caster, abId) {
    const r = shallowBase(caster, abId);
    if (!r) return 0;
    if (!(r.st > 0)) return 0;
    return Math.max(1, Math.round(r.st));
  }
  // ---- shared one-liners: one formula, one place ----
  // Hit finishing: mitigation + variance + minimum 1. strikeDmg,
  // abilityDmg and the game.js shot vehicles all end here.
  function rollVariance() { return 0.9 + Math.random() * 0.2; }
  function finishHit(raw, tdef) {
    return Math.max(1, Math.round((raw - (tdef || 0) * 0.55) * rollVariance()));
  }
  // MP a kit needs on hand: base pool + room for the dearest spell twice over.
  function wantMpFor(baseMp, dearest, isBoss) {
    return Math.round((baseMp || 0) + (dearest || 0) * 2.5 + (isBoss ? 40 : 12));
  }
  // Support upgrade refund: ranks refund mana instead of bigger heals
  // (12%/potency + 6%/surge + 50% mastery, capped at the cost paid).
  function supportRefund(caster, abId, cost) {
    try {
      const q = getPerks(caster, abId);
      return Math.min(cost, Math.round(cost * (0.12 * (q.potency | 0) + 0.06 * (q.surge | 0) + (q.mastery ? 0.5 : 0))));
    } catch (e) { return 0; }
  }
  function effectiveCooldown(caster, abId) {
    const ab = AB()[abId]; if (!ab || !ab.cd) return 0;
    const q = getPerks(caster, abId);
    let m = 1 - 0.08 * (q.surge | 0);
    if (q.mastery) m *= 0.8;
    // Agility no longer shortens cooldowns — it quickens weapon/flurry
    // cadence (agiCdMult at swing sites) and spell channeling
    // (agiChannelMult in effectiveChannelTime) instead.
    // Quicken shortens every cooldown while a wand is wielded
    try { if (focusKind(caster) === "wand") m *= 1 - 0.06 * wrank(caster, "wand", "quicken"); } catch (e) { }
    // Kinnatma Spirit Mend defiance: stirred spirit casts faster (+10% per stack, 10x, +100% max)
    try { if (window.Races && window.Races.kinnaSurgeMult) { const km = window.Races.kinnaSurgeMult(caster) || 1; if (km > 1) m /= km; } } catch (eK) { }
    // Kinnatma Spirit Mend swiftness: shallow + deep arts recharge 2x
    try {
      const abK = AB()[abId];
      if (abK && (abK.kind === "shallow" || abK.kind === "technique") && window.Races && window.Races.raceOf && window.Races.raceOf(caster) === "kinnatma") m *= 0.5;
    } catch (eK2) { }
    return ab.cd * Math.max(0.3, m);
  }
  // internal melee vehicle (replaces the retired Slash spell): base ATK x2.5,
  // Strength-scaled (+10 ATK in recalc + 1%/pt here via meleeDmgMult), ring-matched,
  // armor-mitigated — the weapon trees and meleeMult layer on top in
  // combatDmg just like before. Physical hits mitigate with DEF.
  // Wild things hit WAY harder bare-handed: mob/boss strikes ride a 5x ATK
  // base (heroes, NPCs and tamed/party allies stay 2.5x) — claws and blades
  // should feel dangerous even before the weapon mult lands on top.
  function strikeDmg(caster, target) {
    try {
      let strM = 1;
      try { strM = meleeDmgMult(caster); } catch (e) { }
      let ring = 1;
      try { if (window.Items && window.Items.ringMult) ring = window.Items.ringMult(caster, "physical"); } catch (e) { }
      let base = 2.5;
      try { if (caster && caster.role === "mob" && !caster.isTame && !caster.inParty) base = 5.0; } catch (e) { }
    const raw = Math.max(1, caster.atk) * base * strM * ring;
    // physical hits mitigate with DEF (every entity carries its own DEF now)
    const tdef = target ? ((target.def || 0)) : 0;
    return finishHit(raw, tdef);
    } catch (e) { return 5; }
  }
  function abilityDmg(caster, abId, target) {
    const ab = AB()[abId]; if (!ab) return 0;
    // ATK vs MATK, DEF vs SDEF: physical arts + techniques ride ATK and are
    // mitigated by DEF; pure spells ride MATK and are mitigated by SDEF.
    // Every caster — player, NPC, mob, tame — carries both stats now.
    let isMagic = false;
    try {
      let tech3 = false;
      try { const k3 = window.CFG && window.CFG.ABILITIES[abId] && window.CFG.ABILITIES[abId].kind; tech3 = (k3 === "technique" || k3 === "shallow"); } catch (e3) { }
      isMagic = !PHYSICAL.has(abId) && !tech3;
    } catch (e) { isMagic = false; }
    // ATK vs MATK: every caster carries both stats now (old saves backfill on
    // load: matk=atk — the old fallback value, so identical behavior).
    let base = isMagic ? caster.matk : caster.atk;
    if (!(base > 0)) base = isMagic ? 8 : (caster.atk || 8);
    const atk = base * (caster.buffs.atkUpUntil && performance.now() < caster.buffs.atkUpUntil ? 1.3 : 1);
    let power = ab.power;
    // Smite is ruinous vs the unholy — undead and demons alike
    try {
      if (abId === "smite" && target && window.Items && window.Items.isUnholy(target)) power *= 2.5;
    } catch (e) { }
    let raw = atk * power * spellPowerMult(caster, abId);
    // (INT flat used to be added here — now it lives in MATK itself.)
    // physical arts mitigate with DEF, spells with spell defence (sdef)
    let tdef = 0;
    try {
      let tech2 = false;
      try { const k2 = window.CFG && window.CFG.ABILITIES[abId] && window.CFG.ABILITIES[abId].kind; tech2 = (k2 === "technique" || k2 === "shallow"); } catch (e2) { }
      if (PHYSICAL.has(abId) || tech2) tdef = (target && target.def) || 0;
      else tdef = (target && target.sdef) || 0;
    } catch (e) { tdef = (target && target.def) || 0; }
    return finishHit(raw, tdef);
  }
  // ---------- luck/agility/charm/fortitude ----------
  // Luck dodge/crit read the EFFECTIVE Luck (own Luck-over + 10% of the best
  // nearby usaghito singer's on top — the chorus never overwrites your own).
  // Heroes always use it; party members / tames add the singer's tenth to
  // their own Luck while the chorus reaches them.
  function dodgeChance(ent) {
    if (!ent) return 0;
    const isHero = ent.kind === "player";
    const isAlly = !!(ent.inParty || ent.isTame);
    // racial bodies dodge for whoever wears them: heroes, allies — and NPCs
    // of every allegiance (wild mobs never carry a race and stay at 0)
    const isRacedNpc = !!(ent.role && ent.role !== "mob");
    if (!isHero && !isAlly && !isRacedNpc) return 0;
    let over = 0;
    try {
      if (window.Races && window.Races.effectiveLukOver) over = window.Races.effectiveLukOver(ent) || 0;
      else if (ent.stats) over = Math.max(0, ((ent.stats.luk | 0) || 5) - 5);
    } catch (e) { over = 0; }
    if (!isHero && !isAlly && !(over > 0)) {
      // hostile townsfolk dodge on their own racial body (heritage + own Luck
      // from race stats) — but no chorus reaches out here, so enemy Luck stays a whisper
      try {
        if (window.Races && window.Races.heritageDodgeBonus) {
          const hb = window.Races.heritageDodgeBonus(ent) || 0;
          const db = (window.Races.demonDodgeBonus ? window.Races.demonDodgeBonus(ent) : 0) || 0;
          const ab = (window.Races.angelDodgeBonus ? window.Races.angelDodgeBonus(ent) : 0) || 0;
          if (hb > 0 || db > 0 || ab > 0) return Math.min(0.33, hb + db + ab);
        }
      } catch (e) {}
      return 0;
    }
    if (!isHero && !(over > 0)) return 0;
    // Luck: +0.1% dodge per point, capped at 33% total.
    let d = Math.min(0.33, Math.max(0, over * 0.001));
    // heritage voices (succubus allure, angel feathers) stack on top
    try { if (window.Races && window.Races.heritageDodgeBonus) d += window.Races.heritageDodgeBonus(ent) || 0; } catch (e) {}
    // demon + angel blood voices (succubus allure, choir grace) stack the same way
    try { if (window.Races && window.Races.demonDodgeBonus) d += window.Races.demonDodgeBonus(ent) || 0; } catch (e) {}
    try { if (window.Races && window.Races.angelDodgeBonus) d += window.Races.angelDodgeBonus(ent) || 0; } catch (e) {}
    try { if (ent.buffs && ent.buffs.drugShadeUntil && window.Time.liveMs(ent.buffs.drugShadeUntil, 120000)) d += 0.25; } catch (e) { }
    // Fleetfoot: daggers make you slippery. Inner Focus centers bare fists too.
    try { if (wieldedFamily(ent) === "dagger") d += 0.03 * wrank(ent, "dagger", "fleet"); } catch (e) { }
    try { if (wieldedFamily(ent) === "unarmed") d += 0.03 * wrank(ent, "unarmed", "focus"); } catch (e) { }
    return Math.min(0.33, d);
  }
  function critChance(src) {
    if (!src) return 0;
    const isHero = src.kind === "player";
    const isAlly = !!(src.inParty || src.isTame);
    if (!isHero && !isAlly) return 0;
    let over = 0;
    try {
      if (window.Races && window.Races.effectiveLukOver) over = window.Races.effectiveLukOver(src) || 0;
      else if (src.stats) over = Math.max(0, ((src.stats.luk | 0) || 5) - 5);
    } catch (e) { over = 0; }
    if (!isHero && !(over > 0)) return 0;
    // Luck: +0.25% crit rate per point (5% base), capped at 33% total.
    // Situational spikes (Backstab Opening, weaponCritBonus, kinnatma physical +15%)
    // apply after this cap in dealDamage, so setups can still guarantee a crit
    // (physical attacks reach 48%).
    return Math.min(0.33, Math.max(0, 0.05 + over * 0.0025));
  }
  // Luck: critical hits do +1% damage per point (on top of the 1.8x base)
  function critMult(src) {
    try {
      if (!src) return 1.8;
      const isHero = src.kind === "player";
      const isAlly = !!(src.inParty || src.isTame);
      if (!isHero && !isAlly) return 1.8;
      let over = 0;
      try {
        if (window.Races && window.Races.effectiveLukOver) over = window.Races.effectiveLukOver(src) || 0;
        else if (src.stats) over = Math.max(0, ((src.stats.luk | 0) || 5) - 5);
      } catch (e) { over = 0; }
      if (!isHero && !(over > 0)) return 1.8;
      return Math.max(1.2, 1.8 + over * 0.01);
    } catch (e) { return 1.8; }
  }
  function loyaltyMult(p) {
    if (!p || !p.stats) return 1;
    // Charm: +4% loyalty per tiered charm unit, tier = floor(over/10)+1, unbounded.
    return Math.max(0.5, 1 + statTierUnits(toStatInt(p.stats.cha, 5) - 5) * 0.04);
  }
  function recruitThreshold(npc) {
    return 10 * Math.max(1, (npc && npc.lv) || 1);
  }
  // Gold-gift / paid-heal pricing shared by NPC chat + party menu labels.
  // Gifts grant loyalty; healing the player via an NPC also grants loyalty.
  // Costs are FLAT by NPC level so Charm's faster loyalty is real gold saved
  // (the old cost scaled with loyaltyPts, which cancelled the bonus out).
  function loyaltyPts(p) {
    try { return Math.max(1, Math.round(loyaltyMult(p))); } catch (e) { return 1; }
  }
  function chaOver(p) {
    try { return Math.max(0, toStatInt(p && p.stats && p.stats.cha, 5) - 5); } catch (e) { return 0; }
  }
  function giftCost(npc, p) {
    return Math.max(1, (npc && npc.lv) || 1);
  }
  function npcHealCost(npc, p) {
    return giftCost(npc, p) * 2;
  }
 // ---------- charm: the leader stat ----------
 // Party aura: the hero's Charm hardens every companion — in-party NPCs and
  // active tamed beasts gain tiered +1 ATK, +1 MATK, +1 DEF, +1 SDEF and +1 HP/s
  // per tiered Charm unit (first 10 at 1x, next 10 at 2x, ... — stats via
  // combatAtk/combatMatk/combatDef/combatSdef, HP/s via game.js party/tame
  // regen ticks). SEPARATE from
  // the Usaghito Lucky Chorus charm share (Races.effectiveChaBonus, +1 per TOTAL Charm point
 // from the best nearby usaghito singer) — the two stack with each other.
 function charmPartyStatBonus(p) {
   try {
     if (!p || p.kind !== "player" || !p.stats) return 0;
      return Math.max(0, statTierUnits(chaOver(p))) * 1;
   } catch (e) { return 0; }
 }
  // Charm HP regen aura: +1 HP/s per tiered Charm unit to party + tames.
 function charmPartyRegenBonus(p) {
   try {
     if (!p || p.kind !== "player" || !p.stats) return 0;
      return Math.max(0, statTierUnits(chaOver(p))) * 1;
   } catch (e) { return 0; }
 }
  // Retired flat damage aura (Nov 2026: Charm now grants stats instead).
  // Kept for compatibility — always 0 so old callers don't double-count.
  function partyPhysBonus(p) {
    return 0;
  }
  function partySpellBonus(p) {
    return 0;
  }
  function tamePhysBonus(p) {
    return 0;
  }
  function tameSpellBonus(p) {
    return 0;
  }
  // Retired percent aura (kept for compatibility — always 1).
  function partyDmgMult(p) {
    return 1;
  }
  function partyToughMult(p) {
    // damage-taken reduction retired — companions take full damage now
    return 1;
  }
 function partyXpMult(p) {
    return 1 + Math.max(0, statTierUnits(chaOver(p))) * 0.06;
 }
  // Luck gold/drop boosts retired (Nov 2026: Luck gives dodge instead).
  // Kept for compatibility — always 1.
  function questGoldMult(p) {
    return 1;
  }
  // Beastfriend: taming rolls + earlier yields (higher HP threshold).
  function tameChanceBonus(p) {
    try {
      const cha = Math.max(0, statTierUnits(Math.max(0, toStatInt(p && p.stats && p.stats.cha, 5) - 5)));
      const luk = Math.max(0, toStatInt(p && p.stats && p.stats.luk, 5) - 5);
      let per = 0.03;
      try { if (window.CFG && window.CFG.TAME && window.CFG.TAME.CHA_BONUS) per = window.CFG.TAME.CHA_BONUS; } catch (e) { }
      return cha * per + luk * 0.008;
    } catch (e) { return 0; }
  }
 function tameHpFrac(p) {
   try {
     const T = (window.CFG && window.CFG.TAME) || {};
     const base = T.OFFER_HP_FRAC || 0.3;
     const per = T.CHA_HP_BONUS || 0.03, cap = T.CHA_HP_MAX || 0.3;
      return base + Math.min(cap, Math.max(0, statTierUnits(chaOver(p))) * per);
   } catch (e) { return 0.3; }
 }
  // Effective submit threshold for one beast (fraction of max HP): its personal
  // random roll (0-25% at spawn, stored on the mob) plus the hero's Beastfriend
  // widening. Backfills old saves that predate the roll. Clamped so 1 HP always
  // qualifies — every beast stays tameable if you tap carefully.
  function tameSubmitThreshold(mob, player) {
    try {
      const T = (window.CFG && window.CFG.TAME) || {};
      const mn = (T.SUBMIT_MIN != null ? T.SUBMIT_MIN : 0);
      const mx = (T.SUBMIT_MAX != null ? T.SUBMIT_MAX : (T.OFFER_HP_FRAC || 0.25));
      let base = mob ? mob.tameSubmitBase : null;
      if (!(base >= 0)) {
        base = mn + Math.random() * Math.max(0, mx - mn);
        try { if (mob) mob.tameSubmitBase = base; } catch (e) {}
      }
     let bonus = 0;
     try {
       const per = T.CHA_HP_BONUS || 0.03, cap = T.CHA_HP_MAX || 0.3;
        bonus = Math.min(cap, Math.max(0, statTierUnits(chaOver(player))) * per);
     } catch (e) {}
     const eff = base + bonus;
      try {
        if (mob && mob.maxHp > 0) {
          const oneHp = 1 / mob.maxHp;
          if (eff < oneHp) return oneHp;
        }
      } catch (e) {}
      return eff;
    } catch (e) { return 0.25; }
  }
 // Diplomat's stride: mobs notice a charming hero later (sight reduction).
 function chaStealth(p) {
    return Math.min(5.0, Math.max(0, statTierUnits(chaOver(p))) * 0.4);
 }
  // Flat field-care prices for party members (no loyalty involved).
  const PARTY_HEAL_COST = 100;
  const PARTY_REVIVE_COST = 500;
  function chestGoldMult(p) {
    // Luck gold boost retired (Nov 2026) — always 1.
    return 1;
  }
  // ---------- skill trees ----------
  // treeId is a weapon family ("sword"...), a spell id ("fireball"...), or a
  // learnt PASSIVE technique ("backstab"...). Spell trees reuse the legacy
  // p.spellPerks store, so old ranks carry straight over; passive technique
  // trees share the same store keyed by technique id.
  function skillTreeDef(treeId) {
    try {
      if (window.CFG.STATUS_TREES && window.CFG.STATUS_TREES[treeId]) {
        const t = window.CFG.STATUS_TREES[treeId];
        return { kind: "status", id: treeId, name: t.name, icon: t.icon, hint: t.hint, nodes: t.nodes, type: t.type };
      }
      if (treeId === "taming" && window.CFG.SKILL_TREES && window.CFG.SKILL_TREES.taming) {
        const t = window.CFG.SKILL_TREES.taming;
        return { kind: "taming", id: "taming", name: t.name, icon: t.icon, hint: t.hint, nodes: t.nodes };
      }
      if (window.CFG.SKILL_TREES && window.CFG.SKILL_TREES[treeId]) {
        const t = window.CFG.SKILL_TREES[treeId];
        return { kind: t.kind || "weapon", id: treeId, name: t.name, icon: t.icon, hint: t.hint, nodes: t.nodes };
      }
      if (window.CFG.TPASSIVE_NODES && window.CFG.TECHNIQUES && window.CFG.TECHNIQUES[treeId] && !window.CFG.TECHNIQUES[treeId].active) {
        const t = window.CFG.TECHNIQUES[treeId];
        const openDesc = (window.CFG.TPASSIVE_OPENING && window.CFG.TPASSIVE_OPENING[treeId]) || null;
        const nodes = window.CFG.TPASSIVE_NODES.map(n => (n.id === "opening" && openDesc) ? { ...n, desc: openDesc } : n);
        return { kind: "tpass", id: treeId, name: t.name, icon: t.icon, hint: t.hint, nodes };
      }
      if (window.CFG.SPELL_TREE_NODES && window.CFG.ABILITIES[treeId]) {
        const ab = window.CFG.ABILITIES[treeId];
        // trimmed trees (useless nodes removed — see CFG.SPELL_TREE_DROP)
        let nodes = window.CFG.SPELL_TREE_NODES;
        try { if (window.CFG.spellTreeNodes) nodes = window.CFG.spellTreeNodes(treeId) || nodes; } catch (e) { }
        return { kind: "spell", id: treeId, name: ab.name, icon: ab.icon, nodes };
      }
    } catch (e) { }
    return null;
  }
  function weaponRanks(p, tree) {
    try { return (p && p.weaponPerks && p.weaponPerks[tree]) || {}; } catch (e) { return {}; }
  }
  function wrank(p, tree, node) {
    try {
      if (!p || p.kind !== "player") return 0;
      const r = (p.weaponPerks && p.weaponPerks[tree]) || {};
      return Math.max(0, r[node] | 0);
    } catch (e) { return 0; }
  }
  // wielded weapon family: wtype, "bow" for bows, or "unarmed" for bare
  // fists. The martial-arts tree keys on it.
  function wieldedFamily(p) {
    try {
      if (!p || !window.Items || !window.Items.equippedWeapon) return null;
      const w = window.Items.equippedWeapon(p);
      if (!w) return "unarmed";
      if (w.bow) return "bow";
      return w.wtype || "unarmed";
    } catch (e) { return null; }
  }
  // focus kind: the wand/staff working from the FOCUS slot ("wand", "staff",
  // or null). Players read the slot only — no hotbar order, no wielding.
  // NPCs fall back to the wielded family so old loadouts keep working.
  function focusKind(p) {
    try {
      if (!p || !window.Items || !window.Items.ITEMS) return null;
      const fid = p.equipment && p.equipment.focus;
      const fit = fid && window.Items.ITEMS[fid];
      if (fit && (fit.wand || fit.wtype === "wand")) return "wand";
      if (fit && (fit.staff || fit.wtype === "staff")) return "staff";
      // pinned sim fighters keep the legacy gate (wielded family)
      if (p && (p._coliseum || p._simFighter)) {
        try {
          if (window.Items && window.Items.equippedWeapon) {
            const w = window.Items.equippedWeapon(p);
            if (w && (w.wand || w.wtype === "wand")) return "wand";
            if (w && (w.staff || w.wtype === "staff")) return "staff";
          }
        } catch (e2) { }
        return null;
      }
      if (p && p.kind !== "player") {
        const wf = wieldedFamily(p);
        if (wf === "wand" || wf === "staff") return wf;
      }
    } catch (e) { }
    return null;
  }
  // ---------- per-tree skill points (practice, not levels) ----------
  // Which earn bucket a tree belongs to: guard arts have their own buckets,
  // active techniques earn on casts, learnt passives earn when their opening
  // bites, cataclysm spells earn on casts like other spells.
  function treeEarnKind(treeId) {
    try {
      try { if (window.CFG.STATUS_TREES && window.CFG.STATUS_TREES[treeId]) return "status"; } catch (e) { }
    if (treeId === "taming") return "taming";
    if (treeId === "armor") return "armor";
    if (treeId === "light") return "light";
    if (treeId === "robe") return "robe";
    if (treeId === "kasaya") return "kasaya";
    if (treeId === "habitus") return "habitus";
    if (treeId === "wand" || treeId === "staff") return "focus";
    if (treeId === "parry") return "parry";
      if (treeId === "shield") return "shield";
      const T = (window.CFG && window.CFG.TECHNIQUES) || {};
      if (T[treeId] && T[treeId].active && T[treeId].shallow) return "shallow";
      if (T[treeId] && T[treeId].active) return "technique";
      const def = skillTreeDef(treeId);
      if (!def) return null;
      if (def.kind === "tpass") return "tpass";
      if (def.kind === "weapon") return "weapon";
      if (def.kind === "spell") {
        try { if ((window.CFG.ABILITIES[treeId] || {}).kind === "cataclysm") return "cataclysm"; } catch (e) { }
        return "spell";
      }
    } catch (e) { }
    return null;
  }
  // {per, unit, how, base, step, earned} for the NEXT point in a tree,
  // or null for unknown trees. Cost escalates with every point already
  // earned: per = base + step * earned, where earned = ranks bought +
  // unspent points in that tree. The first sword point costs 25 landed
  // hits, the second 30, the third 35, and so on. Pass the player (p) to
  // get the live cost for their next point; without p it falls back to the
  // base first-point cost so old callers keep working.
  function treeEarnedCount(p, treeId) {
    try {
      return treeRanksBought(p, treeId) + treePoints(p, treeId);
    } catch (e) { return 0; }
  }
  function treeEarnNeed(treeId, p) {
    try {
      const kind = treeEarnKind(treeId);
      const E = (window.CFG && window.CFG.TREE_EARN) || {};
      if (kind && E[kind] && (E[kind].per | 0) > 0) {
        const base = E[kind].per | 0;
        const step = Math.max(0, (E[kind].step | 0) || 0);
        let earned = 0;
        try { if (p) earned = Math.max(0, treeEarnedCount(p, treeId) | 0); } catch (e2) { }
        return { per: base + step * earned, unit: String(E[kind].unit || "uses"), how: String(E[kind].how || "using this tree"), base, step, earned };
      }
    } catch (e) { }
    return null;
  }
  // ranks already bought in a tree (for capacity checks + UI totals).
  function treeRanksBought(p, treeId) {
    try {
      const def = skillTreeDef(treeId);
      if (!def) return 0;
      const store = (def.kind === "spell" || def.kind === "tpass")
        ? ((p && p.spellPerks && p.spellPerks[treeId]) || {})
        : ((p && p.weaponPerks && p.weaponPerks[treeId]) || {});
      return Object.values(store).reduce((a, b) => a + (b | 0), 0);
    } catch (e) { return 0; }
  }
  function treeRanksMax(treeId) {
    try {
      const def = skillTreeDef(treeId);
      if (!def) return 0;
      return def.nodes.reduce((a, n) => a + (n.max | 0), 0);
    } catch (e) { return 0; }
  }
  function treePoints(p, treeId) {
    try { return Math.max(0, (p && p.treePts && p.treePts[treeId]) | 0); } catch (e) { return 0; }
  }
  // Lifetime taming history (monotonic — selling/releasing never reduces
  // it). Every skill/technique counter reads these, never the roster.
  function lifetimeTames(p) {
    try {
      ensureProgression(p);
      const a = (p.lifetimeTames | 0) || 0;
      const b = (((p.techXp || {}).uses || {}).tame | 0) || 0;
      return Math.max(a, b);
    } catch (e) { return 0; }
  }
  function lifetimeInsectTames(p) {
    try {
      ensureProgression(p);
      const a = (p.lifetimeInsectTames | 0) || 0;
      const b = ((((p.techXp || {}).uses || {}).insect_tame) | 0) || 0;
      return Math.max(a, b);
    } catch (e) { return 0; }
  }
  function treeProgress(p, treeId) {
    try { return Math.max(0, (p && p.treeProg && p.treeProg[treeId]) | 0); } catch (e) { return 0; }
  }
  // every unspent skill point anywhere: per-tree pools + the legacy generic
  // pool (old saves). HUD badges use this so nothing looks spendable-empty.
  function unspentSkillPoints(p) {
    try {
      let n = Math.max(0, (p && p.skillPoints) | 0);
      const t = (p && p.treePts) || {};
      for (const k of Object.keys(t)) n += Math.max(0, t[k] | 0);
      return n;
    } catch (e) { return 0; }
  }
  // Credit one use of a tree (a landed hit, a cast, a parry, an opening).
  // Returns true when a full point was earned. A tree stops accumulating
  // the moment its unspent points could buy every remaining rank
  // (ranks bought + unspent >= max) — capped trees earn nothing more.
  function treePointsCap(p, treeId) {
    try {
      const max = treeRanksMax(treeId);
      if (!(max > 0)) return 0;
      return Math.max(0, max - treeRanksBought(p, treeId));
    } catch (e) { return 0; }
  }
  function treeCapped(p, treeId) {
    try {
      const max = treeRanksMax(treeId);
      if (!(max > 0)) return true;
      return treeRanksBought(p, treeId) + treePoints(p, treeId) >= max;
    } catch (e) { return false; }
  }
  function noteTreeUse(p, treeId) {
    try {
      if (!p || p.kind !== "player" || !treeId || p._coliseum) return false;
      const need = treeEarnNeed(treeId, p);
      if (!need) return false;
      try { ensureProgression(p); } catch (e) { }
      if (treeCapped(p, treeId)) return false;
      p.treeProg = p.treeProg || {};
      p.treePts = p.treePts || {};
      const cur = ((p.treeProg[treeId] | 0) || 0) + 1;
      if (cur >= need.per) {
        const cap = treePointsCap(p, treeId);
        if (cap <= 0) { try { delete p.treeProg[treeId]; } catch (e) { } return false; }
        // Leftover progress carries toward the next (pricier) point.
        p.treeProg[treeId] = cur - need.per;
        p.treePts[treeId] = ((p.treePts[treeId] | 0) || 0) + 1;
        if (treeCapped(p, treeId)) { try { delete p.treeProg[treeId]; } catch (e) { } }
        try {
          const def = skillTreeDef(treeId);
          const nm = (def && def.name) || treeId;
          if (window.UI && window.UI.toast) window.UI.toast(`🌟 +1 ${nm} skill point! (spend in Character · C)`, 2600);
          if (window.Sfx && window.Sfx.coin) window.Sfx.coin();
        } catch (e) { }
        try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) { }
        return true;
      }
      p.treeProg[treeId] = cur;
      return false;
    } catch (e) { return false; }
  }
  function spendSkillPoint(p, treeId, nodeId) {
    const def = skillTreeDef(treeId);
    if (!def) return false;
    const node = def.nodes.find(n => n.id === nodeId);
    if (!node) return false;
    if (def.kind === "spell" && !p.abilities.includes(treeId)) return false;
    if (def.kind === "tpass" && !(p.techniques && p.techniques.includes(treeId))) return false;
    p.spellPerks = p.spellPerks || {};
    p.weaponPerks = p.weaponPerks || {};
    p.treePts = p.treePts || {};
    const store = (def.kind === "spell" || def.kind === "tpass")
      ? (p.spellPerks[treeId] = p.spellPerks[treeId] || {})
      : (p.weaponPerks[treeId] = p.weaponPerks[treeId] || {});
    const cur = store[nodeId] | 0;
    if (cur >= node.max) return false;
    if (node.req) for (const rn of Object.keys(node.req)) if ((store[rn] | 0) < node.req[rn]) return false;
    // per-tree points first; the retired generic pool (old saves) only as
    // a legacy fallback, spendable in any tree until it runs dry.
    const own = (p.treePts[treeId] | 0) || 0;
    if (own > 0) p.treePts[treeId] = own - 1;
    else if (((p.skillPoints | 0) || 0) > 0) p.skillPoints = (p.skillPoints | 0) - 1;
    else return false;
    store[nodeId] = cur + 1;
    // guard-shell ranks move max HP/MP: recompute so the sheet is live.
    try { if ((treeId === "armor" || treeId === "light" || treeId === "robe" || treeId === "kasaya" || treeId === "habitus") && p && p.kind === "player") recalcDerived(p, true); } catch (e) { }
    return true;
  }
  // base damage of the wielded family: +8%/rank, capstones on top
  // (phalanx also sharpens the spear while it guards you; bare fists run
  // the martial-arts stance the same way)
  function weaponBaseMult(p) {
    if (!p || p.kind !== "player") return 1;
    const wt = wieldedFamily(p);
    const base = { sword: "edge", axe: "hewn", hammer: "crush", dagger: "fang", whip: "lash", spear: "point", bow: "draw", wand: "focus", staff: "power", unarmed: "stance" }[wt];
    if (!base) return 1;
    let m = 1 + 0.08 * wrank(p, wt, base);
    if (wt === "spear") m *= 1 + 0.05 * wrank(p, "spear", "phalanx");
    const cap = { sword: "master", axe: "reaver", hammer: "juggernaut", dagger: "assassin", whip: "crackmaster", spear: "lancer", bow: "huntsmaster", unarmed: "grandmaster" }[wt];
    if (cap && wrank(p, wt, cap) > 0) m *= wt === "axe" ? 1.3 : 1.25;
    return m;
  }
  // execution-style conditionals, checked per target on melee hits
  function weaponMeleeMult(p, tgt) {
    let m = weaponBaseMult(p);
    if (!p || p.kind !== "player" || !tgt) return m;
    try {
      const wt = wieldedFamily(p);
      const frac = (tgt.hp > 0 && tgt.maxHp > 0) ? tgt.hp / tgt.maxHp : 1;
      if (wt === "sword") { const r = wrank(p, "sword", "execute"); if (r && frac < 0.3) m *= 1 + 0.15 * r; }
      else if (wt === "axe") { const r = wrank(p, "axe", "ravage"); if (r && window.Status && window.Status.has(tgt, "bleed")) m *= 1 + 0.15 * r; }
      else if (wt === "hammer") { const r = wrank(p, "hammer", "shatter"); if (r && window.Status && (window.Status.has(tgt, "sunder") || window.Status.has(tgt, "stun"))) m *= 1 + 0.15 * r; }
      else if (wt === "spear") { const r = wrank(p, "spear", "impale"); const th = wrank(p, "spear", "lancer") > 0 ? 0.5 : 0.7; if (r && frac > th) m *= 1 + 0.15 * r; }
    } catch (e) { }
    return m;
  }
  function weaponCritBonus(p) {
    try {
      if (!p || p.kind !== "player") return 0;
      if (wieldedFamily(p) === "dagger") return 0.08 * wrank(p, "dagger", "backstab");
      if (wieldedFamily(p) === "unarmed") return 0.08 * wrank(p, "unarmed", "focus");
      return 0;
    } catch (e) { return 0; }
  }
  function weaponCritPoison(p) {
    try { return !!(p && p.kind === "player" && wieldedFamily(p) === "dagger" && wrank(p, "dagger", "assassin") > 0); } catch (e) { return false; }
  }
  function weaponDefBonus(p) {
    try {
      if (!p || p.kind !== "player") return 0;
      if (wieldedFamily(p) === "spear") return 2 * wrank(p, "spear", "phalanx");
      if (wieldedFamily(p) === "whip") return 2 * wrank(p, "whip", "coils");
      return 0;
    } catch (e) { return 0; }
  }
  function weaponReachBonus(p) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "spear") return 0;
      return wrank(p, "spear", "reach") * 0.25 + (wrank(p, "spear", "lancer") > 0 ? 0.5 : 0);
    } catch (e) { return 0; }
  }
  function weaponTwin(p) {
    try {
      if (!p || p.kind !== "player") return null;
      const fam = wieldedFamily(p);
      if (fam === "sword") {
        const r = wrank(p, "sword", "twin");
        if (!r) return null;
        return { chance: 0.15 * r, mult: wrank(p, "sword", "master") > 0 ? 0.8 : 0.6 };
      }
      // Flurry of Blows: bare fists double-strike like Twin Fangs
      if (fam === "unarmed") {
        const r = wrank(p, "unarmed", "flurry");
        if (!r) return null;
        return { chance: 0.15 * r, mult: wrank(p, "unarmed", "grandmaster") > 0 ? 0.8 : 0.6 };
      }
      return null;
    } catch (e) { return null; }
  }
  function weaponCrescent(p) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "sword") return null;
      const r = wrank(p, "sword", "crescent");
      if (!r) return null;
      return { every: wrank(p, "sword", "master") > 0 ? 4 : 5, mult: [0, 0.6, 0.8, 1][r] || 1 };
    } catch (e) { return null; }
  }
  function weaponShockwave(p) {
    try { return !!(p && p.kind === "player" && wieldedFamily(p) === "hammer" && wrank(p, "hammer", "shatter") > 0); } catch (e) { return false; }
  }
  function weaponBleedSpec(p) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "axe") return null;
      const r = wrank(p, "axe", "gash");
      if (!r) return null;
      const deep = wrank(p, "axe", "deep");
      return { chance: 0.2 * r, pct: 0.025 * (1 + 0.4 * deep), ms: 12000 + 4000 * deep };
    } catch (e) { return null; }
  }
  function weaponSunderSpec(p) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "hammer") return null;
      const r = wrank(p, "hammer", "sunder");
      if (!r) return null;
      return { chance: 0.25 * r, defDown: 3 * r, ms: 8000 };
    } catch (e) { return null; }
  }
  function weaponStunSpec(p) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "hammer") return null;
      const r = wrank(p, "hammer", "concuss");
      if (!r) return null;
      return { chance: 0.12 * r, dur: wrank(p, "hammer", "juggernaut") > 0 ? 1.5 : 1 };
    } catch (e) { return null; }
  }
  // Barbed Sting: crackling whips stop victims cold (tree stun, stacks
  // with the weapon tier's own stun proc from applyWeaponProcs).
  function weaponWhipStunSpec(p) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "whip") return null;
      const r = wrank(p, "whip", "sting");
      if (!r) return null;
      const bonus = wrank(p, "whip", "crackmaster") > 0 ? 0.5 : 0;
      return { chance: 0.12 * r, dur: 0.5 + 0.25 * r + bonus };
    } catch (e) { return null; }
  }
  // Snapback: every Nth connected whip swing cracks twice (echo at 60%).
  function weaponSnapback(p) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "whip") return null;
      const r = wrank(p, "whip", "snapback");
      if (!r) return null;
      return { every: wrank(p, "whip", "crackmaster") > 0 ? 4 : 6, mult: 0.6 };
    } catch (e) { return null; }
  }
  function weaponUnarmedStunSpec(p) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "unarmed") return null;
      const r = wrank(p, "unarmed", "palm");
      if (!r) return null;
      return { chance: 0.12 * r, dur: wrank(p, "unarmed", "grandmaster") > 0 ? 1.5 : 1 };
    } catch (e) { return null; }
  }
  // Never Ending Drive: martial-arts lifesteal — 10%/20%/30% of the
  // damage dealt by unarmed attacks returns as HP (the 1s cooldown per
  // trigger is enforced in Game.maybeNeverEndingDrive). Gated on the
  // blow's family, not the wielded weapon: bare-fist strikes and Iron
  // Palm both ride fam "unarmed" (clone fists punch bare-handed too and
  // feed their owner).
  function weaponNeverEndingDrive(p) {
    try {
      if (!p || p.kind !== "player") return 0;
      const r = wrank(p, "unarmed", "drive");
      if (r >= 3) return 0.30;
      if (r === 2) return 0.20;
      if (r === 1) return 0.10;
      return 0;
    } catch (e) { return 0; }
  }
  function weaponVenomSpec(p) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "dagger") return null;
      const r = wrank(p, "dagger", "venom");
      if (!r) return null;
      return { chance: 0.15 * r };
    } catch (e) { return null; }
  }
  function weaponVolley(p) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "bow") return null;
      const r = wrank(p, "bow", "volley");
      if (!r) return null;
      return { chance: 0.12 * r, mult: wrank(p, "bow", "huntsmaster") > 0 ? 1 : 0.8 };
    } catch (e) { return null; }
  }
  function weaponSplinter(p) {
    try { return (p && p.kind === "player" && wieldedFamily(p) === "bow") ? 0.15 * wrank(p, "bow", "splinter") : 0; } catch (e) { return 0; }
  }
  function weaponDeadeyeMult(p, dist) {
    try {
      if (!p || p.kind !== "player" || wieldedFamily(p) !== "bow") return 1;
      const r = wrank(p, "bow", "deadeye");
      return (r && dist > 5) ? 1 + 0.1 * r : 1;
    } catch (e) { return 1; }
  }
  function weaponBowRange(p) {
    try { return (p && p.kind === "player" && wieldedFamily(p) === "bow") ? wrank(p, "bow", "deadeye") : 0; } catch (e) { return 0; }
  }
  // Juggernaut: sundered armor barely resists your hammer
  function weaponIgnoresResist(p) {
    try { return !!(p && p.kind === "player" && wieldedFamily(p) === "hammer" && wrank(p, "hammer", "juggernaut") > 0); } catch (e) { return false; }
  }
  // ---- Hurling: thrown arms ride their own tree (no weapon wielded) ----
  // Sharp Edges sharpens every star; Storm of Stars caps it. Hurled from
  // the hand, so these read ranks directly instead of via wieldedFamily.
  function shurikenTreeMult(p) {
    try {
      if (!p || p.kind !== "player") return 1;
      let m = 1 + 0.08 * wrank(p, "shuriken", "sharp");
      if (wrank(p, "shuriken", "storm") > 0) m *= 1.25;
      return m;
    } catch (e) { return 1; }
  }
  // Fan Toss: a free second star (Storm makes it full-force).
  function shurikenFan(p) {
    try {
      if (!p || p.kind !== "player") return null;
      const r = wrank(p, "shuriken", "fan");
      if (!r) return null;
      return { chance: 0.15 * r, mult: wrank(p, "shuriken", "storm") > 0 ? 1 : 0.8 };
    } catch (e) { return null; }
  }
  function shurikenRangeBonus(p) {
    try { return (p && p.kind === "player") ? wrank(p, "shuriken", "long_arm") : 0; }
    catch (e) { return 0; }
  }
  // Smoke Veil: longer, wider blindness from smoke bombs.
  function smokeBombBonus(p) {
    try {
      if (!p || p.kind !== "player") return { durMs: 0, radius: 0 };
      const r = wrank(p, "shuriken", "smoke_veil");
      return { durMs: 4000 * r, radius: 0.5 * r };
    } catch (e) { return { durMs: 0, radius: 0 }; }
  }
  // ---- Afflictions: per-status skill trees (status_*). Potency sharpens the
  // ailment's own numbers, Lingering stretches durations, Exploit makes
  // afflicted victims take more damage from you, Apex masters the ailment.
  function statusTreeIdFor(type) { return "status_" + type; }
  function statusRanks(p, type, node) {
    try { return wrank(p, "status_" + type, node); } catch (e) { return 0; }
  }
  function statusHasApex(p, type) {
    try { return statusRanks(p, type, "apex") > 0; } catch (e) { return false; }
  }
  function statusPotencyMult(p, type) {
    try {
      if (!p || p.kind !== "player") return 1;
      let m = 1 + 0.12 * (statusRanks(p, type, "potency") | 0);
      if (statusHasApex(p, type)) m *= 1.25;
      return m;
    } catch (e) { return 1; }
  }
  function statusDurationMult(p, type) {
    try {
      if (!p || p.kind !== "player") return 1;
      let m = 1 + 0.20 * (statusRanks(p, type, "lingering") | 0);
      if (statusHasApex(p, type)) m *= 1.25;
      return m;
    } catch (e) { return 1; }
  }
  function blindMissFor(p) {
    try {
      if (!p || p.kind !== "player") return 0.2;
      let m = 0.2 + 0.04 * (statusRanks(p, "blind", "potency") | 0);
      if (statusHasApex(p, "blind")) m += 0.10;
      return Math.min(0.55, m);
    } catch (e) { return 0.2; }
  }
  function blindSightFor(p) {
    try {
      if (!p || p.kind !== "player") return 3.5;
      let s = 3.5 - 0.3 * (statusRanks(p, "blind", "potency") | 0);
      if (statusHasApex(p, "blind")) s -= 0.5;
      return Math.max(1.5, s);
    } catch (e) { return 3.5; }
  }
  function slowFactorFor(p, victim) {
    try {
      if (!p || p.kind !== "player") return (victim && victim.kind === "player") ? 0.6 : 0.5;
      const base = (victim && victim.kind === "player") ? 0.6 : 0.5;
      let f = base - 0.05 * (statusRanks(p, "slow", "potency") | 0);
      if (statusHasApex(p, "slow")) f -= 0.10;
      return Math.max(0.2, f);
    } catch (e) { return (victim && victim.kind === "player") ? 0.6 : 0.5; }
  }
  function slowDurationMult(p) {
    try { return statusDurationMult(p, "slow"); } catch (e) { return 1; }
  }
  // Exploit: every ailment on the victim (+ active slow) makes YOUR hits
  // hurt more. Sums across present ailments, capped at +50%.
  function statusVulnMult(att, tgt) {
    try {
      if (!att || att.kind !== "player" || !tgt) return 1;
      let bonus = 0;
      const types = ["poison", "burn", "freeze", "paralyze", "blind", "bleed", "sunder", "stun"];
      for (const t of types) {
        let on = false;
        try { on = !!(tgt.status && tgt.status[t]); } catch (e) { on = false; }
        if (!on) continue;
        bonus += 0.06 * (statusRanks(att, t, "exploit") | 0);
        if (statusHasApex(att, t)) bonus += 0.10;
      }
      try { if (tgt.slowUntil && performance.now() < tgt.slowUntil) { bonus += 0.06 * (statusRanks(att, "slow", "exploit") | 0); if (statusHasApex(att, "slow")) bonus += 0.10; } } catch (e) { }
      if (!(bonus > 0)) return 1;
      return Math.min(1.5, 1 + bonus);
    } catch (e) { return 1; }
  }
  function afflictionTreeTotals(p) {
    const out = {};
    try {
      const trees = (window.CFG && window.CFG.STATUS_TREES) || {};
      for (const id of Object.keys(trees)) {
        const r = (p && p.weaponPerks && p.weaponPerks[id]) || {};
        out[id] = Object.values(r).reduce((a, b) => a + (b | 0), 0);
      }
    } catch (e) { }
    return out;
  }
  // ---- Parrying: turn the off-hand into a guard (Q) ----
  // Base window 0.15s (+0.15s/rank of Open Window); spamming is gated by a
  // 1.0s cooldown (−0.12s/rank of Quick Recovery, floored at 0.4s) AND by
  // stamina: every opened guard costs 25 stamina, so holding Q empties the
  // bar in seconds and a winded guard simply won't open.
  function parryWindowSecs(p) {
    try { return 0.15 + 0.15 * (wrank(p, "parry", "timing") | 0); } catch (e) { return 0.15; }
  }
  function parryCooldownSecs(p) {
    try { return Math.max(0.4, 1.0 - 0.12 * (wrank(p, "parry", "recovery") | 0)); } catch (e) { return 1.0; }
  }
  // Fighter's Instinct: a small chance to auto-parry even without pressing Q
  // (Perfect Guard adds +5%). Rolls once per incoming hit in dealDamage.
  function autoParryChance(p) {
    try {
      if (!p || p.kind !== "player") return 0;
      let c = 0.04 * (wrank(p, "parry", "instinct") | 0);
      if (wrank(p, "parry", "master") > 0) c += 0.05;
      return Math.min(0.5, c);
    } catch (e) { return 0; }
  }
  // Perfect Guard halves whatever fraction the parry would have left.
  function perfectParryMult(p) {
    try { return (p && p.kind === "player" && wrank(p, "parry", "master") > 0) ? 0.5 : 1; } catch (e) { return 1; }
  }
  // ---- Shieldwork: the off-hand wall ----
  // Rebound: X% chance per rank to throw half the parried blow back at the
  // attacker (Aegis: full power instead of half). Bulwark: parried blows cut
  // another x0.9 per rank while parrying with a shield.
  function shieldReflectChance(p) {
    try {
      if (!p || p.kind !== "player") return 0;
      let c = 0.08 * (wrank(p, "shield", "rebound") | 0);
      if (wrank(p, "shield", "aegis") > 0) c += 0.25;
      return Math.min(0.75, c);
    } catch (e) { return 0; }
  }
  function shieldReflectPower(p) {
    try { return (p && p.kind === "player" && wrank(p, "shield", "aegis") > 0) ? 1 : 0.5; } catch (e) { return 0.5; }
  }
  function shieldParryCutMult(p) {
    try {
      if (!p || p.kind !== "player") return 1;
      return Math.pow(0.9, wrank(p, "shield", "bulwark") | 0);
    } catch (e) { return 1; }
  }
  function shieldEquipped(p) {
    try { return !!(p && p.equipment && p.equipment.shield && window.Items && window.Items.ITEMS[p.equipment.shield]); } catch (e) { return false; }
  }
  // ---- Guard shells: Stoneskin (heavy plate) + Zephyr (light garb) + Wardweave (habitus) + Evocation (robe) ----
  // Which shell the hero wears: "armor" (heavy plate: iron/steel/mythril/
  // dragonbone/oblivion/dawnstone, emberplate, rimeplate), "light" (light
  // leather and garb: leather/wayfarer/ranger/shadowweave/eclipse/dawnweave,
  // dragonscale vest), "robe"
  // (cloth/mage/archmage/holy/void/dawnshroud/tideward), "kasaya"
  // (striker wraps), "habitus" (chanter tunics), or null when bare.
  // All guard bonuses below apply ONLY in the matching shell.
  function armorWornClass(p) {
    try {
      if (window.Items && window.Items.armorClass) return window.Items.armorClass(p);
      const aid = p && p.equipment && p.equipment.armor;
      if (!aid) return null;
      if (/robe|vestments|mantle/.test(String(aid))) return "robe";
      if (/kasaya/.test(String(aid))) return "kasaya";
      if (/habit/.test(String(aid))) return "habitus";
      return "armor";
    } catch (e) { return null; }
  }
  function armorDefBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "armor") return 0;
      return 3 * (wrank(p, "armor", "iron_skin") | 0) + (wrank(p, "armor", "adamant") > 0 ? 8 : 0);
    } catch (e) { return 0; }
  }
  function armorHpBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "armor") return 0;
      return 125 * (wrank(p, "armor", "vigor") | 0);
    } catch (e) { return 0; }
  }
  function armorResistBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "armor") return 0;
      let r = 0.002 * (wrank(p, "armor", "tempered") | 0);
      if (wrank(p, "armor", "adamant") > 0) r += 0.004;
      return Math.min(0.015, r);
    } catch (e) { return 0; }
  }
  function armorRegenBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "armor") return 0;
      return 1.0 * (wrank(p, "armor", "second_wind") | 0);
    } catch (e) { return 0; }
  }
  // ---- Skirmish shell: Zephyr (light armor, balanced) ----
  // Supple Guard + Waymaster split both wards the way Iron Skin /
  // Wardweave crown one; Glancing Weave turns both kinds of blows aside
  // a little; Trail Vigor carries the march; Lightfoot keeps the feet
  // quick. All gated on light leather/garb.
  function lightDefBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "light") return 0;
      return 2 * (wrank(p, "light", "supple_guard") | 0) + (wrank(p, "light", "waymaster") > 0 ? 5 : 0);
    } catch (e) { return 0; }
  }
  function lightSdefBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "light") return 0;
      return 2 * (wrank(p, "light", "supple_guard") | 0) + (wrank(p, "light", "waymaster") > 0 ? 5 : 0);
    } catch (e) { return 0; }
  }
  function lightResistBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "light") return 0;
      let r = 0.0015 * (wrank(p, "light", "glancing_weave") | 0);
      if (wrank(p, "light", "waymaster") > 0) r += 0.003;
      return Math.min(0.01, r);
    } catch (e) { return 0; }
  }
  function lightHpBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "light") return 0;
      return 100 * (wrank(p, "light", "trail_vigor") | 0);
    } catch (e) { return 0; }
  }
  function lightSpdBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "light") return 0;
      return 0.05 * (wrank(p, "light", "lightfoot") | 0);
    } catch (e) { return 0; }
  }
  function habitusSdefBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "habitus") return 0;
      return 3 * (wrank(p, "habitus", "wardweave") | 0) + (wrank(p, "habitus", "archward") > 0 ? 8 : 0);
    } catch (e) { return 0; }
  }
  // Evocation sharpens the worn robe: Prayer Weave + Seraph Voice deepen
  // MATK the way Strong Thread + Warrior Monk deepen ATK on kasaya.
  function robeMatkBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "robe") return 0;
      return 4 * (wrank(p, "robe", "prayer_weave") | 0) + (wrank(p, "robe", "seraph_voice") > 0 ? 10 : 0);
    } catch (e) { return 0; }
  }
  function robeMpBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "robe") return 0;
      return 25 * (wrank(p, "robe", "litany") | 0);
    } catch (e) { return 0; }
  }
  function habitusResistBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "habitus") return 0;
      let r = 0.002 * (wrank(p, "habitus", "spellward") | 0);
      if (wrank(p, "habitus", "archward") > 0) r += 0.004;
      return Math.min(0.015, r);
    } catch (e) { return 0; }
  }
  function robeRegenBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "robe") return 0;
      return 0.15 * (wrank(p, "robe", "clarity") | 0);
    } catch (e) { return 0; }
  }
  // ---- Striking wraps: Ascetic (kasaya) ----
  // Strong Thread + Warrior Monk sharpen the fists; Forceful Blows (+ the
  // capstone) harden every physical blow. Iron Will deepens the stamina
  // pool, Enduring March quickens its return. All gated on the wrap.
  function kasayaAtkBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "kasaya") return 0;
      return 4 * (wrank(p, "kasaya", "strong_thread") | 0) + (wrank(p, "kasaya", "warrior_monk") > 0 ? 10 : 0);
    } catch (e) { return 0; }
  }
  function kasayaPhysMult(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "kasaya") return 1;
      let m = 1 + 0.03 * (wrank(p, "kasaya", "forceful") | 0);
      if (wrank(p, "kasaya", "warrior_monk") > 0) m *= 1.05;
      return m;
    } catch (e) { return 1; }
  }
  function kasayaStaminaBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "kasaya") return 0;
      return 10 * (wrank(p, "kasaya", "iron_will") | 0);
    } catch (e) { return 0; }
  }
  function kasayaRegenBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "kasaya") return 0;
      return 0.15 * (wrank(p, "kasaya", "enduring") | 0);
    } catch (e) { return 0; }
  }
  // Worn-wrap item regen: kasaya weave returns stamina flat per tier,
  // scaling with the copy's bench-work exactly like pool stats.
  function kasayaItemRegen(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "kasaya") return 0;
      const it = p.equipment && p.equipment.armor && window.Items && window.Items.ITEMS[p.equipment.armor];
      if (!it || !it.bonus || !it.bonus.stRegen) return 0;
      let m = 1;
      try { m = window.Items.gearSlotMult(p, "armor") || 1; } catch (e) { }
      return it.bonus.stRegen * m;
    } catch (e) { return 0; }
  }
  // ---- Choir tunics: Wardweave (habitus, defensive) ----
  // Wardweave + Archward harden SDEF the way Iron Skin + Adamant harden
  // DEF on plate; Spellward resists like Tempered Plate. Deep Font
  // lengthens the MP pool and Mindveil quickens its return — the shell
  // sustains casting without sharpening it (no MATK, like Stoneskin's
  // lack of ATK). All gated on the tunic.
  function robeSpellMult(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "robe") return 1;
      let m = 1 + 0.03 * (wrank(p, "robe", "empowered") | 0);
      if (wrank(p, "robe", "seraph_voice") > 0) m *= 1.05;
      return m;
    } catch (e) { return 1; }
  }
  function habitusMpBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "habitus") return 0;
      return 30 * (wrank(p, "habitus", "deep_font") | 0);
    } catch (e) { return 0; }
  }
  function habitusRegenBonus(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "habitus") return 0;
      return 0.2 * (wrank(p, "habitus", "mindveil") | 0);
    } catch (e) { return 0; }
  }
  // Worn-tunic item regen: habitus weave returns MP flat per tier,
  // scaling with the copy's bench-work exactly like pool stats.
  function habitusItemRegen(p) {
    try {
      if (!p || p.kind !== "player" || armorWornClass(p) !== "habitus") return 0;
      const it = p.equipment && p.equipment.armor && window.Items && window.Items.ITEMS[p.equipment.armor];
      if (!it || !it.bonus || !it.bonus.mpRegen) return 0;
      let m = 1;
      try { m = window.Items.gearSlotMult(p, "armor") || 1; } catch (e) { }
      return it.bonus.mpRegen * m;
    } catch (e) { return 0; }
  }
  // ---- Shell opening + mirror arts: Ambush Ward + Mirror Temper ----
  // Both live in every guard-shell tree (armor/light/robe/kasaya/habitus) under
  // the same node ids; only the worn shell's ranks ever apply.
  const AMBUSH_DIV = [1, 2, 5, 10, 23, 50];
  function shellAmbushRank(p) {
    try {
      if (!p || p.kind !== "player") return 0;
      const c = armorWornClass(p);
      if (!c) return 0;
      return Math.min(5, wrank(p, c, "ambush_ward") | 0);
    } catch (e) { return 0; }
  }
  function shellAmbushDivisor(p) {
    try { return AMBUSH_DIV[Math.min(5, shellAmbushRank(p))] || 1; } catch (e) { return 1; }
  }
  function shellMirrorRank(p) {
    try {
      if (!p || p.kind !== "player") return 0;
      const c = armorWornClass(p);
      if (!c) return 0;
      return Math.min(3, wrank(p, c, "mirror_temper") | 0);
    } catch (e) { return 0; }
  }
  // Incoming reflected-damage multiplier: −1/6 per rank (0.833/0.667/0.5).
  function shellMirrorMult(p) {
    try { return 1 - Math.min(3, shellMirrorRank(p)) / 6; } catch (e) { return 1; }
  }
  // Out-of-combat opener, defender side: call for every landed direct hit
  // ON the hero (dmg > 0, never status ticks). Ready (now past the cooldown)
  // → the blow is divided and a 10s cooldown starts; mid-fight hits just
  // push the cooldown +10s so it only ever procs on a fight's opening blow.
  // Returns {dmg, procced}.
  function shellAmbushTaken(p, dmg, now) {
    try {
      if (!p || p.kind !== "player" || !(dmg > 0)) return { dmg: dmg, procced: false };
      const div = shellAmbushDivisor(p);
      if (!(div > 1)) return { dmg: dmg, procced: false };
      const cd = p._ambushCdUntil || 0;
      if (now >= cd) {
        p._ambushCdUntil = now + 10;
        return { dmg: Math.max(1, Math.round(dmg / div)), procced: true };
      }
      p._ambushCdUntil = cd + 10;
      return { dmg: dmg, procced: false };
    } catch (e) { return { dmg: dmg, procced: false }; }
  }
  // Attacker side: every landed direct hit BY the hero starts the cooldown
  // (striking first forfeits the ward) or extends it mid-fight.
  function shellAmbushDealt(p, now) {
    try {
      if (!p || p.kind !== "player") return;
      if (!(shellAmbushDivisor(p) > 1)) return;
      const cd = p._ambushCdUntil || 0;
      p._ambushCdUntil = (now >= cd) ? now + 10 : cd + 10;
    } catch (e) { }
  }
  // One landed direct blow BY the hero feeds the worn shell's tree. Called
  // from dealDamage (player attacker only, real damage, never status
  // ticks): physical hits feed Ascetic in kasaya, spell hits feed Evocation
  // in a robe AND the equipped focus's tree (Channeling for wands,
  // Overcharge for staves). Armor/habitus learn nothing here (they learn
  // from hits TAKEN via noteArmorHit). Killing blows credit inline in
  // dealDamage's kill branch (plus technique XP via trackTechKill), since
  // that branch returns before the ordinary-hit call below.
  function noteStrikeHit(p, isMagic) {
    try {
      if (!p || p.kind !== "player" || p._coliseum) return false;
      const c = armorWornClass(p);
      if (!isMagic && c === "kasaya") return noteTreeUse(p, "kasaya");
      if (isMagic) {
        let earned = false;
        if (c === "robe") earned = noteTreeUse(p, "robe") || earned;
        try {
          const fk = focusKind(p);
          if (fk === "wand") earned = noteTreeUse(p, "wand") || earned;
          else if (fk === "staff") earned = noteTreeUse(p, "staff") || earned;
        } catch (e2) { }
        return earned;
      }
      return false;
    } catch (e) { return false; }
  }
  // One landed direct blow on the hero feeds the worn shell's tree. Called
  // from dealDamage (player only, real damage, never status ticks).
  function noteArmorHit(p) {
    try {
      if (!p || p.kind !== "player" || p._coliseum) return false;
      const c = armorWornClass(p);
      if (c === "armor") return noteTreeUse(p, "armor");
      if (c === "light") return noteTreeUse(p, "light");
      if (c === "habitus") return noteTreeUse(p, "habitus");
      return false;
    } catch (e) { return false; }
  }
  function wandCostMult(p) {
    let m = 1 - 0.05 * wrank(p, "wand", "channel");
    if (wrank(p, "wand", "archmage") > 0) m *= 0.8;
    return Math.max(0.4, m);
  }
  function wandPowerMult(p) {
    let m = 1 + 0.06 * wrank(p, "wand", "focus");
    if (wrank(p, "wand", "archmage") > 0) m *= 1.15;
    return m;
  }
  function staffPowerMult(p) {
    let m = 1 + 0.08 * wrank(p, "staff", "power");
    if (wrank(p, "staff", "archon") > 0) m *= 1.2;
    return m;
  }
  function weaponAoeMult(p) {
    try { return (p && p.kind === "player" && focusKind(p) === "staff") ? 1 + 0.12 * wrank(p, "staff", "burst") : 1; } catch (e) { return 1; }
  }
  function weaponEcho(p) {
    try {
      if (!p || p.kind !== "player" || focusKind(p) !== "staff") return 0;
      const r = wrank(p, "staff", "echo");
      if (!r) return 0;
      return wrank(p, "staff", "archon") > 0 ? Math.min(1, 0.2 * r) : 0.1 * r;
    } catch (e) { return 0; }
  }
  function weaponTreeTotals(p) {
    const out = {};
    try {
      const trees = (window.CFG && window.CFG.SKILL_TREES) || {};
      for (const id of Object.keys(trees)) {
        const r = (p && p.weaponPerks && p.weaponPerks[id]) || {};
        out[id] = Object.values(r).reduce((a, b) => a + (b | 0), 0);
      }
    } catch (e) { }
    return out;
  }
  function spellTreeTotal(p, abId) {
    try {
      const r = (p && p.spellPerks && p.spellPerks[abId]) || {};
      return Object.values(r).reduce((a, b) => a + (b | 0), 0);
    } catch (e) { return 0; }
  }
  // passive-technique tree ranks (might/opening/mastery/apex), stored in
  // p.spellPerks[techId] like spell ranks. Safe zeros for anyone unlearnt.
  function techRanks(p, techId) {
    try {
      const r = (p && p.kind === "player" && p.spellPerks && p.spellPerks[techId]) || {};
      return {
        might: Math.min(5, r.might | 0), opening: Math.min(3, r.opening | 0),
        mastery: Math.min(1, r.mastery | 0), apex: Math.min(1, r.apex | 0),
      };
    } catch (e) { return { might: 0, opening: 0, mastery: 0, apex: 0 }; }
  }
  function spendStatPoint(p, key) {
    if (!window.CFG.STATS[key]) return false;
    // No 32-bit truncation: billion-point pools keep spending.
    const pool = Math.floor(Number(p && p.statPoints));
    if (!(pool > 0)) return false;
    p.statPoints = pool - 1;
    try { p.stats[key] = Math.floor(Number(p.stats[key])) + 1; } catch (e) { p.stats[key] = 6; }
    recalcDerived(p, true);
    return true;
  }
  // ---------- tames ----------
  // A tamed mob becomes a persistent party-grade beast on the player object.
  // Tames level like NPCs (cap 100) and fight beside the party; mounts among
  // them can also be ridden (see Game mount helpers).
  // Bosses never submit: boss-flagged templates and BOSS_KINDS are excluded
  // from every taming path, unlocked or not. (Apex ancients are NOT bosses —
  // see the apex block below for their fully-maxed-tree rule.)
  function isBossMobKind(kind) {
    try {
      const t = (window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || null;
      if (t && t.boss) return true;
      if (window.CFG && window.CFG.BOSS_KINDS && window.CFG.BOSS_KINDS.includes(kind)) return true;
    } catch (e) { }
    return false;
  }
  // ---------- apex ancients (peak-dragon tier): the one tamable exception ----
  // The six lv-75 highland ancients answer only to a FULLY maxed Beastmastery
  // tree (every node at max rank — a maxed tree always holds Apex Bond, so
  // the level gate is moot for them). Each beaten ancient rolls ONCE (first
  // time it could submit, stored on the mob) for whether it ever asks —
  // APEX_TAME_CHANCE (5%): the rest never yield, no retries.
  const APEX_TAME_FALLBACK = ["peak_dragon", "frostwyrm", "mire_hydra", "tempest_roc", "prism_colossus", "umbral_wyrm"];
  function apexTameKinds() {
    try {
      const T = (window.CFG && window.CFG.TAMING) || {};
      if (Array.isArray(T.APEX_TAME_KINDS) && T.APEX_TAME_KINDS.length) return T.APEX_TAME_KINDS;
    } catch (e) { }
    return APEX_TAME_FALLBACK;
  }
  function isApexTameKind(kind) {
    try { return apexTameKinds().indexOf(kind) >= 0; } catch (e) { return false; }
  }
  // Fully maxed Beastmastery: every node in the tree at its max rank.
  function tamingTreeMaxed(p) {
    try {
      if (!p || p.kind !== "player") return false;
      let nodes = null;
      try { nodes = (window.CFG && window.CFG.SKILL_TREES && window.CFG.SKILL_TREES.taming && window.CFG.SKILL_TREES.taming.nodes) || null; } catch (e) { }
      if (!nodes || !nodes.length) nodes = [{ id: "pack_bond", max: 4 }, { id: "vermin_lore", max: 1 }, { id: "broad_kinship", max: 1 }, { id: "big_game", max: 3 }, { id: "apex_bond", max: 1 }];
      for (const n of nodes) {
        const max = (n && n.max | 0) || 1;
        if (((wrank(p, "taming", n.id) | 0) || 0) < max) return false;
      }
      return true;
    } catch (e) { return false; }
  }
  // Whether THIS beaten ancient ever asks: rolled once per beast, stored on
  // the mob (_apexTameRolled/_apexTameChosen) so later beatings can't re-roll.
  // Revival clears the once-per-life flags (see resetTameSubmit) so a revived
  // beast rolls fresh and can be felled again until it submits.
  function apexTameAskRoll(mob) {
    try {
      if (!mob) return false;
      if (mob._apexTameRolled === true) return mob._apexTameChosen === true;
      mob._apexTameRolled = true;
      let ch = 0.05;
      try { const T = (window.CFG && window.CFG.TAMING) || {}; if (T.APEX_TAME_CHANCE != null && isFinite(+T.APEX_TAME_CHANCE)) ch = +T.APEX_TAME_CHANCE; } catch (e) { }
      mob._apexTameChosen = Math.random() < ch;
      return mob._apexTameChosen === true;
    } catch (e) { return false; }
  }
  // Fresh submit roll for a revived beast: re-roll its personal 0-25% point,
  // clear any live offer, and clear the apex once-per-life ask flags so the
  // next felling rolls again. Bosses keep their never-submit gate (checked in
  // tameEligible) — the reset is still harmless for them. Returns the new base.
  function resetTameSubmit(mob) {
    try {
      if (!mob) return null;
      const T = (window.CFG && window.CFG.TAME) || {};
      const mn = (T.SUBMIT_MIN != null ? T.SUBMIT_MIN : 0);
      const mx = (T.SUBMIT_MAX != null ? T.SUBMIT_MAX : (T.OFFER_HP_FRAC || 0.25));
      const base = mn + Math.random() * Math.max(0, mx - mn);
      mob.tameSubmitBase = base;
      try { mob.tameOffer = false; mob.tameOfferUntil = 0; } catch (e) { }
      try { mob._apexTameRolled = false; mob._apexTameChosen = false; } catch (e) { }
      try { if (mob._tameDenyUntil) mob._tameDenyUntil = 0; } catch (e) { }
      return base;
    } catch (e) { return null; }
  }
  // Beasts alongside the hero: 1 + Pack Bond ranks (cap 5). Lent mounts
  // (riderId) never count — only your own loose beasts do.
  function tameSlots(p) {
    try {
      const r = (wrank(p, "taming", "pack_bond") | 0) || 0;
      return Math.min(5, Math.max(1, 1 + Math.max(0, r)));
    } catch (e) { return 1; }
  }
  // Highest mob level the hero may tame: base + Big Game ranks (Apex Bond
  // removes the cap entirely — returns Infinity).
  function tameLevelCap(p) {
    try {
      if (((wrank(p, "taming", "apex_bond") | 0) || 0) > 0) return Infinity;
      const T = (window.CFG && window.CFG.TAMING) || {};
      const base = (T.BASE_MAXLV != null ? T.BASE_MAXLV : 15);
      const per = (T.BIG_GAME_BONUS != null ? T.BIG_GAME_BONUS : 15);
      return base + per * (((wrank(p, "taming", "big_game") | 0) || 0));
    } catch (e) { return 15; }
  }
  // Whether a KIND may ever submit for this hero: apex ancients first (fully
  // maxed tree or nothing — this overrides template flags and unlock lists);
  // then template-tamable always; insects need Vermin Lore; most wild animals
  // need Broad Kinship. Warlords never. (Level is checked separately in
  // tameEligible — moot for apex, whose rule is tree-only by design.)
  function tameCanKind(p, kind) {
    try {
      if (isApexTameKind(kind)) return tamingTreeMaxed(p);
      if (isBossMobKind(kind)) return false;
      const t = (window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || null;
      if (t && t.tamable) return true;
      const T = (window.CFG && window.CFG.TAMING) || {};
      if (((wrank(p, "taming", "vermin_lore") | 0) || 0) > 0 && (T.INSECT_KINDS || []).includes(kind)) return true;
      if (((wrank(p, "taming", "broad_kinship") | 0) || 0) > 0 && (T.ANIMAL_KINDS || []).includes(kind)) return true;
    } catch (e) { }
    return false;
  }
  // Full eligibility for one mob: {ok} or {ok:false, reason} where reason is
  // "boss" | "apex" | "type" | "level". Apex ancients are tree-only (a maxed
  // tree always holds Apex Bond, so no level check). No player (old callers)
  // falls back to the template flag only, bosses and apex still excluded.
  function tameEligible(p, mob) {
    try {
      const kind = mob && mob.kind;
      if (!kind) return { ok: false, reason: "type" };
      if (isApexTameKind(kind)) {
        if (!tamingTreeMaxed(p)) return { ok: false, reason: "apex" };
        return { ok: true };
      }
      if (isBossMobKind(kind) || (mob && mob.isBoss)) return { ok: false, reason: "boss" };
      if (p && !tameCanKind(p, kind)) return { ok: false, reason: "type" };
      if (!p) {
        const t = (window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || null;
        return (t && t.tamable) ? { ok: true } : { ok: false, reason: "type" };
      }
      const cap = tameLevelCap(p);
      if ((mob.lv | 0 || 1) > cap) return { ok: false, reason: "level", cap };
    } catch (e) { }
    return { ok: true };
  }
  function tameDenyText(reason, cap) {
    try {
      if (reason === "boss") return "👑 Bosses never submit — no cage holds a warlord.";
      if (reason === "apex") return "👑 Apex ancients kneel only for a FULLY maxed 🐾 Taming tree (every node maxed) — and even then only 1 in 20 beaten ancients ever asks.";
      if (reason === "level") return `🏹 Too strong to tame (needs lv ≤ ${cap === Infinity ? "∞" : cap}) — learn Big Game / Apex Bond (🐾 Taming, C).`;
      return "🪲 This beast won't trust you — learn Vermin Lore / Broad Kinship (🐾 Taming, C).";
    } catch (e) { return "That beast won't submit."; }
  }
  function isTamableKind(kind) {
    try {
      const t = (window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || null;
      return !!(t && t.tamable);
    } catch (e) { return false; }
  }
  function isMountKind(kind) {
    try {
      const t = (window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || null;
      return !!(t && t.mount);
    } catch (e) { return false; }
  }
  // Deterministic wild body for one kind + level: the same growth curve
  // makeMob rolls on, minus per-spawn variation, boss tier bulk and random
  // bonus spells (template kit only). Tames anchor to this: each tame keeps
  // the ratios it was caught/bred/bought with, and level-ups re-apply them
  // at the new level — so a raised beast tracks the wild curve instead of
  // freezing at its catch body. Old saves backfill ratios at their current
  // level (no retroactive bump — growth resumes from the next level).
 function wildBody(kind, lv) {
   try {
     const T = ((window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || {});
     const g = mobGrowth(kind, T);
     const lvv = Math.max(1, Math.min(100, Math.round(lv || 1)));
     const lf = mobLevelFactor(lvv);
     const n = Math.max(0, (lvv | 0) - 1);
     let dear = 0;
     try {
       for (const a of (T.abilities || [])) { const ab = window.CFG.ABILITIES[a]; if (ab && (ab.mp | 0) > dear) dear = ab.mp | 0; }
     } catch (e2) {}
     let mp = mobScaledStat(T.mp | 0, g.mp, lf, g.mpCap != null ? g.mpCap : g.hpCap);
     const want = wantMpFor(T.mp, dear, false);
     if (mp < want) mp = want;
     let maxHp = mobScaledStat(T.hp | 0, g.hp, lf, g.hpCap);
     // v299: Threshold quadratic (mirrors makeMob) — tame anchors stay on
     // the same curve the wild body uses (portal kinds never submit, but
     // the codex + practice summoner read this path too).
     try {
       if (kind === "portal_devourer") {
         const over = Math.max(0, lvv - 70);
         if (over > 0) {
           const q = 1 + 0.018 * over * over;
           maxHp = Math.round(maxHp * q); mp = Math.round(mp * q);
         }
       }
     } catch (e3) { }
      // Ordinary + hell + apex bulk mirrors makeMob so tames track the wild curve.
      let bulk = null;
      try {
        const isBoss = !!(T.boss || (window.CFG.BOSS_KINDS || []).indexOf(kind) >= 0);
        bulk = mobBulk(kind, lvv, isBoss, T);
      } catch (eB) { bulk = null; }
      const tMatkW = (T.matk != null ? T.matk : T.atk) | 0;
      const tSdefW = (T.sdef != null ? T.sdef : T.def) | 0;
      let atkW = mobScaledStat(T.atk | 0, g.atk, lf, g.atkCap);
      let matkW = mobScaledStat(tMatkW, g.matk, lf, g.matkCap != null ? g.matkCap : g.atkCap);
      let defW = mobScaledStat(T.def | 0, g.def, lf, g.defCap != null ? g.defCap : g.atkCap);
      let sdefW = mobScaledStat(tSdefW, g.sdef, lf, g.sdefCap != null ? g.sdefCap : g.atkCap);
      try {
        if (bulk && !(T.boss || (window.CFG.BOSS_KINDS || []).indexOf(kind) >= 0)) {
          maxHp = Math.max(1, Math.round(maxHp * (bulk.hp || 1)));
          mp = Math.max(0, Math.round(mp * (bulk.mp || 1)));
          atkW = Math.max(1, Math.round(atkW * (bulk.atk || 1)));
          matkW = Math.max(1, Math.round(matkW * (bulk.matk || 1)));
          defW = Math.max(0, Math.round(defW * (bulk.def || 1)));
          sdefW = Math.max(0, Math.round(sdefW * (bulk.sdef || 1)));
        }
      } catch (eB2) { }
     return {
        maxHp: maxHp,
        maxMp: mp,
        atk: atkW,
        matk: matkW,
        def: defW,
        sdef: sdefW,
       spd: Math.round((((T.spd != null ? T.spd : 3)) + Math.min(g.spdCap, g.spdRate * n * (1 + n / 60))) * 10) / 10,
     };
   } catch (e) { return null; }
 }
  function initTameGrowth(t) {
    // Anchor one tame's individual body to the wild curve at its level.
    // Idempotent: call whenever a tame is minted or when ratios are missing.
    try {
      if (!t || !t.kind) return t;
      // old-save migration first: a tame without MATK/SDEF gets the old
      // fallback values (matk=atk, sdef=def), so the anchored ratios match
      // what the fallbacks used to produce.
      try { backfillCombatStats(t); } catch (e) {}
      const lv = Math.max(1, Math.min(100, t.lv | 0 || 1));
      const w = wildBody(t.kind, lv);
      if (!w) return t;
      const r = (have, base) => (base > 0 && have > 0) ? (have / base) : 1;
      t.caughtLv = lv;
      t.growR = {
        hp: r(t.maxHp | 0, w.maxHp), mp: r(t.maxMp | 0, w.maxMp),
        atk: r(t.atk | 0, w.atk), matk: r(t.matk | 0, w.matk),
        def: r(t.def | 0, w.def), sdef: r(t.sdef | 0, w.sdef),
      };
      t.spdOff = Math.round((((typeof t.spd === "number" ? t.spd : 3)) - w.spd) * 10) / 10;
      return t;
    } catch (e) { return t; }
  }
  function applyTameGrowth(t) {
    // Rebuild one tame's body at its CURRENT level from the anchored ratios.
    try {
      if (!t || !t.kind || !t.growR) return t;
      const lv = Math.max(1, Math.min(100, t.lv | 0 || 1));
      const w = wildBody(t.kind, lv);
      if (!w) return t;
      const R = t.growR;
      // old-save anchors predate MATK/SDEF ratios: derive them from the
      // current body at the current level (the body already carries the
      // backfilled values), so the next rebuild keeps the individual.
      try {
        if (!(R.matk > 0) && w.matk > 0 && (t.matk | 0) > 0) R.matk = (t.matk | 0) / w.matk;
        if (!(R.sdef > 0)) {
          if (w.sdef > 0 && (t.sdef | 0) > 0) R.sdef = (t.sdef | 0) / w.sdef;
          else if (!(R.sdef > 0)) R.sdef = R.def > 0 ? R.def : 1;
        }
      } catch (e) {}
      const ap = (base, ratio, mn) => Math.max(mn, Math.round(base * (ratio > 0 ? ratio : 1)));
      t.maxHp = ap(w.maxHp, R.hp, 1); t.maxMp = ap(w.maxMp, R.mp, 0);
      t.atk = ap(w.atk, R.atk, 1); t.matk = ap(w.matk, R.matk, 1);
      t.def = ap(w.def, R.def, 0); t.sdef = ap(w.sdef, R.sdef, 0);
      t.spd = Math.max(1.5, Math.round((w.spd + (t.spdOff || 0)) * 10) / 10);
      return t;
    } catch (e) { return t; }
  }
  function mountInfo(kind) {
    try { return ((window.CFG.MOB_TEMPLATES || {})[kind] || {}).mount || null; } catch (e) { return null; }
  }
  function makeTameFromMob(mob) {
    // Never mint a tame with an invalid kind — without a template body it
    // renders as a humanoid NPC (see black-market dire_wolf et al). Fall back
    // to slime, whose stats the caller already carries in that case.
    try {
      if (mob && mob.kind && window.CFG && window.CFG.MOB_TEMPLATES && !window.CFG.MOB_TEMPLATES[mob.kind]) {
        mob = Object.assign({}, mob, { kind: "slime", name: (window.CFG.MOB_TEMPLATES.slime || {}).name || "Slime", tint: mob.tint || ((window.CFG.MOB_TEMPLATES.slime || {}).tint || "#5dd66b") });
      }
    } catch (e) {}
    const tpl = ((window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[mob.kind]) || {});
    const lv = Math.max(1, Math.min(100, mob.lv | 0 || 1));
    const t = {
      id: "t_" + Math.random().toString(36).slice(2, 9), isTame: true,
      kind: mob.kind, name: mob.name || tpl.name || mob.kind,
      tint: mob.tint || tpl.tint || "#8a5a33",
      lv, xp: 0,
      maxHp: Math.max(1, mob.maxHp | 0 || 40), maxMp: Math.max(0, mob.maxMp | 0 || 0),
      atk: Math.max(1, mob.atk | 0 || 8), def: Math.max(0, mob.def | 0 || 2),
      matk: Math.max(1, mob.matk | 0 || 8),
      sdef: Math.max(0, mob.sdef | 0 || 0),
      spd: Math.max(1.5, mob.spd || 3),
      hp: 0, mp: 0, abilities: Array.isArray(mob.abilities) ? [...mob.abilities] : [],
      equipment: { weapon: null, armor: null, trinket: null, shield: null },
      x: mob.x, y: mob.y, inParty: true, stabled: false,
    };
    // sex rides along from the caught mob (old saves backfill on load)
    try { t.gender = normalizeGender(mob.gender) || rollGender(mob.kind, t.id); } catch (e) { t.gender = "male"; }
    // tamed beasts wake up hurt but alive (~40% HP) and ready to follow
    t.hp = Math.max(1, Math.round(t.maxHp * 0.4));
    t.mp = Math.round(t.maxMp * 0.5);
    try { initTameGrowth(t); } catch (e) {}
    // war-gear rides along: a tamed art-user keeps the steel it fought with
    try {
      const me = (mob && mob.equipment) || {};
      if (me.weapon && window.Items && window.Items.ITEMS[me.weapon]) t.equipment.weapon = me.weapon;
      if (me.shield && window.Items && window.Items.ITEMS[me.shield]) t.equipment.shield = me.shield;
      if (me.armor && window.Items && window.Items.ITEMS[me.armor]) t.equipment.armor = me.armor;
    } catch (e) {}
    return t;
  }
  function tameGainXp(tame, amount) {
    if (!tame || !(amount > 0)) return { leveled: false };
    tame.xp = (tame.xp | 0) + Math.round(amount);
    let leveled = false;
    try {
      // old saves predate growth anchors: freeze the current body as the
      // baseline at the current level, then grow from the next level on
      if (!tame.growR) { try { initTameGrowth(tame); } catch (e2) {} }
      while (tame.lv < 100 && tame.xp >= xpFor(tame.lv)) {
        tame.xp -= xpFor(tame.lv); tame.lv++;
        // Raised beasts track the wild curve: re-apply the caught ratios at
        // the new level (individual variation and breeding mutations ride
        // along instead of freezing at the catch body).
        try { applyTameGrowth(tame); } catch (e2) {}
        leveled = true;
        tame.hp = Math.min(tame.maxHp, tame.hp + Math.round(tame.maxHp * 0.4));
        tame.mp = Math.min(tame.maxMp, tame.mp + Math.round(tame.maxMp * 0.4));
      }
      if (tame.lv >= 100) tame.xp = Math.min(tame.xp, Math.max(0, xpFor(100) - 1));
    } catch (e) { }
    return { leveled };
  }
  // ---------- NPC mounts (Dec 2026) ----------
  // Some townsfolk keep a personal beast: guards/scouts patrol mounted,
  // hunters ride out, travelers arrive in the saddle. Stored on the NPC as
  // npc.mount = {kind, tint} (persisted via World.saveNpc like the rest of
  // the NPC record). Old saves get a deterministic roll on first sight, so
  // the same villager keeps the same beast across reloads.
  const NPC_MOUNT_CHANCE = {
    guard: 0.38, samurai: 0.32, warrior: 0.28, tidewarden: 0.26,
    hunter: 0.2, adventurer: 0.13, merchant: 0.08, runesmith: 0.06,
    miner: 0.05, fisher: 0.05, bard: 0.04,
  };
  const NPC_MOUNT_KINDS = ["wild_horse", "wild_horse", "wild_horse", "wild_horse", "wild_horse", "wild_horse",
    "cinder_steed", "cinder_steed", "tide_turtle", "kelpie", "magma_tortoise"];
  function hashStr(s) {
    try {
      const str = String(s || "");
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
      return (h >>> 0) / 4294967296;
    } catch (e) { return Math.random(); }
  }
  function npcMounted(npc) {
    try { return !!(npc && npc.mount && npc.mount.kind); } catch (e) { return false; }
  }
  function npcMountInfo(npc) {
    try {
      const k = npc && npc.mount && npc.mount.kind;
      if (!k) return null;
      return ((window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[k]) || {}).mount || null;
    } catch (e) { return null; }
  }
  // Deterministic roll for one NPC: role-gated chance, kind from id hash.
  // Returns {kind, tint} or null. Never overwrites an existing mount.
  function rollNpcMount(npc) {
    try {
      if (!npc || npc.role === "mob") return null;
      if (npc.mount) return npc.mount;
      const chance = NPC_MOUNT_CHANCE[npc.role] || 0;
      if (!(chance > 0)) return null;
      const h1 = hashStr(npc.id || (npc.name + "|" + npc.role));
      // night-duty patrollers are the town watch: they ride more often
      const boost = npc.nightDuty ? 0.25 : 0;
      if (h1 >= chance + boost) return null;
      const kinds = NPC_MOUNT_KINDS;
      const kind = kinds[Math.floor(hashStr("k|" + (npc.id || npc.name)) * kinds.length) % kinds.length] || "wild_horse";
      let tint = null;
      try { tint = ((window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || {}).tint || null; } catch (e) { }
      return { kind, tint: tint || "#8a5a33" };
    } catch (e) { return null; }
  }
  // Backfill for old saves + new spawns. Assigns exactly once (mount stays
  // undefined until first sight, then null or a beast forever).
  function ensureNpcMount(npc) {
    try {
      if (!npc || npc.role === "mob") return npc;
      if (npc.mount !== undefined) {
        // validate a stored mount (hand edits, retired kinds)
        try {
          if (npc.mount && npc.mount.kind) {
            const tpl = (window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[npc.mount.kind]) || null;
            if (!tpl || !tpl.mount) npc.mount = null;
            else if (!npc.mount.tint) npc.mount.tint = tpl.tint || "#8a5a33";
          }
        } catch (e) { }
        return npc;
      }
      const m = rollNpcMount(npc);
      npc.mount = m || null;
    } catch (e) { }
    return npc;
  }
  function npcMountSpeed(npc) {
    try {
      const info = npcMountInfo(npc);
      if (!info) return 1;
      if (npc && npc.sleeping) return 1;
      return info.speed || 1.3;
    } catch (e) { return 1; }
  }
  function activeTames(p) {
    try {
      ensureProgression(p);
      return (p.tames || []).filter(t => t && !t.stabled && t.inParty !== false && !t.breeding);
    } catch (e) { return []; }
  }
  function stabledTames(p) {
    try {
      ensureProgression(p);
      return (p.tames || []).filter(t => t && (t.stabled || t.inParty === false) && !t.breeding);
    } catch (e) { return []; }
  }
  // ---------- gender: male / female / genderless ----------
  // Kind-fixed sexes (CFG FEMALE/MALE/GENDERLESS_KINDS) always win; anything
  // else rolls per individual, seeded by seedStr so the same creature keeps
  // its sex across reloads. NPC sexes come from their names instead.
  function rollGender(kind, seedStr) {
    try {
      const C = window.CFG || {};
      if (kind && Array.isArray(C.FEMALE_KINDS) && C.FEMALE_KINDS.indexOf(kind) >= 0) return "female";
      if (kind && Array.isArray(C.MALE_KINDS) && C.MALE_KINDS.indexOf(kind) >= 0) return "male";
      if (kind && Array.isArray(C.GENDERLESS_KINDS) && C.GENDERLESS_KINDS.indexOf(kind) >= 0) return "genderless";
    } catch (e) {}
    try { return hashStr("sex:" + String(seedStr != null ? seedStr : kind)) < 0.5 ? "male" : "female"; }
    catch (e) { return Math.random() < 0.5 ? "male" : "female"; }
  }
  function normalizeGender(g) {
    const s = String(g || "").toLowerCase();
    return (s === "male" || s === "female" || s === "genderless") ? s : "";
  }
  // Backfill + coerce for old saves: mobs/tames roll from kind+id, NPCs and
  // slaves are guessed from their names (kings male, queens female, ...).
  function ensureGender(ent) {
    try {
      if (!ent || typeof ent !== "object") return "";
      let g = normalizeGender(ent.gender);
      if (!g) {
        const T = (window.CFG && window.CFG.MOB_TEMPLATES) || {};
        if (ent.role === "mob" || ent.isTame || (ent.kind && T[ent.kind])) {
          g = rollGender(ent.kind, ent.id || (ent.kind + ":" + (ent.name || "")));
        } else {
          try { g = (window.AIDirector && window.AIDirector.guessGenderFromName) ? window.AIDirector.guessGenderFromName(ent.name) : ""; } catch (e2) { g = ""; }
          if (!g) g = rollGender(null, ent.id || ent.name);
        }
        ent.gender = g;
      }
      return ent.gender;
    } catch (e) { return ""; }
  }
  function genderIcon(g) {
    const s = normalizeGender(g);
    return s === "male" ? "♂" : s === "female" ? "♀" : s === "genderless" ? "⚲" : "•";
  }
  function genderLabel(g) {
    const s = normalizeGender(g);
    return s === "male" ? "Male" : s === "female" ? "Female" : s === "genderless" ? "Genderless" : "Unknown";
  }
  // Breeding needs one male and one female: same-sex pairs and anything
  // genderless are refused (the message names both partners for the lodge UI).
  function breedSexCompatible(a, b) {
    try {
      const ga = normalizeGender(a && a.gender) || ensureGender(a);
      const gb = normalizeGender(b && b.gender) || ensureGender(b);
      const na = (a && a.name) || "one", nb = (b && b.name) || "the other";
      if (!ga || !gb) return { ok: false, msg: "Need a male and a female — genders unknown." };
      if (ga === "genderless" || gb === "genderless") {
        const who = ga === "genderless" ? na : nb;
        return { ok: false, msg: `${who} is genderless and can't breed — pair a ♂ male with a ♀ female.` };
      }
      if (ga === gb) return { ok: false, msg: `Need a male and a female — ${na} (${genderIcon(ga)}) × ${nb} (${genderIcon(gb)}) won't pair.` };
      return { ok: true, ga, gb };
    } catch (e) { return { ok: false, msg: "Those two can't breed." }; }
  }
  // ---------- hatchery breeding: species, cost, offspring ----------
  // Same kinship family only (see CFG.BREED_FAMILIES): horses cover the
  // equine steeds, hounds the dog-kin, shellbacks the shelled divers,
  // coils the serpents, skyborn the flyers, swarms the giant insects.
  // Anything unlisted breeds same-kind only. Same-kind pairs still differ
  // beast to beast (see makeMob's individual deviation), so pairing two
  // wolves is about combining their rolls, not cloning the template.
  function breedFamily(kind) {
    try {
      const F = (window.CFG && window.CFG.BREED_FAMILIES) || null;
      if (F) for (const fam of Object.keys(F)) {
        const arr = F[fam];
        if (Array.isArray(arr) && arr.indexOf(kind) >= 0) return fam;
      }
      const HK = (window.CFG && window.CFG.HORSE_KINDS) || [];
      if (HK.indexOf(kind) >= 0) return "horse";
    } catch (e) {}
    return String(kind || "");
  }
  function breedFamilyLabel(kind) {
    try {
      const fam = breedFamily(kind);
      const L = (window.CFG && window.CFG.BREED_FAMILY_LABEL) || {};
      if (L[fam]) return L[fam];
      const T = ((window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || {});
      return (T.name || kind || "beasts").toLowerCase();
    } catch (e) { return String(kind || "beasts"); }
  }
  function breedCompatible(kindA, kindB) {
    try {
      if (!kindA || !kindB) return false;
      return breedFamily(kindA) === breedFamily(kindB);
    } catch (e) { return kindA === kindB; }
  }
  function breedEcon() {
    try {
      const E = window.CFG && window.CFG.BREED_ECON;
      if (E) return E;
    } catch (e) {}
    return { BASE: 60, LV_MULT: 8, STAT_MULT: 0.6, HP_MULT: 0.15, ABILITY_MULT: 12, TIME_BASE_MS: 120000, TIME_PER_LV_MS: 5000, TIME_MAX_MS: 300000, MUTATE_STAT_CHANCE: 0.30, MUTATE_STAT_MIN: 0.05, MUTATE_STAT_MAX: 0.12, EXTRA_ABILITY_CHANCE: 0.15 };
  }
  function breedCost(a, b) {
    try {
      const E = breedEcon();
      const lv = Math.max(1, (a && a.lv) | 0 || 1) + Math.max(1, (b && b.lv) | 0 || 1);
      const stat = (t) => Math.max(0, (t && t.atk) | 0 || 0) + Math.max(0, (t && t.def) | 0 || 0) + Math.max(0, (t && t.sdef) | 0 || 0) + Math.max(0, (t && t.matk) | 0 || 0);
      const hp = Math.max(1, (a && a.maxHp) | 0 || 40) + Math.max(1, (b && b.maxHp) | 0 || 40);
      const ab = ((a && a.abilities) || []).length + ((b && b.abilities) || []).length;
      const raw = (E.BASE | 0) + (E.LV_MULT | 0) * lv + (E.STAT_MULT || 0) * (stat(a) + stat(b)) + (E.HP_MULT || 0) * hp + (E.ABILITY_MULT | 0) * ab;
      return Math.max(10, Math.round(raw / 5) * 5);
    } catch (e) { return 100; }
  }
  function breedTimeMs(a, b) {
    try {
      const E = breedEcon();
      const lv = Math.max(1, (a && a.lv) | 0 || 1) + Math.max(1, (b && b.lv) | 0 || 1);
      const ms = (E.TIME_BASE_MS | 0) + (E.TIME_PER_LV_MS | 0) * lv;
      return Math.max(60000, Math.min(E.TIME_MAX_MS | 0 || 300000, ms));
    } catch (e) { return 180000; }
  }
  // Offspring: kind is one random parent (keeps horse lines horse), each
  // numeric stat is one random parent's value, each parental attack has a
  // coin-flip to inherit. Mutation (when rolled): 1-2 stats nudge ±5-12%,
  // and/or one extra attack from the wider beast pool.
  function makeBreedOffspring(a, b, rng) {
    try {
      const R = (typeof rng === "function") ? rng : Math.random;
      const pick = (x, y) => (R() < 0.5 ? x : y);
      const kind = (R() < 0.5 ? a.kind : b.kind) || a.kind || b.kind || "wolf";
      const T = ((window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind]) || {});
      const E = breedEcon();
      const num = (v, fb) => (typeof v === "number" && isFinite(v) ? v : fb);
      const o = {
        id: "t_" + Math.random().toString(36).slice(2, 9), isTame: true,
        kind, name: T.name || kind, tint: pick(a.tint || T.tint || "#8a5a33", b.tint || T.tint || "#8a5a33"),
        lv: 1, xp: 0,
        maxHp: Math.max(1, Math.round(num(pick(a.maxHp, b.maxHp), T.hp || 40))),
        maxMp: Math.max(0, Math.round(num(pick(a.maxMp, b.maxMp), T.mp || 0))),
        atk: Math.max(1, Math.round(num(pick(a.atk, b.atk), T.atk || 8))),
        def: Math.max(0, Math.round(num(pick(a.def, b.def), T.def || 2))),
        matk: 0, sdef: 0,
        spd: Math.max(1.5, num(pick(a.spd, b.spd), T.spd || 3)),
        hp: 0, mp: 0, abilities: [],
        x: 0, y: 0, inParty: false, stabled: true, bred: true,
      };
      o.matk = Math.max(1, Math.round(num(pick(a.matk, b.matk), o.atk)));
      o.sdef = Math.max(0, Math.round(num(pick(a.sdef, b.sdef), o.def)));
      // attacks: each distinct parental attack has a 50% chance (at least one if parents knew any)
      try {
        const pool = [];
        for (const ab of ((a.abilities || []).concat(b.abilities || []))) if (ab && pool.indexOf(ab) < 0) pool.push(ab);
        const got = [];
        for (const ab of pool) if (R() < 0.5) got.push(ab);
        if (!got.length && pool.length) got.push(pool[(R() * pool.length) | 0]);
        o.abilities = got.slice(0, 4);
      } catch (e2) { o.abilities = []; }
      let mutated = false;
      // stat mutation: nudge 1-2 stats by ±5-12%
      try {
        if (R() < (E.MUTATE_STAT_CHANCE != null ? E.MUTATE_STAT_CHANCE : 0.30)) {
          mutated = true;
          const keys = ["maxHp", "atk", "def", "matk", "sdef", "spd", "maxMp"];
          const n = 1 + (R() < 0.4 ? 1 : 0);
          for (let i = 0; i < n; i++) {
            const k = keys[(R() * keys.length) | 0];
            const lo = (E.MUTATE_STAT_MIN != null ? E.MUTATE_STAT_MIN : 0.05);
            const hi = (E.MUTATE_STAT_MAX != null ? E.MUTATE_STAT_MAX : 0.12);
            const mag = lo + R() * Math.max(0, hi - lo);
            const up = R() < 0.6;
            if (k === "spd") o.spd = Math.max(1.5, o.spd * (up ? 1 + mag * 0.5 : 1 - mag * 0.5));
            else if (k === "maxMp") o.maxMp = Math.max(0, Math.round(o.maxMp * (up ? 1 + mag : 1 - mag * 0.7)));
            else o[k] = Math.max(k === "atk" || k === "matk" || k === "maxHp" ? 1 : 0, Math.round(o[k] * (up ? 1 + mag : 1 - mag)));
          }
        }
      } catch (e2) {}
      // extra-attack mutation: teach one new beast attack not already known
      try {
        if (R() < (E.EXTRA_ABILITY_CHANCE != null ? E.EXTRA_ABILITY_CHANCE : 0.15)) {
          const seen = {};
          for (const ab of (o.abilities || [])) seen[ab] = true;
          const cands = [];
          try {
            const MT = (window.CFG && window.CFG.MOB_TEMPLATES) || {};
            for (const k of Object.keys(MT)) {
              const abs = (MT[k] || {}).abilities || [];
              for (const ab of abs) if (ab && !seen[ab] && cands.indexOf(ab) < 0) cands.push(ab);
            }
          } catch (e3) {}
          if (!cands.length) {
            try {
              const AB = (window.CFG && window.CFG.ABILITIES) || {};
              for (const k of Object.keys(AB)) {
                const ab = AB[k];
                if (ab && (ab.kind === "projectile" || ab.kind === "aoe") && !seen[ab.id] && cands.indexOf(ab.id) < 0) cands.push(ab.id);
              }
            } catch (e3) {}
          }
          if (cands.length && o.abilities.length < 4) {
            o.abilities.push(cands[(R() * cands.length) | 0]);
            mutated = true;
          }
        }
      } catch (e2) {}
      o.hp = o.maxHp; o.mp = o.maxMp;
      // sexed offspring only (genderless parents can't breed, gated above)
      try { o.gender = (typeof R === "function" && R() < 0.5) ? "male" : "female"; } catch (e2) { o.gender = Math.random() < 0.5 ? "male" : "female"; }
      if (mutated) o.mutated = true;
      // anchor the newborn to the wild curve at lv1: inherited bulk and
      // mutations ride along as ratios, so leveling keeps climbing
      try { initTameGrowth(o); } catch (e2) {}
      return o;
    } catch (e) { return null; }
  }
  // ---------- bestiary archive: which beasts the hero has met and slain ----------
  // Seen is a set (counts stay 1 — the sighting pass runs every 2s); slain
  // counts lifetime player-faction kills per kind. Slaying implies meeting.
  // Both return true when the kind is recorded for the first time.
  function noteBestiarySeen(p, kind) {
    try {
      if (!p || !kind) return false;
      if (!p.bestiary || typeof p.bestiary !== "object" || Array.isArray(p.bestiary)) p.bestiary = { seen: {}, slain: {} };
      if (!p.bestiary.seen || typeof p.bestiary.seen !== "object" || Array.isArray(p.bestiary.seen)) p.bestiary.seen = {};
      if (!p.bestiary.seen[kind]) { p.bestiary.seen[kind] = 1; return true; }
    } catch (e) {}
    return false;
  }
  function noteBestiarySlain(p, kind) {
    try {
      if (!p || !kind) return false;
      if (!p.bestiary || typeof p.bestiary !== "object" || Array.isArray(p.bestiary)) p.bestiary = { seen: {}, slain: {} };
      if (!p.bestiary.seen || typeof p.bestiary.seen !== "object" || Array.isArray(p.bestiary.seen)) p.bestiary.seen = {};
      if (!p.bestiary.slain || typeof p.bestiary.slain !== "object" || Array.isArray(p.bestiary.slain)) p.bestiary.slain = {};
      const isNew = !p.bestiary.seen[kind];
      if (isNew) p.bestiary.seen[kind] = 1;
      p.bestiary.slain[kind] = ((p.bestiary.slain[kind] | 0)) + 1;
      return isNew;
    } catch (e) {}
    return false;
  }
  function bestiarySeenCount(p) {
    try { return Object.keys((p && p.bestiary && p.bestiary.seen) || {}).length; } catch (e) { return 0; }
  }
  function bestiarySlainCount(p) {
    try {
      let n = 0;
      const s = (p && p.bestiary && p.bestiary.slain) || {};
      for (const k of Object.keys(s)) n += (s[k] | 0) || 0;
      return n;
    } catch (e) { return 0; }
  }
 return {
    makePlayer, makeNpcStatBlock, roleMult, makeMob, mobGrowth, mobArchetype, mobLevelFactor, mobBulk, wildBody, gainXp, xpFor, abilityDmg, abilityUnlockFor, baseStats,
    bossMagicTier, movepoolFor, mobSpellMaxTier, isSpellcasterKind, isDragonKind, DRAGON_KINDS, DRAGON_CATACLYSM, thematicCataclysm, martialShallowsFor, martialTechsFor, bossShallowsFor, shallowIdsAll, isAngelRole, isCivDemonRole, isMistressRole, npcStyleFor, npcSpellMaxTier, npcBonusSpells, npcArtFor, ensureAngelPower, augmentNpcKit, npcWeaponFamOf, applyTowerMageBulk, TOWER_MAGE_BULK,
    mobGearTierFor, mobWarBand, mobWarTier, mobArmorTrack, mobArmorIdForTier, fitMobArmor, gearIdForFamTier, mobTechniqueFams, mobTechniqueGear, equipMobTechniqueGear, equipMobWarGear,
   ensureProgression, migratePlayer, recalcDerived, defaultStats, defaultHotbar, equipBonuses,
    maxStaminaFor, statTierUnits, scaledFlat, statTierFor, toStatInt, statOverOf,
    raceBonus, syncRace, syncNpcRace, invalidateNpcRace, npcRaceDeltaFromBonus, npcHeritageDelta,
    getPerks, getOwnPerks, hasMastery, spellPowerMult, effectiveMpCost, effectiveStamCost, effectiveShallowMpCost, effectiveShallowStamCost, effectiveCooldown, strikeDmg,
    finishHit, wantMpFor, supportRefund,
    techWeaponFam, techWeaponFams, techWeaponName, techWeaponScale, weaponBaseMultFor, techSpellInherit, techShallowInherit, effectiveTechPerks, shadowCloneStats, spellParent, spellAncestors, spellLineage, spellLineageLabel, effectiveSpellPerks, spellChannelTime, effectiveChannelTime,
    meleeDmgMult, flurryDmgMult, staminaRegenMult, hpRegenMult, mpRegenMult, staminaRegenBonus, hpRegenBonus, mpRegenBonus, agiCdMult, agiChannelMult,
    magicDmgMult, spellFlatBonus, spellCostMult, strOver, intOver, lukOver, agiOver, endOver, forOver,
    dodgeChance, critChance, critMult, loyaltyMult, loyaltyPts, giftCost, npcHealCost,
    recruitThreshold, chestGoldMult, questGoldMult, partyDmgMult, partyToughMult, partyXpMult,
    partyPhysBonus, partySpellBonus, tamePhysBonus, tameSpellBonus, charmPartyStatBonus, charmPartyRegenBonus,
    tameChanceBonus, tameHpFrac, tameSubmitThreshold, chaStealth, chaOver, PARTY_HEAL_COST, PARTY_REVIVE_COST,
    rollGender, normalizeGender, ensureGender, genderIcon, genderLabel, breedSexCompatible,
    spendStatPoint, spendSkillPoint,
    skillTreeDef, weaponRanks, wieldedFamily, focusKind,
    treeEarnKind, treeEarnNeed, treeEarnedCount, treeRanksBought, treeRanksMax,
    treePoints, treePointsCap, treeCapped, treeProgress, unspentSkillPoints, noteTreeUse, noteArmorHit,
    armorWornClass, armorDefBonus, armorHpBonus, armorResistBonus, armorRegenBonus,
    lightDefBonus, lightSdefBonus, lightResistBonus, lightHpBonus, lightSpdBonus,
    habitusSdefBonus, habitusMpBonus, habitusResistBonus, habitusRegenBonus,
    robeMatkBonus, robeSpellMult, robeMpBonus, robeRegenBonus,
    kasayaAtkBonus, kasayaPhysMult, kasayaStaminaBonus, kasayaRegenBonus, kasayaItemRegen,
    habitusItemRegen,
    shellAmbushRank, shellAmbushDivisor, shellAmbushTaken, shellAmbushDealt,
    shellMirrorRank, shellMirrorMult,
    noteStrikeHit,
    lifetimeTames, lifetimeInsectTames,
    weaponBaseMult, weaponMeleeMult, weaponCritBonus, weaponCritPoison, weaponDefBonus,
    weaponReachBonus, weaponTwin, weaponCrescent, weaponShockwave,
    weaponBleedSpec, weaponSunderSpec, weaponStunSpec, weaponUnarmedStunSpec, weaponVenomSpec,
    weaponNeverEndingDrive,
    weaponWhipStunSpec, weaponSnapback,
    weaponVolley, weaponSplinter, weaponDeadeyeMult, weaponBowRange, weaponIgnoresResist,
    shurikenTreeMult, shurikenFan, shurikenRangeBonus, smokeBombBonus,
    statusTreeIdFor, statusRanks, statusHasApex, statusPotencyMult, statusDurationMult,
    blindMissFor, blindSightFor, slowFactorFor, slowDurationMult, statusVulnMult,
    afflictionTreeTotals,
    parryWindowSecs, parryCooldownSecs, autoParryChance, perfectParryMult,
    shieldReflectChance, shieldReflectPower, shieldParryCutMult, shieldEquipped,
    wandCostMult, wandPowerMult, staffPowerMult, weaponAoeMult, weaponEcho,
    weaponTreeTotals, spellTreeTotal, techRanks,
    isTamableKind, isMountKind, mountInfo, makeTameFromMob, tameGainXp, activeTames, stabledTames,
    wildBody, initTameGrowth, applyTameGrowth, backfillCombatStats,
    isBossMobKind, tameSlots, tameLevelCap, tameCanKind, tameEligible, tameDenyText,
    isApexTameKind, tamingTreeMaxed, apexTameAskRoll, resetTameSubmit,
    breedFamily, breedFamilyLabel, breedCompatible, breedEcon, breedCost, breedTimeMs, makeBreedOffspring,
    noteBestiarySeen, noteBestiarySlain, bestiarySeenCount, bestiarySlainCount,
    npcMounted, npcMountInfo, rollNpcMount, ensureNpcMount, npcMountSpeed, NPC_MOUNT_CHANCE,
  };
})();
