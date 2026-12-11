// Coliseum: a separate gladiator-simulation mode.
// No worldgen, no spawner, no player. The user configures which
// mobs/bosses/heroes fight in each cell and they face off on an authored
// arena floor. Combat math is the LIVE engine (tryMelee, castAbility,
// dealDamage, projectiles, hazards, statuses, racials, boss ticks) —
// only the driver is coliseum-specific (force-target the foe, leash to
// the sand). Divergences vs the wild brain are deliberate: no hunting,
// fleeing, taming, guarding, looting, XP, or corpses-loot — exhibition.
window.Coliseum = (() => {
  const TILE = () => (window.CFG && window.CFG.TILE) || 32;
  const T = () => (window.CFG && window.CFG.T) || {};
  const G_ = () => (window.Game && window.Game.G) || null;
  const Gm = () => window.Game;

  // ---------- authored floor (a fixed function of coords, never generated) ----------
  const W = 44, H = 28;
  const PILLARS = [[16, 11], [27, 11], [16, 17], [27, 17]];
  function tileAt(gx, gy) {
    const t = T(), x = Math.floor(gx), y = Math.floor(gy);
    if (x < 0 || y < 0 || x >= W || y >= H) return t.DWALL;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) return t.DWALL;
    for (const [px, py] of PILLARS) {
      if (x >= px && x <= px + 1 && y >= py && y <= py + 1) return t.DWALL;
    }
    return t.DFLOOR;
  }
  function clampArena(f) {
    try {
      if (f.x == null) return;
      f.x = Math.max(1.6, Math.min(W - 2.6, f.x));
      f.y = Math.max(2.1, Math.min(H - 2.1, f.y));
    } catch (e) {}
  }

  // ---------- state ----------
  const S = {
    active: false, running: false, over: false,
    speed: 1, time: 0, result: null, history: [],
    fighters: [], config: null, saved: null,
    cam: { x: W / 2, y: H / 2 },
    winner: null,
  };
  function G() { return G_(); }

  // ---------- config ----------
  function defaultConfig() {
    return [
      { side: "A", type: "hero", race: "werewolf", band: "dragon", order: "feint", lv: 70 },
      { side: "B", type: "hero", race: "wose", band: "dragon", order: null, lv: 70 },
    ];
  }
  function mobKindList() {
    try {
      const TPL = (window.CFG && window.CFG.MOB_TEMPLATES) || {};
      const BK = (window.CFG && window.CFG.BOSS_KINDS) || [];
      return Object.keys(TPL).sort().map(k => ({ kind: k, boss: !!(TPL[k] && TPL[k].boss) || BK.includes(k) }));
    } catch (e) { return []; }
  }
  function heroRaces() { return ["human", "werewolf", "grenouille", "kinnatma", "quansalbar", "usaghito", "shin", "wose"]; }
  function excludedKind(kind) {
    try {
      const g = Gm();
      if (g.isAquaticKind && g.isAquaticKind(kind)) return "aquatic — no water in the arena";
      if (g.isLavaBornKind && g.isLavaBornKind(kind)) return "lava-born — no magma in the arena";
      if (g.isDiverKind && g.isDiverKind(kind)) return "diver — no medium to dive in";
      if (g.isBurrowerKind && g.isBurrowerKind(kind)) return "burrower — no earth to dig in";
    } catch (e) {}
    if (kind === "mirage_dancer" || kind === "peter_the_fallen" || kind === "goddess") return "hero-coupled mechanics — unsupported";
    return null;
  }

  // ---------- spawning ----------
  const HERO_BASE_CANDS = ["gnoll", "kobold", "goblin", "orc_grunt", "cultist", "skeleton", "draugr", "wolf"];
  let heroBase = null;
  function pickHeroBase() {
    try {
      if (heroBase) return heroBase;
      const TPL = (window.CFG && window.CFG.MOB_TEMPLATES) || {};
      for (const k of HERO_BASE_CANDS) {
        const t = TPL[k];
        if (!t) continue;
        if (t.boss || t.archer || t.bomber || t.hurler || t.smoker || t.docile || t.aquatic || t.diver) continue;
        heroBase = k;
        return k;
      }
    } catch (e) {}
    return null;
  }
  function heroBuild(race, band) {
    try {
      const HB = window.COLISEUM_BUILDS;
      if (!HB || !HB.bands || !HB.bands[band] || !HB.bands[band].fighters[race]) return null;
      return HB.bands[band].fighters[race];
    } catch (e) { return null; }
  }
  function heroHealId() {
    try {
      const AB = window.CFG.ABILITIES || {};
      for (const id of ["heal", "greater_heal", "mend", "cure"]) if (AB[id]) return id;
    } catch (e) {}
    return "heal";
  }
  function spawnHeroCell(cell, x, y) {
    const g = G(), gm = Gm();
    const B = heroBuild(cell.race, cell.band);
    if (!B) { toast("No hero build for " + cell.race + " " + cell.band); return null; }
    const base = pickHeroBase();
    if (!base) { toast("No clean hero base kind"); return null; }
    const ITEMS = (window.Items && window.Items.ITEMS) || {};
    const AB = window.CFG.ABILITIES || {};
    const healId = heroHealId();
    for (const id of [B.gear.w, B.gear.a, B.gear.s, B.gear.t, B.hotStaff].filter(Boolean)) {
      if (!ITEMS[id]) { toast("Missing item " + id); return null; }
    }
    let m = null;
    try { m = window.Entities.makeMob(base, B.lv, 120, 0); } catch (e) { return null; }
    if (!m) return null;
    m.kind = "player";
    m.role = "mob";
    m.race = B.race;
    try { m.appearance = { race: B.race }; } catch (e) {}
    try { m.tint = "#c9a7ff"; } catch (e) {}
    m.name = B.race + "·" + cell.band + (cell.order ? "·" + cell.order : "");
    m.lv = B.lv;
    m.maxHp = B.hp; m.hp = B.hp;
    m.atk = B.atk; m.matk = B.matk;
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
    (function () {
      const wItem = B.gear.w ? { kind: "item", id: B.gear.w } : null;
      const sItem = (B.hotStaff && B.hotStaff !== B.gear.w) ? { kind: "item", id: B.hotStaff } : null;
      const hb = new Array(10).fill(null);
      hb[0] = wItem;
      if (sItem) hb[1] = sItem;
      hb[2] = { kind: "ability", id: "fireball" };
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
    m.abilities = (B.abilities || []).map(a => (a === "heal" ? healId : a)).filter(a => !!AB[a]);
    try {
      if (B.disciples) {
        const q = (m.spellPerks && m.spellPerks.shadow_disciples) || {};
        const dm = 0.5 * (1 + 0.15 * (q.potency | 0) + 0.08 * (q.surge | 0));
        const qm = 1 + B.disciples.count * dm;
        m.atk = Math.round(m.atk * qm);
        m.matk = Math.round(m.matk * qm);
        m.abilities = m.abilities.filter(a => a !== "shadow_disciples");
      }
    } catch (e) {}
    m.cooldowns = {};
    m.x = x; m.y = y; m.homeX = x; m.homeY = y;
    m._coliseum = true; m.xpReward = 1; m.xp = -1e9;
    m.baseId = "coli" + cell.side;
    m._side = cell.side;
    m.targetId = null; m.targetRef = null; m.hostileUntil = 0; m.aggro = false;
    m.atkCd = 0; m.faceAng = cell.side === "A" ? 0 : Math.PI;
    m._warGearFitted = true; m._warPlateFitted = true;
    m._coli = {
      hero: true, race: B.race, band: cell.band, order: cell.order || "feint",
      art: B.art, cata: B.cata, feintDashes: (B.feint && B.feint.dashes) || 0,
      reflector: !!B.reflector, openerDone: false, artDone: false, cataDone: false,
      bornAt: performance.now(),
      pin: { lv: B.lv, hp: B.hp, atk: m.atk, matk: m.matk, def: m.def, sdef: m.sdef },
    };
    g.mobs.push(m);
    S.fighters.push(m);
    return m;
  }
  function spawnMobCell(cell, x, y) {
    const g = G();
    const bad = excludedKind(cell.kind);
    if (bad) { toast("⛔ " + (cell.kind || "?") + ": " + bad); return null; }
    const TPL = (window.CFG && window.CFG.MOB_TEMPLATES) || {};
    if (!TPL[cell.kind]) { toast("Unknown mob kind: " + cell.kind); return null; }
    let m = null;
    try { m = window.Entities.makeMob(cell.kind, Math.max(1, Math.min(125, cell.lv | 0 || 1)), 50, 0); } catch (e) { return null; }
    if (!m) return null;
    m.x = x; m.y = y; m.homeX = x; m.homeY = y;
    m.hp = m.maxHp; m.mp = m.maxMp;
    m._coliseum = true;
    m.baseId = "coli" + cell.side;
    m._side = cell.side;
    m.targetId = null; m.targetRef = null; m.hostileUntil = 0; m.aggro = false;
    m.atkCd = 0; m.faceAng = cell.side === "A" ? 0 : Math.PI;
    m.cooldowns = m.cooldowns || {};
    try { m._warGearFitted = true; m._warPlateFitted = true; } catch (e) {}
    g.mobs.push(m);
    S.fighters.push(m);
    return m;
  }
  function spawnPositions(n, side) {
    const pts = [];
    const x0 = side === "A" ? 6 : W - 7;
    for (let i = 0; i < n; i++) {
      pts.push([x0 + (side === "A" ? (i % 2) * 2 : -(i % 2) * 2), H / 2 + (i - (n - 1) / 2) * 2.6]);
    }
    return pts;
  }

  // ---------- deaths stay in the arena ----------
  function onKill(src, tgt) {
    if (!tgt) return;
    try {
      tgt.hp = 0;
      tgt.corpse = true; tgt.looted = true;
      tgt.deadAt = Date.now(); tgt.deadUntil = Infinity; tgt.deadDay = -1;
      tgt.targetId = null; tgt.targetRef = null; tgt.hostileUntil = 0; tgt.atkCd = 0;
      try { Gm().addParticles(tgt.x, tgt.y, "#ffffff", 14); } catch (e) {}
      try { Gm().addDmgNum(tgt.x, (tgt.y ?? 0) - 0.8, "☠", "#ff5b5b"); } catch (e) {}
    } catch (e) {}
  }

  // ---------- gladiator driver (mirrors the wild brain's combat section) ----------
  function meleeCd(f) {
    try {
      if (window.Items && window.Items.meleeStats) {
        const st = window.Items.meleeStats(f);
        if (st && st.cd) return st.cd;
      }
    } catch (e) {}
    return 0.45;
  }
  function foeOf(f) {
    let best = null, bd = 1e18;
    for (const o of S.fighters) {
      if (!o || o === f || !(o.hp > 0) || o.corpse) continue;
      if (o._side === f._side) continue;
      const dx = (o.x ?? o.gx) - (f.x ?? f.gx), dy = (o.y ?? o.gy) - (f.y ?? f.gy);
      const d = Math.hypot(dx, dy);
      if (d < bd) { bd = d; best = o; }
    }
    return best ? { foe: best, d: bd } : null;
  }
  function drive(f, dt) {
    const gm = Gm();
    if (!f || !(f.hp > 0) || f.corpse) return;
    // hero upkeep: infinite resources (like the headless sim), racial clocks,
    // pinned-stat repin (heals any engine clobber — belt and suspenders next
    // to the entities.js _coliseum guards).
    try {
      if (f._coli && f._coli.hero) {
        f.mp = f.maxMp;
        try { f.stamina = f.maxStamina; } catch (e) {}
        if (f.xp > -1e8) f.xp = -1e9;
        const P = f._coli.pin;
        // old pins predate MATK/SDEF: backfill once (the old fallback values)
        try { if (P && typeof P.matk !== "number" && typeof P.atk === "number") P.matk = P.atk; } catch (e) {}
        try { if (P && typeof P.sdef !== "number" && typeof P.def === "number") P.sdef = P.def; } catch (e) {}
        if (P && (f.lv !== P.lv || f.maxHp !== P.hp || f.atk !== P.atk || f.matk !== P.matk || f.def !== P.def || f.sdef !== P.sdef)) {
          f.lv = P.lv; f.maxHp = P.hp; f.atk = P.atk; f.matk = P.matk; f.def = P.def; f.sdef = P.sdef;
          if (f.hp > f.maxHp) f.hp = f.maxHp;
        }
        try { if (window.Races && window.Races.tickPartyMember) window.Races.tickPartyMember(f); } catch (e) {}
      }
    } catch (e) {}
    try { if (window.Status) window.Status.tick(f, dt, gm.dealDamage); } catch (e) {}
    if (!(f.hp > 0)) return;
    try { gm.tickSpellChannel(f); } catch (e) {}
    try { if ((f.isBoss || ((window.CFG.BOSS_KINDS || []).includes(f.kind))) && gm.bossTick) gm.bossTick(f, dt); } catch (e) {}
    try { if (gm.voidstalkerTick) gm.voidstalkerTick(f, dt); } catch (e) {}
    // hero scripted opener (t=0 order experiment, art/cata, guard window)
    try { if (f._coli && f._coli.hero) heroOpener(f, dt); } catch (e) {}
    if (!(f.hp > 0)) return;
    f.atkCd = (f.atkCd || 0) - dt;
    const found = foeOf(f);
    if (!found) return;
    const foe = found.foe;
    let td = found.d;
    try { f.targetRef = foe; f.targetId = foe.id || null; } catch (e) {}
    const tx = foe.x ?? foe.gx, ty = foe.y ?? foe.gy;
    if (tx == null) return;
    const AB = window.CFG.ABILITIES || {};
    const nowS = performance.now() / 1000, nowMs = performance.now();
    const mpEach = (a, need) => (f.cooldowns[a] || 0) < nowS && (f.mp || 0) >= (((AB[a] || {}).mp) || need || 0);
    // self-care (same order as the wild brain)
    try {
      if (window.Status && (window.Status.list(f) || []).length) {
        const ab = (f.abilities || []).find(a => (a === "panacea" || a === "cleanse") && mpEach(a, 9));
        if (ab && gm.castAbility(f, ab)) return;
      }
    } catch (e) {}
    try {
      const healAt = (f.isBoss || ((window.CFG.BOSS_KINDS || []).includes(f.kind))) ? 0.55 : 0.4;
      if (f.hp < f.maxHp * healAt && (f.abilities || []).includes("heal") && mpEach("heal", 10)) {
        gm.castAbility(f, "heal"); return;
      }
    } catch (e) {}
    try {
      if (f.hp < f.maxHp * 0.3 && (f.abilities || []).includes("panacea") && mpEach("panacea", 16)) {
        if (gm.castAbility(f, "panacea")) return;
      }
    } catch (e) {}
    try {
      if (!f.techFocus && f.hp < f.maxHp * 0.6 && (f.abilities || []).includes("shieldwall") && (!f.buffs || !f.buffs.defUpUntil || nowMs > f.buffs.defUpUntil) && (f.mp || 0) >= 5 && f.atkCd <= 0) {
        gm.castAbility(f, "shieldwall"); f.atkCd = 1.0; return;
      }
    } catch (e) {}
    try {
      if (!f.techFocus && td < 10 && f.atkCd <= 0) {
        const buff = ["warcry", "blessed_weapon", "ember_weapon"].find(a => (f.abilities || []).includes(a) && mpEach(a, 0));
        if (buff) {
          f.faceAng = Math.atan2(ty - f.y, tx - f.x);
          if (gm.castAbility(f, buff)) { f.atkCd = 1.0; return; }
        }
      }
    } catch (e) {}
    // movement: close unless holding a ranged pocket
    let spd = 4;
    try { spd = gm.effSpd(f, f.spd || 4); } catch (e) { spd = f.spd || 4; }
    const hasRanged = (f.abilities || []).some(a => { const ab = AB[a]; return ab && ab.kind === "projectile"; })
      || (gm.isMobArcher && gm.isMobArcher(f)) || (gm.isMobBomber && gm.isMobBomber(f))
      || (gm.isMobHurler && gm.isMobHurler(f)) || (gm.isMobSmoker && gm.isMobSmoker(f));
    if (!(hasRanged && td < 6.5 && td > 2.2)) {
      if (td > 1.3) {
        const vx = (tx - f.x) / (td || 1), vy = (ty - f.y) / (td || 1);
        const nnx = f.x + vx * spd * dt, nny = f.y + vy * spd * dt;
        let blocked = false;
        try {
          if (gm.mobSwimWalk(f, nnx, f.y)) f.x = nnx; else blocked = true;
          if (gm.mobSwimWalk(f, f.x, nny)) f.y = nny; else blocked = true;
        } catch (eM) { f.x = nnx; f.y = nny; }
        if (!f.techFocus && blocked && f.atkCd <= 0) {
          try {
            if (gm.smashToward && gm.smashToward(f, tx, ty)) {
              f.atkCd = 1.0;
              gm.addParticles(f.x + Math.cos(f.faceAng || 0), f.y + Math.sin(f.faceAng || 0), "#c9c9c9", 4);
            }
          } catch (e) {}
        }
      }
    } else if (td > 1.3 && td < 2.4) {
      const vx = (f.x - tx) / (td || 1), vy = (f.y - ty) / (td || 1);
      const nnx = f.x + vx * spd * 0.5 * dt, nny = f.y + vy * spd * 0.5 * dt;
      try {
        if (gm.mobSwimWalk(f, nnx, f.y)) f.x = nnx;
        if (gm.mobSwimWalk(f, f.x, nny)) f.y = nny;
      } catch (eM) {}
    }
    clampArena(f);
    td = Math.hypot(tx - f.x, ty - f.y);
    if (!f.techFocus && f.atkCd <= 0 && td > 2.0) {
      let bowMove = null;
      try {
        if (gm.equippedBow && gm.equippedBow(f)) bowMove = "bowshot";
        else if (gm.isMobArcher && gm.isMobArcher(f) && (f.mp || 0) >= 3) bowMove = "mobarrow";
      } catch (e) { bowMove = null; }
      const looseBow = () => {
        try {
          if (bowMove === "bowshot" && gm.shootBow(f).ok) { f.atkCd = 1.2; return true; }
          if (bowMove === "mobarrow" && gm.mobShootArrow(f, foe)) { f.atkCd = 1.2; return true; }
        } catch (e) {}
        return false;
      };
      try {
        if (td > 4 && td <= 8 && (f.abilities || []).includes("shadowstep") && mpEach("shadowstep", 10)) {
          f.faceAng = Math.atan2(ty - f.y, tx - f.x);
          if (gm.castAbility(f, "shadowstep")) { f.atkCd = 1.0; return; }
        }
      } catch (e) {}
      try {
        const catas = (f.abilities || []).filter(a => { const ab = AB[a]; return ab && ab.kind === "cataclysm" && mpEach(a, ab.mp || 0) && (ab.range || 8) >= td; });
        if (catas.length && Math.random() < 0.4) {
          const pick = gm.mobWeightedPick(f, foe, catas);
          f.faceAng = Math.atan2(ty - f.y, tx - f.x);
          if (gm.castAbility(f, pick)) { f.atkCd = 2.5; return; }
        }
      } catch (e) {}
      try {
        const rtechs = (f.abilities || []).filter(a => { const ab = AB[a]; return ab && ab.kind === "technique" && (ab.range || 0) >= 5 && (ab.range || 0) >= td && mpEach(a, 0) && gm.abilityAfford(f, a); });
        if (rtechs.length && Math.random() < 0.35) {
          const pick = gm.mobWeightedPick(f, foe, rtechs);
          f.faceAng = Math.atan2(ty - f.y, tx - f.x);
          if (gm.castAbility(f, pick)) { f.atkCd = 1.5; return; }
        }
      } catch (e) {}
      try {
        if (gm.mobCanThrow && gm.mobCanThrow(f) && !f.techFocus && td <= 7.5) {
          const throws = [];
          if (gm.isMobBomber(f) && (f.mp || 0) >= 6) throws.push("throwbomb");
          if (gm.isMobHurler(f) && (f.mp || 0) >= 3) throws.push("shuriken");
          if (gm.isMobSmoker(f) && (f.mp || 0) >= 6 && (f._smokeAt || 0) + 20000 <= nowMs) throws.push("throwsmoke");
          if (throws.length && Math.random() < 0.30) {
            const pick = gm.mobWeightedPick(f, foe, throws);
            if (gm.looseMobThrow(f, foe, pick)) { f.atkCd = 1.4; return; }
          }
        }
      } catch (e) {}
      try {
        const ranged = (f.abilities || []).filter(a => { const ab = AB[a]; return ab && ab.kind === "projectile" && mpEach(a, ab.mp || 0); });
        if (ranged.length || bowMove) {
          if (ranged.length && bowMove) {
            const pick = gm.mobWeightedPick(f, foe, [...ranged, bowMove]);
            if (pick === bowMove) { if (looseBow()) return; }
            else {
              f.faceAng = Math.atan2(ty - f.y, tx - f.x);
              try { gm.castAbility(f, pick); } catch (e) {}
              f.atkCd = 1.2; return;
            }
          } else if (ranged.length) {
            if (Math.random() < gm.spellWeightVs(foe)) {
              const pick = gm.mobWeightedPick(f, foe, ranged);
              f.faceAng = Math.atan2(ty - f.y, tx - f.x);
              try { gm.castAbility(f, pick); } catch (e) {}
              f.atkCd = 1.2; return;
            }
          } else if (looseBow()) return;
          if (ranged.length && !bowMove) {
            const vx2 = (tx - f.x) / (td || 1), vy2 = (ty - f.y) / (td || 1);
            const qx = f.x + vx2 * spd * dt * 2, qy = f.y + vy2 * spd * dt * 2;
            try {
              if (gm.mobSwimWalk(f, qx, f.y)) f.x = qx;
              if (gm.mobSwimWalk(f, f.x, qy)) f.y = qy;
            } catch (e) {}
            clampArena(f);
            f.atkCd = 0.4; return;
          }
          if (bowMove && looseBow()) return;
        }
      } catch (e) {}
    }
    if (td <= 2.4) {
      try {
        const near = S.fighters.filter(o => o && o !== f && o.hp > 0 && !o.corpse && o._side !== f._side && Math.hypot((o.x ?? o.gx) - f.x, (o.y ?? o.gy) - f.y) < 2.4);
        if (near.length >= 2) {
          const spins = (f.abilities || []).filter(a => { const ab = AB[a]; return ab && ab.kind === "aoe" && mpEach(a, ab.mp || 0); });
          if (spins.length) {
            const spick = gm.mobWeightedPick(f, foe, spins);
            f.faceAng = Math.atan2(ty - f.y, tx - f.x);
            if (gm.castAbility(f, spick)) { f.atkCd = 1.2; return; }
          }
        }
      } catch (e) {}
      try {
        const swt = gm.spellWeightVs(foe);
        const mtechs = (f.abilities || []).filter(a => { const ab = AB[a]; return ab && ab.kind === "technique" && (ab.range || 0) < 9 && mpEach(a, 0) && gm.abilityAfford(f, a); });
        if (mtechs.length && Math.random() < 0.25 + 0.35 * (1 - swt)) {
          const pick = gm.mobWeightedPick(f, foe, mtechs);
          f.faceAng = Math.atan2(ty - f.y, tx - f.x);
          if (gm.castAbility(f, pick)) { f.atkCd = 1.5; return; }
        }
        if (swt > 0.5) {
          const pb = (f.abilities || []).filter(a => { const ab = AB[a]; return ab && ab.kind === "projectile" && mpEach(a, ab.mp || 0); });
          if (pb.length && Math.random() < (swt - 0.5) * 1.2) {
            const pbpick = gm.mobWeightedPick(f, foe, pb);
            f.faceAng = Math.atan2(ty - f.y, tx - f.x);
            try { gm.castAbility(f, pbpick); } catch (e) {}
            f.atkCd = 1.2; return;
          }
        }
      } catch (e) {}
      // steel: face the foe and swing (real weapon stats via tryMelee)
      f.faceAng = Math.atan2(ty - f.y, tx - f.x);
      try { gm.tryMelee(f); } catch (e) {}
      f.atkCd = meleeCd(f);
      return;
    }
  }
  function heroOpener(f, dt) {
    const c = f._coli;
    if (!c) return;
    const gm = Gm();
    const found = foeOf(f);
    if (!found) return;
    const foe = found.foe, td = found.d;
    const age = (performance.now() - c.bornAt) / 1000;
    const aliveFoe = foe.hp > 0 && !foe.corpse;
    if (!c.openerDone && age > 0.3 && td < 14) {
      c.openerDone = true;
      try {
        const chain = () => {
          for (let i = 0; i < (c.feintDashes || 0); i++) {
            try { gm.castAbility(f, "feint_attack"); } catch (e) { break; }
            if (!(f.hp > 0)) break;
          }
        };
        if ((c.order || "feint") === "reflect") {
          if (c.reflector) { try { gm.castAbility(f, "stalwart_reflector"); } catch (e2) {} }
          chain();
        } else {
          chain();
          if (c.reflector) { try { gm.castAbility(f, "stalwart_reflector"); } catch (e2) {} }
        }
      } catch (e) {}
    }
    if (!aliveFoe) return;
    if (!c.artDone && c.art && age > 1 && td < 3.6) {
      try { if (gm.castAbility(f, c.art)) c.artDone = true; } catch (e) {}
    }
    if (!c.cataDone && c.cata && age > 1.2) {
      try { if (gm.castAbility(f, c.cata)) c.cataDone = true; } catch (e) {}
    }
    try {
      if (foe.techFocus && (f.parryCdUntil || 0) < performance.now() / 1000) {
        try { gm.tryParry(f); } catch (e2) {}
      }
    } catch (e) {}
  }

  // ---------- simulation step ----------
  function step(dt) {
    const g = G(), gm = Gm();
    if (!g) return;
    S.time += dt;
    for (const f of S.fighters) {
      if (!f || !(f.hp > 0) || f.corpse) continue;
      try { drive(f, dt); } catch (e) { try { console.warn("[coliseum] drive", e); } catch (e2) {} }
    }
    try { gm.tickProjectiles(dt); } catch (e) {}
    try { gm.tickHazards(dt); } catch (e) {}
    try { gm.tickOrbs(dt); } catch (e) {}
    try { gm.tickPlagues(dt); } catch (e) {}
    try { if (gm.tickLocustSwarms) gm.tickLocustSwarms(dt); } catch (e) {}
    try { if (gm.tickSlingerSpirals) gm.tickSlingerSpirals(dt); } catch (e) {}
    try { if (gm.tickShadowClones) gm.tickShadowClones(dt); } catch (e) {}
    // particles + damage numbers (same arrays the engine feeds)
    try {
      for (const pt of g.particles) { pt.t = (pt.t || 0) + dt; if (pt.vx != null) { pt.x += (pt.vx || 0) * dt; pt.y += (pt.vy || 0) * dt; } }
      g.particles = g.particles.filter(pt => (pt.t || 0) < (pt.life || 0.6) && (pt.life || 0) > 0);
      if (g.particles.length > 600) g.particles.splice(0, g.particles.length - 600);
      for (const dn of g.dmgNums) dn.t = (dn.t || 0) + dt;
      g.dmgNums = g.dmgNums.filter(dn => (dn.t || 0) < 1.2);
    } catch (e) {}
    // corpse rot: the sand crew drags bodies out after ~3s
    try {
      const now = Date.now();
      for (let i = S.fighters.length - 1; i >= 0; i--) {
        const f = S.fighters[i];
        if (f && f.corpse && now - (f.deadAt || 0) > 3000) S.fighters.splice(i, 1);
      }
      for (let i = g.mobs.length - 1; i >= 0; i--) {
        const m = g.mobs[i];
        if (m && m._coliseum && m.corpse && now - (m.deadAt || 0) > 3000) g.mobs.splice(i, 1);
      }
    } catch (e) {}
    // end of bout?
    if (S.running && !S.over && S.time > 1.5) {
      const alive = S.fighters.filter(f => f && f.hp > 0 && !f.corpse);
      const sides = new Set(alive.map(f => f._side));
      if (sides.size <= 1) finish(alive.length ? [...sides][0] : null, alive);
      else if (S.time > 150) {
        // 150s draw: the side holding more total HP fraction takes it
        const frac = {};
        for (const f of S.fighters) {
          if (!f || f.corpse) continue;
          frac[f._side] = (frac[f._side] || 0) + Math.max(0, f.hp / Math.max(1, f.maxHp));
        }
        let best = null, bv = -1, tie = false;
        for (const k of Object.keys(frac)) {
          if (frac[k] > bv + 1e-9) { best = k; bv = frac[k]; tie = false; }
          else if (Math.abs(frac[k] - bv) < 1e-9) tie = true;
        }
        finish(tie ? null : best, alive, true);
      }
    }
    // camera drifts to the living
    try {
      const alive = S.fighters.filter(f => f && f.hp > 0 && !f.corpse);
      let ax = W / 2, ay = H / 2;
      if (alive.length) {
        ax = alive.reduce((s, f) => s + f.x, 0) / alive.length;
        ay = alive.reduce((s, f) => s + f.y, 0) / alive.length;
      }
      const k = Math.min(1, dt * 2.5);
      S.cam.x += (ax - S.cam.x) * k;
      S.cam.y += (ay - S.cam.y) * k;
      g.cam.x = S.cam.x * TILE() * gm.viewZoom();
      g.cam.y = S.cam.y * TILE() * gm.viewZoom();
    } catch (e) {}
  }
  function finish(side, alive, timeout) {
    S.running = false;
    S.over = true;
    const label = side ? ("Side " + side + " wins") : "Draw";
    S.result = { winner: side, label: label + (timeout ? " (time)" : ""), time: S.time };
    S.history.unshift({ cells: S.config.map(describeCell).join(" vs "), winner: side || "-", time: S.time.toFixed(1) + "s" });
    if (S.history.length > 12) S.history.length = 12;
    try { renderOverlay(); } catch (e) {}
  }
  function describeCell(c) {
    if (!c) return "?";
    const who = c.type === "hero" ? (c.race + "·" + c.band) : (c.kind + "·lv" + c.lv);
    return c.side + ":" + who;
  }
  function toast(msg, ms) {
    try {
      if (window.UI && window.UI.toast) window.UI.toast(msg, ms || 3000);
      else console.log("[coliseum]", msg);
    } catch (e) {}
  }

  // ---------- frame (called from the main loop) ----------
  function frame(rawMs) {
    const g = G();
    if (!g || !S.active) return;
    let total = Math.min(0.05, rawMs / 1000 || 0.016) * (S.speed || 1);
    total = Math.min(0.6, total);
    // pause (or a finished bout) freezes the sim but keeps rendering it
    if (S.running && !S.over) {
      const n = Math.max(1, Math.ceil(total / 0.05));
      const dt = total / n;
      for (let i = 0; i < n; i++) {
        try { step(dt); } catch (e) { try { console.warn("[coliseum] step", e); } catch (e2) {} break; }
      }
    }
    try { render(); } catch (e) { try { console.warn("[coliseum] render", e); } catch (e2) {} }
    try { renderOverlay(); } catch (e) {}
  }

  // ---------- render (own pass on #game; bright arena, no darkness) ----------
  function render() {
    const g = G(), gm = Gm();
    const cv = window.GameCanvas;
    if (!cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const Wpx = cv.clientWidth, Hpx = cv.clientHeight;
    if (!(Wpx > 0 && Hpx > 0)) return;
    if (cv.width !== Math.round(Wpx * dpr) || cv.height !== Math.round(Hpx * dpr)) {
      cv.width = Math.round(Wpx * dpr); cv.height = Math.round(Hpx * dpr);
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#0d141b";
    ctx.fillRect(0, 0, Wpx, Hpx);
    let zoom = 2;
    try { zoom = gm.viewZoom() || 2; } catch (e) {}
    const ts = TILE() * zoom;
    const ox = Math.round(Wpx / 2 - S.cam.x * ts), oy = Math.round(Hpx / 2 - S.cam.y * ts);
    const t = T();
    const gx0 = Math.max(0, Math.floor(S.cam.x - Wpx / ts / 2) - 1), gx1 = Math.min(W - 1, Math.ceil(S.cam.x + Wpx / ts / 2) + 1);
    const gy0 = Math.max(0, Math.floor(S.cam.y - Hpx / ts / 2) - 1), gy1 = Math.min(H - 1, Math.ceil(S.cam.y + Hpx / ts / 2) + 1);
    let sprTiles = null;
    try { sprTiles = (window.Sprites && window.Sprites.tiles) || null; } catch (e) {}
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const id = tileAt(gx, gy);
        const sx = gx * ts + ox, sy = gy * ts + oy;
        const spr = sprTiles && sprTiles[id];
        if (spr) {
          try { ctx.drawImage(spr, sx, sy, ts, ts); continue; } catch (e) {}
        }
        ctx.fillStyle = id === t.DWALL ? "#3a4a5a" : "#232d3a";
        ctx.fillRect(sx, sy, ts + 1, ts + 1);
      }
    }
    // projectiles (simple bright bolts — math is the engine's, pixels are ours)
    try {
      ctx.lineCap = "round";
      for (const pr of g.projectiles) {
        if (!pr || pr.dead || !(pr.life > 0)) continue;
        const x0 = (pr._px != null ? pr._px : pr.x) * ts + ox, y0 = (pr._py != null ? pr._py : pr.y) * ts + oy;
        const x1 = pr.x * ts + ox, y1 = pr.y * ts + oy;
        ctx.strokeStyle = pr.color || "#fff";
        ctx.lineWidth = Math.max(2, (pr.size || 1) * 2);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.fillStyle = pr.core || "#fff";
        ctx.beginPath(); ctx.arc(x1, y1, Math.max(1.5, (pr.size || 1) * 1.2), 0, 7); ctx.fill();
      }
    } catch (e) {}
    // hazards as flat rings
    try {
      for (const hz of (g.hazards || [])) {
        if (!hz || !(hz.until > performance.now())) continue;
        ctx.strokeStyle = hz.color || "#ff7b2e";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(hz.x * ts + ox, hz.y * ts + oy, (hz.r || 1) * ts, 0, 7); ctx.stroke();
      }
    } catch (e) {}
    // particles
    try {
      for (const pt of g.particles) {
        const a = 1 - (pt.t || 0) / Math.max(0.01, pt.life || 0.6);
        if (a <= 0) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, a));
        ctx.fillStyle = pt.color || "#fff";
        const s = Math.max(2, ts * 0.08);
        ctx.fillRect(pt.x * ts + ox - s / 2, pt.y * ts + oy - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    } catch (e) { try { ctx.globalAlpha = 1; } catch (e2) {} }
    // fighters, y-sorted
    try {
      const list = S.fighters.filter(f => f).slice().sort((a, b) => (a.y || 0) - (b.y || 0));
      for (const f of list) {
        if (f.corpse && Date.now() - (f.deadAt || 0) > 2500) continue;
        try { gm.drawEntity(ctx, f, f.kind === "player" ? "player" : "mob", ox, oy, ts); } catch (e) {}
        if (f.corpse) continue;
        // HP bar + name
        const sx = f.x * ts + ox, sy = (f.y - 0.9) * ts + oy;
        const bw = Math.max(30, ts * 1.1);
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(sx - bw / 2, sy, bw, 6);
        const frac = Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp)));
        ctx.fillStyle = f._side === "A" ? "#5dd68a" : "#ff7b7b";
        ctx.fillRect(sx - bw / 2 + 1, sy + 1, (bw - 2) * frac, 4);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.8)";
        const nm = (f._side ? f._side + " · " : "") + (f.name || f.kind || "");
        try { ctx.strokeText(nm, sx, sy - 4); ctx.fillText(nm, sx, sy - 4); } catch (e) {}
      }
    } catch (e) {}
    // damage numbers
    try {
      ctx.textAlign = "center";
      ctx.font = "bold 13px sans-serif";
      for (const dn of g.dmgNums) {
        const a = 1 - (dn.t || 0) / 1.2;
        if (a <= 0) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, a));
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.85)";
        const txp = dn.x * ts + ox, typ = dn.y * ts + oy - (dn.t || 0) * 26;
        try { ctx.strokeText(String(dn.n ?? dn.txt ?? ""), txp, typ); } catch (e) {}
        ctx.fillStyle = dn.color || "#fff";
        try { ctx.fillText(String(dn.n ?? dn.txt ?? ""), txp, typ); } catch (e) {}
      }
      ctx.globalAlpha = 1;
    } catch (e) { try { ctx.globalAlpha = 1; } catch (e2) {} }
  }

  // ---------- battle control ----------
  function clearField() {
    const g = G();
    if (!g) return;
    g.mobs = (g.mobs || []).filter(m => !m._coliseum);
    g.projectiles = [];
    g.particles = [];
    g.dmgNums = [];
    try { g.hazards = []; } catch (e) {}
    try { g.orbs = []; } catch (e) {}
    S.fighters = [];
    S.time = 0; S.over = false; S.result = null;
  }
  function startBattle() {
    const g = G();
    if (!g || !S.active) return;
    clearField();
    const cfg = (S.config && S.config.length ? S.config : defaultConfig()).slice();
    S.config = cfg;
    const bySide = { A: [], B: [] };
    for (const c of cfg) (bySide[c.side] === undefined ? (bySide[c.side] = []) : bySide[c.side]).push(c);
    for (const side of Object.keys(bySide)) {
      const pts = spawnPositions(bySide[side].length, side);
      bySide[side].forEach((c, i) => {
        const [x, y] = pts[i];
        if (c.type === "hero") spawnHeroCell(c, x, y);
        else spawnMobCell(c, x, y);
      });
    }
    if (!S.fighters.length) { toast("No fighters spawned — check the card."); return; }
    S.running = true;
    S.over = false;
    S.result = null;
    try { renderOverlay(); } catch (e) {}
  }
  function stopBattle() {
    S.running = false;
    try { renderOverlay(); } catch (e) {}
  }

  // ---------- enter / exit ----------
  function enter() {
    const g = G();
    if (!g) return;
    try {
      if (window.MP && window.MP.M && window.MP.M.active) { toast("Leave multiplayer first — the coliseum is single-device."); return; }
    } catch (e) {}
    S.saved = {
      mode: g.mode, player: g.player,
      mobs: g.mobs, npcs: g.npcs, projectiles: g.projectiles,
      particles: g.particles, dmgNums: g.dmgNums,
      shadowClones: g.shadowClones, hazards: g.hazards, orbs: g.orbs,
      cam: { x: g.cam.x, y: g.cam.y },
    };
    g.mode = "coliseum";
    g.player = null;
    g.mobs = []; g.npcs = [];
    g.projectiles = []; g.particles = []; g.dmgNums = [];
    g.shadowClones = [];
    try { g.hazards = []; } catch (e) {}
    try { g.orbs = []; } catch (e) {}
    S.active = true;
    S.history = [];
    if (!S.config || !S.config.length) S.config = defaultConfig();
    try { document.body.classList.add("coliseum"); } catch (e) {}
    try {
      const t = document.getElementById("titleScreen");
      if (t) t.hidden = true;
    } catch (e) {}
    showUI(true);
    startBattle();
  }
  function exit() {
    const g = G();
    S.running = false; S.active = false; S.over = false;
    showUI(false);
    try { document.body.classList.remove("coliseum"); } catch (e) {}
    try {
      if (g && S.saved) {
        g.mode = S.saved.mode === "playing" ? "title" : (S.saved.mode || "title");
        g.player = S.saved.player;
        g.mobs = S.saved.mobs || [];
        g.npcs = S.saved.npcs || [];
        g.projectiles = S.saved.projectiles || [];
        g.particles = S.saved.particles || [];
        g.dmgNums = S.saved.dmgNums || [];
        g.shadowClones = S.saved.shadowClones || [];
        g.hazards = S.saved.hazards || [];
        g.orbs = S.saved.orbs || [];
        try { g.cam.x = S.saved.cam.x; g.cam.y = S.saved.cam.y; } catch (e) {}
      } else if (g) { g.mode = "title"; }
    } catch (e) {}
    S.saved = null;
    S.fighters = [];
    try {
      const t = document.getElementById("titleScreen");
      if (t) t.hidden = false;
    } catch (e) {}
    try { if (window.UI && window.UI.renderTitleSlots) window.UI.renderTitleSlots(); } catch (e) {}
  }
  function isActive() { return S.active; }

  // ---------- overlay UI (battle chrome; card config lives on the title pane) ----------
  function el(id) { try { return document.getElementById(id); } catch (e) { return null; } }
  function showUI(on) {
    let root = el("coliseumUI");
    if (on && !root) {
      root = document.createElement("div");
      root.id = "coliseumUI";
      root.innerHTML =
        '<div id="coliTop"><b>⚔️ COLISEUM</b><span id="coliStat"></span>' +
        '<button id="coliPauseBtn" title="pause / resume">⏸</button>' +
        '<span id="coliSpd">' +
        '<button data-sp="1" class="on">1×</button><button data-sp="2">2×</button><button data-sp="4">4×</button>' +
        "</span>" +
        '<button id="coliRestartBtn" title="fight the card again">↻</button>' +
        '<button id="coliExitBtn" title="back to title">✕ Exit</button></div>' +
        '<div id="coliResult" hidden></div>';
      document.body.appendChild(root);
      const sp = root.querySelectorAll("#coliSpd button");
      sp.forEach(b => {
        b.onclick = () => {
          S.speed = parseInt(b.dataset.sp, 10) || 1;
          sp.forEach(x => x.classList.toggle("on", x === b));
        };
      });
      const pb = root.querySelector("#coliPauseBtn");
      if (pb) pb.onclick = () => { S.running ? stopBattle() : (S.over ? startBattle() : (S.running = true, renderOverlay())); };
      const rb = root.querySelector("#coliRestartBtn");
      if (rb) rb.onclick = () => startBattle();
      const xb = root.querySelector("#coliExitBtn");
      if (xb) xb.onclick = () => exit();
    }
    if (root) root.hidden = !on;
  }
  function renderOverlay() {
    const st = el("coliStat"), rs = el("coliResult"), pb = el("coliPauseBtn");
    if (pb) pb.textContent = S.running ? "⏸" : "▶";
    if (st) {
      const alive = S.fighters.filter(f => f && f.hp > 0 && !f.corpse);
      const a = alive.filter(f => f._side === "A").length, b = alive.filter(f => f._side === "B").length;
      st.textContent = S.result
        ? ("🏁 " + S.result.label + " · " + (S.result.time || 0).toFixed(1) + "s")
        : ("⏱ " + S.time.toFixed(1) + "s · A:" + a + " B:" + b + (S.running ? "" : " (paused)"));
    }
    if (rs) {
      if (S.result) {
        rs.hidden = false;
        const rows = S.history.map(h => "<div>" + escapeHtml(h.cells) + " → <b>" + escapeHtml(h.winner) + "</b> " + escapeHtml(h.time) + "</div>").join("");
        rs.innerHTML = "<h3>🏁 " + escapeHtml(S.result.label) + "</h3><div>" + rows + "</div>";
      } else rs.hidden = true;
    }
    try { renderTitleCard(); } catch (e) {}
  }
  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, c => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&quot;"));
  }

  // ---------- title-pane card config ----------
  function renderTitleCard() {
    const box = el("coliseumCfg");
    if (!box) return;
    if (!S.config || !S.config.length) S.config = defaultConfig();
    const kinds = mobKindList();
    const races = heroRaces();
    let html = "";
    S.config.forEach((c, i) => {
      html += '<div class="coli-row" data-i="' + i + '">';
      html += '<select data-k="side"><option value="A"' + (c.side === "A" ? " selected" : "") + '>A</option><option value="B"' + (c.side === "B" ? " selected" : "") + '>B</option></select>';
      html += '<select data-k="type"><option value="mob"' + (c.type === "mob" ? " selected" : "") + '>mob</option><option value="hero"' + (c.type === "hero" ? " selected" : "") + '>hero</option></select>';
      if (c.type === "hero") {
        html += '<select data-k="race">' + races.map(r => "<option" + (c.race === r ? " selected" : "") + ">" + r + "</option>").join("") + "</select>";
        html += '<select data-k="band"><option value="dragon"' + (c.band === "dragon" ? " selected" : "") + '>dragon·70</option><option value="dawn"' + (c.band === "dawn" ? " selected" : "") + '>dawn·100</option></select>';
        html += '<select data-k="order" title="t=0 opener order"><option value="feint"' + ((c.order || "feint") === "feint" ? " selected" : "") + '>feint-first</option><option value="reflect"' + (c.order === "reflect" ? " selected" : "") + '>reflector-first</option></select>';
      } else {
        html += '<select data-k="kind">' + kinds.map(o => "<option value=\"" + o.kind + "\"" + (c.kind === o.kind ? " selected" : "") + ">" + (o.boss ? "👑 " : "") + o.kind + "</option>").join("") + "</select>";
        html += '<input data-k="lv" type="number" min="1" max="125" value="' + (c.lv | 0 || 1) + '" title="level">';
      }
      html += '<button data-act="del" title="remove">✕</button></div>';
    });
    const hist = S.history.length
      ? '<div id="coliHist">' + S.history.map(h => "<div>" + escapeHtml(h.cells) + " → <b>" + escapeHtml(h.winner) + "</b> " + escapeHtml(h.time) + "</div>").join("") + "</div>"
      : "";
    box.innerHTML = html + hist;
    box.querySelectorAll(".coli-row").forEach(row => {
      const i = parseInt(row.dataset.i, 10);
      row.querySelectorAll("select,input").forEach(inp => {
        inp.onchange = () => {
          const k = inp.dataset.k;
          let v = inp.value;
          if (k === "lv") v = Math.max(1, Math.min(125, parseInt(v, 10) || 1));
          S.config[i][k] = v;
          if (k === "type") {
            if (v === "hero" && !S.config[i].race) { S.config[i].race = "werewolf"; S.config[i].band = "dragon"; }
            if (v === "mob" && !S.config[i].kind) { S.config[i].kind = "goblin"; S.config[i].lv = 10; }
            renderTitleCard();
          }
        };
      });
      const del = row.querySelector('[data-act="del"]');
      if (del) del.onclick = () => { S.config.splice(i, 1); renderTitleCard(); };
    });
  }
  function wireTitleButtons() {
    try {
      const add = el("coliAddBtn");
      if (add && !add.dataset.wired) {
        add.dataset.wired = "1";
        add.onclick = () => {
          if (!S.config) S.config = defaultConfig();
          S.config.push({ side: S.config.length % 2 ? "B" : "A", type: "mob", kind: "goblin", lv: 10 });
          renderTitleCard();
        };
      }
      const pre1 = el("coliPre121");
      if (pre1 && !pre1.dataset.wired) {
        pre1.dataset.wired = "1";
        pre1.onclick = () => { S.config = defaultConfig(); renderTitleCard(); };
      }
      const pre2 = el("coliPre44");
      if (pre2 && !pre2.dataset.wired) {
        pre2.dataset.wired = "1";
        pre2.onclick = () => {
          S.config = [
            { side: "A", type: "mob", kind: "goblin", lv: 20 },
            { side: "A", type: "mob", kind: "orc_grunt", lv: 20 },
            { side: "B", type: "mob", kind: "skeleton", lv: 20 },
            { side: "B", type: "mob", kind: "cultist", lv: 20 },
          ];
          renderTitleCard();
        };
      }
      const go = el("coliEnterBtn");
      if (go && !go.dataset.wired) {
        go.dataset.wired = "1";
        go.onclick = () => enter();
      }
    } catch (e) {}
  }

  try {
    if (document.readyState !== "loading") wireTitleButtons();
    else document.addEventListener("DOMContentLoaded", wireTitleButtons);
  } catch (e) {}
  // ui.js calls this after wiring the title tab (script order safety)
  function boot() { try { wireTitleButtons(); renderTitleCard(); } catch (e) {} }

  return {
    tileAt, onKill, frame, enter, exit, isActive,
    startBattle, stopBattle, renderTitleCard, boot,
    config: () => S.config, state: S, W: W, H: H,
  };
})();
