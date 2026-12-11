/* Races: active racial abilities. window.Races
    Human      Collective Immunity — every 5s, 33% to cleanse ALL statuses from you + nearby allies and pass the bundle to EVERY nearby foe; +20% damage per status on the victim (+20% more execution vs foes below half HP)
     Werewolf   Blood Fury — tiered by HP: ≤85% +25% move/ATK + 2.5%/s bonus stamina + 3.5% physical lifesteal, ≤65% +50% + 5%/s + 5% leech, ≤40% +100% + 10%/s + 7% leech, ≤20% +200% + 15%/s + 9% leech, ≤5% +300% + 35%/s + 14% leech (stamina bonus + lifesteal stack on top of normal regen/lifesteal); blinded werewolves never suffer the blind accuracy miss; every PHYSICAL hit deals +5% of the foe's missing HP as bonus damage (full HP: nothing; half HP: +2.5% of max; 10% HP left: +4.5% of max; spells and status never trigger it)
    Grenouille Bog Hunter — +25% dmg vs slowed or frozen foes (+50% if both, and every hit on slowed/frozen foes shreds 5% DEF/SDEF for 3s, stacks to 8, never below 60%), +10% crit vs slowed/frozen (flat, never doubled); hits on slowed/frozen foes grant +25% speed for 3s; hits on slowed foes deal +2% of remaining HP and on frozen foes +5% of remaining HP bonus damage (stacks to 7%); Bog Swimmer — slow inverts to +25% speed while active
   Kinnatma   Spirit Mend — every 1s, restore 12% HP + stamina + mana; burn
              cannot harm the bearer (no tick damage, no DEF loss — the status
              still shows) and every second spent burned stirs +1 stack; a
              parried, dodged, reflected or immunity-ignored move, a negated spell,
              or a landed hit on a burned foe stirs the spirit
              (+10% move/attack speed and ATK/MATK for 10s, stacks 10x, each stack
              mends 10% max HP);
              shallow + deep arts recharge 2x as fast; physical attacks gain +15% crit rate above the 33% cap (up to 48%)
  Quansalbar Shellblitz — unarmed attacks strike 2x as fast, ignoring the speed floor; every landed bare-fist hit (Iron Palm counts) 50% to restore 5% max HP + stamina (no mana); no single physical hit takes more than half max HP; physical hits over 25% max raise 3s of physical immunity (crits punch through, still capped)
               (Shellblitz, continued) every landed physical blow taken hardens the shell: +1 stack per chip, more for heavier blows (5%+ chip +2, 15%+ +3, 35%+ +4 of max HP), +83% DEF for 5s per stack, 6 stacks max (6x DEF), each stack its own 5s timer (a flurry holds it, a pause drops it); hostile spells don't harden shell
   Usaghito   Lucky Chorus — nearby party/tames/allied players gain 10% of your Luck-over on top of their own Luck (best singer only, never overwrites); +1 ATK/DEF/SDEF/MATK per point of your Charm for allies (max, tracked separately); yourself gains +5 per point of own Charm instead; whenever YOU cast a healing spell, you + every nearby ally each mend 20% of own max HP on top
     Shin       Arcane of the Hated — when struck by hostile magic: +2 stacks per spell hit (+0.2x spell damage dealt, max 3x, and -0.15x spell damage taken per stack, 5s each) plus +1 stack per second while carrying any status condition, stacks to 10 (spells stop hurting at 7, mend at -0.5x by 10), each stack its own timer (no refresh); physical blows grant no stacks; blinded shin ignore the blind accuracy miss
   Wose       Old Bark — only parries and critical hits taken harden the bark in stacks (max 3, 5s each): DEF/SDEF 1.5x at one stack, 2.25x at two, 3x at three, + all damage taken -30% while hardened; each successful parry also mends +30% max HP at once, and 20% of the parried blow splinters back at the attacker (no skills needed; skilled rebounds hit +20% harder); standing still roots deep: +20% max HP every 3s + all damage taken -20% while still (struck + still = -50%); every stun a wose bearer inflicts lasts 2x as long
   Player-only except Usaghito aura (allies benefit). Triggers + human/kinnatma
   Player-only except Usaghito aura (allies benefit). Triggers + human/kinnatma
   clocks also run for party members, NPCs and slaves (own race, own clocks).
   Civilized demon + angel HERITAGE below: per-role bodies + one signature
   passive each, for NPCs/party/slaves of those roles.
   Tunables live here so balance edits are one file. */
