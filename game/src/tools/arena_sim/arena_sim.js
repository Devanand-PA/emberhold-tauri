/* ArenaSim — headless power-scaling harness ("unit tests" for race/mob/boss balance).
 *
 * WHAT THIS IS
 *   A dependency-free combat model that replays the 8-race round-robin arena
 *   (and, new, arbitrary mobs / bosses / custom stat blocks) WITHOUT the game
 *   loop: no movement, no range, no mana, infinite MP, face-tank duels to death.
 *   It exists so a future balance change (these races, some other mob, a boss)
 *   can be re-measured in seconds instead of by feel.
 *
 * WHAT IT MIRRORS (sync point: game v356, 2026-11-29)
 *   - src/core/races.js   : SHIN_* (per-stack 5s timers, 15 stacks, +0.2x dealt
 *     max 3x / -0.1x taken min -0.5x), WEREWOLF_TIERS (6 tiers), KINNA_* (2s /
 *     75% / 15%), QUAN_* (50% / 5%), USAGHITO_* blessing frac, WOSE_* guard /
 *     still / parry numbers, HUMAN_AFFLICTED_MULT, GRENOUILLE_* mults,
 *     effectiveCritChance/Mult/Dodge formulas.
 *   - src/world/entities.js: mobScaledStat + mobLevelFactor formulas (copied
 *     below, tagged SRC), mobGrowth RATES come from live data (see dump script)
 *     so tuning changes flow through a re-dump, not an edit here.
 *   - src/world/items.js  : gear bonus/resPhys/resMagic/weaponCd come from live
 *     data (baseline_v356.json snapshot, refreshable via dump_live_data.js).
 *   - src/app/game.js     : dealDamage order (flat DEF*0.4 subtract, then the
 *     v350 percentage cut amount/(amount + DEF*1.5)), v352+ racial hooks.
 *
 * WHAT IT DELIBERATELY SIMPLIFIES (read before quoting numbers)
 *   - Single-layer mitigation + resists; the real pipeline has more gates.
 *   - No movement/range/mana/stamina costs; MP infinite; no double-mitigation.
 *   - Burn is flat 2 dmg / 0.5s for 6s (placeholder for the %maxHP burn).
 *   - Whip stun uses per-band chance/duration with an 8s ICD for BOTH sides.
 *   - Echoes (+60% on a roll) + every-4th-hit +80% for non-rust bands.
 *   - Human +20% and grenouille +50% assume 100% afflicted/slowed uptime by
 *     default (v4 parity) — lower opts.humanUptime / opts.slowedUptime for
 *     realistic numbers. The real game gates both on status.
 *   - Usaghito is modeled as a periodic self-mend (healer-build proxy), NOT the
 *     cast-triggered Warren Blessing — headless duelists cast no heal spells.
 *   - Wose is modeled as permanently fully-rooted (0.5x taken on everything,
 *     30% max-HP mend on parry, 1-flat splinter) — optimistic, real play moves.
 *   - Wose reflect is a 1-flat ping (placeholder for the 20%-of-blow splinter).
 *   - Mobs/bosses: no crits, no dodge, no parry, no echoes/exec by default;
 *     melee interval is approximated from SPD (see buildMobFighter); elemental
 *     weakness (weak: X, ~+10%) is NOT modeled; spawn jitter (+-3%) is omitted
 *     (exact template math); boss trick mechanics (meteor/nova/adds/...) are NOT
 *     modeled — this measures STAT bodies, not mechanics.
 *   - v4 built execMult (+45% vs <30% HP at dragon/dawn) but NEVER APPLIED it
 *     (dead knob in sim_v4.js). Default stays off (exec:false) for continuity
 *     with the v356 tables; set exec:true to test with it wired in.
 *   - Consequence: TTK runs shorter than real play, so speed/dodge/first-strike
 *     are OVERVALUED here vs the live game. Use for DIRECTION, not gospel.
 *
 * LOADING
 *   Classic script, no imports, no window access at load time. In a worker
 *   (execute_js):  const src = await fs.readTextFile('src/tools/arena_sim/arena_sim.js');
 *                   eval(src);  // defines globalThis.ArenaSim
 *   In the live page (page_eval): fetch the same file and eval it, then call
 *   with live data (dump_live_data.js produces the D object).
 *
 * REPRODUCIBILITY
 *   Pass {seed} to get a deterministic mulberry32 stream; default Math.random.
 *   Alternate first-strike per duel (k % 2) exactly like sim_v4.js.
 */