window.Races = (() => {
  const HUMAN_INTERVAL = 5000, HUMAN_CHANCE = 0.33, HUMAN_RANGE = 8;
  const HUMAN_GUARD_MS = 2000, HUMAN_GUARD_TAKEN = 0.8;
  // Collective Immunity hits back too: +20% damage PER STATUS on the victim
  // (any status incl. slow and bleed) — on top of the cleanse, all damage,
  // direct hits only — plus a +20% execution kicker vs foes below half HP.
  // Four statuses = +80%; five statuses below half = +120%.
  const HUMAN_AFFLICTED_MULT = 1.2, HUMAN_EXECUTE_MULT = 1.2, HUMAN_EXECUTE_HP = 0.50;
  function humanStatusCount(tgt) {
    try {
      let n = 0;
      if (window.Status && window.Status.list) n += (window.Status.list(tgt) || []).length;
      try { if (window.Time.liveMs(tgt.slowUntil, 60000) && !(window.Status && window.Status.has && window.Status.has(tgt, "slow"))) n++; } catch (e) {}
      return n;
    } catch (e) { return 0; }
  }
  const KINNA_INTERVAL = 1000, KINNA_CHANCE = 1.0, KINNA_FRAC = 0.12;
  // Spirit Mend defiance: a parried/dodged/reflected/immunity-ignored move, a negated
  // spell, a landed hit on a burned foe, or every second spent burned stirs the
  // spirit — +10% move speed, attack speed, ATK and MATK for 10s, stacking 10x
  // (additive, each stack its own 10s timer, each stack gained also mends 10%
  // max HP). Burn itself cannot harm the bearer (no tick damage, no DEF loss —
  // the status still shows). Swiftness:
  // shallow + deep arts (kind shallow/technique) recharge 2x (see
  // Entities.effectiveCooldown).
  const KINNA_SURGE_MAX = 10, KINNA_SURGE_MS = 10000, KINNA_SURGE_STEP = 0.10;
  const KINNA_SURGE_HEAL_FRAC = 0.10;
  const KINNA_PARRY_FLOOR = 0.25;
  // Kinnatma keen eye: +15% crit rate with physical attacks, applied above the 33% cap (up to 48%).
  const KINNA_SHALLOW_CRIT = 0.15;
  const GRENOUILLE_SLOWED_MULT = 1.25, GRENOUILLE_FROZEN_MULT = 1.25, GRENOUILLE_BOTH_MULT = 1.50;
  const GRENOUILLE_HASTE_MULT = 1.25, GRENOUILLE_HASTE_MS = 3000;
  // Bog Hunter keen eye: +10% crit vs slowed OR frozen prey — one flat
  // bonus, never doubled when both (slowed+frozen still +10%).
  const GRENOUILLE_CRIT_BONUS = 0.10;
  // Bog Swimmer: a slowed grenouille swims faster instead — slow inverts to
  // a speed increase for as long as the slow status is active.
  const GRENOUILLE_SLOW_MULT = 1.25;
  // Bog Hunter softening bite: hits on slowed foes deal +2% of remaining HP,
  // frozen +5% (stacks to 7%) — the opposite of the werewolf execute: frogs
  // hit high-HP targets hardest to soften them up. Any direct damage counts
  // (steel or spell, status ticks excluded).
  const GRENOUILLE_SLOWED_REMAINHP = 0.02, GRENOUILLE_FROZEN_REMAINHP = 0.05;
  // Bog Hunter armor shred (first point): every direct hit on an already
  // slowed/frozen foe peels 5% DEF/SDEF for 3s, stacking additively to 8
  // stacks (60% floor — further hits only refresh). Each stack carries its
  // own 3s timer (no refresh of old stacks), same shape as quan shells.
  const GRENOUILLE_SHRED_STEP = 0.05, GRENOUILLE_SHRED_MS = 3000;
  const GRENOUILLE_SHRED_MIN = 0.60, GRENOUILLE_SHRED_MAX = 8;
  const AURA_RANGE = 10;
  // Shin Arcane of the Hated: each landed HOSTILE SPELL stacks +2 (cap 10),
  // each stack living its own 5s. Physical blows grant NO stacks — only
  // spells kindle hatred. A hated bearer that carries ANY status
  // condition (poison/burn/freeze/paralyze/blind/bleed/sunder/stun/slow) also adds +1:
  // +1 stack per second while afflicted (shinTick, same clock as kinna/human). Stacks
  // are NOT refreshed — holding 10 takes a continuous flurry of hostile magic (or a
  // flurry plus a lingering affliction).
  // stack n (1..10): spell dealt x(1+0.2n, max 3x), spell taken x(1-0.15n) — 0 at ~7 (immune
  // but for a scratch), down to -0.5x at 10, where hostile spells mend instead of wound.
  const SHIN_MAX = 10, SHIN_MS = 5000, SHIN_DEALT_STEP = 0.20, SHIN_TAKEN_STEP = 0.15;
  const SHIN_STATUS_INTERVAL = 1000;
  const SHIN_DEALT_MAX = 3, SHIN_TAKEN_MIN = -0.5;
  // Wose Old Bark: only parries and critical hits taken harden bark in stacks —
  // +1 stack per parry or crit taken (5s each, max 3, oldest dropped): DEF/SDEF
  // 1.5x at one stack, 2.25x at two, 3x at three; stillness drinks 20% max HP per 3s.
  // Bark also blunts what gets through: -30% all damage taken while guard is up,
  // -20% while holding still, -50% when both (plus a 30% max-HP mend on the parry).
  // Bark also splinters: every parry throws 20% of the blow back (no Parrying/
  // Shieldwork needed, any guard kind), and skilled rebounds/mirrors hit +20% harder.
  const WOSE_GUARD_MULT = 1.5, WOSE_GUARD_STEP = 0.75, WOSE_GUARD_MAX = 3, WOSE_GUARD_MS = 5000;
  // Old Bark, deep roots: a wose's stuns hold twice as long — slow sap,
  // heavy limbs, the foe stays down.
  const WOSE_STUN_MULT = 2;
  const WOSE_STILL_MS = 3000, WOSE_STILL_FRAC = 0.20, WOSE_STILL_EPS = 0.25;
  const WOSE_GUARD_TAKEN = 0.7, WOSE_STILL_TAKEN = 0.8, WOSE_BOTH_TAKEN = 0.5;
  const WOSE_PARRY_HEAL = 0.30;
  const WOSE_REFLECT_FRAC = 0.20;

  function raceOf(ent) {
    try {
      if (ent && ent.appearance && typeof ent.appearance.race === "string") return ent.appearance.race;
      if (ent && typeof ent.race === "string") return ent.race;
    } catch (e) {}
    return "human";
  }
  function isRace(ent, r) { return raceOf(ent) === r; }
  function playerRace() {
    try {
      const G = window.Game && window.Game.G;
      if (G && G.player) return raceOf(G.player);
    } catch (e) {}
    return "human";
  }
  function heroPlayer(ent) {
    try {
      const G = window.Game && window.Game.G;
      return !!(G && G.player && ent === G.player);
    } catch (e) { return ent && ent.kind === "player"; }
  }
  // ---------- werewolf ----------
  // Blood Fury runs in five tiers on current HP: at/below 85% (+25%
  // move/ATK, +2.5% of max/s bonus stamina, 3.5% physical lifesteal), 65% (+50%,
  // +5%/s, 5% leech), 40% (+100%, +10%/s, 7% leech), 20% (+200%, +15%/s,
  // 9% leech), 5% (+300%, +35%/s, 14% leech). The stamina bonus is
  // ADDED on top of normal regen and the lifesteal stacks with any other
  // lifesteal (Never Ending Drive etc). Tiers never stack — the lowest-HP
  // tier reached is the whole bonus.
  const WEREWOLF_TIERS = [
    { hp: 0.85, mult: 1.25, stam: 0.025, leech: 0.035 },
    { hp: 0.65, mult: 1.5, stam: 0.05, leech: 0.05 },
    { hp: 0.40, mult: 2.0, stam: 0.10, leech: 0.07 },
    { hp: 0.20, mult: 3.0, stam: 0.15, leech: 0.09 },
    { hp: 0.05, mult: 4.0, stam: 0.35, leech: 0.14 },
  ];
  // 0 = calm, 1..5 = fury tier (5 = nearly dead, nearly godlike)
  function werewolfTier(ent) {
    try {
      if (!ent || ent.hp <= 0) return 0;
      if (raceOf(ent) !== "werewolf") return 0;
      if (!(ent.maxHp > 0)) return 0;
      const f = ent.hp / ent.maxHp;
      for (let i = WEREWOLF_TIERS.length - 1; i >= 0; i--) {
        if (f <= WEREWOLF_TIERS[i].hp) return i + 1;
      }
      return 0;
    } catch (e) { return 0; }
  }
  function werewolfFuryActive(ent) {
    try { return werewolfTier(ent) > 0; } catch (e) { return false; }
  }
  // move/ATK multiplier for the bearer's tier (1.25 / 1.5 / 2.0 / 3.0 / 4.0)
  function werewolfMult(ent) {
    try {
      const t = werewolfTier(ent);
      return t > 0 ? WEREWOLF_TIERS[t - 1].mult : 1;
    } catch (e) { return 1; }
  }
  // stamina bonus for the bearer's tier as a fraction of max per second
  // (0.025 / 0.05 / 0.10 / 0.15 / 0.35) — ADDED on top of the normal regen while furious
  function werewolfStamFrac(ent) {
    try {
      const t = werewolfTier(ent);
      return t > 0 ? WEREWOLF_TIERS[t - 1].stam : 0;
    } catch (e) { return 0; }
  }
  // lifesteal for the bearer's tier as a fraction of PHYSICAL damage dealt
  // (0.035 / 0.05 / 0.07 / 0.09 / 0.14) — returned as healed HP on top of any other lifesteal
  function werewolfLeechFrac(ent) {
    try {
      const t = werewolfTier(ent);
      return t > 0 ? WEREWOLF_TIERS[t - 1].leech : 0;
    } catch (e) { return 0; }
  }
  // Blinded werewolves never suffer the blind accuracy miss (sight still
  // narrows) — mirrors the shin.
  function werewolfIgnoresBlindMiss(ent) {
    try { return raceOf(ent) === "werewolf"; } catch (e) { return false; }
  }
  // +5% of the foe's missing HP as bonus damage on every PHYSICAL direct hit
  // (spells, status ticks and anything magical excluded — same physical gate
  // as the Blood Fury lifesteal: !opts.magic && opts.fam !== "spell").
  // Full HP: nothing; half HP: +2.5% of max; 10% HP left: +4.5% of max.
  const WEREWOLF_EXECUTE_FRAC = 0.05;
  function werewolfExecuteBonus(src, tgt, opts) {
    try {
      if (!src || !tgt) return 0;
      if (!bearerOk(src)) return 0;
      if (raceOf(src) !== "werewolf") return 0;
      try {
        opts = opts || {};
        if (opts.isStatus) return 0;
        if (!!opts.magic || opts.fam === "spell") return 0;
      } catch (e) {}
      if (!(tgt.maxHp > 0) || !(tgt.hp > 0)) return 0;
      const missing = (tgt.maxHp || 0) - (tgt.hp || 0);
      if (!(missing > 0)) return 0;
      return Math.max(1, Math.round(missing * WEREWOLF_EXECUTE_FRAC));
    } catch (e) { return 0; }
  }
  // ---------- grenouille ----------
  function isSlowed(ent) {
    try { return window.Time.liveMs(ent.slowUntil, 60000); } catch (e) { return false; }
  }
  function isFrozen(ent) {
    try {
      if (window.Status && window.Status.list) {
        const lst = window.Status.list(ent) || [];
        if (lst.indexOf("freeze") >= 0) return true;
      }
    } catch (e) {}
    try { return window.Time.liveMs(ent.freezeUntil, 120000); } catch (e) { return false; }
  }
  // Racial triggers reach every bearer that fights for a side — the hero,
  // party members, tamed beasts and allied NPCs/slaves (never wild mobs,
  // which never carry an appearance race anyway).
  function bearerOk(src) {
    try {
      if (!src) return false;
      if (src.kind === "player" || src.isRemotePlayer) return true;
      if (src.inParty || src.isTame) return true;
      if (src.role && src.role !== "mob") return true;
      return false;
    } catch (e) { return false; }
  }
  function isSpellHit(opts) {
    try {
      if (!opts) return false;
      if (opts.magic) return true;
      if (opts.fam === "spell") return true;
      if (typeof opts.move === "string" && opts.move) {
        const ab = (window.CFG && window.CFG.ABILITIES && window.CFG.ABILITIES[opts.move]) || null;
        if (ab && ab.kind !== "technique" && ab.kind !== "melee") return true;
      }
      return false;
    } catch (e) { return false; }
  }
  function grenouilleDmgMult(src, tgt) {
    try {
      if (!src || !tgt) return 1;
      if (!bearerOk(src)) return 1;
      if (raceOf(src) !== "grenouille") return 1;
      const slowed = isSlowed(tgt), frozen = isFrozen(tgt);
      if (slowed && frozen) return GRENOUILLE_BOTH_MULT;
      if (slowed || frozen) return GRENOUILLE_SLOWED_MULT;
      return 1;
    } catch (e) { return 1; }
  }
  // Bog Hunter softening bite: direct hits on slowed/frozen foes deal bonus
  // damage equal to 2% of remaining HP (slowed) + 5% of remaining HP
  // (frozen, stacks to 7%). Any direct damage counts (steel or spell,
  // status ticks excluded).
  function grenouilleRemainingHpBonus(src, tgt, opts) {
    try {
      if (!src || !tgt) return 0;
      if (!bearerOk(src)) return 0;
      if (raceOf(src) !== "grenouille") return 0;
      if (opts && opts.isStatus) return 0;
      if (!(tgt.maxHp > 0) || !(tgt.hp > 0)) return 0;
      const slowed = isSlowed(tgt), frozen = isFrozen(tgt);
      if (!slowed && !frozen) return 0;
      let frac = 0;
      if (slowed) frac += GRENOUILLE_SLOWED_REMAINHP;
      if (frozen) frac += GRENOUILLE_FROZEN_REMAINHP;
      if (!(frac > 0)) return 0;
      return Math.max(1, Math.round(tgt.hp * frac));
    } catch (e) { return 0; }
  }
  function grenouilleHasteMult(ent) {
    try {
      if (raceOf(ent) !== "grenouille") return 1;
      const u = ent._grenouilleSpdUntil || 0, now = window.Time.nowMs();
      // page-clock reset guard: a stamp from a previous session can sit far
      // in the future after a save/load — only trust near-term stamps.
      if (u > now && u <= now + 30000) return GRENOUILLE_HASTE_MULT;
      return 1;
    } catch (e) { return 1; }
  }
  // Bog Hunter haste: any direct hit (steel or spell, status ticks
  // excluded) on an already slowed/frozen foe grants +25% move speed for 3s.
  // First-point shred rides along: the same hit peels 5% DEF/SDEF for 3s.
  function noteGrenouilleHit(src, tgt, opts) {
    try {
      if (!src || !tgt || tgt.hp <= 0) return;
      if (!bearerOk(src)) return;
      if (raceOf(src) !== "grenouille") return;
      if (opts && opts.isStatus) return;
      // the victim must already be slowed or frozen — the snare you just applied doesn't count
      if (!isSlowed(tgt) && !isFrozen(tgt)) return;
      src._grenouilleSpdUntil = window.Time.nowMs() + GRENOUILLE_HASTE_MS;
      try { noteGrenouilleShred(src, tgt, opts); } catch (e) {}
    } catch (e) {}
  }
  // Bog Hunter shred: every direct hit on an already slowed/frozen foe peels
  // 5% DEF/SDEF for 3s, stacking additively to 8 (60% floor — further hits
  // only refresh). Each stack carries its own 3s timer (oldest dropped
  // first), so a flurry holds the peel and a pause drops it.
  function pruneGrenouilleShred(tgt, now) {
    try {
      let arr = tgt._grenouilleShredUntil;
      if (!Array.isArray(arr)) { tgt._grenouilleShredUntil = arr = []; return arr; }
      let w = 0;
      for (let i = 0; i < arr.length; i++) {
        // drop expired AND far-future stamps from a previous page session
        if (arr[i] > now && arr[i] <= now + 30000) arr[w++] = arr[i];
      }
      arr.length = w;
      return arr;
    } catch (e) { return []; }
  }
  function grenouilleShredStacks(tgt) {
    try {
      if (!tgt || tgt.hp <= 0) return 0;
      const arr = pruneGrenouilleShred(tgt, window.Time.nowMs());
      return Math.max(0, Math.min(GRENOUILLE_SHRED_MAX, arr.length));
    } catch (e) { return 0; }
  }
  function grenouilleShredUntil(tgt) {
    try {
      const arr = (tgt && tgt._grenouilleShredUntil) || [];
      let m = 0;
      for (let i = 0; i < arr.length; i++) if (arr[i] > m) m = arr[i];
      return m;
    } catch (e) { return 0; }
  }
  // DEF/SDEF multiplier for a shredded victim: x(1-0.05n), floored at 0.6.
  // Never halves on crit — it is an offensive peel (like sunder), not a
  // defensive hardening (like bark/shell).
  function grenouilleShredMult(tgt) {
    try {
      const n = grenouilleShredStacks(tgt);
      if (!(n > 0)) return 1;
      return Math.max(GRENOUILLE_SHRED_MIN, 1 - GRENOUILLE_SHRED_STEP * n);
    } catch (e) { return 1; }
  }
  function noteGrenouilleShred(src, tgt, opts) {
    try {
      if (!src || !tgt || tgt.hp <= 0) return;
      if (!bearerOk(src)) return;
      if (raceOf(src) !== "grenouille") return;
      if (opts && opts.isStatus) return;
      if (!isSlowed(tgt) && !isFrozen(tgt)) return;
      const now = window.Time.nowMs();
      const arr = pruneGrenouilleShred(tgt, now);
      arr.push(now + GRENOUILLE_SHRED_MS);
      // cap: drop oldest first so a flurry holds fresh shred at the floor
      while (arr.length > GRENOUILLE_SHRED_MAX) arr.shift();
    } catch (e) {}
  }
  // Keen eye: +10% crit rate vs slowed or frozen targets (any direct hit —
  // steel or spell). One flat bonus: slowed+frozen together still +10%.
  function grenouilleCritBonus(src, tgt) {
    try {
      if (!src || src.hp <= 0) return 0;
      if (!tgt || tgt.hp <= 0) return 0;
      if (!bearerOk(src)) return 0;
      if (raceOf(src) !== "grenouille") return 0;
      if (isSlowed(tgt) || isFrozen(tgt)) return GRENOUILLE_CRIT_BONUS;
      return 0;
    } catch (e) { return 0; }
  }
  // Bog Swimmer: slow inverts into speed for grenouille bearers — called
  // from Status.slowMult, so it lasts exactly as long as the slow status.
  function grenouilleSlowMult(ent) {
    try {
      if (!ent || ent.hp <= 0) return 1;
      if (!bearerOk(ent)) return 1;
      if (raceOf(ent) !== "grenouille") return 1;
      if (!isSlowed(ent)) return 1;
      return GRENOUILLE_SLOW_MULT;
    } catch (e) { return 1; }
  }
  // ---------- human ----------
  // Collective Immunity hits back: +20% damage per status on the victim (any
  // status incl. slow and bleed) — on top of the cleanse, all damage, direct
  // hits only — plus +20% execution vs foes below half HP. Stacks additively:
  // four statuses = x1.8, five statuses below half = x2.2 (+120%).
  function humanDmgMult(src, tgt) {
    try {
      if (!src || !tgt) return 1;
      if (!bearerOk(src)) return 1;
      if (raceOf(src) !== "human") return 1;
      const n = humanStatusCount(tgt);
      if (!(n > 0)) {
        // un-afflicted foe: only the execution kicker can apply
        try { if ((tgt.hp || 0) < (tgt.maxHp || 0) * HUMAN_EXECUTE_HP) return HUMAN_EXECUTE_MULT; } catch (e) {}
        return 1;
      }
      let m = 1 + (HUMAN_AFFLICTED_MULT - 1) * n;
      try { if ((tgt.hp || 0) < (tgt.maxHp || 0) * HUMAN_EXECUTE_HP) m += HUMAN_EXECUTE_MULT - 1; } catch (e) {}
      return m;
    } catch (e) { return 1; }
  }
  function humanTakenMult(ent) {
    try {
      if (!ent || ent.hp <= 0) return 1;
      if (raceOf(ent) !== "human") return 1;
      const u = ent._raceHumanGuardUntil || 0, now = window.Time.nowMs();
      if (u > now && u <= now + 30000) return HUMAN_GUARD_TAKEN;
      return 1;
    } catch (e) { return 1; }
  }
  // ---------- quansalbar ----------
  // Shellblitz rewards the empty hand twice: double swing speed plus a
  // fighting mend — every landed unarmed hit rolls 50% to restore 5% of
  // max HP and stamina each (no mana).
  const QUAN_MEND_CHANCE = 0.5, QUAN_MEND_FRAC = 0.05;
  function wieldedUnarmed(ent) {
    try {
      if (window.Entities && window.Entities.wieldedFamily) return window.Entities.wieldedFamily(ent) === "unarmed";
      return !!(ent && ent.equipment && !ent.equipment.weapon);
    } catch (e) { return false; }
  }
  function quansalbarUnarmed(ent) {
    try {
      if (!ent) return false;
      if (raceOf(ent) !== "quansalbar") return false;
      return wieldedUnarmed(ent);
    } catch (e) { return false; }
  }
  // fighting mend: a landed bare-fist blow (bare-fist strikes incl. echoes,
  // Iron Palm — same family gate as Never Ending Drive) rolls 50% to
  // restore 5% of max HP + stamina each (no mana). Stacks with everything.
  function noteQuansalbarMend(src, dealt, opts) {
    try {
      opts = opts || {};
      if (opts.isStatus) return;
      if (!(dealt > 0)) return;
      if (!((opts.fam === "unarmed") || (opts.move === "iron_palm"))) return;
      if (!src || src.hp <= 0) return;
      if (!bearerOk(src)) return;
      if (raceOf(src) !== "quansalbar") return;
      if (Math.random() >= QUAN_MEND_CHANCE) return;
      const needHp = (src.hp || 0) < (src.maxHp || 0);
      const needSt = (src.stamina || 0) < (src.maxStamina || 0);
      if (!needHp && !needSt) return;
      const hpGain = needHp ? Math.max(1, Math.round((src.maxHp || 0) * QUAN_MEND_FRAC)) : 0;
      const stGain = needSt ? Math.max(1, Math.round((src.maxStamina || 0) * QUAN_MEND_FRAC)) : 0;
      if (needHp) src.hp = Math.min(src.maxHp, (src.hp || 0) + hpGain);
      if (needSt) src.stamina = Math.min(src.maxStamina || 0, (src.stamina || 0) + stGain);
      const bits = [];
      if (hpGain > 0) bits.push(`+${hpGain} HP`);
      if (stGain > 0) bits.push(`+${stGain} Stamina`);
      floatText(src, bits.join(" ") + " 🦐", "#7ddf6b");
      puff(src, "#7ddf6b", 4);
    } catch (e) {}
  }
  // ---------- shin arcane of the hated ----------
  // Stacks live on the bearer as per-stack expiry times: _hatedStackUntil (array
  // of ms timestamps, one per live stack). Each landed magical DIRECT hit pushes
  // TWO expiries of now+SHIN_MS (steel pushes one phys stack); a bearer carrying
  // any status condition adds +1 stack per second via shinTick. The triggering
  // blow does NOT enjoy the new stacks — the hatred covers the NEXT 5s of
  // outgoing spells and incoming spell wounds. Expired entries fall off
  // individually (2 hits 2s apart give 4 stacks, then fall back as each
  // expires), so holding 10 takes a continuous flurry (or affliction).
  function pruneHated(tgt, now) {
    try {
      let arr = tgt._hatedStackUntil;
      if (!Array.isArray(arr)) {
        // one-time migration from the old single-window fields
        const n = (tgt._hatedStacks | 0) || 0;
        const until = tgt._hatedUntil || 0;
        arr = [];
        if (n > 0 && until > now && until <= now + 30000) {
          for (let i = 0; i < Math.min(SHIN_MAX, n); i++) arr.push(until);
        }
        tgt._hatedStackUntil = arr;
        try { delete tgt._hatedStacks; delete tgt._hatedUntil; } catch (e) {}
      }
      let w = 0;
      for (let i = 0; i < arr.length; i++) {
        // drop expired AND far-future stamps from a previous page session
        if (arr[i] > now && arr[i] <= now + 30000) arr[w++] = arr[i];
      }
      arr.length = w;
      return arr;
    } catch (e) { return []; }
  }
  function hatedUntil(ent) {
    try {
      const arr = ent && ent._hatedStackUntil;
      if (!Array.isArray(arr) || !arr.length) return 0;
      let m = 0;
      for (let i = 0; i < arr.length; i++) if (arr[i] > m) m = arr[i];
      return m;
    } catch (e) { return 0; }
  }
  function hatedStacks(ent) {
    try {
      if (!ent || ent.hp <= 0) return 0;
      if (raceOf(ent) !== "shin") return 0;
      const now = window.Time.nowMs();
      const arr = pruneHated(ent, now);
      return Math.max(0, Math.min(SHIN_MAX, arr.length));
    } catch (e) { return 0; }
  }
  function noteHatedHit(tgt, opts) {
    try {
      if (!tgt || tgt.hp <= 0) return;
      if (!bearerOk(tgt)) return;
      if (raceOf(tgt) !== "shin") return;
      if (opts && opts.isStatus) return;
      const now = window.Time.nowMs();
      const arr = pruneHated(tgt, now);
      // only hostile SPELLS kindle hatred — physical blows grant no stacks
      if (isSpellHit(opts)) { arr.push(now + SHIN_MS); arr.push(now + SHIN_MS); }
      else return;
      // cap: drop oldest first so a flurry holds fresh stacks
      while (arr.length > SHIN_MAX) arr.shift();
    } catch (e) {}
  }
  // Affliction kindling: a hated bearer carrying ANY status condition (Status table +
  // slow/freeze/flat-burn timers) gains +1 stack per second. Runs on the racial clocks
  // (tickPlayer/tickPartyMember), same cadence as kinnatma's mend.
  function shinTick(p, now) {
    try {
      if (!p || p.hp <= 0) return;
      if (raceOf(p) !== "shin") return;
      if (!bearerOk(p)) return;
      if ((p._raceShinAt || 0) > now) return;
      p._raceShinAt = now + SHIN_STATUS_INTERVAL;
      let afflicted = false;
      try { afflicted = statusEntries(p).length > 0; } catch (e) { afflicted = false; }
      if (!afflicted) {
        try { afflicted = isSlowed(p) || isFrozen(p) || window.Time.liveMs(p.burnUntil, 120000); } catch (e) {}
      }
      if (!afflicted) return;
      const arr = pruneHated(p, now);
      if (arr.length >= SHIN_MAX) return;
      arr.push(now + SHIN_MS);
      while (arr.length > SHIN_MAX) arr.shift();
    } catch (e) {}
  }
  // spell damage DEALT by a hated shin: x(1+0.2n), capped at 3x (reached at 10 stacks)
  function hatedDealtMult(src) {
    try {
      const n = hatedStacks(src);
      if (!(n > 0)) return 1;
      return Math.min(SHIN_DEALT_MAX, 1 + SHIN_DEALT_STEP * n);
    } catch (e) { return 1; }
  }
  // damage TAKEN by a hated shin: spells x(1-0.15n) — 0 at ~7 (immune but for a
  // scratch), negative past it (floor -0.5x at 10): hostile spells mend instead of wound.
  // Base 0.9 vs spells even at 0 stacks so shin isn't free vs casters.
  // A critical hit counts only half the stacks (10 lands as 5).
  function hatedTakenMult(tgt, opts, halve) {
    try {
      const spell = !!(opts && (opts.magic || opts.fam === "spell"));
      const n = hatedStacks(tgt);
      if (!(n > 0)) return spell ? 0.9 : 1;
      const nh = halve ? n / 2 : n;
      if (spell) return Math.max(SHIN_TAKEN_MIN, 1 - SHIN_TAKEN_STEP * nh);
      return 1;
    } catch (e) { return 1; }
  }
  // Demonkin eyes see through their own blindness — a blinded shin never
  // suffers the blind accuracy miss (sight still
  // narrows, and the affliction still kindles hatred via shinTick).
  function shinIgnoresBlindMiss(ent) {
    try { return raceOf(ent) === "shin"; } catch (e) { return false; }
  }
  // ---------- quan stone shell ----------
  // Every landed PHYSICAL direct hit hardens the bearer: +1 shell stack per
  // chip, more for heavier blows — 5%+ of max HP chipped +2, 15%+ +3, 35%+ +4
  // (cap 6), each stack living its own 5s. DEF x(1+5n/6) while held (6x at 6).
  // A feint burst maxes the shell on the spot. The triggering blow runs its
  // mitigation first, so the new stacks cover the NEXT 5s of beatings. Spells
  // never harden shell — steel-cutting magic passes through it like the shin
  // hatred it answers.
  const QUAN_MAX = 6, QUAN_MS = 5000, QUAN_DEF_STEP = 5 / 6;
  // chip thresholds (fraction of max HP dealt): heavier blows stack faster
  const QUAN_CHIP_2 = 0.05, QUAN_CHIP_3 = 0.15, QUAN_CHIP_4 = 0.35;
  function pruneShell(tgt, now) {
    try {
      let arr = tgt._quanShellUntil;
      if (!Array.isArray(arr)) { tgt._quanShellUntil = arr = []; return arr; }
      let w = 0;
      for (let i = 0; i < arr.length; i++) {
        // drop expired AND far-future stamps from a previous page session
        if (arr[i] > now && arr[i] <= now + 30000) arr[w++] = arr[i];
      }
      arr.length = w;
      return arr;
    } catch (e) { return []; }
  }
  function quanShellUntil(ent) {
    try {
      const arr = ent && ent._quanShellUntil;
      if (!Array.isArray(arr) || !arr.length) return 0;
      let m = 0;
      for (let i = 0; i < arr.length; i++) if (arr[i] > m) m = arr[i];
      return m;
    } catch (e) { return 0; }
  }
  function quanShellStacks(ent) {
    try {
      if (!ent || ent.hp <= 0) return 0;
      if (raceOf(ent) !== "quansalbar") return 0;
      const now = window.Time.nowMs();
      const arr = pruneShell(ent, now);
      return Math.max(0, Math.min(QUAN_MAX, arr.length));
    } catch (e) { return 0; }
  }
  function noteQuanShell(tgt, opts, dealt) {
    try {
      if (!tgt || tgt.hp <= 0) return;
      if (!bearerOk(tgt)) return;
      if (raceOf(tgt) !== "quansalbar") return;
      if (opts && opts.isStatus) return;
      // only shell-hardening steel counts — spells pass through
      if (isSpellHit(opts)) return;
      // heavier blows stack faster: the chip is measured against max HP
      let gain = 1;
      try {
        const frac = (dealt > 0 && tgt.maxHp > 0) ? dealt / tgt.maxHp : 0;
        gain = frac >= QUAN_CHIP_4 ? 4 : frac >= QUAN_CHIP_3 ? 3 : frac >= QUAN_CHIP_2 ? 2 : 1;
      } catch (e) {}
      const now = window.Time.nowMs();
      const arr = pruneShell(tgt, now);
      for (let i = 0; i < gain; i++) arr.push(now + QUAN_MS);
      // cap: drop oldest first so a flurry holds fresh stacks
      while (arr.length > QUAN_MAX) arr.shift();
    } catch (e) {}
  }
  // physical DEF multiplier for a shelled quan: x(1+5n/6), 6x at 6 stacks.
  // A critical hit counts only half the stacks.
  function quanDefMult(ent, halve) {
    try {
      const n0 = quanShellStacks(ent);
      if (!(n0 > 0)) return 1;
      const n = halve ? n0 / 2 : n0;
      return 1 + QUAN_DEF_STEP * n;
    } catch (e) { return 1; }
  }
  // ---------- quan damage gates ----------
  // 1) No single PHYSICAL direct hit can take more than half max HP (crits
  //    included — the 50% guard holds for everyone).
  // 2) A physical direct hit that takes MORE than 25% of max HP raises 3s of
  //    physical immunity (steel only): ordinary physical hits deal 0 HP
  //    damage while it holds, but the ignored blow still hardens the shell
  //    (see game.js absorbed path). Critical hits punch through the immunity
  //    (still capped at half max above) and re-raise it when heavy.
  const QUAN_PHYS_CAP_FRAC = 0.5, QUAN_IMMUNE_MS = 3000, QUAN_IMMUNE_HIT_FRAC = 0.25;
  function quanImmuneUntil(ent) {
    try { return (ent && ent._quanImmuneUntil) || 0; } catch (e) { return 0; }
  }
  function quanImmuneActive(ent) {
    try {
      if (!ent || ent.hp <= 0) return false;
      if (!bearerOk(ent)) return false;
      if (raceOf(ent) !== "quansalbar") return false;
      const u = ent._quanImmuneUntil || 0, now = window.Time.nowMs();
      return u > now && u <= now + 30000;
    } catch (e) { return false; }
  }
  function quanCapPhysical(tgt, dmg, opts) {
    try {
      if (!(dmg > 0)) return dmg;
      if (!tgt || tgt.hp <= 0) return dmg;
      if (!bearerOk(tgt)) return dmg;
      if (raceOf(tgt) !== "quansalbar") return dmg;
      if (opts && opts.isStatus) return dmg;
      if (isSpellHit(opts)) return dmg;
      const maxHp = tgt.maxHp || 0;
      if (!(maxHp > 0)) return dmg;
      const cap = Math.max(1, Math.floor(maxHp * QUAN_PHYS_CAP_FRAC));
      return dmg > cap ? cap : dmg;
    } catch (e) { return dmg; }
  }
  // Heavy-steel tripwire: call with the HP damage a physical DIRECT hit
  // actually took. A blow costing MORE than 25% of max HP raises 3s of
  // physical immunity. Ignored (immuned) blows take 0, so they never
  // re-trigger — the window can't refresh itself, only real wounds extend it.
  function quanNotePhysicalHit(tgt, opts, dealt) {
    try {
      if (!(dealt > 0)) return;
      if (!tgt || tgt.hp <= 0) return;
      if (!bearerOk(tgt)) return;
      if (raceOf(tgt) !== "quansalbar") return;
      if (opts && opts.isStatus) return;
      if (isSpellHit(opts)) return;
      const maxHp = tgt.maxHp || 0;
      if (!(maxHp > 0)) return;
      if (!(dealt > maxHp * QUAN_IMMUNE_HIT_FRAC)) return;
      tgt._quanImmuneUntil = window.Time.nowMs() + QUAN_IMMUNE_MS;
    } catch (e) {}
  }
  function quanTakenCap(tgt, dmg, opts, crit) {
    try {
      const capped = quanCapPhysical(tgt, dmg, opts);
      if (!(capped > 0)) return capped;
      if (opts && opts.isStatus) return capped;
      if (isSpellHit(opts)) return capped;
      // physical immunity: ordinary steel deals 0 while it holds. Critical
      // hits punch through (still capped at half max above).
      if (!crit && quanImmuneActive(tgt)) return 0;
      return capped;
    } catch (e) { return dmg; }
  }
  // ---------- wose old bark ----------
  // Old Bark guard stacks: only a parry or a taken critical hit pushes a 5s stack
  // (max 3, oldest dropped first) — ordinary hits never harden. DEF/SDEF x(1.5 +
  // 0.75(n-1)): 1.5x at one stack, 2.25x at two, 3x at three. The mend stays parry-gated.
  function pruneWoseGuard(ent, now) {
    try {
      let arr = ent._woseGuardStacks;
      if (!Array.isArray(arr)) { arr = []; ent._woseGuardStacks = arr; }
      let w = 0;
      // drop expired AND far-future stamps from a previous page session
      for (let i = 0; i < arr.length; i++) if (arr[i] > now && arr[i] <= now + 30000) arr[w++] = arr[i];
      arr.length = w;
      return arr;
    } catch (e) { return []; }
  }
  function woseGuardStacks(ent) {
    try {
      if (!ent || ent.hp <= 0) return 0;
      if (raceOf(ent) !== "wose") return 0;
      return Math.max(0, Math.min(WOSE_GUARD_MAX, pruneWoseGuard(ent, window.Time.nowMs()).length));
    } catch (e) { return 0; }
  }
  function woseGuardUntil(ent) {
    try {
      const arr = (ent && ent._woseGuardStacks) || [];
      let m = 0;
      for (let i = 0; i < arr.length; i++) if (arr[i] > m) m = arr[i];
      return m;
    } catch (e) { return 0; }
  }
  function woseGuardActive(ent) {
    try { return woseGuardStacks(ent) > 0; } catch (e) { return false; }
  }
  function woseGuardMult(ent, halve) {
    try {
      const n0 = woseGuardStacks(ent);
      if (!(n0 > 0)) return 1;
      const n = halve ? n0 / 2 : n0;
      return WOSE_GUARD_MULT + WOSE_GUARD_STEP * (n - 1);
    } catch (e) { return 1; }
  }
  // holding still = within a step of the root anchor (set by woseStillTick;
  // heroes + party/tames track it on the racial clocks, so the DR follows
  // wherever those clocks run)
  function woseStillActive(ent) {
    try {
      if (!ent || ent.hp <= 0) return false;
      if (raceOf(ent) !== "wose") return false;
      const px = ent.x ?? ent.gx, py = ent.y ?? ent.gy;
      if (px == null || py == null) return false;
      if (ent._woseStillX == null || ent._woseStillY == null) return false;
      return Math.hypot(px - ent._woseStillX, py - ent._woseStillY) <= WOSE_STILL_EPS;
    } catch (e) { return false; }
  }
  // all damage taken: -30% while guard is up, -20% while holding still,
  // -50% when both (stacks with the 1.5x DEF/SDEF hardening, never instead)
  function woseTakenMult(ent) {
    try {
      if (!ent || ent.hp <= 0) return 1;
      if (raceOf(ent) !== "wose") return 1;
      const guard = woseGuardActive(ent), still = woseStillActive(ent);
      if (guard && still) return WOSE_BOTH_TAKEN;
      if (guard) return WOSE_GUARD_TAKEN;
      if (still) return WOSE_STILL_TAKEN;
      return 1;
    } catch (e) { return 1; }
  }
  // bark splinters: every successful parry throws a share of the blow back.
  // No Parrying/Shieldwork ranks needed — 20% of the incoming blow, any guard
  // kind (fists/weapon/shield). Skilled rebounds (Rebound/Aegis) and Stalwart
  // mirrors hit +20% harder on top of their own power (added in game.js).
  function woseReflectFrac(ent) {
    try {
      if (!ent || ent.hp <= 0) return 0;
      if (raceOf(ent) !== "wose") return 0;
      return WOSE_REFLECT_FRAC;
    } catch (e) { return 0; }
  }
  // deep-rooted blows: any stun inflicted by a wose bearer lasts twice as
  // long (weapon procs, palm/whip stuns, arts, hammer slams). Non-wose
  // attackers pass through unchanged. Duration is in seconds, matching
  // Status.apply's stun {duration} convention.
  function woseStunMult(src) {
    try {
      if (!src) return 1;
      if (!bearerOk(src)) return 1;
      if (raceOf(src) !== "wose") return 1;
      return WOSE_STUN_MULT;
    } catch (e) { return 1; }
  }
  function woseStunDur(src, secs) {
    try {
      const s = Number(secs);
      if (!(s > 0)) return secs;
      return s * woseStunMult(src);
    } catch (e) { return secs; }
  }
  function pushWoseGuard(tgt, now) {
    const arr = pruneWoseGuard(tgt, now);
    arr.push(now + WOSE_GUARD_MS);
    // cap: drop oldest first so a flurry holds fresh bark
    while (arr.length > WOSE_GUARD_MAX) arr.shift();
  }
  // only parries and taken crits harden the bark: +1 guard stack per parry
  // (via noteWoseParry) or per taken critical direct hit (via noteWoseHit).
  // Ordinary landed blows and status ticks never harden.
  function noteWoseHit(tgt, opts) {
    try {
      if (!tgt || tgt.hp <= 0) return;
      if (!bearerOk(tgt)) return;
      if (raceOf(tgt) !== "wose") return;
      if (opts && opts.isStatus) return;
      // Harden only on critical hits taken — parries stack through noteWoseParry,
      // ordinary landed blows slide off without stacking.
      try { if (!(opts && opts.crit)) return; } catch (e) { return; }
      pushWoseGuard(tgt, window.Time.nowMs());
    } catch (e) {}
  }
  function noteWoseParry(tgt) {
    try {
      if (!tgt || tgt.hp <= 0) return;
      if (!bearerOk(tgt)) return;
      if (raceOf(tgt) !== "wose") return;
      pushWoseGuard(tgt, window.Time.nowMs());
      // the bark knits as it hardens: mend 30% max HP on the parry itself
      try {
        if ((tgt.hp || 0) < (tgt.maxHp || 0)) {
          const gain = Math.max(1, Math.round((tgt.maxHp || 0) * WOSE_PARRY_HEAL));
          tgt.hp = Math.min(tgt.maxHp, (tgt.hp || 0) + gain);
          try { tgt._raceWoseParryFlash = { until: window.Time.nowMs() + 2500, hp: gain }; } catch (e) {}
        }
      } catch (e) {}
      try {
        const G = window.Game && window.Game.G;
        if (G && tgt && (tgt === G.player || tgt.inParty || tgt.isTame)) {
          const x = tgt.x ?? tgt.gx, y = tgt.y ?? tgt.gy;
          if (x != null && window.Game && window.Game.addDmgNum) window.Game.addDmgNum(x, y - 0.8, "🌳 Old Bark!", "#7ddf6b");
          if (window.Game && window.Game.addParticles && x != null) window.Game.addParticles(x, y, "#7ddf6b", 8);
        }
      } catch (e2) {}
    } catch (e) {}
  }
  // roots drink while the bearer holds still: +20% max HP per 3s of stillness.
  // Tracks last position + the next payout time; any step beyond EPS restarts
  // the 3s drink. Runs for the hero and party bearers (same clocks as human/
  // kinnatma), so wose companions root wherever they stand.
  function woseStillTick(p, now) {
    try {
      if (!p || p.hp <= 0) return;
      if (raceOf(p) !== "wose") return;
      const px = p.x ?? p.gx, py = p.y ?? p.gy;
      if (px == null || py == null) return;
      const lx = p._woseStillX, ly = p._woseStillY;
      const moved = (lx == null || ly == null) ? 1e9 : Math.hypot(px - lx, py - ly);
      if (!(moved <= WOSE_STILL_EPS)) {
        p._woseStillX = px; p._woseStillY = py;
        p._woseStillAt = now + WOSE_STILL_MS;
        return;
      }
      if ((p._woseStillAt || 0) === 0) { p._woseStillAt = now + WOSE_STILL_MS; return; }
      if ((p._woseStillAt || 0) > now) return;
      // still a full 3s: drink, then wait for the next 3s of stillness
      p._woseStillAt = now + WOSE_STILL_MS;
      p._woseStillX = px; p._woseStillY = py;
      if (!((p.hp || 0) < (p.maxHp || 0))) return;
      const gain = Math.max(1, Math.round((p.maxHp || 1) * WOSE_STILL_FRAC));
      p.hp = Math.min(p.maxHp, (p.hp || 0) + gain);
      try { p._raceWoseFlash = { until: window.Time.nowMs() + 2500, hp: gain }; } catch (e) {}
      floatText(p, `+${gain} 🌳`, "#7ddf6b");
      puff(p, "#7ddf6b", 6);
    } catch (e) {}
  }
  // unarmed swing interval multiplier (0.5 = double speed)
  function unarmedSpeedMult(ent) {
    try { return quansalbarUnarmed(ent) ? 0.5 : 1; } catch (e) { return 1; }
  }
  // ---------- usaghito luck chorus ----------
  // Luck counts points OVER 5 (so a 5-Luck hero lends nothing). Remote heroes
  // sync flat luk/cha on the pos channel (see multiplayer sendPos), so their
  // voices work too — old senders omit them and simply lend nothing.
  function lukOverOf(ent) {
    try {
      let raw = null;
      try { if (ent && ent.stats && isFinite(+ent.stats.luk)) raw = +ent.stats.luk; } catch (e) {}
      if (raw == null) { try { if (ent && isFinite(+ent.luk)) raw = +ent.luk; } catch (e) {} }
      if (raw == null) return 0;
      // No 32-bit truncation: billions of points keep counting (linear Luck).
      return Math.max(0, Math.floor(Number(raw)) - 5);
    } catch (e) { return 0; }
  }
  function dist(a, b) {
    try {
      const ax = a.x ?? a.gx, ay = a.y ?? a.gy, bx = b.x ?? b.gx, by = b.y ?? b.gy;
      if (ax == null || bx == null) return 1e9;
      return Math.hypot(ax - bx, ay - by);
    } catch (e) { return 1e9; }
  }
  // max Luck-over among nearby usaghito heroes sharing your cause (no stacking)
  function auraLukOver(ent) {
    try {
      const G = window.Game && window.Game.G;
      if (!G || !ent || ent.hp <= 0) return 0;
      let best = 0;
      const consider = (src) => {
        try {
          if (!src || src === ent || !(src.hp > 0)) return;
          if (raceOf(src) !== "usaghito") return;
          // must be an ally worth singing to
          let allied = false;
          try {
            if (window.Game && window.Game.isAlly) allied = window.Game.isAlly(src, ent);
            else allied = (src === G.player || src.inParty || src.isTame);
          } catch (e2) { allied = false; }
          if (!allied) return;
          if (dist(src, ent) > AURA_RANGE) return;
          const v = lukOverOf(src);
          if (v > best) best = v;
        } catch (e) {}
      };
      if (G.player) consider(G.player);
      for (const n of (G.npcs || [])) {
        if (!n || !(n.hp > 0)) continue;
        if (!n.inParty) continue;
        consider(n);
      }
      // allied players on other machines sing too
      try {
        if (window.MP && window.MP.getRemotes) {
          for (const r of (window.MP.getRemotes() || [])) {
            if (!r || !(r.hp > 0)) continue;
            // remote views carry race on appearance or .race
            let rc = null;
            try { rc = (r.appearance && r.appearance.race) || r.race || null; } catch (e) {}
            if (rc !== "usaghito") continue;
            let allied = false;
            try { allied = window.Game.isAlly(r, ent); } catch (e) { allied = true; }
            if (!allied) continue;
            if (dist(r, ent) > AURA_RANGE) continue;
            const v = lukOverOf(r);
            if (v > best) best = v;
          }
        }
      } catch (e) {}
      return best;
    } catch (e) { return 0; }
  }
  // effective Luck-over-5 for crit/dodge math: own Luck-over PLUS 10% of the
  // best nearby singer's Luck-over on top (best singer only; your own Luck is
  // never overwritten — a high-Luck ally keeps every point of it and gains a
  // tenth of the singer's on top).
  function effectiveLukOver(ent) {
    try {
      if (!ent) return 0;
      const aura = auraLukOver(ent) || 0;
      if (ent.kind !== "player") {
        // anyone with an attribute body (heroes always; NPCs/party/slaves via
        // Entities.syncNpcRace) sings with their own voice too — a lone
        // usaghito party member crits on its own Luck even far from the hero
        let self = 0;
        try { if (ent.stats) self = lukOverOf(ent); } catch (e) {}
        return self + aura * 0.1;
      }
      return lukOverOf(ent) + aura * 0.1;
    } catch (e) { return 0; }
  }
  function effectiveCritChance(ent) {
    try {
      const over = effectiveLukOver(ent);
      // allies only crit while the chorus reaches them
      if (ent.kind !== "player" && !(over > 0)) return 0;
      return Math.max(0, 0.05 + over * 0.01);
    } catch (e) { return 0; }
  }
  function effectiveCritMult(ent) {
    try {
      const over = effectiveLukOver(ent);
      if (ent.kind !== "player" && !(over > 0)) return 1.8;
      return Math.max(1.2, 1.8 + over * 0.01);
    } catch (e) { return 1.8; }
  }
  function effectiveDodge(ent) {
    try {
      const over = effectiveLukOver(ent);
      if (ent.kind !== "player" && !(over > 0)) return 0;
      return Math.min(0.30, Math.max(0, over * 0.001));
    } catch (e) { return 0; }
  }
  // ---------- usaghito charm voice (sibling of the luck chorus) ----------
  // +1 ATK/DEF/SDEF/MATK per point of the singer's TOTAL Charm (not over-5)
  // for allies. Only the highest singer counts — never stacked. Luck and Charm
  // are tracked separately, so a max-Charm singer and a max-Luck singer can both
  // lend at once. Reaches the same ears as Luck (party/tames/allied players).
  // The singer's own self gains +5 per point of its OWN Charm instead of +1
  // (a solo usaghito still buffs itself with its own voice, five times louder).
  function chaValueOf(ent) {
    try {
      if (!ent) return 0;
      if (ent.stats && isFinite(+ent.stats.cha)) return Math.max(0, Math.floor(Number(ent.stats.cha)));
      if (isFinite(+ent.cha)) return Math.max(0, Math.floor(Number(ent.cha)));
      return 0;
    } catch (e) { return 0; }
  }
  // max total-Charm among nearby allied usaghito singers (no stacking)
  function auraChaBonus(ent) {
    try {
      const G = window.Game && window.Game.G;
      if (!G || !ent || !(ent.hp > 0)) return 0;
      let best = 0;
      const consider = (src) => {
        try {
          if (!src || src === ent || !(src.hp > 0)) return;
          if (raceOf(src) !== "usaghito") return;
          // must be an ally worth singing to
          let allied = false;
          try {
            if (window.Game && window.Game.isAlly) allied = window.Game.isAlly(src, ent);
            else allied = (src === G.player || src.inParty || src.isTame);
          } catch (e2) { allied = false; }
          if (!allied) return;
          if (dist(src, ent) > AURA_RANGE) return;
          const v = chaValueOf(src);
          if (v > best) best = v;
        } catch (e) {}
      };
      if (G.player) consider(G.player);
      for (const n of (G.npcs || [])) {
        if (!n || !(n.hp > 0)) continue;
        if (!n.inParty) continue;
        consider(n);
      }
      // allied players on other machines sing too
      try {
        if (window.MP && window.MP.getRemotes) {
          for (const r of (window.MP.getRemotes() || [])) {
            if (!r || !(r.hp > 0)) continue;
            // remote views carry race on appearance or .race
            let rc = null;
            try { rc = (r.appearance && r.appearance.race) || r.race || null; } catch (e) {}
            if (rc !== "usaghito") continue;
            let allied = false;
            try { allied = window.Game.isAlly(r, ent); } catch (e) { allied = true; }
            if (!allied) continue;
            if (dist(r, ent) > AURA_RANGE) continue;
            const v = chaValueOf(r);
            if (v > best) best = v;
          }
        }
      } catch (e) {}
      return best;
    } catch (e) { return 0; }
  }
  // Self voice runs 5x: a usaghito bearer gains +5 per point of its OWN Charm.
  const USAGHITO_SELF_CHA_MULT = 5;
  // effective charm share (Lucky Chorus) for combat stats: own 5x (usaghito only) vs chorus max.
  // Non-usaghito have no voice of their own — the chorus is all they get.
  function effectiveChaBonus(ent) {
    try {
      if (!ent) return 0;
      const aura = auraChaBonus(ent) || 0;
      let own = 0;
      try { if (raceOf(ent) === "usaghito") own = (chaValueOf(ent) || 0) * USAGHITO_SELF_CHA_MULT; } catch (e) { own = 0; }
      return Math.max(own, aura);
    } catch (e) { return 0; }
  }
  // ---------- usaghito warren blessing ----------
  // Whenever a usaghito bearer CASTS a healing spell (Heal, Cleanse, Panacea,
  // Angel of Life), the warren shares the meal: the caster AND every nearby
  // ally (party, tames, allied players/NPCs within range) each mend 20% of
  // their OWN max HP on top of whatever the spell itself restored. Living
  // only — the blessing never wakes the fallen (that is the Angel's own job).
  const USAGHITO_MEND_FRAC = 0.20, USAGHITO_MEND_RANGE = 6;
  // a healing spell is the heal kind or the cure line (never revive — raising
  // the dead is its own rite, not a mend the warren can share)
  function isHealingSpell(abId, ab) {
    try {
      if (abId === "revive") return false;
      if (ab && (ab.kind === "heal" || ab.kind === "support")) return true;
      return abId === "heal" || abId === "cleanse" || abId === "panacea" || abId === "angel_of_life";
    } catch (e) { return false; }
  }
  function usaghitoMendFrac(ent) {
    try {
      if (!ent || ent.hp <= 0) return 0;
      if (!bearerOk(ent)) return 0;
      if (raceOf(ent) !== "usaghito") return 0;
      return USAGHITO_MEND_FRAC;
    } catch (e) { return 0; }
  }
  function noteUsaghitoBlessing(caster, abId, ab, range) {
    try {
      if (!(usaghitoMendFrac(caster) > 0)) return;
      if (!isHealingSpell(abId, ab)) return;
      const r = (range > 0) ? range : ((ab && ab.range > 0) ? ab.range : USAGHITO_MEND_RANGE);
      const seen = new Set();
      const mend = (t) => {
        try {
          if (!t || t.hp <= 0) return;
          if (!((t.hp || 0) < (t.maxHp || 0))) return;
          if (seen.has(t)) return;
          seen.add(t);
          const gain = Math.max(1, Math.round((t.maxHp || 0) * USAGHITO_MEND_FRAC));
          t.hp = Math.min(t.maxHp, (t.hp || 0) + gain);
          floatText(t, `+${gain} 🐰`, "#7ddf6b");
          puff(t, "#7ddf6b", 4);
        } catch (e) {}
      };
      mend(caster);
      for (const a of nearbyAllies(caster, r)) mend(a);
      // field tames (loose, lent, or otherwise not in the active-fighter
      // list): same hero-side gate as the support spells themselves, so no
      // beast the warren feeds is missed. Dedupes via seen.
      try {
        const G = window.Game && window.Game.G;
        const casterOwnsBeasts = G && (caster === G.player || !!(caster && (caster.inParty || caster.isTame)));
        if (G && casterOwnsBeasts) {
          const cx = caster.x ?? caster.gx, cy = caster.y ?? caster.gy;
          if (cx != null) {
            for (const t of ((G.player && G.player.tames) || [])) {
              try {
                if (!t || t === caster || (t.hp || 0) <= 0) continue;
                if (t.stabled || t.breeding) continue;
                const tx = t.x ?? t.gx, ty = t.y ?? t.gy;
                if (tx == null) continue;
                if (Math.hypot(tx - cx, ty - cy) > r) continue;
                mend(t);
              } catch (e2) {}
            }
          }
        }
      } catch (e) {}
    } catch (e) {}
  }
  // ---------- human cleanse + kinnatma mend (periodic, driven by tickPlayer) ----------
  function statusEntries(ent) {
    const out = [];
    try {
      if (window.Status && window.Status.list) {
        for (const t of (window.Status.list(ent) || [])) out.push(t);
      }
      if (window.Time.liveMs(ent.slowUntil, 60000)) out.push("slow");
    } catch (e) {}
    return out;
  }
  function nearestFoe(ent, range) {
    try {
      const G = window.Game && window.Game.G;
      if (!G || !ent) return null;
      let fighters = null;
      try { fighters = window.Game.allFighters ? window.Game.allFighters() : null; } catch (e) { fighters = null; }
      if (!fighters) {
        fighters = [];
        if (G.player) fighters.push(G.player);
        for (const n of (G.npcs || [])) fighters.push(n);
        for (const m of (G.mobs || [])) fighters.push(m);
      }
      let best = null, bd = range || HUMAN_RANGE;
      for (const f of fighters) {
        try {
          if (!f || f === ent || !(f.hp > 0)) continue;
          let foe = false;
          try {
            if (window.Game && window.Game.isAlly) foe = !window.Game.isAlly(ent, f);
            else foe = (f.role === "mob" && !f.isTame && !f.inParty);
          } catch (e2) { foe = false; }
          if (!foe) continue;
          const d = dist(ent, f);
          if (d <= bd) { bd = d; best = f; }
        } catch (e) {}
      }
      return best;
    } catch (e) { return null; }
  }
  function toast(msg, ms) { try { if (window.UI && window.UI.toast) window.UI.toast(msg, ms || 2600); } catch (e) {} }
  // Allies that share Collective Immunity: anything on the hero's team within
  // range — local party/tames/clones plus allied multiplayer heroes. Enemies
  // never pass the isAlly gate, so this is just "friends near me".
  function nearbyAllies(ent, range) {
    try {
      const G = window.Game && window.Game.G;
      if (!G || !ent) return [];
      let pool = null;
      try { pool = window.Game.allFighters ? window.Game.allFighters() : null; } catch (e) { pool = null; }
      if (!pool || !pool.length) {
        pool = [];
        if (G.player) pool.push(G.player);
        for (const n of (G.npcs || [])) pool.push(n);
        for (const m of (G.mobs || [])) pool.push(m);
      }
      // remote hero views are rebuilt every call on some paths — include them
      // explicitly so allied players are never missed.
      try {
        if (window.MP && window.MP.getRemotes) {
          for (const r of (window.MP.getRemotes() || [])) {
            if (r && pool.indexOf(r) < 0) pool.push(r);
          }
        }
      } catch (e) {}
      const out = [];
      for (const f of pool) {
        try {
          if (!f || f === ent || !(f.hp > 0)) continue;
          let allied = false;
          try {
            if (window.Game && window.Game.isAlly) allied = !!window.Game.isAlly(ent, f);
            else allied = (f === G.player || !!(f.inParty || f.isTame || f.isShadowClone));
          } catch (e2) { allied = false; }
          if (!allied) continue;
          if (dist(ent, f) > range) continue;
          out.push(f);
        } catch (e) {}
      }
      return out;
    } catch (e) { return []; }
  }
  // Push one cleansed status onto the foe, preserving the strongest remaining
  // duration seen across the cleansed group. Returns true if it stuck.
  function transferStatusToFoe(foe, pick, srcCopy, now, sid, snm) {
    try {
      if (!foe || foe.hp <= 0) return false;
      if (pick === "slow") {
        const remain = Math.max(800, Math.min(4000, (srcCopy && srcCopy.until ? srcCopy.until - now : 2500)));
        if (window.Status && window.Status.applySlow) return !!window.Status.applySlow(foe, remain, sid, snm);
        foe.slowUntil = window.Time.nowMs() + remain;
        foe.slowFactor = srcCopy && srcCopy.factor ? srcCopy.factor : 0.5;
        return true;
      }
      if (!window.Status) return false;
      const o = srcCopy || {};
      const remainMs = Math.max(800, (o.until ? o.until - now : 8000));
      const base = { srcName: snm, srcId: sid };
      if (pick === "poison") return !!window.Status.apply(foe, "poison", Object.assign({}, base, { pct: o.pct || 0.03, durationMs: remainMs, potency: 1 }));
      if (pick === "bleed") return !!window.Status.apply(foe, "bleed", Object.assign({}, base, { pct: o.pct || 0.025, durationMs: remainMs, potency: 1 }));
      if (pick === "burn") return !!window.Status.apply(foe, "burn", Object.assign({}, base, { dps: o.dps || 4, defDown: o.defDown || 2, durationMs: remainMs, potency: 1 }));
      if (pick === "freeze") return !!window.Status.apply(foe, "freeze", Object.assign({}, base, { duration: Math.max(0.8, remainMs / 1000), potency: 1 }));
      if (pick === "stun") return !!window.Status.apply(foe, "stun", Object.assign({}, base, { duration: Math.max(0.8, remainMs / 1000), potency: 1 }));
      if (pick === "paralyze") return !!window.Status.apply(foe, "paralyze", Object.assign({}, base, { durationMs: remainMs, agiDown: o.agiDown || 3, strDown: o.strDown || 3 }));
      if (pick === "blind") return !!window.Status.apply(foe, "blind", Object.assign({}, base, { durationMs: remainMs, miss: o.miss, sight: o.sight }));
      if (pick === "sunder") return !!window.Status.apply(foe, "sunder", Object.assign({}, base, { durationMs: remainMs, defDown: o.defDown || 3 }));
    } catch (e) {}
    return false;
  }
  function floatText(ent, txt, color) {
    try {
      const G = window.Game && window.Game.G;
      if (G && ent) {
        const x = ent.x ?? ent.gx, y = ent.y ?? ent.gy;
        if (x != null && window.Game && window.Game.addDmgNum) window.Game.addDmgNum(x, y - 0.8, txt, color || "#fff");
      }
    } catch (e) {}
  }
  function puff(ent, color, n) {
    try {
      if (window.Game && window.Game.addParticles && ent) {
        const x = ent.x ?? ent.gx, y = ent.y ?? ent.gy;
        if (x != null) window.Game.addParticles(x, y, color || "#fff", n || 8);
      }
    } catch (e) {}
  }
  // every foe in range, not just the nearest one: the same collected bundle
  // goes to each (transferStatusToFoe per foe; immunities may still resist)
  function nearbyFoes(ent, range) {
    try {
      const G = window.Game && window.Game.G;
      if (!G || !ent) return [];
      let fighters = null;
      try { fighters = window.Game.allFighters ? window.Game.allFighters() : null; } catch (e) { fighters = null; }
      if (!fighters) {
        fighters = [];
        if (G.player) fighters.push(G.player);
        for (const n of (G.npcs || [])) fighters.push(n);
        for (const m of (G.mobs || [])) fighters.push(m);
      }
      const out = [];
      for (const f of fighters) {
        try {
          if (!f || f === ent || !(f.hp > 0)) continue;
          let foe = false;
          try {
            if (window.Game && window.Game.isAlly) foe = !window.Game.isAlly(ent, f);
            else foe = (f.role === "mob" && !f.isTame && !f.inParty);
          } catch (e2) { foe = false; }
          if (!foe) continue;
          if (dist(ent, f) > (range || HUMAN_RANGE)) continue;
          out.push(f);
        } catch (e) {}
      }
      return out;
    } catch (e) { return []; }
  }
  function humanTick(p, now) {
    try {
      if (!p || p.hp <= 0) { p._raceHumanAt = now + HUMAN_INTERVAL; return; }
      if (raceOf(p) !== "human") return;
      if ((p._raceHumanAt || 0) > now) return;
      p._raceHumanAt = now + HUMAN_INTERVAL;
      if (Math.random() >= HUMAN_CHANCE) return;
      const isHero = !!(p && (p.kind === "player" || p === ((window.Game && window.Game.G && window.Game.G.player) || null)));
      const whoTxt = isHero ? "you" : (p.name || "your ally");
      // Collective Immunity: cleanse EVERYTHING from you + every nearby ally,
      // then hand the whole bundle to one nearby enemy.
      const allies = nearbyAllies(p, HUMAN_RANGE);
      const targets = [p];
      for (const a of allies) if (a && targets.indexOf(a) < 0) targets.push(a);
      // snapshot the strongest copy of each status type across the group
      const collected = new Map(); // type -> srcCopy
      for (const t of targets) {
        let have = null;
        try { have = statusEntries(t); } catch (e) { have = null; }
        if (!have || !have.length) continue;
        for (const type of have) {
          let copy = null;
          try {
            if (type === "slow") copy = { type: "slow", until: t.slowUntil, factor: t.slowFactor };
            else if (t.status && t.status[type]) copy = Object.assign({}, t.status[type]);
          } catch (e) { copy = null; }
          if (!copy) copy = {};
          const prev = collected.get(type);
          if (!prev) { collected.set(type, copy); continue; }
          // keep the copy with the longest remaining time so the transfer
          // carries the worst case, not the first one we happened to see
          try {
            const aUntil = copy.until || 0, bUntil = prev.until || 0;
            if (aUntil > bUntil) collected.set(type, copy);
          } catch (e) {}
        }
      }
      if (!collected.size) return;
      // cleansed: brace for the next exchange — 2s of 20% DR
      try { p._raceHumanGuardUntil = now + HUMAN_GUARD_MS; } catch (e) {}
      let heroHad = false;
      try { heroHad = statusEntries(p).length > 0; } catch (e) { heroHad = false; }
      // cleanse first (the transfer never fails the cleanse)
      let cleansedAllies = 0;
      for (const t of targets) {
        try {
          let had = false;
          // live slows cleanse; far-future stamps from a previous session are
          // corrupt, so the cleanse also sweeps them (never reported as had).
          try {
            const _su = t.slowUntil || 0;
            if (_su && (window.Time.liveMs(_su, 60000) || _su - window.Time.nowMs() > 60000)) {
              t.slowUntil = 0; try { delete t.slowFactor; } catch (e) {}
              if (window.Time.liveMs(_su, 60000)) had = true;
            }
          } catch (e) {}
          if (window.Status && t.status) {
            let lst = null;
            try { lst = window.Status.list(t) || []; } catch (e) { lst = null; }
            if (lst && lst.length) { try { if (window.Status.cure(t, lst)) had = true; } catch (e) {} }
          }
          if (t !== p && had) cleansedAllies++;
        } catch (e) {}
      }
      const picks = [...collected.keys()];
      const listTxt = picks.join(", ");
      // "from you + 2 allies" (hero) vs "from NAME + 2 allies" (party member)
      let fromTxt = "from you";
      if (isHero) {
        if (heroHad && cleansedAllies > 0) fromTxt = `from you + ${cleansedAllies} ${cleansedAllies === 1 ? "ally" : "allies"}`;
        else if (!heroHad && cleansedAllies > 0) fromTxt = `from ${cleansedAllies} ${cleansedAllies === 1 ? "ally" : "allies"}`;
      } else {
        fromTxt = `from ${whoTxt}` + (cleansedAllies > 0 ? ` + ${cleansedAllies} ${cleansedAllies === 1 ? "ally" : "allies"}` : "");
      }
      // leave a buff-style chip in the profile card so the proc is visible
      try { p._raceHumanFlash = { until: window.Time.nowMs() + 3500, label: listTxt, allies: cleansedAllies }; } catch (e) {}
      const foes = nearbyFoes(p, HUMAN_RANGE);
      const meta = { poison: "🤢", burn: "🔥", freeze: "❄️", paralyze: "⚡", blind: "🌀", bleed: "🩸", sunder: "💔", stun: "💫", slow: "🐌" };
      if (!foes.length) {
        toast(`🧑 Collective Immunity cleansed ${listTxt} ${fromTxt} (no foe nearby).`);
        puff(p, "#5dd68a", 8);
        for (const t of targets) if (t !== p) puff(t, "#5dd68a", 6);
        return;
      }
      // status credit follows the cleanser (heroes credit "player" for tree
      // XP; party members credit their own id like every other NPC source)
      const sid = (p && p.id && p.id !== "player") ? p.id : "player", snm = p.name || "Hero";
      const passed = [];
      let firstFoe = null;
      for (const foe of foes) {
        if (!firstFoe) firstFoe = foe;
        for (const pick of picks) {
          try {
            if (transferStatusToFoe(foe, pick, collected.get(pick), now, sid, snm)) {
              if (passed.indexOf(pick) < 0) passed.push(pick);
            }
          } catch (e) {}
        }
      }
      const foeTxt = foes.length === 1 ? ((firstFoe && (firstFoe.name || firstFoe.kind)) || "foe") : `${foes.length} foes`;
      if (passed.length) toast(`🧑 Collective Immunity: cleansed ${listTxt} ${fromTxt}, passed ${passed.join(", ")} to ${foeTxt}!`);
      else toast(`🧑 Collective Immunity: cleansed ${listTxt} ${fromTxt} (${foeTxt} resisted).`);
      floatText(p, `${meta[picks[0]] || "✨"} cleansed!`, "#5dd68a");
      for (const t of targets) if (t !== p) puff(t, "#5dd68a", 6);
      for (const foe of foes) {
        try {
          floatText(foe, `${passed.map(k => meta[k] || "☠️").join("")} ${passed.length ? passed.join("+") : picks.join("+")}!`, "#ff8aa0");
          puff(foe, "#ff8aa0", 8);
        } catch (e) {}
      }
      puff(p, "#5dd68a", 8);
    } catch (e) {}
  }
  function kinnaTick(p, now) {
    try {
      if (!p || p.hp <= 0) { p._raceKinnaAt = now + KINNA_INTERVAL; return; }
      if (raceOf(p) !== "kinnatma") return;
      if ((p._raceKinnaAt || 0) > now) return;
      p._raceKinnaAt = now + KINNA_INTERVAL;
      // staying burned stirs the spirit: +1 stack per second while burned
      // (burn itself cannot harm kinnatma — Status.tick/defPenalty + flat
      // burnUntil guards skip the damage/DEF loss, but the status still shows).
      try { if (isKinnaBurning(p)) noteKinnaSurge(p); } catch (eB) {}
      // Independent 75% roll per pool, so at least one usually lands (~63/64
      // when all three are missing) instead of one all-or-nothing flip.
      const hpGain = Math.max(1, Math.round((p.maxHp || 1) * KINNA_FRAC));
      const mpGain = Math.max(1, Math.round((p.maxMp || 0) * KINNA_FRAC));
      const stGain = Math.max(1, Math.round((p.maxStamina || 0) * KINNA_FRAC));
      const needHp = (p.hp || 0) < (p.maxHp || 0), needMp = (p.mp || 0) < (p.maxMp || 0),
        needSt = (p.stamina || 0) < (p.maxStamina || 0);
      if (!needHp && !needMp && !needSt) return;
      let gotHp = false, gotMp = false, gotSt = false;
      if (needHp && Math.random() < KINNA_CHANCE) { p.hp = Math.min(p.maxHp, (p.hp || 0) + hpGain); gotHp = true; }
      if (needSt && Math.random() < KINNA_CHANCE) { p.stamina = Math.min(p.maxStamina || 0, (p.stamina || 0) + stGain); gotSt = true; }
      if (needMp && Math.random() < KINNA_CHANCE) { p.mp = Math.min(p.maxMp || 0, (p.mp || 0) + mpGain); gotMp = true; }
      if (!gotHp && !gotMp && !gotSt) return;
      // leave a buff-style chip in the profile card so the proc is visible
      try { p._raceKinnaFlash = { until: window.Time.nowMs() + 3500, hp: gotHp ? hpGain : 0, mp: gotMp ? mpGain : 0, st: gotSt ? stGain : 0 }; } catch (e) {}
      const mparts = [];
      if (gotHp) mparts.push(`+${hpGain} HP`);
      if (gotSt) mparts.push(`+${stGain} Stamina`);
      if (gotMp) mparts.push(`+${mpGain} MP`);
      floatText(p, mparts.join(" ") + " 🦅", "#7ddf6b");
      puff(p, "#7ddf6b", 6);
    } catch (e) {}
  }
  // Spirit Mend defiance: each stack its own 10s, cap 10, never refreshed —
  // only a new parry/dodge/reflect/negate/burned-hit/burned-second pushes.
  // only a new parry/reflection/negation pushes.
  function pruneKinnaSurge(ent, now) {
    try {
      let arr = ent._kinnaSurgeUntil;
      if (!Array.isArray(arr)) { ent._kinnaSurgeUntil = arr = []; return arr; }
      let w = 0;
      for (let i = 0; i < arr.length; i++) {
        // drop expired AND far-future stamps from a previous page session
        // (a stale stack otherwise reads as a permanent +speed/+dmg buff).
        if (arr[i] > now && arr[i] <= now + 30000) arr[w++] = arr[i];
      }
      arr.length = w;
      return arr;
    } catch (e) { return []; }
  }
  function kinnaSurgeStacks(ent) {
    try {
      if (!ent || ent.hp <= 0) return 0;
      if (raceOf(ent) !== "kinnatma") return 0;
      const arr = pruneKinnaSurge(ent, window.Time.nowMs());
      return Math.max(0, Math.min(KINNA_SURGE_MAX, arr.length));
    } catch (e) { return 0; }
  }
  function kinnaSurgeMult(ent) {
    try {
      const n = kinnaSurgeStacks(ent);
      if (!(n > 0)) return 1;
      return 1 + KINNA_SURGE_STEP * n;
    } catch (e) { return 1; }
  }
  function kinnaSurgeUntil(ent) {
    try {
      const arr = (ent && ent._kinnaSurgeUntil) || [];
      let m = 0;
      for (let i = 0; i < arr.length; i++) if (arr[i] > m) m = arr[i];
      return m;
    } catch (e) { return 0; }
  }
  // Keen eye: kinnatma bearers crit +15% more with physical attacks
  // (melee, bows, thrown, Deep Arts, Shallow Arts — anything with
  // !opts.magic && opts.fam !== "spell"; spells and status ticks excluded).
  // Applied ON TOP of the 33% cap in dealDamage, so physical attacks reach 48%.
  function kinnatmaShallowCritBonus(src, opts) {
    try {
      if (!src || src.hp <= 0) return 0;
      if (!bearerOk(src)) return 0;
      if (raceOf(src) !== "kinnatma") return 0;
      try {
        opts = opts || {};
        if (opts.isStatus) return 0;
        if (!!opts.magic || opts.fam === "spell") return 0;
      } catch (e) {}
      return KINNA_SHALLOW_CRIT;
    } catch (e) { return 0; }
  }
  // Alias under the new name (same function — old shallow name kept for compat).
  function kinnatmaCritBonus(src, opts) {
    try { return kinnatmaShallowCritBonus(src, opts); } catch (e) { return 0; }
  }
  function noteKinnaSurge(src) {
    try {
      if (!src || src.hp <= 0) return;
      if (!bearerOk(src)) return;
      if (raceOf(src) !== "kinnatma") return;
      const now = window.Time.nowMs();
      const arr = pruneKinnaSurge(src, now);
      arr.push(now + KINNA_SURGE_MS);
      while (arr.length > KINNA_SURGE_MAX) arr.shift();
      // every stirred stack knits the spirit back together: mend 10% max HP
      try {
        if ((src.hp || 0) < (src.maxHp || 0)) {
          const gain = Math.max(1, Math.round((src.maxHp || 0) * KINNA_SURGE_HEAL_FRAC));
          src.hp = Math.min(src.maxHp, (src.hp || 0) + gain);
          try { src._raceKinnaSurgeFlash = { until: window.Time.nowMs() + 2500, hp: gain }; } catch (eF) {}
          floatText(src, `+${gain} 🦅`, "#7ddf6b");
          puff(src, "#7ddf6b", 4);
        }
      } catch (eH) {}
    } catch (e) {}
  }
  // a landed direct hit on an already-burning foe stirs the spirit too
  // (status ticks never count — steel or spell, same direct-hit gate as the
  // grenouille/shin hooks). Runs after the blow's burn application, so a
  // fire hit that ignites its victim stirs on the same blow.
  // burn immunity: kinnatma bearers take no negative burn effects (no tick
  // damage, no DEF loss) — the status itself still applies and shows, and every
  // second spent burned stirs +1 surge stack (via kinnaTick) on top.
  function kinnatmaIgnoresBurn(ent) {
    try {
      if (!ent || ent.hp <= 0) return false;
      if (raceOf(ent) !== "kinnatma") return false;
      return bearerOk(ent);
    } catch (e) { return false; }
  }
  function isKinnaBurning(tgt) {
    try {
      if (!tgt || tgt.hp <= 0) return false;
      if (window.Status && window.Status.has && window.Status.has(tgt, "burn")) return true;
    } catch (e) {}
    try { if (window.Time.liveMs(tgt.burnUntil, 120000)) return true; } catch (e) {}
    return false;
  }
  function noteKinnaBurnHit(src, tgt, opts) {
    try {
      if (!src || src.hp <= 0) return;
      if (!tgt) return;
      if (!bearerOk(src)) return;
      if (raceOf(src) !== "kinnatma") return;
      if (opts && opts.isStatus) return;
      if (!isKinnaBurning(tgt)) return;
      noteKinnaSurge(src);
    } catch (e) {}
  }
  function tickPlayer(p) {
    try {
      if (!p || p.hp <= 0) return;
      const now = window.Time.nowMs();
      if ((p._raceHumanAt || 0) === 0) p._raceHumanAt = now + HUMAN_INTERVAL;
      if ((p._raceKinnaAt || 0) === 0) p._raceKinnaAt = now + KINNA_INTERVAL;
      if ((p._raceShinAt || 0) === 0) p._raceShinAt = now + SHIN_STATUS_INTERVAL;
      humanTick(p, now);
      kinnaTick(p, now);
      shinTick(p, now);
      woseStillTick(p, now);
    } catch (e) {}
  }
  // ---------- NPC-only demon races (succubus/infernal/hellbeast/doom) ----------
  // Small blood passives that stack with (never replace) the civilized role
  // heritage: a hell-born healer of hellbeast blood still gets the hide, a
  // civilized succubus gets allure twice (blood + training). Read live in
  // combat like every other racial voice (hooks wired in game.js dealDamage
  // + Entities.dodgeChance).
  function demonKindOf(ent) {
    try {
      const r = raceOf(ent);
      if (r === "succubus" || r === "infernal" || r === "hellbeast" || r === "doom") return r;
    } catch (e) {}
    return null;
  }
  // Allure: blows slide off a succubus (+6% dodge, stacks with heritage).
  function demonDodgeBonus(ent) {
    try {
      if (!ent || ent.hp <= 0) return 0;
      if (!bearerOk(ent)) return 0;
      return demonKindOf(ent) === "succubus" ? 0.06 : 0;
    } catch (e) { return 0; }
  }
  // Furnace Blood (+10% fire dealt) + Dread Execution (+10% vs <half HP).
  function demonDealtMult(src, opts, tgt) {
    try {
      if (!src || src.hp <= 0) return 1;
      if (!bearerOk(src)) return 1;
      const k = demonKindOf(src);
      if (!k) return 1;
      if (k === "infernal") {
        const el = String((opts && opts.el) || "physical").toLowerCase();
        if (el === "fire") return 1.1;
        return 1;
      }
      if (k === "doom") {
        try {
          const t = tgt || (opts && opts.tgt);
          if (t && (t.hp || 0) < (t.maxHp || 0) * HUMAN_EXECUTE_HP) return 1.1;
        } catch (e) {}
        return 1;
      }
    } catch (e) { return 1; }
    return 1;
  }
  // Beasthide: physical blows against a hellbeast deal −5%.
  function demonTakenMult(tgt, opts) {
    try {
      if (!tgt || tgt.hp <= 0) return 1;
      if (demonKindOf(tgt) !== "hellbeast") return 1;
      if (opts && (opts.magic || opts.fam === "spell")) return 1;
      return 0.95;
    } catch (e) { return 1; }
  }
  // ---------- NPC-only angel races (dawn/choir/seraph/scroll) ----------
  // Same shape as the demon blood above, dawn-side mirror: a heaven-born
  // healer of seraph blood still wards, a dawn angel gets dawnfire twice
  // (blood + heritage). Read live in combat like every other racial voice
  // (hooks wired in game.js dealDamage + Entities.dodgeChance).
  function angelKindOf(ent) {
    try {
      const r = raceOf(ent);
      if (r === "dawn" || r === "choir" || r === "seraph" || r === "scroll") return r;
    } catch (e) {}
    return null;
  }
  // Evasive Grace: blows slide past a choir angel (+6% dodge, stacks with heritage).
  function angelDodgeBonus(ent) {
    try {
      if (!ent || ent.hp <= 0) return 0;
      if (!bearerOk(ent)) return 0;
      return angelKindOf(ent) === "choir" ? 0.06 : 0;
    } catch (e) { return 0; }
  }
  // Dawnfire Blood (+10% holy dealt) + Final Marginalia (+10% vs <half HP).
  function angelDealtMult(src, opts, tgt) {
    try {
      if (!src || src.hp <= 0) return 1;
      if (!bearerOk(src)) return 1;
      const k = angelKindOf(src);
      if (!k) return 1;
      if (k === "dawn") {
        const el = String((opts && opts.el) || "physical").toLowerCase();
        if (el === "holy") return 1.1;
        return 1;
      }
      if (k === "scroll") {
        try {
          const t = tgt || (opts && opts.tgt);
          if (t && (t.hp || 0) < (t.maxHp || 0) * HUMAN_EXECUTE_HP) return 1.1;
        } catch (e) {}
        return 1;
      }
    } catch (e) { return 1; }
    return 1;
  }
  // Seraphward: physical blows against a seraph deal −5%.
  function angelTakenMult(tgt, opts) {
    try {
      if (!tgt || tgt.hp <= 0) return 1;
      if (angelKindOf(tgt) !== "seraph") return 1;
      if (opts && (opts.magic || opts.fam === "spell")) return 1;
      return 0.95;
    } catch (e) { return 1; }
  }
  // ---------- civilized demon + angel heritage (NPC-side racial bonuses) ----------
  // Every civilized demon role and every angel role carries its own heritage:
  // a level-scaling body (% of the NPC's own base stats, re-applied on every
  // level-up like the appearance-race bonus) plus ONE signature passive.
  // Applied by Entities.syncNpcRace to NPCs, party members and slaves alike
  // (heroes can't be these roles). Keys ending in Pct are fractions of base.
  const HERITAGE_STATS = {
    civilized_succubus: { maxMpPct: 0.15, matkPct: 0.10 },
    "mistress of pride": { maxMpPct: 0.15, matkPct: 0.10 },
    "mistress of envy": { maxMpPct: 0.15, matkPct: 0.10 },
    "mistress of greed": { maxMpPct: 0.15, matkPct: 0.10 },
    "mistress of gluttony": { maxMpPct: 0.15, matkPct: 0.10 },
    "mistress of lust": { maxMpPct: 0.15, matkPct: 0.10 },
    "mistress of sloth": { maxMpPct: 0.15, matkPct: 0.10 },
    "mistress of wrath": { maxMpPct: 0.15, matkPct: 0.10 },
    civilized_infernal: { maxHpPct: 0.12, atkPct: 0.10 },
    civilized_hellbeast: { maxHpPct: 0.10, defPct: 0.12 },
    civilized_doom: { maxHpPct: 0.15, defPct: 0.08 },
    hell_priest: { maxMpPct: 0.15, matkPct: 0.08 },
    hell_merchant: { maxMpPct: 0.10, spd: 0.2 },
    hell_guard: { maxHpPct: 0.12, defPct: 0.10 },
    dawn_angel: { maxHpPct: 0.10, matkPct: 0.10 },
    choir_angel: { maxMpPct: 0.15, matkPct: 0.08 },
    seraph_guard: { maxHpPct: 0.12, defPct: 0.10 },
    scroll_angel: { maxMpPct: 0.12, matkPct: 0.12 },
    angel_guard: { maxHpPct: 0.08, defPct: 0.08, spd: 0.2 },
    angel_merchant: { maxMpPct: 0.10, spd: 0.1 },
    angel_priest: { maxMpPct: 0.15, matkPct: 0.10 },
    heavendweller: { maxHpPct: 0.05, maxMpPct: 0.05 },
  };
  const HERITAGE_ABILITY = {
    civilized_succubus: "Siren's Allure — +8% dodge. Slippery even asleep.",
    "mistress of pride": "Siren's Allure — +8% dodge. Slippery even asleep.",
    "mistress of envy": "Siren's Allure — +8% dodge. Slippery even asleep.",
    "mistress of greed": "Siren's Allure — +8% dodge. Slippery even asleep.",
    "mistress of gluttony": "Siren's Allure — +8% dodge. Slippery even asleep.",
    "mistress of lust": "Siren's Allure — +8% dodge. Slippery even asleep.",
    "mistress of sloth": "Siren's Allure — +8% dodge. Slippery even asleep.",
    "mistress of wrath": "Siren's Allure — +8% dodge. Slippery even asleep.",
    civilized_infernal: "Infernal Heart — immune to burn, +20% fire damage dealt.",
    civilized_hellbeast: "Beasthide — takes 8% less physical damage.",
    civilized_doom: "Doomward — below 30% HP, +50% DEF.",
    hell_priest: "Ashen Liturgy — healing done +25%.",
    hell_merchant: "Soul Broker — your party trades 10% better everywhere.",
    hell_guard: "Warden's Vigil — nearby allies take 10% less damage.",
    dawn_angel: "Dawnbreak — +25% holy damage dealt.",
    choir_angel: "Choir Eternal — healing done +25%; their Heal also cleanses.",
    seraph_guard: "Aegis of Dawn — nearby allies take 12% less damage.",
    scroll_angel: "Forbidden Marginalia — +12% spell damage dealt.",
    angel_guard: "Vigilant Feather — +6% dodge.",
    angel_merchant: "Tithe of Light — your party trades 10% better everywhere.",
    angel_priest: "Benediction — heals on targets below 30% HP are 60% stronger.",
    heavendweller: "Meadow Calm — slowly mends HP and MP.",
  };
  const HERITAGE_DESC = {
    civilized_succubus: "Hell townsfolk — graceful, charming, and very hard to hit (+10% MATK, +15% MP; +8% dodge).",
    "mistress of pride": "Mistress of Sin — enthroned warlord walking at your side (+10% MATK, +15% MP; +8% dodge).",
    "mistress of envy": "Mistress of Sin — enthroned warlord walking at your side (+10% MATK, +15% MP; +8% dodge).",
    "mistress of greed": "Mistress of Sin — enthroned warlord walking at your side (+10% MATK, +15% MP; +8% dodge).",
    "mistress of gluttony": "Mistress of Sin — enthroned warlord walking at your side (+10% MATK, +15% MP; +8% dodge).",
    "mistress of lust": "Mistress of Sin — enthroned warlord walking at your side (+10% MATK, +15% MP; +8% dodge).",
    "mistress of sloth": "Mistress of Sin — enthroned warlord walking at your side (+10% MATK, +15% MP; +8% dodge).",
    "mistress of wrath": "Mistress of Sin — enthroned warlord walking at your side (+10% MATK, +15% MP; +8% dodge).",
    civilized_infernal: "Hell townsfolk — furnace-blooded brawlers (+10% ATK, +12% HP; burn-immune, +20% fire damage).",
    civilized_hellbeast: "Hell townsfolk — thick-hided shock troops (+12% DEF, +10% HP; −8% physical damage taken).",
    civilized_doom: "Hell townsfolk — juggernauts that dig in when dying (+8% DEF, +15% HP; +50% DEF under 30% HP).",
    hell_priest: "Hell clergy — ashen menders (+8% MATK, +15% MP; healing done +25%).",
    hell_merchant: "Hell traders — their contacts honor your party (+10% MP; 10% better prices for your party).",
    hell_guard: "Hell watch — living walls (+10% DEF, +12% HP; nearby allies take −10% damage).",
    dawn_angel: "Angels of the dawn court (+10% MATK, +10% HP; +25% holy damage).",
    choir_angel: "Angel choristers — their mend carries the hymn (+8% MATK, +15% MP; healing +25%, Heal cleanses).",
    seraph_guard: "Pantheon guard — dawn-forged shields (+10% DEF, +12% HP; nearby allies take −12% damage).",
    scroll_angel: "Angel scholars — the margins bite back (+12% MATK, +12% MP; +12% spell damage).",
    angel_guard: "Angel watch — swift feathers (+8% DEF, +8% HP; +6% dodge).",
    angel_merchant: "Angel traders — tithe-flows favor your party (+10% MP; 10% better prices for your party).",
    angel_priest: "Angel clergy — last light for the dying (+10% MATK, +15% MP; heals ×1.6 under 30% HP).",
    heavendweller: "Ordinary heaven folk — no martial frame, just meadow-calm (+5% HP/MP; slow regen).",
  };
  function heritageOf(ent) {
    try {
      const r = (ent && typeof ent.role === "string") ? ent.role : null;
      if (r && HERITAGE_STATS[r]) return r;
    } catch (e) {}
    return null;
  }
  // dodge voices (stack with Luck dodge in Entities.dodgeChance)
  function heritageDodgeBonus(ent) {
    try {
      const h = heritageOf(ent);
      if (h === "civilized_succubus") return 0.08;
      if (h && h.indexOf("mistress of ") === 0) return 0.08;
      if (h === "angel_guard") return 0.06;
    } catch (e) {}
    return 0;
  }
  // Doomward: +50% DEF while HP is below 30% (applied in combatDef)
  function doomWardMult(ent) {
    try {
      if (heritageOf(ent) !== "civilized_doom") return 1;
      if (!(ent.maxHp > 0) || !((ent.hp || 0) < ent.maxHp * 0.3)) return 1;
      return 1.5;
    } catch (e) { return 1; }
  }
  // damage-dealt voices (applied in dealDamage)
  function heritageDealtMult(src, opts) {
    try {
      if (!src) return 1;
      const h = heritageOf(src);
      if (!h) return 1;
      const el = String((opts && opts.el) || "physical").toLowerCase();
      const magic = !!(opts && (opts.magic || opts.fam === "spell"));
      if (h === "civilized_infernal" && el === "fire") return 1.2;
      if (h === "dawn_angel" && el === "holy") return 1.25;
      if (h === "scroll_angel" && magic) return 1.12;
    } catch (e) {}
    return 1;
  }
  // damage-taken voices: beasthide + guard cover (applied in dealDamage)
  function heritageTakenMult(tgt, opts) {
    try {
      if (!tgt || !(tgt.hp > 0)) return 1;
      let m = 1;
      if (heritageOf(tgt) === "civilized_hellbeast" && !(opts && (opts.magic || opts.fam === "spell"))) m *= 0.92;
      const cover = guardCoverMult(tgt);
      if (cover && cover !== 1) m *= cover;
    return m;
    } catch (e) { return 1; }
  }
  // guard cover: the best nearby allied guard's vigil (no stacking)
  function guardCoverMult(tgt) {
    try {
      const G = window.Game && window.Game.G;
      if (!G || !tgt || !(tgt.hp > 0)) return 1;
      let best = 1;
      const consider = (g) => {
        try {
          if (!g || g === tgt || !(g.hp > 0)) return;
          const h = heritageOf(g);
          if (h !== "hell_guard" && h !== "seraph_guard") return;
          let allied = false;
          try {
            if (window.Game && window.Game.isAlly) allied = !!window.Game.isAlly(g, tgt);
            else allied = (g.inParty && tgt.inParty) || (g === G.player) || (tgt === G.player);
          } catch (e2) { allied = false; }
          if (!allied) return;
          if (dist(g, tgt) > AURA_RANGE) return;
          const v = (h === "seraph_guard") ? 0.88 : 0.9;
          if (v < best) best = v;
        } catch (e) {}
      };
      if (G.player) consider(G.player);
      for (const n of (G.npcs || [])) { if (n && n.hp > 0) consider(n); }
      try {
        if (window.MP && window.MP.getRemotes) {
          for (const r of (window.MP.getRemotes() || [])) { if (r && r.hp > 0) consider(r); }
        }
      } catch (e) {}
      return best;
    } catch (e) { return 1; }
  }
  // healing-done voices (applied at every heal site via healDoneMult)
  function healDoneMult(caster, target) {
    try {
      if (!caster) return 1;
      const h = heritageOf(caster);
      if (!h) return 1;
      if (h === "choir_angel" || h === "hell_priest") return 1.25;
      if (h === "angel_priest") {
        try {
          if (target && target.maxHp > 0 && (target.hp || 0) < target.maxHp * 0.3) return 1.6;
        } catch (e) {}
        return 1;
      }
    } catch (e) {}
    return 1;
  }
  function choirCleanses(caster) {
    try { return heritageOf(caster) === "choir_angel"; } catch (e) { return false; }
  }
  // Infernal Heart: furnace blood never catches fire
  function burnImmuneEnt(ent) {
    try { return heritageOf(ent) === "civilized_infernal"; } catch (e) { return false; }
  }
  // party trade voices: a broker / tithe-taker in the party bends every price
  function partyTradeDiscount() {
    try {
      const G = window.Game && window.Game.G;
      if (!G) return 1;
      for (const n of (G.npcs || [])) {
        try {
          if (!n || !n.inParty || !(n.hp > 0)) continue;
          const h = heritageOf(n);
          if (h === "hell_merchant" || h === "angel_merchant") return 0.9;
        } catch (e) {}
      }
    } catch (e) {}
    return 1;
  }
  // per-tick racial clock for party members/NPCs: human cleanse + kinnatma
  // mend run on their own clocks, plus heavendweller meadow-calm regen
  function tickPartyMember(n) {
    try {
      if (!n || n.hp <= 0) return;
      const now = window.Time.nowMs();
      if ((n._raceHumanAt || 0) === 0) n._raceHumanAt = now + HUMAN_INTERVAL;
      if ((n._raceKinnaAt || 0) === 0) n._raceKinnaAt = now + KINNA_INTERVAL;
      if ((n._raceShinAt || 0) === 0) n._raceShinAt = now + SHIN_STATUS_INTERVAL;
      humanTick(n, now);
      kinnaTick(n, now);
      shinTick(n, now);
      woseStillTick(n, now);
      // Meadow Calm: ordinary heaven folk knit +3% HP/MP every 3s
      try {
        if (heritageOf(n) === "heavendweller") {
          if ((n._raceMeadowAt || 0) > now) return;
          n._raceMeadowAt = now + 3000;
          const hg = Math.max(1, Math.round((n.maxHp || 1) * 0.03));
          const mg = Math.max(1, Math.round((n.maxMp || 0) * 0.03));
          if ((n.hp || 0) < (n.maxHp || 0) || (n.mp || 0) < (n.maxMp || 0)) {
            n.hp = Math.min(n.maxHp, (n.hp || 0) + hg);
            n.mp = Math.min(n.maxMp || 0, (n.mp || 0) + mg);
            floatText(n, `+${hg} 🌅`, "#bfe9ff");
          }
        }
      } catch (e) {}
    } catch (e) {}
  }
  // Momentary proc indicators for the HUD profile card: humanTick/kinnaTick
  // stamp a flash on the player, and this turns it into buff-style chips
  // (green, alongside the red status chips). Flash stamps are
  // window.Time.nowMs()-based, so a stamp saved in a previous page session can
  // sit far in the future after load (the old "24m" chip) — only trust stamps
  // within a sane near-term window. Collective Immunity is a passive: its
  // chip carries no countdown.
  function flashChips(ent) {
    const out = [];
    try {
      if (!ent || !(ent.hp > 0)) return out;
      const now = window.Time.nowMs();
      const fresh = (u, maxMs) => typeof u === "number" && u > now && (u - now) <= maxMs;
      const hf = ent._raceHumanFlash;
      if (hf && fresh(hf.until, 10000)) {
        const allyTxt = (hf.allies | 0) > 0 ? ` + ${hf.allies | 0} ${((hf.allies | 0) === 1) ? "ally" : "allies"}` : "";
        out.push({ kind: "buff", fx: "race:immunity", name: "🧑 Collective Immunity",
          sub: `cleansed ${hf.label || "a status"}${allyTxt}` });
      }
      const kf = ent._raceKinnaFlash;
      if (kf && fresh(kf.until, 10000)) {
        const bits = [];
        if (kf.hp > 0) bits.push(`+${kf.hp} HP`);
        if (kf.st > 0) bits.push(`+${kf.st} Stamina`);
        if (kf.mp > 0) bits.push(`+${kf.mp} MP`);
        out.push({ kind: "buff", fx: "race:mend", name: "🦅 Spirit Mend",
          sub: bits.length ? bits.join(" ") + " restored" : "restored HP and mana", until: kf.until });
      }
      // Shin Arcane of the Hated: live stacks + what they mean right now
      try {
        const n = hatedStacks(ent);
        const hu = hatedUntil(ent);
        if (n > 0 && fresh(hu, 15000)) {
          const hatedDealt = hatedDealtMult(ent);
          const hatedTaken = hatedTakenMult(ent, { magic: true });
          out.push({ kind: "buff", fx: "race:hated", name: `🔥 Arcane of the Hated x${n}`,
            sub: hatedTaken < 0 ? `spells x${hatedDealt.toFixed(1)}, spells mend x${(-hatedTaken).toFixed(2)} 💚` : `spells x${hatedDealt.toFixed(1)}, taken spells x${hatedTaken.toFixed(2)}`, until: hu });
        }
      } catch (e) {}
      // Quan Shellblitz: live shell stacks + what they mean right now
      try {
        const qn = quanShellStacks(ent);
        const qu = quanShellUntil(ent);
        if (qn > 0 && fresh(qu, 15000)) {
          out.push({ kind: "buff", fx: "race:shell", name: `🦐 Shellblitz x${qn}`,
            sub: `physical DEF x${(1 + QUAN_DEF_STEP * qn).toFixed(1)} (shell stacks)`, until: qu });
        }
        const qi = quanImmuneUntil(ent);
        if (quanImmuneActive(ent) && fresh(qi, 15000)) {
          out.push({ kind: "buff", fx: "race:shell-immune", name: "🦐 Shellblitz (immune)",
            sub: "ignores ordinary steel — crits punch through (shell holds)", until: qi });
        }
      } catch (e) {}
      // Wose Old Bark: guard stacks + stillness regen + parry mend flashes
      try {
        const wn = woseGuardStacks(ent);
        const wu = woseGuardUntil(ent);
        if (wn > 0 && fresh(wu, 15000)) {
          out.push({ kind: "buff", fx: "race:bark", name: `🌳 Old Bark x${wn}`, sub: woseStillActive(ent) ? `DEF/SDEF x${(+woseGuardMult(ent).toFixed(2))}, −50% damage, 20% reflect (struck + rooted)` : `DEF/SDEF x${(+woseGuardMult(ent).toFixed(2))}, −30% damage, 20% reflect (struck)`, until: wu });
        } else if (woseStillActive(ent)) {
          out.push({ kind: "buff", fx: "race:roots", name: "🌳 Old Bark (rooted)", sub: "−20% damage taken (holding still)", secs: "" });
        }
        const wf = ent._raceWoseFlash;
        if (wf && fresh(wf.until, 10000)) {
          out.push({ kind: "buff", fx: "race:roots", name: "🌳 Old Bark (rooted)",
            sub: `+${wf.hp || 0} HP from stillness`, until: wf.until });
        }
        const pf = ent._raceWoseParryFlash;
        if (pf && fresh(pf.until, 10000)) {
          out.push({ kind: "buff", fx: "race:bark", name: "🌳 Old Bark (parry)",
            sub: `+${pf.hp || 0} HP mended (parry)`, until: pf.until });
        }
      } catch (e) {}
    } catch (e) {}
    return out;
  }
  return {
    HUMAN_INTERVAL, HUMAN_CHANCE, HUMAN_RANGE, HUMAN_AFFLICTED_MULT, HUMAN_EXECUTE_MULT, HUMAN_EXECUTE_HP, HUMAN_GUARD_MS, HUMAN_GUARD_TAKEN, KINNA_INTERVAL, KINNA_CHANCE, KINNA_FRAC, KINNA_SURGE_MAX, KINNA_SURGE_MS, KINNA_SURGE_STEP, KINNA_PARRY_FLOOR,
    GRENOUILLE_SLOWED_MULT, GRENOUILLE_FROZEN_MULT, GRENOUILLE_BOTH_MULT, GRENOUILLE_HASTE_MULT, GRENOUILLE_HASTE_MS, GRENOUILLE_SLOWED_REMAINHP, GRENOUILLE_FROZEN_REMAINHP, GRENOUILLE_CRIT_BONUS, GRENOUILLE_SLOW_MULT, GRENOUILLE_SHRED_STEP, GRENOUILLE_SHRED_MS, GRENOUILLE_SHRED_MIN, GRENOUILLE_SHRED_MAX, WEREWOLF_TIERS, AURA_RANGE,
    SHIN_MAX, SHIN_MS, SHIN_STATUS_INTERVAL, SHIN_DEALT_STEP, SHIN_TAKEN_STEP, SHIN_DEALT_MAX, SHIN_TAKEN_MIN, QUAN_MAX, QUAN_MS, QUAN_DEF_STEP, QUAN_CHIP_2, QUAN_CHIP_3, QUAN_CHIP_4, QUAN_PHYS_CAP_FRAC, QUAN_IMMUNE_MS, QUAN_IMMUNE_HIT_FRAC, WOSE_GUARD_MULT, WOSE_GUARD_STEP, WOSE_GUARD_MAX, WOSE_GUARD_MS, WOSE_STILL_MS, WOSE_STILL_FRAC,
    WOSE_GUARD_TAKEN, WOSE_STILL_TAKEN, WOSE_BOTH_TAKEN, WOSE_PARRY_HEAL, WOSE_REFLECT_FRAC, WOSE_STUN_MULT, QUAN_MEND_CHANCE, QUAN_MEND_FRAC,
    USAGHITO_MEND_FRAC, USAGHITO_MEND_RANGE,
    raceOf, isRace, playerRace, werewolfFuryActive, werewolfTier, werewolfMult, werewolfStamFrac, werewolfLeechFrac, werewolfIgnoresBlindMiss, werewolfExecuteBonus, WEREWOLF_EXECUTE_FRAC, isSlowed, isFrozen, grenouilleDmgMult, grenouilleRemainingHpBonus, grenouilleHasteMult, grenouilleCritBonus, grenouilleSlowMult, grenouilleShredStacks, grenouilleShredUntil, grenouilleShredMult, noteGrenouilleShred,
    humanDmgMult, humanTakenMult, humanStatusCount,
    noteGrenouilleHit, quansalbarUnarmed, noteQuansalbarMend, unarmedSpeedMult, lukOverOf, auraLukOver, effectiveLukOver,
    effectiveCritChance, effectiveCritMult, effectiveDodge, chaValueOf, auraChaBonus, effectiveChaBonus, USAGHITO_SELF_CHA_MULT, tickPlayer, nearestFoe, nearbyAllies, nearbyFoes, flashChips,
    isHealingSpell, usaghitoMendFrac, noteUsaghitoBlessing,
    hatedStacks, hatedUntil, noteHatedHit, hatedDealtMult, hatedTakenMult, shinIgnoresBlindMiss, bearerOk, kinnaSurgeStacks, kinnaSurgeUntil, kinnaSurgeMult, noteKinnaSurge, noteKinnaBurnHit, kinnatmaIgnoresBurn, isKinnaBurning, kinnatmaShallowCritBonus, kinnatmaCritBonus, KINNA_SHALLOW_CRIT, KINNA_SURGE_HEAL_FRAC,
    quanShellStacks, quanShellUntil, noteQuanShell, quanDefMult, quanCapPhysical, quanTakenCap, quanImmuneActive, quanImmuneUntil, quanNotePhysicalHit,
    woseGuardActive, woseGuardMult, woseGuardStacks, woseGuardUntil, woseStillActive, woseTakenMult, woseReflectFrac, noteWoseHit, noteWoseParry, woseStunMult, woseStunDur,
    demonKindOf, demonDodgeBonus, demonDealtMult, demonTakenMult,
    angelKindOf, angelDodgeBonus, angelDealtMult, angelTakenMult,
    HERITAGE_STATS, HERITAGE_ABILITY, HERITAGE_DESC, heritageOf, heritageDodgeBonus, doomWardMult,
    heritageDealtMult, heritageTakenMult, guardCoverMult, healDoneMult, choirCleanses, burnImmuneEnt,
    partyTradeDiscount, tickPartyMember,
  };
})();