(function (root) {
  'use strict';

  const VERSION = 'v356.1';

  const RACES8 = ['human', 'werewolf', 'grenouille', 'kinnatma', 'quansalbar', 'usaghito', 'shin', 'wose'];
  const SHORT = { human: 'Hum', werewolf: 'Were', grenouille: 'Gren', kinnatma: 'Kin', quansalbar: 'Quan', usaghito: 'Usag', shin: 'Shin', wose: 'Wose' };

  // Stat-point splits per race (fraction of level-up points; last key takes the remainder).
  // SRC: scratch/sim_v4.js (v4 arena). Override via opts.splits.
  const DEFAULT_SPLITS = {
    human:     { str: 0.35, end: 0.20, for: 0.20, int: 0.10, agi: 0.10, luk: 0.05, cha: 0 },
    werewolf:  { str: 0.40, agi: 0.20, end: 0.20, for: 0.15, luk: 0.05, cha: 0 },
    grenouille:{ int: 0.40, luk: 0.25, agi: 0.15, for: 0.10, end: 0.05, str: 0.05 },
    kinnatma:  { luk: 0.28, str: 0.20, for: 0.20, end: 0.12, agi: 0.10, int: 0.10 },
    quansalbar:{ str: 0.40, end: 0.25, for: 0.15, agi: 0.10, luk: 0.10, cha: 0 },
    usaghito:  { luk: 0.30, str: 0.25, for: 0.15, end: 0.10, agi: 0.10, cha: 0.05, int: 0.05 },
    shin:      { int: 0.45, luk: 0.20, for: 0.15, end: 0.10, agi: 0.05, str: 0.05 },
    wose:      { for: 0.32, end: 0.32, str: 0.20, agi: 0.03, luk: 0.08, int: 0.05 }
  };

  // BiS kits per band. w/a/s/t = weapon/armor/shield/trinket item ids (null = unarmed).
  // staff = hotbar focus power mult. SRC: scratch/sim_v4.js. Override via opts.kits.
  const DEFAULT_KITS = {
    dawn: {
      human:    { w: 'dawnstone_sword', a: 'dawnstone_plate', s: 'dawnstone_aegis', t: 'strength_ring', staff: 4.5 },
      werewolf: { w: 'dawnstone_sword', a: 'dawnstone_plate', s: 'dawnstone_aegis', t: 'strength_ring', staff: 4.5 },
      grenouille:{ w: 'staff_dawnstone', a: 'dawnshroud_robe', s: 'dawnstone_aegis', t: 'obsidian_ring', staff: 4.5 },
      kinnatma: { w: 'dawnstone_sword', a: 'dawnstone_plate', s: 'dawnstone_aegis', t: 'strength_ring', staff: 4.5 },
      quansalbar:{ w: null, a: 'dawnstone_plate', s: 'dawnstone_aegis', t: 'strength_ring', staff: 4.5 },
      usaghito: { w: 'dawnstone_whip', a: 'dawnweave_garb', s: 'dawnstone_aegis', t: 'strength_ring', staff: 4.5 },
      shin:     { w: 'wand_dawnstone', a: 'dawnstone_plate', s: 'dawnstone_aegis', t: 'obsidian_ring', staff: 4.5 },
      wose:     { w: 'dawnstone_sword', a: 'dawnstone_plate', s: 'dawnstone_aegis', t: 'strength_ring', staff: 4.5 }
    },
    dragon: {
      human:    { w: 'dragonbone_sword', a: 'dragonbone_plate', s: 'dragonbone_shield', t: 'strength_ring', staff: 3 },
      werewolf: { w: 'dragonbone_sword', a: 'dragonbone_plate', s: 'dragonbone_shield', t: 'strength_ring', staff: 3 },
      grenouille:{ w: 'staff_dragonhorn', a: 'wyrmshroud_robe', s: 'dragonbone_shield', t: 'obsidian_ring', staff: 3 },
      kinnatma: { w: 'dragonbone_sword', a: 'dragonbone_plate', s: 'dragonbone_shield', t: 'strength_ring', staff: 3 },
      quansalbar:{ w: null, a: 'dragonbone_plate', s: 'dragonbone_shield', t: 'strength_ring', staff: 3 },
      usaghito: { w: 'dragonbone_whip', a: 'eclipse_garb', s: 'dragonbone_shield', t: 'strength_ring', staff: 3 },
      shin:     { w: 'wand_dragonhorn', a: 'dragonbone_plate', s: 'dragonbone_shield', t: 'obsidian_ring', staff: 3 },
      wose:     { w: 'dragonbone_sword', a: 'dragonbone_plate', s: 'dragonbone_shield', t: 'strength_ring', staff: 3 }
    },
    steel: {
      human:    { w: 'steel_sword', a: 'steel_plate', s: 'steel_shield', t: 'strength_ring', staff: 1.5 },
      werewolf: { w: 'steel_sword', a: 'steel_plate', s: 'steel_shield', t: 'strength_ring', staff: 1.5 },
      grenouille:{ w: 'staff_sapphire', a: 'archmage_robe', s: 'steel_shield', t: 'obsidian_ring', staff: 1.5 },
      kinnatma: { w: 'steel_sword', a: 'steel_plate', s: 'steel_shield', t: 'strength_ring', staff: 1.5 },
      quansalbar:{ w: null, a: 'steel_plate', s: 'steel_shield', t: 'strength_ring', staff: 1.5 },
      usaghito: { w: 'steel_whip', a: 'ranger_garb', s: 'steel_shield', t: 'strength_ring', staff: 1.5 },
      shin:     { w: 'wand_sapphire', a: 'steel_plate', s: 'steel_shield', t: 'obsidian_ring', staff: 1.5 },
      wose:     { w: 'steel_sword', a: 'steel_plate', s: 'steel_shield', t: 'strength_ring', staff: 1.5 }
    },
    rust: {
      human:    { w: 'rusted_sword', a: 'cloth_robe', s: 'wooden_buckler', t: 'strength_ring', staff: 1 },
      werewolf: { w: 'rusted_sword', a: 'cloth_robe', s: 'wooden_buckler', t: 'strength_ring', staff: 1 },
      grenouille:{ w: 'staff_quartz', a: 'cloth_robe', s: 'wooden_buckler', t: 'obsidian_ring', staff: 1 },
      kinnatma: { w: 'rusted_sword', a: 'cloth_robe', s: 'wooden_buckler', t: 'strength_ring', staff: 1 },
      quansalbar:{ w: null, a: 'cloth_robe', s: 'wooden_buckler', t: 'strength_ring', staff: 1 },
      usaghito: { w: 'rusted_whip', a: 'cloth_robe', s: 'wooden_buckler', t: 'strength_ring', staff: 1 },
      shin:     { w: 'wand_quartz', a: 'cloth_robe', s: 'wooden_buckler', t: 'obsidian_ring', staff: 1 },
      wose:     { w: 'rusted_sword', a: 'cloth_robe', s: 'wooden_buckler', t: 'strength_ring', staff: 1 }
    }
  };

  // Standard level->band ladder for the race tournament. SRC: sim_v4 run().
  const DEFAULT_LEVELS = [
    { lv: 1, band: 'rust' }, { lv: 30, band: 'steel' },
    { lv: 70, band: 'dragon' }, { lv: 100, band: 'dawn' }
  ];

  // Pinned tunables (game v356). Overridable via D.tunables or opts.tunables —
  // THAT is how you test a rebalance: pass the new numbers, rerun, compare.
  const TUNABLE_DEFAULTS = {
    critBaseCh: 0.05, critChPerPt: 0.02, critBaseMult: 1.8, critMultPerPt: 0.01,
    dodgePerPt: 0.005, dodgeCap: 0.95,
    SHIN_MAX: 15, SHIN_MS: 5000, SHIN_DEALT_STEP: 0.20, SHIN_TAKEN_STEP: 0.10,
    SHIN_DEALT_MAX: 3, SHIN_TAKEN_MIN: -0.5,
    WOLF_TIERS: [
      { hp: 0.85, mult: 1.2, stam: 0.05, leech: 0.05 },
      { hp: 0.65, mult: 1.5, stam: 0.15, leech: 0.15 },
      { hp: 0.40, mult: 2.0, stam: 0.30, leech: 0.30 },
      { hp: 0.20, mult: 2.75, stam: 0.50, leech: 0.50 },
      { hp: 0.08, mult: 3.5, stam: 0.80, leech: 0.80 },
      { hp: 0.03, mult: 5.0, stam: 1.00, leech: 1.00 }
    ],
    KINNA_INTERVAL_MS: 2000, KINNA_CHANCE: 0.75, KINNA_FRAC: 0.15,
    USAG_PERIOD_S: 12, USAG_FRAC: 0.325,
    QUAN_MEND_CHANCE: 0.5, QUAN_MEND_FRAC: 0.05,
    HUMAN_AFFLICTED_MULT: 1.2, GRENOUILLE_SLOWED_MULT: 1.5, GRENOUILLE_HASTE_MULT: 1.5,
    WOSE_TAKEN: 0.5, WOSE_PARRY_HEAL: 0.30,
    MELEE_STR_PER_PT: 0.01, MELEE_BASE: 1.25, FIRE_MATK_MULT: 2.0, LUK_MATK_PER_PT: 0.01,
    BURN_CH: 0.35, BURN_DMG: 2, BURN_TICK: 0.5, BURN_DUR: 6,
    MELEE_TREE: { dawn: 1.75, dragon: 1.75, steel: 1.24, rust: 1 },
    FIRE_TREE: { dawn: 1.99, dragon: 1.99, steel: 1.53, rust: 1 },
    EXEC: { dawn: 1.45, dragon: 1.45, steel: 1.15, rust: 1 },
    ECHO: { dawn: 0.45, dragon: 0.45, steel: 0.15, rust: 0 },
    PARRY: { dawn: 0.17, dragon: 0.17, steel: 0.08, rust: 0.04 },
    STUN_CH: { dawn: 0.6, dragon: 0.45, steel: 0.25, rust: 0.15 },
    STUN_DUR: { dawn: 2.2, dragon: 1.5, steel: 0.8, rust: 0.5 },
    STUN_ICD: 8,
    STAFF_MULT: { dawn: 4.5, dragon: 3, steel: 1.5, rust: 1 },
    TIMEOUT: 60, DRAW_EPS: 0.02
  };

  function resolveTunables(D, opts) {
    return Object.assign({}, TUNABLE_DEFAULTS, (D && D.tunables) || {}, (opts && opts.tunables) || {});
  }

  // Deterministic stream for reproducible tournaments. SRC: standard mulberry32.
  function mulberry32(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // dealDamage core, simplified: flat subtract then v350 percentage cut.
  // SRC: src/app/game.js (v350) + sim_v4 mit().
  function mit(raw, def) {
    const d = Math.max(1, Math.round(raw - def * 0.4));
    return Math.max(1, Math.round(d * (raw / (raw + def * 1.5))));
  }

  function wolfTierOf(frac, tiers) {
    for (let i = tiers.length - 1; i >= 0; i--) if (frac <= tiers[i].hp) return i + 1;
    return 0;
  }

  // ---- race fighter -------------------------------------------------------
  // D: {items: {id: {bonus, resPhys, resMagic, weaponCd}}, bonus: {race: stats}}
  // Ports sim_v4 build() exactly; constants now come from T.
  function buildRaceFighter(race, lv, band, D, T, opts) {
    opts = opts || {};
    const splits = opts.splits || DEFAULT_SPLITS;
    const kits = opts.kits || DEFAULT_KITS;
    const pts = 3 * Math.max(0, lv - 1);
    const st = { str: 5, end: 5, agi: 5, int: 5, cha: 5, luk: 5, for: 5 };
    const rb = (D.bonus && D.bonus[race]) || {};
    for (const k in st) st[k] += (rb[k] || 0);
    const sp = splits[race];
    const keys = Object.keys(sp);
    let acc = 0;
    keys.forEach(function (k, i) {
      const v = (i === keys.length - 1) ? pts - acc : Math.floor(pts * sp[k]);
      acc += v; st[k] += v;
    });
    const g = kits[band][race];
    const items = D.items || {};
    function B(id) { return (id && items[id] && items[id].bonus) || {}; }
    function R(id) { return (id && items[id]) || {}; }
    const bw = B(g.w), ba = B(g.a), bs = B(g.s);
    const maxed = (band === 'dawn' || band === 'dragon');
    const partial = (band === 'steel');
    const shell = maxed ? 25 : (partial ? 5 : 0);
    const aId = g.a || '';
    const isRobe = /robe|habit|vestment|mantle|shroud/i.test(aId);
    let atk = 8 + (st.str - 5) * 10 + (bw.atk || 0);
    let matk = 8 + (st.int - 5) * 10 + (bw.matk || 0) + (ba.matk || 0);
    let def = 3 + (st.end - 5) * 10 + (ba.def || 0) + (bs.def || 0) + (isRobe ? 0 : shell);
    let sdef = 3 + (st.for - 5) * 10 + (ba.sdef || 0) + (bs.sdef || 0) + (ba.def || 0) + (isRobe ? shell : 0);
    let maxHp = 40 + (st.for - 5) * 10 + (bw.maxHp || 0) + (ba.maxHp || 0) + (bs.maxHp || 0);
    const maxMp = 20 + (st.int - 5) * 10 + (bw.maxMp || 0) + (ba.maxMp || 0);
    if (race === 'wose') { def *= 1.5; sdef *= 1.5; }
    if (race === 'usaghito') { const c = st.cha || 0; atk += c; matk += c; def += c; sdef += c; }
    const over = Math.max(0, (st.luk | 0) - 5);
    let wcd = 0.38;
    if (g.w && R(g.w).weaponCd) wcd = R(g.w).weaponCd;
    if (race === 'quansalbar') wcd = 0.19;
    const resP = Math.min(0.08, (R(g.a).resPhys || 0));
    const resM = Math.min(0.08, (R(g.a).resMagic || 0));
    return {
      key: race, label: race, kind: 'race', race: race, lv: lv, band: band,
      stats: st, gear: g,
      maxHp: maxHp, maxMp: maxMp, atk: atk, matk: matk, def: def, sdef: sdef,
      lukOver: over, strOver: Math.max(0, st.str - 5), agiOver: Math.max(0, st.agi - 5),
      critCh: T.critBaseCh + over * T.critChPerPt,
      critMult: T.critBaseMult + over * T.critMultPerPt,
      dodge: Math.min(T.dodgeCap, over * T.dodgePerPt),
      meleeTree: (T.MELEE_TREE[band] != null ? T.MELEE_TREE[band] : 1),
      fireTree: (T.FIRE_TREE[band] != null ? T.FIRE_TREE[band] : 1),
      parry: (T.PARRY[band] != null ? T.PARRY[band] : 0.04),
      execMult: (T.EXEC[band] != null ? T.EXEC[band] : 1),
      echoCh: (T.ECHO[band] != null ? T.ECHO[band] : 0),
      staff: g.staff, ringPhys: (g.t === 'strength_ring' ? 1.5 : 1),
      ringFire: (g.t === 'obsidian_ring' ? 1.5 : 1),
      wcd: wcd, resP: resP, resM: resM, hasSpells: true,
      stunCh: (T.STUN_CH[band] != null ? T.STUN_CH[band] : 0.15),
      stunDur: (T.STUN_DUR[band] != null ? T.STUN_DUR[band] : 0.5)
    };
  }

  // ---- mob / boss fighters -------------------------------------------------
  // SRC formulas (entities.js): mobLevelFactor + mobScaledStat, copied verbatim:
  //   mobLevelFactor(lv): n = max(0, lv-1); return n * (1 + n/30)   [MOB_ACCEL_D = 30]
  //   mobScaledStat(base, rate, lf, cap): base|0; if (!(base>0)) return 0;
  //     mult = min(cap, 1 + rate*lf); return max(1, round(base*mult))
  // Growth RATES come from live data (dump_live_data.js calls Entities.mobGrowth
  // live and stores the result), so tuning changes need no edit here. Tier bulk /
  // trim / bulwark rows also come from live CFG via the dump script.
  function levelFactor(lv) { const n = Math.max(0, (lv | 0) - 1); return n * (1 + n / 30); }
  function growStat(base, rate, lf, cap) {
    base = base | 0;
    if (!(base > 0)) return 0;
    const mult = Math.min(cap, 1 + rate * lf);
    return Math.max(1, Math.round(base * mult));
  }

  // D.mobs[kind] = {template:{hp,mp,atk,matk?,def,sdef?,spd,xp,abilities,body},
  //   growth:{hp,mp,atk,matk,def,sdef,spdRate,spdCap,hpCap,mpCap,atkCap,matkCap,defCap,sdefCap},
  //   isBoss, tier, trim, frail}
  // D.bulk = {HP:{tier:mult}, ATK:{}, MATK:{}, DEF:{}}
  function buildMobFighter(kind, lv, D, T, opts) {
    opts = opts || {};
    const entry = D.mobs && D.mobs[kind];
    if (!entry) throw new Error('ArenaSim: no dumped data for mob/boss "' + kind + '" (see dump_live_data.js ARENA_EXTRA_KINDS)');
    const t = entry.template, g = entry.growth;
    const lf = levelFactor(lv);
    let maxHp = growStat(t.hp, g.hp, lf, g.hpCap);
    let atk = growStat(t.atk, g.atk, lf, g.atkCap);
    let matk = growStat(t.matk, g.matk, lf, g.matkCap != null ? g.matkCap : g.atkCap);
    let def = growStat(t.def, g.def, lf, g.defCap != null ? g.defCap : g.atkCap);
    let sdef = growStat(t.sdef, g.sdef, lf, g.sdefCap != null ? g.sdefCap : g.atkCap);
    if (entry.isBoss && D.bulk) {
      const tier = entry.tier || 1;
      if (D.bulk.HP && D.bulk.HP[tier] != null) maxHp = Math.max(1, Math.round(maxHp * D.bulk.HP[tier]));
      if (D.bulk.ATK && D.bulk.ATK[tier] != null) atk = Math.max(1, Math.round(atk * D.bulk.ATK[tier]));
      if (D.bulk.MATK && D.bulk.MATK[tier] != null) matk = Math.max(1, Math.round(matk * D.bulk.MATK[tier]));
      if (D.bulk.DEF && D.bulk.DEF[tier] != null) def = Math.max(1, Math.round(def * D.bulk.DEF[tier]));
      // every dumped template carries its own sdef now — no derivation.
      if (entry.trim && entry.trim !== 1) maxHp = Math.max(1, Math.round(maxHp * entry.trim));
    }
    const n = Math.max(0, (lv | 0) - 1);
    const spd = Math.round((((t.spd || 3) + Math.min(g.spdCap, g.spdRate * n * (1 + n / 60))) * 10)) / 10;
    // Melee interval approximated from SPD (mobs have no weaponCd): a spd-3.2 body
    // swings about as fast as a 0.38s weapon. Clamped; override via opts.mobWcd.
    const wcd = opts.mobWcd != null ? opts.mobWcd :
      Math.max(0.25, Math.min(1.0, 0.38 * (3.2 / Math.max(0.5, spd))));
    const abs = t.abilities || [];
    const hasSpells = opts.spells != null ? opts.spells :
      abs.some(function (a) { return /fireball|lightning|frostbite|tideburst|venom|immolate|glacier|thunder|dazzle|smite|meteor|energy_beam|whiteout|void_hole|blood_hole|tamisra|toxic|icicle|tornado|wind_cutter|storm_of|tidal|whirlpool|primordial|line_of|raging|burning|barbed|crystal|shadowstep|life_drain/.test(a); });
    return {
      key: kind, label: (t.name || kind), kind: entry.isBoss ? 'boss' : 'mob', race: null,
      lv: lv, band: null, stats: null, gear: null,
      maxHp: maxHp, maxMp: 0, atk: atk, matk: matk, def: def, sdef: sdef, spd: spd,
      lukOver: 0, strOver: 0, agiOver: 0,
      critCh: opts.critCh != null ? opts.critCh : 0, critMult: 1.8,
      dodge: opts.dodge != null ? opts.dodge : 0,
      meleeTree: 1, fireTree: 1, parry: opts.parry != null ? opts.parry : 0,
      execMult: 1, echoCh: 0, staff: 1, ringPhys: 1, ringFire: 1,
      wcd: wcd, resP: 0, resM: 0, hasSpells: hasSpells,
      stunCh: 0, stunDur: 0
    };
  }

  // Ad-hoc stat block for one-off "what if" tests. Missing combat params default
  // to neutral (no trees/rings/crit/dodge/stun); set them explicitly as needed.
  function buildCustomFighter(spec) {
    const f = {
      key: spec.key || 'custom', label: spec.label || spec.key || 'custom',
      kind: 'custom', race: spec.race || null, lv: spec.lv || 1, band: spec.band || null,
      stats: spec.stats || null, gear: null,
      maxHp: spec.maxHp || 100, maxMp: spec.maxMp || 0,
      atk: spec.atk || 10, matk: spec.matk != null ? spec.matk : 10,
      def: spec.def || 0, sdef: spec.sdef != null ? spec.sdef : 0,
      lukOver: spec.lukOver || 0, strOver: spec.strOver || 0, agiOver: spec.agiOver || 0,
      critCh: spec.critCh || 0, critMult: spec.critMult || 1.8, dodge: spec.dodge || 0,
      meleeTree: spec.meleeTree || 1, fireTree: spec.fireTree || 1,
      parry: spec.parry || 0, execMult: spec.execMult || 1, echoCh: spec.echoCh || 0,
      staff: spec.staff || 1, ringPhys: spec.ringPhys || 1, ringFire: spec.ringFire || 1,
      wcd: spec.wcd || 0.38, resP: spec.resP || 0, resM: spec.resM || 0,
      hasSpells: spec.hasSpells !== false, stunCh: spec.stunCh || 0, stunDur: spec.stunDur || 0
    };
    return f;
  }

  // ---- duel -----------------------------------------------------------------
  // Event-driven face-tank duel. Ports sim_v4 duel(); constants via T, randomness
  // via rng (function returning [0,1)). order: 0/1 alternates first-strike胜.
  // opts: {rng, timeout, drawEps, exec (bool), humanUptime, slowedUptime}
  function duel(A0, B0, order, T, opts) {
    opts = opts || {};
    const rand = opts.rng || Math.random;
    const timeout = opts.timeout != null ? opts.timeout : T.TIMEOUT;
    const drawEps = opts.drawEps != null ? opts.drawEps : T.DRAW_EPS;
    const execOn = !!opts.exec;
    const humanUp = opts.humanUptime != null ? opts.humanUptime : 1;
    const slowUp = opts.slowedUptime != null ? opts.slowedUptime : 1;
    const humanEff = 1 + (T.HUMAN_AFFLICTED_MULT - 1) * humanUp;
    const grenEff = 1 + (T.GRENOUILLE_SLOWED_MULT - 1) * slowUp;
    const grenHaste = 1 + (T.GRENOUILLE_HASTE_MULT - 1) * slowUp;
    const shinExp = T.SHIN_MS / 1000;

    const A = { hp: A0.maxHp, burnUntil: -1, burnNext: 0, stacks: [] };
    const B = { hp: B0.maxHp, burnUntil: -1, burnNext: 0, stacks: [] };
    let t = 0;
    let cdMA = 0, cdMB = 0, cdSA = 0.5, cdSB = 0.5;
    let kinT = T.KINNA_INTERVAL_MS / 1000, usT = T.USAG_PERIOD_S;
    let nMA = 0, nMB = 0, icdA = 0, icdB = 0, stunA = 0, stunB = 0;

    function agiM(F) { return 1 / (1 + F.agiOver * 0.005); }
    function wolfM(F, hp) {
      if (F.race !== 'werewolf') return 1;
      const tr = wolfTierOf(hp / F.maxHp, T.WOLF_TIERS);
      return tr > 0 ? T.WOLF_TIERS[tr - 1].mult : 1;
    }
    function wolfL(F, hp) {
      if (F.race !== 'werewolf') return 0;
      const tr = wolfTierOf(hp / F.maxHp, T.WOLF_TIERS);
      return tr > 0 ? T.WOLF_TIERS[tr - 1].leech : 0;
    }
    function meleeInt(F, hp) {
      let m = F.wcd * agiM(F) / wolfM(F, hp);
      if (F.race === 'grenouille') m /= grenHaste;
      return m;
    }
    function prune(arr, now) {
      let w = 0;
      for (let i = 0; i < arr.length; i++) if (arr[i] > now) arr[w++] = arr[i];
      arr.length = w;
      return arr;
    }
    function strike(att, attHp, dh, dd, now, isA) {
      if (rand() < dd.dodge) return { dmg: 0, miss: true };
      if (rand() < dd.parry) {
        if (dd.race === 'wose') dh.hp = Math.min(dd.maxHp, dh.hp + dd.maxHp * T.WOSE_PARRY_HEAL);
        return { dmg: 0, parry: true };
      }
      let raw = att.atk * T.MELEE_BASE * (1 + att.strOver * T.MELEE_STR_PER_PT) * att.ringPhys * att.meleeTree;
      if (att.race === 'grenouille') raw *= grenEff;
      if (att.race === 'human') raw *= humanEff;
      if (att.race === 'shin') {
        const arr = isA ? A.stacks : B.stacks;
        prune(arr, now);
        raw *= Math.min(T.SHIN_DEALT_MAX, 1 + T.SHIN_DEALT_STEP * arr.length);
      }
      if (att.race === 'werewolf') raw *= wolfM(att, attHp);
      if (execOn && (dh.hp / dd.maxHp) < 0.30) raw *= att.execMult;
      raw *= (0.9 + rand() * 0.2);
      let d = mit(raw, dd.def);
      d = Math.max(1, Math.round(d * (1 - dd.resP)));
      if (rand() < att.critCh) d = Math.max(1, Math.round(d * att.critMult));
      if (dd.race === 'wose') d = Math.max(1, Math.round(d * T.WOSE_TAKEN));
      return { dmg: d };
    }
    function fireball(att, attHp, dh, dd, now, isA) {
      if (rand() < dd.dodge) return { dmg: 0, miss: true };
      if (rand() < dd.parry) {
        if (dd.race === 'wose') dh.hp = Math.min(dd.maxHp, dh.hp + dd.maxHp * T.WOSE_PARRY_HEAL);
        return { dmg: 0, parry: true };
      }
      const defArr = isA ? B.stacks : A.stacks;
      prune(defArr, now);
      const n = (dd.race === 'shin') ? defArr.length : 0;
      const takenM = (dd.race === 'shin') ? Math.max(T.SHIN_TAKEN_MIN, 1 - T.SHIN_TAKEN_STEP * n) : 1;
      let raw = att.matk * T.FIRE_MATK_MULT * (1 + att.lukOver * T.LUK_MATK_PER_PT) * att.fireTree * att.staff * att.ringFire;
      if (att.race === 'grenouille') raw *= grenEff;
      if (att.race === 'human') raw *= humanEff;
      if (att.race === 'shin') {
        const arr = isA ? A.stacks : B.stacks;
        prune(arr, now);
        raw *= Math.min(T.SHIN_DEALT_MAX, 1 + T.SHIN_DEALT_STEP * arr.length);
      }
      if (att.race === 'werewolf') raw *= wolfM(att, attHp);
      raw *= (0.9 + rand() * 0.2);
      let d = mit(raw, dd.sdef);
      d = Math.max(1, Math.round(d * (1 - dd.resM)));
      if (rand() < att.critCh) d = Math.max(1, Math.round(d * att.critMult));
      if (dd.race === 'wose') d = Math.max(1, Math.round(d * T.WOSE_TAKEN));
      if (takenM < 0) {
        dh.hp = Math.min(dd.maxHp, dh.hp + Math.max(1, Math.round(d * (-takenM))));
        defArr.push(now + shinExp);
        while (defArr.length > T.SHIN_MAX) defArr.shift();
        return { dmg: 0, mend: true };
      }
      d = Math.max(1, Math.round(d * takenM));
      if (dd.race === 'shin') { defArr.push(now + shinExp); while (defArr.length > T.SHIN_MAX) defArr.shift(); }
      return { dmg: d, burn: rand() < T.BURN_CH };
    }

    let guard = 0;
    while (t < timeout && A.hp > 0 && B.hp > 0 && guard++ < 30000) {
      let nt = Math.min(cdMA, cdMB, cdSA, cdSB, kinT, usT);
      if (A.burnUntil > t && A.burnNext < nt) nt = Math.min(nt, A.burnNext);
      if (B.burnUntil > t && B.burnNext < nt) nt = Math.min(nt, B.burnNext);
      if (!(nt > t)) nt = t + 0.05;
      t = nt;
      if (t >= timeout) break;
      if (A.burnUntil > t && t >= A.burnNext - 1e-9) { A.hp -= T.BURN_DMG; A.burnNext += T.BURN_TICK; if (A.hp <= 0) { A.hp = 0; break; } }
      if (B.burnUntil > t && t >= B.burnNext - 1e-9) { B.hp -= T.BURN_DMG; B.burnNext += T.BURN_TICK; if (B.hp <= 0) { B.hp = 0; break; } }
      if (Math.abs(t - kinT) < 1e-9) {
        if (A0.race === 'kinnatma' && A.hp > 0 && A.hp < A0.maxHp && rand() < T.KINNA_CHANCE) A.hp = Math.min(A0.maxHp, A.hp + A0.maxHp * T.KINNA_FRAC);
        if (B0.race === 'kinnatma' && B.hp > 0 && B.hp < B0.maxHp && rand() < T.KINNA_CHANCE) B.hp = Math.min(B0.maxHp, B.hp + B0.maxHp * T.KINNA_FRAC);
        kinT += T.KINNA_INTERVAL_MS / 1000;
      }
      if (Math.abs(t - usT) < 1e-9) {
        if (A0.race === 'usaghito' && A.hp > 0 && A.hp < A0.maxHp) A.hp = Math.min(A0.maxHp, A.hp + A0.maxHp * T.USAG_FRAC);
        if (B0.race === 'usaghito' && B.hp > 0 && B.hp < B0.maxHp) B.hp = Math.min(B0.maxHp, B.hp + B0.maxHp * T.USAG_FRAC);
        usT += T.USAG_PERIOD_S;
      }
      const acts = [];
      if (t >= cdMA - 1e-9) acts.push('MA');
      if (t >= cdMB - 1e-9) acts.push('MB');
      if (A0.hasSpells && t >= cdSA - 1e-9) acts.push('SA');
      if (B0.hasSpells && t >= cdSB - 1e-9) acts.push('SB');
      if (order === 1) acts.reverse();
      for (const a of acts) {
        if (A.hp <= 0 || B.hp <= 0) break;
        if (a === 'MA' && t >= cdMA - 1e-9) {
          cdMA = t + meleeInt(A0, A.hp);
          if (t < stunA) continue;
          nMA++;
          const r = strike(A0, A.hp, B, B0, t, true);
          if (r.parry) {
            if (B0.race === 'wose' && A.hp > 0) { A.hp -= 1; if (A.hp <= 0) { A.hp = 0; break; } }
            continue;
          }
          if (r.miss) continue;
          let total = r.dmg;
          if (A0.echoCh > 0 && rand() < A0.echoCh) total += Math.round(r.dmg * 0.6);
          if (A0.band !== 'rust' && A0.band !== null && (nMA % 4 === 0)) total += Math.round(r.dmg * 0.8);
          B.hp -= total;
          const l = wolfL(A0, A.hp);
          if (A0.race === 'werewolf' && l > 0 && total > 0) A.hp = Math.min(A0.maxHp, A.hp + total * l);
          if (A0.race === 'quansalbar' && total > 0 && rand() < T.QUAN_MEND_CHANCE) A.hp = Math.min(A0.maxHp, A.hp + A0.maxHp * T.QUAN_MEND_FRAC);
          if (A0.race === 'usaghito' && A0.stunCh > 0 && t >= icdA && rand() < A0.stunCh) { stunB = t + A0.stunDur; icdA = t + T.STUN_ICD; }
          if (B.hp <= 0) { B.hp = 0; break; }
        } else if (a === 'MB' && t >= cdMB - 1e-9) {
          cdMB = t + meleeInt(B0, B.hp);
          if (t < stunB) continue;
          nMB++;
          const r = strike(B0, B.hp, A, A0, t, false);
          if (r.parry) {
            if (A0.race === 'wose' && B.hp > 0) { B.hp -= 1; if (B.hp <= 0) { B.hp = 0; break; } }
            continue;
          }
          if (r.miss) continue;
          let total = r.dmg;
          if (B0.echoCh > 0 && rand() < B0.echoCh) total += Math.round(r.dmg * 0.6);
          if (B0.band !== 'rust' && B0.band !== null && (nMB % 4 === 0)) total += Math.round(r.dmg * 0.8);
          A.hp -= total;
          const l = wolfL(B0, B.hp);
          if (B0.race === 'werewolf' && l > 0 && total > 0) B.hp = Math.min(B0.maxHp, B.hp + total * l);
          if (B0.race === 'quansalbar' && total > 0 && rand() < T.QUAN_MEND_CHANCE) B.hp = Math.min(B0.maxHp, B.hp + B0.maxHp * T.QUAN_MEND_FRAC);
          if (B0.race === 'usaghito' && B0.stunCh > 0 && t >= icdB && rand() < B0.stunCh) { stunA = t + B0.stunDur; icdB = t + T.STUN_ICD; }
          if (A.hp <= 0) { A.hp = 0; break; }
        } else if (a === 'SA' && t >= cdSA - 1e-9) {
          cdSA = t + 2.0 * (1 / (1 + A0.agiOver * 0.005));
          if (t < stunA) continue;
          const r = fireball(A0, A.hp, B, B0, t, true);
          if (r.parry || r.miss || r.mend) continue;
          B.hp -= r.dmg;
          if (r.burn) { B.burnUntil = t + T.BURN_DUR; B.burnNext = t + T.BURN_TICK; }
          if (B.hp <= 0) { B.hp = 0; break; }
        } else if (a === 'SB' && t >= cdSB - 1e-9) {
          cdSB = t + 2.0 * (1 / (1 + B0.agiOver * 0.005));
          if (t < stunB) continue;
          const r = fireball(B0, B.hp, A, A0, t, false);
          if (r.parry || r.miss || r.mend) continue;
          A.hp -= r.dmg;
          if (r.burn) { A.burnUntil = t + T.BURN_DUR; A.burnNext = t + T.BURN_TICK; }
          if (A.hp <= 0) { A.hp = 0; break; }
        }
      }
    }
    if (A.hp > 0 && B.hp > 0) {
      const fa = A.hp / A0.maxHp, fb = B.hp / B0.maxHp;
      if (Math.abs(fa - fb) < drawEps) return 'draw';
      return fa > fb ? 'A' : 'B';
    }
    if (A.hp <= 0 && B.hp <= 0) return 'draw';
    return A.hp > 0 ? 'A' : 'B';
  }

  // ---- tournaments ----------------------------------------------------------
  function fighterSummary(f) {
    return {
      hp: Math.round(f.maxHp), atk: Math.round(f.atk), matk: Math.round(f.matk),
      def: Math.round(f.def), sdef: Math.round(f.sdef),
      crit: (f.critCh * 100).toFixed(1), cm: f.critMult.toFixed(2)
    };
  }

  // Round-robin over already-built fighters. Returns {fighters, table, N}.
  // table[a][b] = {w, d} (wins for a vs b, draws). opts: {seed, timeout, drawEps,
  // exec, humanUptime, slowedUptime} — seed makes the whole table deterministic.
  function openTournament(fighters, N, T, opts) {
    opts = opts || {};
    const rng = opts.seed != null ? mulberry32(opts.seed) : null;
    const table = {};
    for (const f of fighters) { table[f.key] = {}; for (const g of fighters) table[f.key][g.key] = { w: 0, d: 0 }; }
    for (let i = 0; i < fighters.length; i++) {
      for (let j = i + 1; j < fighters.length; j++) {
        const a = fighters[i], b = fighters[j];
        for (let k = 0; k < N; k++) {
          const r = duel(a, b, k % 2, T, Object.assign({}, opts, { rng: rng || Math.random }));
          if (r === 'A') table[a.key][b.key].w++;
          else if (r === 'B') table[b.key][a.key].w++;
          else { table[a.key][b.key].d++; table[b.key][a.key].d++; }
        }
      }
    }
    const sums = {};
    for (const f of fighters) sums[f.key] = fighterSummary(f);
    return { fighters: sums, order: fighters.map(function (f) { return f.key; }), table: table, N: N };
  }

  // Standard 8-race ladder. levels: [{lv, band}]. opts.extra: array of
  // make-functions (lv, band, D, T) => fighter|null appended to every level
  // (use mobEntry(kind) to pin a mob/boss against each level's races).
  // opts.roster: subset of RACES8 to speed up smoke tests.
  function raceTournament(levels, N, D, opts) {
    opts = opts || {};
    const T = resolveTunables(D, opts);
    const roster = opts.roster || RACES8;
    const out = { meta: { version: VERSION, N: N, seed: opts.seed != null ? opts.seed : null }, levels: {} };
    for (const L of levels) {
      const fighters = [];
      for (const r of roster) fighters.push(buildRaceFighter(r, L.lv, L.band, D, T, opts));
      for (const mk of (opts.extra || [])) {
        const f = mk(L.lv, L.band, D, T, opts);
        if (f) fighters.push(f);
      }
      out.levels['lv' + L.lv] = openTournament(fighters, N, T, opts);
    }
    return out;
  }

  // make-function for opts.extra: pins mob/boss `kind` at the tournament level.
  function mobEntry(kind, entryOpts) {
    return function (lv, band, D, T, opts) {
      return buildMobFighter(kind, lv, D, T, Object.assign({}, entryOpts, opts && opts.mobOpts));
    };
  }

  function shortName(key) { return SHORT[key] || key.slice(0, 4); }

  function renderTable(res) {
    const order = res.order;
    const N = res.N;
    let s = '| |' + order.map(shortName).join('|') + '|\n';
    s += '|---'.repeat(order.length + 1) + '|\n';
    for (const a of order) {
      s += '|' + shortName(a) + '|';
      for (const b of order) {
        if (a === b) { s += '—|'; continue; }
        s += ((res.table[a][b].w / N) * 100).toFixed(1) + '|';
      }
      s += '\n';
    }
    const totals = order.map(function (k) {
      let w = 0;
      for (const b of order) if (b !== k) w += res.table[k][b].w;
      return { k: k, w: w };
    }).sort(function (x, y) { return y.w - x.w; });
    s += '\nRanking: ' + totals.map(function (e) { return shortName(e.k) + '(' + e.w + ')'; }).join(' ') + '\n';
    s += '\nStats: ' + order.map(function (k) {
      const f = res.fighters[k];
      return shortName(k) + ' HP' + f.hp + ' ATK' + f.atk + ' MATK' + f.matk + ' DEF' + f.def + ' SDEF' + f.sdef + ' crit' + f.crit + '%x' + f.cm;
    }).join('; ') + '\n';
    return s;
  }

  function renderMarkdown(all, title) {
    let s = '# ' + (title || ('Arena rerun (ArenaSim ' + VERSION + ')')) + '\n';
    for (const lvKey of Object.keys(all.levels)) {
      const res = all.levels[lvKey];
      s += '\n## ' + lvKey.toUpperCase() + ' (N=' + res.N + ' each)\n' + renderTable(res) + '\n';
    }
    return s;
  }

  root.ArenaSim = {
    VERSION: VERSION,
    RACES8: RACES8, DEFAULT_SPLITS: DEFAULT_SPLITS, DEFAULT_KITS: DEFAULT_KITS,
    DEFAULT_LEVELS: DEFAULT_LEVELS, TUNABLE_DEFAULTS: TUNABLE_DEFAULTS,
    resolveTunables: resolveTunables, mulberry32: mulberry32, mit: mit,
    levelFactor: levelFactor, growStat: growStat,
    buildRaceFighter: buildRaceFighter, buildMobFighter: buildMobFighter,
    buildCustomFighter: buildCustomFighter, mobEntry: mobEntry,
    duel: duel, openTournament: openTournament, raceTournament: raceTournament,
    renderTable: renderTable, renderMarkdown: renderMarkdown
  };

})(typeof globalThis !== 'undefined' ? globalThis : this);
