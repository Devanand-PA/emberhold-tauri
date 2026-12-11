/* ArenaSim6 — DAGGER/FEINT/DISCIPLES-BUILDS hero-race 1v1 tournament harness, v3 (gren frostbite slow).
 *
 * WHAT THIS IS
 *   Face-tank duels (no movement/range/mana costs; infinite MP) between
 *   hero-equivalent fighters built from LIVE game formulas (game v356,
 *   verified in source 2026-11-29). Replays the 8-race round-robin at
 *   lv1 (no gear, zero ranks), lv30 (steel, partial ranks), lv70 (dragonbone
 *   maxed: gear x3.5 + maxed ranks), lv100 (dawnstone maxed). N=100 per pairing
 *   INCLUDING mirrors. Reports full W-D-L tables.
 *
 * WHAT IT MIRRORS (SRC tags = live file/line-shape, values pinned in GEAR/RANKS)
 *   - src/world/entities.js recalcDerived/equipBonuses: base HP40 ATK8 MATK8 DEF3
 *     SDEF3, +(stat-5)*10; armor-slot DEF spills to SDEF; shield guard +1/rank
 *     (+2 aegis); armor/robe/kasaya/habitus tree flats; gear upgrades +50%/level
 *     x5 max = 3.5x on weapon/armor/shield ("maxed" bands; trinkets never upgrade).
 *   - Weapon ATK: round((WTYPE.base*MAT.mult + MELEE_FLAT)*(1+TYPE_DMG_BONUS)).
 *   - Strike: ATK*1.25*strM*ringPhys*kasayaMult -> finishHit(raw,DEF): (raw-DEF*0.55)
 *     *variance; then combatDmg: x tierMult x dmgTypeMult x famDmg x ring AGAIN
 *     (double-dip, live meleeMult+strikeDmg both read ring) x weaponMeleeMult
 *     (1+0.08r, capstone 1.25, execute 1+0.15r vs <30% HP). Heroes carry no mob
 *     kind, so dmgTypeMult = 1 in hero-vs-hero duels (no triangle).
 *   - Fireball: MATK*2.0*spellPowerMult -> finishHit vs SDEF. spellPowerMult =
 *     (1+0.15pot+0.08sur) x lukM x wielded wand/staff tree x hotbar staff power
 *     x ring x habitus. Fireball mastery = range + 6s burn (NO damage).
 *     CD = 2.0*(1-0.08sur)*0.8mas*agiCd*quicken.
 *   - DUAL BURN: (a) flat burnUntil 4s (6s mastery): 2 dmg/0.8s unmitigated;
 *     (b) 35% status burn: dps=round(4*spellPow), defDown=round(2*spellPow), LONG
 *     (whole duel), 1s ticks via physical pipeline (dodgeable, DEF-mitigated,
 *     crittable). Burn defDown lowers DEF/SDEF while burning.
 *   - Parry (auto only): instinct 4%/rank +5% master (steel 4%, maxed 17%; wose
 *     hero uses instinct too — 12% is the NPC branch). Cuts: shield
 *     1/20*parryMult*0.9^bulwark*0.5perfect; weapon 1/10; fists 1/5.
 *     parryMults: steel .8, dragonbone .2, dawnstone .08. Rebound 8%/rank half
 *     (aegis: full +25% chance); wose 20% splinter on EVERY parry.
 *   - Wose: guard stacks on every taken hit (DEF/SDEF 1.5x-3x, taken .7; still .8; both .5;
 *     duelists always still); parry mends 30% max; still ticks +20% max/3s.
 *   - Kinna 2s/75%/15%; usag heal-weave proxy 32.5%/12s (Heal+Blassing, since
 *     duelists otherwise cast no heals); quan mend 50%/+5% per landed unarmed
 *     hit, drive leech 10/20/30% w/ 1s ICD, focus +8%crit/+3%dodge/rank; wolf
 *     ATK mult tiered on own HP (melee ONLY — combatMatk has no wolf factor),
 *     leech on physical direct only; human +20% while foe afflicted (dynamic);
 *     gren slow/haste = 0 (no slow source in a fireball duel — honest zero);
 *     shin stacks DOUBLE on hostile magic hits (2x5s each, cap 10): dealt min(3,1+.2n)
 *     SPELLS only, taken max(-.5,1-.15n) SPELLS only (negative = mend); adds +1/s while afflicted (V373.3: inline caller pushes removed as double-count — spells push exactly 2 via noteShinHit);
 *     human cleanse 10s/50% clears own burn (foe-transfer skipped).
 *   - Crit 5%+2%/pt, mult 1.8+1%/pt; dodge .5%/pt cap .95 (+fleet/focus);
 *     resists capped .05 total; dealDamage order: flat DEF*0.4 subtract, then
 *     v350 percentage cut amount/(amount+DEF*1.5); wose taken; parry last.
 *   - Echoes: twin/flurry 15%/rank @.6 (.8 capstone); crescent every 5th (4th)
 *     wave .6/.8/1.0; snapback every 6th (4th) @.6; staff echo = MP refund
 *     (worthless, infinite MP — ignored).
 *
 * V5 DELTA (v360.0, 2026-11-29, per user):
 *   - Werewolf: light-garb + DAGGER (steel/dragon), switching to SWORD + light-garb
 *     at dawn (user: sword once agility caps / sword swing catches up; dagger has no
 *     role after that). Daggers tree modeled live (fang +8%/rank, backstab +8% crit/
 *     rank, fleet +3% dodge/rank while dagger wielded, venom 15%/rank poison 3%/s,
 *     assassin +25% + crits poison). Hammer sunder/shatter/concuss gone with hammer.
 *   - Feint Attack (dragon Were only): deed-gated dagger art; 3 dashes (4 mastery)
 *     x 8x strike-scaled blows x techArtMult (1+0.15pot+0.08surge), dodge/parry per
 *     dash, venom riders, fires once at t=0 and closes distance (melee unlock -> 0).
 *     Dawn sword-Were CANNOT feint (live: wrong-weapon casts fizzle; dagger required).
 *   - Disciples of Shadow (dragon/dawn Quan): pre-cast; count 2+mastery+(surge3?1:0)
 *     (maxed = 4), each 50% HP + 50%x art-ranks damage (cloneDmgMult). Headless model:
 *     single HP pool x(1+0.5N) (target-dilution as bulk) and ALL direct damage
 *     x(1+N*dmgMult) (each clone casts every move once then brawls at cloneDmg).
 *     Requires bare fists (satisfied). Steel Quan predates the art (no clones).
 *   - Answers user: v1-v4 Quan NEVER used Disciples (palm-lock + mend/drive only).
 * V6 DELTA (v361.0): arts for all physicals, shield art to wose, cataclysms to
 *   casters, shallows+mids to mixed, pure-dagger Were, parry on all direct hits.
 *   Dragon/dawn only (deed-gated; steel predates all arts). See header.
 * V369 DELTA (v369.0, per user): Quan Shellblitz shell - every landed physical
 *   direct hit pushes a 5s DEF stack (+50% each, cap 4 = 3x DEF, oldest
 *   dropped; spells never harden). Quan also shadowsteps at the bell
 *   (foe blinded 2.5s; eject has no face-tank expression - noted only).
 * V371 DELTA (v371.0, per user): only the first feint dash can crit -
 *   follow-up dashes (i > 0) pass noCrit through meleeDmg, so they carve
 *   clean (live game.js dealDamage noCrit gate). Assassin-on-crit poison
 *   naturally only fires on dash 1 now.
 * V370 DELTA (v370.0, per user): Quan Shellblitz auto-parry - every quan bearer
 *   answers blows on its own (live races.js/game.js): a separate roll
 *   alongside instinct, 50% while the shell is soft (zero live stacks =
 *   the opening exchange before the first landed blow hardens it), 12%
 *   once hardened. Applies to hero and NPC bearers alike (live: hero
 *   gets instinct AND racial; coliseum duelists are kind-player bearers
 *   so they get the racial). Shield already worn at every band (steel/
 *   dragonbone/dawnstone kits) guards at its tier cut and never slows
 *   the fists (live wieldedFamily stays unarmed) - no kit change needed.
 * V368 DELTA (v368.0, per user): Blood Fury nerfed every tier - mult
 *   1.2/1.5/2.0/2.75/3.5/5.0 -> 1.1/1.25/1.5/1.75/2.0/2.5, leech+stam scaled
 *   down to match (top tier 60% leech, 75%/s stamina). Thresholds unchanged.
 * V367 DELTA (v367.0, per user): feint normalized - each dash carves for
 *   2x (was 8x), so total 6x (mastery 4 dashes = 8x), matching hammerfell
 *   impact 7x (mastery 8x). Movement, chain window, cooldown unchanged.
 * V366 DELTA (v366.0, per user): realistic builds - every race invests
 *   END+FOR (were/quan/shin had ~zero FOR; now were .10, quan .14, shin .10,
 *   gren end .07->.10/for .10->.12, trimmed from their main stats); humans
 *   cast Heal (same ranks as usag/shin) and glancing_arc stuns 1s.
 * V365 DELTA (v365.0, per user): Fortitude gives +50 max HP per point
 *   (was +10; SDEF unchanged) and +5 HP/s regen per point (was +0.25);
 *   passive regen is now SIMULATED (live: 5/s base + 5/s per FOR over 5 +
 *   Second Wind while armored, applied continuously). Shell HP buffed x5 to
 *   match (all armor/shield GEAR hp x5; Vigor 25->125/rank, Second Wind
 *   0.2->1.0/rank). No new multipliers - raw values only.
* V364 DELTA (v364.0, per user): shell arts Ambush Ward (opening blow from
*   outside combat ÷2/÷5/÷10/÷23/÷50 by rank; dragon/dawn maxed = ÷50,
*   steel/none = 0) + Mirror Temper (incoming reflected damage x0.833/x0.667
*   /x0.5; maxed = half). Sim rule per side: the first landed direct damage
*   marks the opener used (dealing first forfeits it, taking first procs it);
*   status ticks never touch it — at most one proc per side per duel.
 * V382 DELTA (v382.0, per user: more Kin arts + racial cooldown halving).
 *   (1) Kit: kinnatma runs THREE shallows — faux_chop (bleed 3x) +
 *   glancing_arc (stun 1s) + brace_bash (2.5x, splinters -6 DEF for 6s;
 *   shield-equipped art, live-castable beside the sword) — and TWO deep
 *   arts: cinder_edge (10x burn) + holy_sword (60x holy, same sword, same
 *   scale as the human one). Each deep fires once per duel when in range
 *   (MP permitting); Kin deeps additionally REFIRE on halved live CDs
 *   (cinder 12.5s, holy 30s) — rarely reached, duels end faster, noted.
 *   (2) Racial: Spirit Mend halves shallow + deep-art cooldowns
 *   (live: entities.js effectiveCooldown x0.5 on kind shallow/technique for
 *   kinnatma bearers; sim: Kin shallow CDs halved at build + deep refire
 *   above). Mids/cata/steel/none unchanged.
 * V381 DELTA (v381.0, per user: kinnatma proper mixed kit + lockdowns).
 *   Kinnatma runs the full human-style mixed kit, all live-bindable on a
 *   sword: shallows faux_chop (bleed 3x) + glancing_arc (stun 1s, sets slow
 *   too) and mids venom (poison 4%/s) + lightning (para 25%, 2x vs para).
 *   Deep cinder_edge + cataclysm meteorfall unchanged. Statuses: burn,
 *   bleed, stun/slow, poison, para — parity with the human mixed kit
 *   (holy/volcano vs cinder/meteor is the only difference). Steel/none
 *   bands unchanged (deed-gated, no arts/mids).
 * V379 DELTA (v379.0, per user: human status variety + kinnatma Spirit Mend).
 *   (1) Human arena build runs more varied statuses to abuse Collective
 *   Immunity (+20% per status): keeps faux_chop (bleed) AND runs glancing_arc
 *   again (stun 1s, sword-compatible, both live-bindable shallows) + adds the
 *   venom mid (poison 4%/s, live Venom Sting tome, sword-agnostic projectile
 *   like kinnatma's). Live-faithful set at dragon/dawn: burn (fireball/cata),
 *   bleed, stun, para, slow, poison. Steel/none bands unchanged (deed-gated).
 *   (2) Kinnatma Spirit Mend (user-spec, sim-first): whenever a
 *   kinnatma move is parried or reflected, or one of its spells is negated
 *   (parried / reflected / shin-mended / dodged / strafe-missed — any
 *   opponent-driven full negation; "negated by crossfire" has no live/sim
 *   mechanic by that name, so ALL opponent negations count; own blind-misses
 *   do NOT), the kinnatma gains +10% move speed, attack speed, ATK and MATK
 *   for 10s, stacking 5x (additive, each stack its own 10s).
 *   (3) Kinnatma Spirit Mend parry floor: guards can only cut kinnatma attacks down to
 *   1/4 of full power (parry cut = max(guard cut, 25% of pre-parry damage)).
 * V378 DELTA (v378.0, per user): Quan Shellblitz shell rescales to 6x DEF
 *   at 6 stacks — DEF x(1+5n/6) while held (live races.js QUAN_DEF_STEP =
 *   5/6 mirror; sim quanShellMult). Chip gains, cap, guard, opener unchanged.
 * V377 DELTA (v377.0, per user). (1) Wose Old Bark guard stacks: every landed hit taken pushes a 5s stack (max 3, oldest dropped); DEF/SDEF x(1.5+0.75(n-1)) —
 *   1.5x at one stack, 2.25x at two, 3x at three (live races.js woseGuardMult
 *   mirror; sim woseStacks/guardDef/woseTaken/onParry). (2) Shin Arcane of the
 *   Hated: ONLY hostile spells kindle stacks — the old physical-blow weak
 *   stack is removed live (noteHatedHit) and in the sim (noteShinHit +
 *   melee call). "2.5s for steel" is gone from every description.
 * V376 DELTA (v376.0, per user): Wose Old Bark grows deep roots — every stun
 *   a wose bearer inflicts lasts 2x (live races.js woseStunDur; sim woseStun
 *   wraps melee palm/hamConcuss/whipTree/whipTier, race-gated so usaghito's
 *   shared whip is untouched).
 * V375 DELTA (v375.0, per user). (1) Quan Shellblitz shell is chip-scaled: each
 *   landed physical direct hit pushes 1 stack per chip, more for heavier blows
 *   (5%+ of maxHP +2, 15%+ +3, 35%+ +4), cap 6 (6x DEF); auto-parry hardens
 *   with the shell (12% +15%/stack, max 75%), opener still 50%. A feint burst
 *   maxes the shell on the spot, so Quan survives it and grinds back — feint
 *   itself untouched at full power. The v374 bell arrival palm is REMOVED
 *   (defense carries the counter now); artStrike keeps its x quanDmg fidelity
 *   fix. (2) Human: shallow glancing_arc -> faux_chop (sword-compatible bleed
 *   source); damage x(1+0.2n) per status on the victim (bleed/poison/para now
 *   counted like live) + x1.2 execution vs foes below half HP, on all direct
 *   hits incl. arts (live Collective Immunity; transfer-AoE is live-only, no
 *   allies in 1v1). Axe tested and REJECTED: trading the 60x holy art for axe
 *   grind cost human ~550 wins at dragon. (3) Shin kits plate -> robes (steel/
 *   dragon/dawn; casters already all wore shields — nothing to add there).
 * V374 DELTA (v374.0, per user: Quan hard-counters Werewolf). Two changes.
 *   (1) Deep arts now scale x quanDmg like every other Quan direct hit
 *   (melee, spells, mids, feint all had it; artStrike did not). Live, a
 *   Quan's Iron Palm is cast once each by the bearer AND every disciple
 *   (coliseum dragon build: disciples 4 + iron_palm + shadowstep), so the
 *   headless single-pool model must multiply the one art roll the same way.
 *   (2) Bell arrival palm: a hiBand shadowstepper (Quan only) opens the duel
 *   with its live arrival combo (castBlink lands point-blank unseen behind
 *   a blinded foe, and "holding attack lands a bonus swing on arrival") —
 *   resolves in the bell exchange BEFORE any feint, instead of waiting out
 *   the 2s approach lock a teleport never needed. Steel/none bands have no
 *   art: untouched. Known gap (not this task): shallow arts and cataclysms
 *   still lack the clone mult (no Quan bearer has either, so no change).
 * V372 DELTA (spatial engine): positions/movement (30x20 arena, open 10 apart),
 *   live speeds (3.4+(agi-5)*.05+gear+fleet, wolf fury / gren-on-slowed / crack
 *   haste, slowed x0.5), live MP pools+regen+costs (OOM falls back to fists),
 *   stamina for shallows, range gates on everything, projectile flight dodges
 *   (strafe vs 11t/s shots), boss AI (kite/chase/mid pockets, strafe orbits,
 *   sprint out of channels, wose plants for still-DR), gap closers (mid-duel
 *   feint dashes, quan shadowstep), cata walk-out fizzle. No FFA: 1v1 only.
 * DELIBERATE SIMPLIFICATIONS (read before quoting)
 *   - No movement/range/stamina/mana; infinite MP; no blind/bulky/heritage
 *     (heroes have none); no techniques/warcry/drugs; no status trees
 *     (Immolation etc. assumed 0); no gear beyond listed kits; no slow source
 *     (gren racial dormant — real gren opens with frost; noted as caveat).
 *   - Whip tier+tree stuns share one 8s ICD per side (live: separate procs).
 *   - Parried spell hits still burn (live: burn application is not parry-gated).
 *   - Burn ticks skip parry (live: isStatus burns through) but roll dodge+crit.
 *   - Usag heal-weave is a proxy (real trigger is Heal casts + Blessing).
 *   - Consequence: TTK runs short vs live play; first-burn snowball + dodge are
 *     OVERVALUED here. Use for DIRECTION + kit comparison, not gospel.
 *
 * LOADING (same as v1): classic script, no imports, no window at load.
 *   In execute_js: const src = await fs.readTextFile('src/tools/arena_sim/arena_sim_v2.js');
 *                  eval(src); // defines globalThis.ArenaSim2
 */

(function (root) {
  'use strict';

  // V383 DELTA (gear ladder): full 8-band live gear ladder (rusty/iron/steel/silver/mythril/dragonbone/oblivion/dawnstone)
  // with exact live flats/formulas (items.js: melee round((base*mult+flat)*(1+typeBonus)), armor/shield/foci pins).
  // New LEVELS LV1/10/20/30/40/55/70/85/100. Ranks keep current breakpoints (ZERO for none/rust/iron,
  // partial for steel/silver/mythril, MAXED for dragon/oblivion/dawn); arts/Feint/Disciples/clones deed-gated
  // to dragon/oblivion/dawn; bench-work x3.5 for dragon/oblivion/dawn else x1.
  // V384 DELTA (v384.0, per user: true cross-role loadouts). buildFighter gains
  // opts.role (mage/assassin/wall/brawler/mixed, default mixed = v10 canonical).
  // Non-mixed roles force ROLE_KITS gear by band + pure ROLE_RANKS trees and a
  // niche offense book: assassin = dagger+garb, venom mid, feint (were only),
  // NO fireball/frost/heal/cata/deeps/shallows; mage = staff+robe, fireball +
  // frost + heal for ALL races + race mids/cata/icicle, no melee arts; wall =
  // sword+plate+guard, reflector (wose only), NO spells/cata/deeps; brawler =
  // unarmed+kasaya, iron_palm + disciples (quan only), NO spells/cata; mixed =
  // v10 canonical home gear + full race offenses (bit-identical to v10).
  // Movement AI follows role (mage kite, assassin/brawler chase, wall mid).
  // V385 DELTA (v385.0, per user: free random-build search). Adds BAND_GEAR
  // (per-band item ids per family), ability pools (MID_POOL/CATA_POOL/ART_POOL/
  // SHAL_POOL, cross-race) and buildFree(race, lv, band, spec) — a wrapper over
  // buildFighter(mixed + kitOverride) that then applies an explicit offense book:
  // spec = {w,a,s,t, fb,fr,he, mids[], cata, arts[], shal[], ic, ai}. Ranks stay
  // band-default (fully trained), stat splits/racials/passives stay race-locked.
  // feint (were+dagger), clones (quan), reflector (wose), kin refire stay derived.
  // V386 DELTA (v386.0, per user: randomize stat distribution too). buildFighter
  // gains opts.splitsOverride (point-allocation weights); buildFree passes
  // spec.split through. Racial bonuses (RACE_BONUS) stay race-locked.
  const VERSION = 'v398.0-kinna-burn';
  // V398 DELTA (v398.0, kinnatma burn rework + directional burn pressure, 2026-12-03):
  // (1) Live Dec-2026 kinnatma port: surge cap 5->10, each stack mends 10% max HP,
  // burn immunity (no flat-ember/status-tick damage, no burn DEF/SDEF shred — flag still sets),
  // noteKinBurnHit (landed direct hit on burning foe stirs +1), kinnaTick +1/s while burned
  // even at full pools, parry floor RETIRED (always null). (2) Directional burn dial:
  // BURN_VS_KIN (default 0.35 = live) replaces the 35% status-burn roll vs kinnatma
  // defenders only; worker sets it per arm via setBurnVsKin. Flat burn unchanged.
  var BURN_VS_KIN = 0.35;
  function burnCh(defRace) { return defRace === 'kinnatma' ? BURN_VS_KIN : 0.35; }
  function setBurnVsKin(v) { if (typeof v === 'number' && v >= 0 && v <= 1) BURN_VS_KIN = v; return BURN_VS_KIN; }
  // V389 DELTA (v389.0, per user: Shellblitz bullet 3 removed live) — quan auto-parry is GONE:
  // quanGuard neuters to 0 and all quanGuard roll clauses are removed (melee, spells, arts).
  // quanShellMult / noteQuanShell (shell DEF hardening, bullet 2) are UNCHANGED. Ranks/clones/step untouched.
  // V390 DELTA (v390.0, per user: Old Bark stacks on every taken attack) — wose guard stacks push on EVERY
  // landed direct hit taken (physical + spells, parried or not), not just parries: new noteWoseTakeHit
  // (stack only) called on all 5 landed branches (melee/spell/frost/art/cata); onParry keeps its push
  // (parried blows) + 30% max-HP mend + 20% splinter reflect (unchanged). Status ticks never harden.
  // Cap/5s/mult/taken-mult/still/stun untouched.
  // V397 DELTA (v397.0, luck-nerf retune): dodge lukOver*0.005 cap 0.95 -> lukOver*0.001 cap 0.30 (live entities.js 2026-12-01). No other changes.
  // V396 DELTA (v396.0, per user: max workbench everywhere + weapon enchantments + full random search).
  // (1) Max workbench at EVERY tier: up=3.5 flats (up5 = +250%) for all bands, not just dragon/dawn/
  // oblivion (live: any tier can go up5). LV1 none has no gear anyway. (2) Weapon enchantments (live
  // shops.js ENCHANTS mirror): fire/burn, ice/freeze, electric/paralyze, water+venom/poison, holy/blind,
  // minor + greater (live chances/potency/procCd/dps/duration/pct). Enchanted weapon element matches
  // worn ring element for 1.5x melee (live items.js ringMult); new piezo_ring (electric) + holy_ring
  // (holy) in GEAR/RINGS7. Procs roll on landed melee + deep-art hits with per-victim procCd; statuses
  // follow sim conventions (burn dps, freeze 2/2.5s, permanent para like lightning, poison pct, blind
  // 6s like void_hole). Unarmed (fists) cannot enchant (live: only items go under the circle).

  const RACES8 = ['human', 'werewolf', 'grenouille', 'kinnatma', 'quansalbar', 'usaghito', 'shin', 'wose'];
  const ROLES5 = ['mage', 'assassin', 'wall', 'brawler', 'mixed'];
  const SHORT = { human: 'Hum', werewolf: 'Were', grenouille: 'Gren', kinnatma: 'Kin', quansalbar: 'Quan', usaghito: 'Usag', shin: 'Shin', wose: 'Wose' };

  const RACE_BONUS = {
    human: { str: 1, end: 1, agi: 1, int: 1, cha: 1, luk: 1, for: 1 },
    werewolf: { str: 4, agi: 3 }, grenouille: { int: 4, agi: 3 },
    kinnatma: { luk: 4, for: 3 }, quansalbar: { str: 4, end: 3 },
    usaghito: { cha: 4, luk: 3 }, shin: { int: 9, luk: -2 },
    wose: { for: 5, end: 5, agi: -3 }
  };

  // v380: balanced splits — no LUK past ~90% crit, no AGI past role speed,
  // no CHA/INT where dead in 1v1 (usag CHA->STR, wose INT->STR/FOR, shin STR->INT/AGI).
  // Targets LV100: kin/usag/gren/shin crit ~85-95% (not 107-177%), were spd ~7.3
  // (not 7.8 overkill) with +FOR sustain, shin spd ~4.7 (can kite), wose minimal AGI.
  // v380.1: softened LUK cuts (crit mult/lukM/dodge still scale past 100% chance,
  // so 0.14 was over-nerfing) — kin/usag keep 0.20, gren 0.17, shin 0.16.
  const SPLITS = {
    human:     { str: 0.35, end: 0.20, for: 0.20, int: 0.07, agi: 0.10, luk: 0.08, cha: 0 },
    werewolf:  { str: 0.36, agi: 0.18, end: 0.22, for: 0.16, luk: 0.08, cha: 0 },
    grenouille:{ int: 0.42, luk: 0.17, agi: 0.13, for: 0.14, end: 0.09, str: 0.05 },
    kinnatma:  { luk: 0.20, str: 0.26, for: 0.20, end: 0.14, agi: 0.12, int: 0.08 },
    quansalbar:{ str: 0.34, agi: 0.20, end: 0.22, for: 0.16, luk: 0.08, cha: 0 },
    usaghito:  { luk: 0.20, str: 0.28, for: 0.17, end: 0.13, agi: 0.12, cha: 0, int: 0.10 },
    shin:      { int: 0.48, luk: 0.16, end: 0.16, for: 0.10, agi: 0.10, str: 0 },
    wose:      { for: 0.32, end: 0.32, str: 0.26, luk: 0.08, agi: 0.02, int: 0 }
  };

  // Gear flat bonuses {atk,matk,def,sdef,hp,resP,resM,parry,weaponCd,tier,fam,dmgType,staffPow,ring}
  // SRC: items.js ARMORS/SHIELDS/FOCI/RINGS tables (post-rebalance values, verified live 2026-11-30;
  //   v365: all armor/shield hp x5 per user) +
  //   weapon formula round((base*mult+flat)*(1+typeBonus)).
  const GEAR = {
    steel_sword:      { atk: 56, hp: 120, tier: 1.5, fam: 'sword', dmgType: 'blade', wcd: 0.38 },
    dragonbone_sword: { atk: 274, tier: 3, fam: 'sword', dmgType: 'blade', wcd: 0.38 },
    dawnstone_sword:  { atk: 652, tier: 4.5, fam: 'sword', dmgType: 'blade', wcd: 0.38 },
    steel_whip:       { atk: 49, tier: 1.5, fam: 'whip', dmgType: 'lash', wcd: 0.38 },
    steel_dagger:     { atk: 50, tier: 1.5, fam: 'dagger', dmgType: 'pierce', wcd: 0.28 },
    dragonbone_dagger:{ atk: 254, tier: 3, fam: 'dagger', dmgType: 'pierce', wcd: 0.28 },
    dawnstone_dagger: { atk: 614, tier: 4.5, fam: 'dagger', dmgType: 'pierce', wcd: 0.28 },
    steel_hammer:     { atk: 64, tier: 1.5, fam: 'hammer', dmgType: 'blunt', wcd: 0.55 },
    dragonbone_hammer:{ atk: 299, tier: 3, fam: 'hammer', dmgType: 'blunt', wcd: 0.55 },
    dawnstone_hammer: { atk: 705, tier: 4.5, fam: 'hammer', dmgType: 'blunt', wcd: 0.55 },
    dragonbone_whip:  { atk: 259, tier: 3, fam: 'whip', dmgType: 'lash', wcd: 0.38 },
    dawnstone_whip:   { atk: 627, tier: 4.5, fam: 'whip', dmgType: 'lash', wcd: 0.38 },
    staff_sapphire:   { atk: 55, matk: 110, fam: 'staff', dmgType: 'blunt', wcd: 0.45, staffPow: 1.5 },
    staff_dragonhorn: { atk: 249, matk: 498, fam: 'staff', dmgType: 'blunt', wcd: 0.45, staffPow: 3 },
    staff_dawnstone:  { atk: 571, matk: 1142, fam: 'staff', dmgType: 'blunt', wcd: 0.45, staffPow: 4.5 },
    wand_sapphire:    { atk: 54, matk: 108, fam: 'wand', dmgType: 'pierce', wcd: 0.40 },
    wand_dragonhorn:  { atk: 248, matk: 496, fam: 'wand', dmgType: 'pierce', wcd: 0.40 },
    wand_dawnstone:   { atk: 570, matk: 1140, fam: 'wand', dmgType: 'pierce', wcd: 0.40 },
    steel_plate:      { def: 48, sdef: 31, hp: 900, resP: 0.0245, resM: 0, cls: 'armor' },
    dragonbone_plate: { def: 173, sdef: 113, hp: 3600, resP: 0.035, resM: 0.007, cls: 'armor' },
    dawnstone_plate:  { def: 353, sdef: 300, hp: 8250, resP: 0.0406, resM: 0.0126, cls: 'armor' },
    archmage_robe:    { def: 36, sdef: 48, matk: 83, hp: 825, resP: 0.0035, resM: 0.0245, cls: 'robe' },
    wyrmshroud_robe:  { def: 105, sdef: 173, matk: 143, hp: 1575, resP: 0.0056, resM: 0.0315, cls: 'robe' },
    dawnshroud_robe:  { def: 300, sdef: 353, matk: 270, hp: 3000, resP: 0.0084, resM: 0.0406, cls: 'robe' },
    ranger_garb:      { def: 38, sdef: 40, hp: 450, resP: 0.014, resM: 0.007, cls: 'armor' },
    eclipse_garb:     { def: 220, sdef: 220, matk: 60, hp: 3150, resP: 0.0224, resM: 0.0175, cls: 'armor' },
    dawnweave_garb:   { def: 320, sdef: 320, matk: 120, hp: 7000, resP: 0.032, resM: 0.016, cls: 'armor' },
    ironthread_kasaya:{ atk: 24, def: 30, sdef: 31, hp: 450, resP: 0.0084, resM: 0, cls: 'kasaya' },
    dragonhide_kasaya:{ atk: 90, def: 105, sdef: 113, hp: 2250, resP: 0.021, resM: 0.0056, cls: 'kasaya' },
    dawnsilk_kasaya:  { atk: 192, def: 300, sdef: 300, hp: 5250, resP: 0.0266, resM: 0.0084, cls: 'kasaya' },
    canon_habit:      { def: 30, sdef: 48, matk: 30, resP: 0, resM: 0.0126, cls: 'habitus' },
    seraph_habit:     { def: 105, sdef: 173, matk: 113, resP: 0, resM: 0.028, cls: 'habitus' },
    dawnchoir_habit:  { def: 300, sdef: 353, matk: 240, resP: 0.007, resM: 0.0392, cls: 'habitus' },
    steel_shield:      { def: 45, sdef: 14, hp: 900, parry: 0.8 },
    dragonbone_shield: { def: 173, sdef: 54, hp: 3600, parry: 0.2 },
    dawnstone_aegis:   { def: 353, sdef: 132, hp: 8250, parry: 0.08 },
    strength_ring: { ring: 'physical' }, fistwraps_ring: { ring: 'unarmed' }, obsidian_ring: { ring: 'fire' }, rime_ring: { ring: 'ice' }, coral_ring: { ring: 'water' }, piezo_ring: { ring: 'electric' }, holy_ring: { ring: 'holy' },
    rusted_sword:   { atk: 12, tier: 1, fam: 'sword', dmgType: 'blade', wcd: 0.38 },
    iron_sword:       { atk: 26, tier: 1.2, fam: 'sword', dmgType: 'blade', wcd: 0.38 },
    silver_sword:     { atk: 75, tier: 1.5, fam: 'sword', dmgType: 'blade', wcd: 0.38 },
    mythril_sword:    { atk: 129, tier: 2, fam: 'sword', dmgType: 'blade', wcd: 0.38 },
    oblivion_sword:   { atk: 524, tier: 4, fam: 'sword', dmgType: 'blade', wcd: 0.38 },
    rusted_dagger:  { atk: 9, tier: 1, fam: 'dagger', dmgType: 'pierce', wcd: 0.28 },
    iron_dagger:      { atk: 22, tier: 1.2, fam: 'dagger', dmgType: 'pierce', wcd: 0.28 },
    silver_dagger:    { atk: 68, tier: 1.5, fam: 'dagger', dmgType: 'pierce', wcd: 0.28 },
    mythril_dagger:   { atk: 118, tier: 2, fam: 'dagger', dmgType: 'pierce', wcd: 0.28 },
    oblivion_dagger:  { atk: 492, tier: 4, fam: 'dagger', dmgType: 'pierce', wcd: 0.28 },
    rusted_hammer:  { atk: 17, tier: 1, fam: 'hammer', dmgType: 'blunt', wcd: 0.55 },
    iron_hammer:      { atk: 32, tier: 1.2, fam: 'hammer', dmgType: 'blunt', wcd: 0.55 },
    silver_hammer:    { atk: 84, tier: 1.5, fam: 'hammer', dmgType: 'blunt', wcd: 0.55 },
    mythril_hammer:   { atk: 143, tier: 2, fam: 'hammer', dmgType: 'blunt', wcd: 0.55 },
    oblivion_hammer:  { atk: 568, tier: 4, fam: 'hammer', dmgType: 'blunt', wcd: 0.55 },
    rusted_whip:    { atk: 8, tier: 1, fam: 'whip', dmgType: 'lash', wcd: 0.38 },
    iron_whip:        { atk: 21, tier: 1.2, fam: 'whip', dmgType: 'lash', wcd: 0.38 },
    silver_whip:      { atk: 68, tier: 1.5, fam: 'whip', dmgType: 'lash', wcd: 0.38 },
    mythril_whip:     { atk: 119, tier: 2, fam: 'whip', dmgType: 'lash', wcd: 0.38 },
    oblivion_whip:    { atk: 503, tier: 4, fam: 'whip', dmgType: 'lash', wcd: 0.38 },
    wand_quartz:    { atk: 8, matk: 16, fam: 'wand', dmgType: 'pierce', wcd: 0.40 },
    wand_ruby:      { atk: 24, matk: 48, fam: 'wand', dmgType: 'pierce', wcd: 0.40 },
    wand_emerald:   { atk: 112, matk: 224, fam: 'wand', dmgType: 'pierce', wcd: 0.40 },
    wand_oblivion:  { atk: 480, matk: 960, fam: 'wand', dmgType: 'pierce', wcd: 0.40 },
    staff_quartz:   { atk: 9, matk: 18, fam: 'staff', dmgType: 'blunt', wcd: 0.45, staffPow: 1 },
    staff_ruby:     { atk: 25, matk: 50, fam: 'staff', dmgType: 'blunt', wcd: 0.45, staffPow: 1.3 },
    staff_emerald:  { atk: 113, matk: 226, fam: 'staff', dmgType: 'blunt', wcd: 0.45, staffPow: 2 },
    staff_oblivion: { atk: 481, matk: 962, fam: 'staff', dmgType: 'blunt', wcd: 0.45, staffPow: 4 },
    leather_armor:    { def: 18, sdef: 20, hp: 195, resP: 0.0084, resM: 0, cls: 'armor' },
    iron_armor:       { def: 27, sdef: 26, hp: 415, resP: 0.0196, resM: 0, cls: 'armor' },
    mythril_plate:    { def: 83, sdef: 56, hp: 1650, resP: 0.0294, resM: 0.0035, cls: 'armor' },
    oblivion_plate:   { def: 300, sdef: 173, hp: 6750, resP: 0.0385, resM: 0.0105, cls: 'armor' },
    cloth_robe:      { def: 15, sdef: 15, matk: 9, resP: 0.0035, resM: 0.007, cls: 'robe' },
    mage_robe:        { def: 20, sdef: 27, matk: 33, resP: 0, resM: 0.0175, cls: 'robe' },
    holy_vestments:  { def: 52, sdef: 83, hp: 975, matk: 98, resP: 0.0035, resM: 0.0315, cls: 'robe' },
    void_mantle:     { def: 173, sdef: 300, hp: 2400, matk: 225, resP: 0.007, resM: 0.0385, cls: 'robe' },
    wayfarer_garb:   { def: 24, sdef: 32, hp: 225, resP: 0.01, resM: 0.006, cls: 'armor' },
    shadowweave_garb:{ def: 65, sdef: 70, hp: 825, resP: 0.017, resM: 0.012, cls: 'armor' },
    patched_kasaya:  { atk: 9, def: 15, sdef: 15, hp: 150, resP: 0.0035, resM: 0, cls: 'kasaya' },
    sunsilk_kasaya:  { atk: 51, def: 52, sdef: 56, hp: 1050, resP: 0.014, resM: 0.0035, cls: 'kasaya' },
    oblivion_kasaya: { atk: 158, def: 173, sdef: 173, hp: 4200, resP: 0.0245, resM: 0.007, cls: 'kasaya' },
    wooden_buckler:  { def: 8, sdef: 2, hp: 75, parry: 1.0 },
    iron_shield:      { def: 23, sdef: 6, hp: 375, parry: 0.9 },
    silver_shield:    { def: 54, sdef: 23, hp: 1125, parry: 0.65 },
    mythril_shield:   { def: 83, sdef: 30, hp: 1650, parry: 0.3 },
    oblivion_aegis:   { def: 300, sdef: 105, hp: 6750, parry: 0.1 },
  };
  const FAM_DMG = { sword: 1.9802, whip: 1.9802, wand: 1.0526, staff: 1.1842, dagger: 1.4591, axe: 2.345, spear: 2.6055, hammer: 2.8661 };
  const WHIP_TIER = {
    rust: { ch: 0.15, dur: 0.5 }, iron: { ch: 0.2, dur: 0.6 }, steel: { ch: 0.25, dur: 0.8 }, silver: { ch: 0.25, dur: 0.8 }, mythril: { ch: 0.35, dur: 1.2 }, dragon: { ch: 0.45, dur: 1.5 }, oblivion: { ch: 0.55, dur: 2 }, dawn: { ch: 0.6, dur: 2.2 }
  };
  const WOLF_TIERS = [
    { hp: 0.85, mult: 1.1, leech: 0.07 }, { hp: 0.65, mult: 1.2, leech: 0.10 },
    { hp: 0.40, mult: 1.35, leech: 0.14 }, { hp: 0.20, mult: 1.5, leech: 0.18 },
    { hp: 0.08, mult: 1.75, leech: 0.23 }, { hp: 0.03, mult: 2.0, leech: 0.28 }
  ];
  const STAFF_HOT = { rust: 1, iron: 1.3, steel: 1.5, silver: 1.5, mythril: 2, dragon: 3, oblivion: 4, dawn: 4.5, none: 1 };
  const ART_TM = 1.99;
  // ---- v7 spatial layer (live movement/MP/range/kiting) ----
  const V7 = {
    arenaW: 30, arenaH: 20, startDist: 10, projSpd: 11, moveTick: 0.2,
    mpCost: { fireball: 16, frostbite: 16, heal: 20, lightning: 36, venom: 18, water_jet: 16, tamisra: 40, icicle_line: 28, raging_volcano: 76, meteorfall: 76, blood_hole: 76, crystal_prison: 70, void_hole: 84, holy_sword: 40, cinder_edge: 20, iron_palm: 8, thundering_crack: 22, feint_attack: 25, shadow_disciples: 30, stalwart_reflector: 20, glancing_arc: 4, faux_chop: 2, wrist_snap: 2, brace_bash: 3 },
    stCost: { glancing_arc: 4, faux_chop: 6, wrist_snap: 4, brace_bash: 5 },
    midRange: { lightning: 9, venom: 8, water_jet: 7, tamisra: 5 },
    cataRange: { raging_volcano: 6.5, meteorfall: 6.5, blood_hole: 6, crystal_prison: 5, void_hole: 6 },
    shallowRange: { glancing_arc: 2.6, faux_chop: 2.6, wrist_snap: 3.4, brace_bash: 2.2 },
    staffMp: { staff_quartz: 22, staff_ruby: 75, staff_sapphire: 150, staff_emerald: 225, staff_dragonhorn: 525, staff_oblivion: 900, staff_dawnstone: 1125 },
    armorMp: { cloth_robe: 30, mage_robe: 150, archmage_robe: 300, holy_vestments: 390, wyrmshroud_robe: 540, void_mantle: 900, dawnshroud_robe: 1080, ranger_garb: 60, wayfarer_garb: 60, eclipse_garb: 300, dawnweave_garb: 600 },
    gearSpd: { wayfarer_garb: 0.1, ranger_garb: 0.15, shadowweave_garb: 0.25, eclipse_garb: 0.3, dawnweave_garb: 0.3, steel_plate: -0.1, mythril_plate: -0.1, dragonbone_plate: -0.2, oblivion_plate: -0.2, dawnstone_plate: -0.2 },
    gearSt: { leather_armor: 30, wayfarer_garb: 150, steel_plate: 300, ranger_garb: 300, shadowweave_garb: 300, iron_armor: 150, mythril_plate: 390, ironthread_kasaya: 150, patched_kasaya: 60, sunsilk_kasaya: 300, dragonbone_plate: 540, eclipse_garb: 540, dragonhide_kasaya: 525, oblivion_plate: 900, oblivion_kasaya: 825, dawnstone_plate: 1080, dawnweave_garb: 1080, dawnsilk_kasaya: 1050 },
    wRange: { dagger: 1.4, sword: 1.8, whip: 2.2, hammer: 1.8, unarmed: 1.8, staff: 1.8, wand: 1.6 }
  };
  function v6art(race) {
    if (race === 'quansalbar') return { id: 'iron_palm', mult: 12, el: 'physical', tech: ART_TM, stun: 3 };
    if (race === 'human') return { id: 'holy_sword', mult: 60, el: 'holy', tech: ART_TM };
    if (race === 'kinnatma') return { id: 'cinder_edge', mult: 10, el: 'fire', tech: ART_TM, burn: true };
    if (race === 'usaghito') return { id: 'thundering_crack', mult: 5, el: 'electric', tech: ART_TM, para: true, buff: true };
    if (race === 'wose') return { id: 'thundering_crack', mult: 5, el: 'electric', tech: ART_TM, para: true, buff: true };
    return null;
  }
  function v6arts(race) {
    // v382: kinnatma runs TWO deep arts (cinder_edge burn + holy_sword holy
    // nuke at the human scale) — both sword-bound, both live-castable.
    if (race === 'kinnatma') return [
      { id: 'cinder_edge', mult: 10, el: 'fire', tech: ART_TM, burn: true },
      { id: 'holy_sword', mult: 60, el: 'holy', tech: ART_TM }
    ];
    const _a = v6art(race);
    return _a ? [_a] : [];
  }
  function v6cata(race) {
    if (race === 'human') return { id: 'raging_volcano', power: 6, el: 'fire', ch: 1.1, burn: true, slow: true };
    if (race === 'kinnatma') return { id: 'meteorfall', power: 6, el: 'fire', ch: 1.1, burn: true };
    if (race === 'usaghito') return { id: 'blood_hole', power: 6, el: 'holy', ch: 1.1, slow: true, healBack: true };
    if (race === 'grenouille') return { id: 'crystal_prison', power: 6, el: 'ice', ch: 1.1, freeze: 2 };
    if (race === 'shin') return { id: 'void_hole', power: 8, el: 'holy', ch: 1.1, blind: 6, slow: true, vsBlind: 1.5 };
    return null;
  }
  function v6mids(race, agiCd) {
    if (race === 'human') return [{ id: 'lightning', pow: 2.6, cd: 3.0 * agiCd, para: 0.25, paraVs: 2 }, { id: 'venom', pow: 1.7, cd: 2.6 * agiCd, poison4: true }];
    // v381: kinnatma runs the full mixed pair too (venom poison + lightning
    // para) — sword-agnostic tomes, same as the human mixed kit.
    if (race === 'kinnatma') return [{ id: 'lightning', pow: 2.6, cd: 3.0 * agiCd, para: 0.25, paraVs: 2 }, { id: 'venom', pow: 1.7, cd: 2.6 * agiCd, poison4: true }];
    if (race === 'usaghito') return [{ id: 'water_jet', pow: 1.9, cd: 2.2 * agiCd }];
    if (race === 'shin') return [{ id: 'tamisra', pow: 3.0, cd: 6.0 * agiCd, blind: 6, vsBlind: 1.5 }];
    return [];
  }
  // ---- v385 free-search data ----
  const BAND_GEAR = {
    rust:     { sword: 'rusted_sword', dagger: 'rusted_dagger', hammer: 'rusted_hammer', whip: 'rusted_whip', staff: 'staff_quartz', wand: 'wand_quartz', plate: 'leather_armor', robe: 'cloth_robe', garb: 'leather_armor', kasaya: 'patched_kasaya', shield: 'wooden_buckler' },
    iron:     { sword: 'iron_sword', dagger: 'iron_dagger', hammer: 'iron_hammer', whip: 'iron_whip', staff: 'staff_ruby', wand: 'wand_ruby', plate: 'iron_armor', robe: 'mage_robe', garb: 'wayfarer_garb', kasaya: 'ironthread_kasaya', shield: 'iron_shield' },
    steel:    { sword: 'steel_sword', dagger: 'steel_dagger', hammer: 'steel_hammer', whip: 'steel_whip', staff: 'staff_sapphire', wand: 'wand_sapphire', plate: 'steel_plate', robe: 'archmage_robe', garb: 'ranger_garb', kasaya: 'ironthread_kasaya', shield: 'steel_shield' },
    silver:   { sword: 'silver_sword', dagger: 'silver_dagger', hammer: 'silver_hammer', whip: 'silver_whip', staff: 'staff_sapphire', wand: 'wand_sapphire', plate: 'steel_plate', robe: 'archmage_robe', garb: 'ranger_garb', kasaya: 'ironthread_kasaya', shield: 'silver_shield' },
    mythril:  { sword: 'mythril_sword', dagger: 'mythril_dagger', hammer: 'mythril_hammer', whip: 'mythril_whip', staff: 'staff_emerald', wand: 'wand_emerald', plate: 'mythril_plate', robe: 'holy_vestments', garb: 'shadowweave_garb', kasaya: 'sunsilk_kasaya', shield: 'mythril_shield' },
    dragon:   { sword: 'dragonbone_sword', dagger: 'dragonbone_dagger', hammer: 'dragonbone_hammer', whip: 'dragonbone_whip', staff: 'staff_dragonhorn', wand: 'wand_dragonhorn', plate: 'dragonbone_plate', robe: 'wyrmshroud_robe', garb: 'eclipse_garb', kasaya: 'dragonhide_kasaya', shield: 'dragonbone_shield' },
    oblivion: { sword: 'oblivion_sword', dagger: 'oblivion_dagger', hammer: 'oblivion_hammer', whip: 'oblivion_whip', staff: 'staff_oblivion', wand: 'wand_oblivion', plate: 'oblivion_plate', robe: 'void_mantle', garb: 'eclipse_garb', kasaya: 'oblivion_kasaya', shield: 'oblivion_aegis' },
    dawn:     { sword: 'dawnstone_sword', dagger: 'dawnstone_dagger', hammer: 'dawnstone_hammer', whip: 'dawnstone_whip', staff: 'staff_dawnstone', wand: 'wand_dawnstone', plate: 'dawnstone_plate', robe: 'dawnshroud_robe', garb: 'dawnweave_garb', kasaya: 'dawnsilk_kasaya', shield: 'dawnstone_aegis' }
  };
  const RINGS5 = ['strength_ring', 'fistwraps_ring', 'obsidian_ring', 'rime_ring', 'coral_ring'];
  // v396: full live ring set (piezo electric + holy added) + weapon enchant table (live shops.js ENCHANTS).
  const RINGS7 = ['strength_ring', 'fistwraps_ring', 'obsidian_ring', 'rime_ring', 'coral_ring', 'piezo_ring', 'holy_ring'];
  const ENCH = {
    fire: { el: 'fire', type: 'burn', ch: 0.5, cd: 8, dps: 6, dpsG: 8 },
    ice: { el: 'ice', type: 'freeze', ch: 0.4, dur: 2, durG: 2.5, cd: 10 },
    electric: { el: 'electric', type: 'paralyze', ch: 0.4, cd: 10 },
    water: { el: 'water', type: 'poison', ch: 0.45, pct: 0.03, pctG: 0.04, cd: 8 },
    holy: { el: 'holy', type: 'blind', ch: 0.5, dur: 6, durG: 6, cd: 8 },
    venom: { el: 'water', type: 'poison', ch: 0.5, pct: 0.03, pctG: 0.04, cd: 8 }
  };
  const MID_POOL = {
    lightning: { pow: 2.6, cdm: 3.0, para: 0.25, paraVs: 2 },
    venom: { pow: 1.7, cdm: 2.6, poison4: true },
    water_jet: { pow: 1.9, cdm: 2.2 },
    tamisra: { pow: 3.0, cdm: 6.0, blind: 6, vsBlind: 1.5 }
  };
  const CATA_POOL = {
    raging_volcano: { id: 'raging_volcano', power: 6, el: 'fire', ch: 1.1, burn: true, slow: true },
    meteorfall: { id: 'meteorfall', power: 6, el: 'fire', ch: 1.1, burn: true },
    blood_hole: { id: 'blood_hole', power: 6, el: 'holy', ch: 1.1, slow: true, healBack: true },
    crystal_prison: { id: 'crystal_prison', power: 6, el: 'ice', ch: 1.1, freeze: 2 },
    void_hole: { id: 'void_hole', power: 8, el: 'holy', ch: 1.1, blind: 6, slow: true, vsBlind: 1.5 }
  };
  const ART_POOL = {
    iron_palm: { id: 'iron_palm', mult: 12, el: 'physical', tech: ART_TM, stun: 3 },
    holy_sword: { id: 'holy_sword', mult: 60, el: 'holy', tech: ART_TM },
    cinder_edge: { id: 'cinder_edge', mult: 10, el: 'fire', tech: ART_TM, burn: true },
    thundering_crack: { id: 'thundering_crack', mult: 5, el: 'electric', tech: ART_TM, para: true, buff: true }
  };
  const SHAL_POOL = {
    faux_chop: { id: 'faux_chop', mult: 3, cd: 6, bleed: true },
    glancing_arc: { id: 'glancing_arc', mult: 2.5, cd: 7, stun: 1 },
    wrist_snap: { id: 'wrist_snap', mult: 2.5, cd: 6, stun: 1 },
    brace_bash: { id: 'brace_bash', mult: 2.5, cd: 8, sunder: 6, sunderDur: 6 }
  };
  function v6roleMids(role, race, agiCd) {
    if (role === 'assassin') return [{ id: 'venom', pow: 1.7, cd: 2.6 * agiCd, poison4: true }];
    if (role === 'mage' || role === 'mixed') return v6mids(race, agiCd);
    return [];
  }
  function v6icicle(race, agiCd) {
    if (race === 'grenouille') return { ch: 0.825, cd: 3.2 * agiCd };
    return null;
  }
  function v6shallow(race) {
    // v379: humans run BOTH sword shallows (faux_chop bleed + glancing_arc
    // stun) — both live-bindable on a sword, fired as separate arts.
    // v381: kinnatma runs the same pair — both sword-compatible, both feed
    // cinder_edge (live req: cinder_edge needs glancing_arc + faux_chop).
    // v382: + brace_bash (shield bash, splinters armor; shield-equipped art,
    // live-castable beside the sword) as the third shallow.
    if (race === 'human') return [{ id: 'faux_chop', mult: 3, cd: 6, bleed: true }, { id: 'glancing_arc', mult: 2.5, cd: 7, stun: 1 }];
    if (race === 'kinnatma') return [{ id: 'faux_chop', mult: 3, cd: 6, bleed: true }, { id: 'glancing_arc', mult: 2.5, cd: 7, stun: 1 }, { id: 'brace_bash', mult: 2.5, cd: 8, sunder: 6, sunderDur: 6 }];
    if (race === 'usaghito') return { id: 'wrist_snap', mult: 2.5, cd: 6, stun: 1 };
    return null;
  }

  // Rank sets. Steel = partial (~lv30 earnable), MAX = dragon/dawn.
  const RANKS_ZERO = {};
  const RANKS_STEEL = {
    sword: { edge: 3, twin: 1, execute: 1 },
    whip: { lash: 3, sting: 1, coils: 2, snapback: 1 },
    unarmed: { stance: 3, flurry: 1, palm: 2, focus: 1, drive: 1 },
    dagger: { fang: 3, backstab: 1, fleet: 1, venom: 1 },
    hammer: { crush: 3, sunder: 1, concuss: 1 },
    heal: { potency: 2 },
    wand: { focus: 2, quicken: 1 }, staff: { power: 3, burst: 1, echo: 1 },
    parry: { instinct: 1 }, shield: { guard: 2, rebound: 1, bulwark: 1 },
    armor: { iron_skin: 3, tempered: 1, vigor: 2 },
    robe: { wardweave: 3, spellward: 1, deep_font: 2 },
    kasaya: { strong_thread: 3, forceful: 1 }, habitus: { prayer_weave: 3, empowered: 1 },
    fireball: { potency: 3, surge: 1, mastery: 1 }
  };
  const RANKS_MAX = {
    sword: { edge: 5, twin: 3, execute: 3, crescent: 3, master: 1 },
    whip: { lash: 5, sting: 3, coils: 3, snapback: 3, crackmaster: 1 },
    unarmed: { stance: 5, flurry: 3, palm: 3, focus: 3, drive: 3, grandmaster: 1 },
    dagger: { fang: 5, backstab: 3, fleet: 3, venom: 3, assassin: 1 },
    feint_attack: { potency: 5, surge: 3, mastery: 1 },
    shadow_disciples: { potency: 5, surge: 3, mastery: 1 },
    hammer: { crush: 5, sunder: 3, shatter: 3, concuss: 3, juggernaut: 1 },
    heal: { potency: 5, surge: 3 },
    wand: { channel: 5, focus: 3, quicken: 3, archmage: 1 },
    staff: { power: 5, burst: 3, echo: 3, archon: 1 },
    parry: { instinct: 3, master: 1 },
    shield: { guard: 5, rebound: 3, bulwark: 3, aegis: 1 },
    armor: { iron_skin: 5, tempered: 3, vigor: 3, second_wind: 3, adamant: 1, ambush_ward: 5, mirror_temper: 3 },
    robe: { wardweave: 5, spellward: 3, deep_font: 3, mindveil: 3, archward: 1, ambush_ward: 5, mirror_temper: 3 },
    kasaya: { strong_thread: 5, forceful: 3, enduring: 3, iron_will: 3, warrior_monk: 1, ambush_ward: 5, mirror_temper: 3 },
    habitus: { prayer_weave: 5, empowered: 3, litany: 3, clarity: 3, seraph_voice: 1, ambush_ward: 5, mirror_temper: 3 },
    fireball: { potency: 5, surge: 3, mastery: 1 }
  };

  // ---- v384 true cross-role loadouts (forced gear + pure ranks per role) ----
  const ROLE_KITS = {
    rust: {
      assassin: { w: 'rusted_dagger', a: 'leather_armor', s: 'wooden_buckler', t: 'strength_ring', hot: 'rust' },
      mage:     { w: 'staff_quartz', a: 'cloth_robe', s: 'wooden_buckler', t: 'rime_ring', hot: 'rust' },
      wall:     { w: 'rusted_sword', a: 'leather_armor', s: 'wooden_buckler', t: 'strength_ring', hot: 'rust' },
      brawler:  { w: null, a: 'patched_kasaya', s: 'wooden_buckler', t: 'fistwraps_ring', hot: 'rust' }
    },
    iron: {
      assassin: { w: 'iron_dagger', a: 'wayfarer_garb', s: 'iron_shield', t: 'strength_ring', hot: 'iron' },
      mage:     { w: 'staff_ruby', a: 'mage_robe', s: 'iron_shield', t: 'rime_ring', hot: 'iron' },
      wall:     { w: 'iron_sword', a: 'iron_armor', s: 'iron_shield', t: 'strength_ring', hot: 'iron' },
      brawler:  { w: null, a: 'ironthread_kasaya', s: 'iron_shield', t: 'fistwraps_ring', hot: 'iron' }
    },
    steel: {
      assassin: { w: 'steel_dagger', a: 'ranger_garb', s: 'steel_shield', t: 'strength_ring', hot: 'steel' },
      mage:     { w: 'staff_sapphire', a: 'archmage_robe', s: 'steel_shield', t: 'rime_ring', hot: 'steel' },
      wall:     { w: 'steel_sword', a: 'steel_plate', s: 'steel_shield', t: 'strength_ring', hot: 'steel' },
      brawler:  { w: null, a: 'ironthread_kasaya', s: 'steel_shield', t: 'fistwraps_ring', hot: 'steel' }
    },
    silver: {
      assassin: { w: 'silver_dagger', a: 'ranger_garb', s: 'silver_shield', t: 'strength_ring', hot: 'silver' },
      mage:     { w: 'staff_sapphire', a: 'archmage_robe', s: 'silver_shield', t: 'rime_ring', hot: 'silver' },
      wall:     { w: 'silver_sword', a: 'steel_plate', s: 'silver_shield', t: 'strength_ring', hot: 'silver' },
      brawler:  { w: null, a: 'ironthread_kasaya', s: 'silver_shield', t: 'fistwraps_ring', hot: 'silver' }
    },
    mythril: {
      assassin: { w: 'mythril_dagger', a: 'shadowweave_garb', s: 'mythril_shield', t: 'strength_ring', hot: 'mythril' },
      mage:     { w: 'staff_emerald', a: 'holy_vestments', s: 'mythril_shield', t: 'rime_ring', hot: 'mythril' },
      wall:     { w: 'mythril_sword', a: 'mythril_plate', s: 'mythril_shield', t: 'strength_ring', hot: 'mythril' },
      brawler:  { w: null, a: 'sunsilk_kasaya', s: 'mythril_shield', t: 'fistwraps_ring', hot: 'mythril' }
    },
    dragon: {
      assassin: { w: 'dragonbone_dagger', a: 'eclipse_garb', s: 'dragonbone_shield', t: 'strength_ring', hot: 'dragon' },
      mage:     { w: 'staff_dragonhorn', a: 'wyrmshroud_robe', s: 'dragonbone_shield', t: 'rime_ring', hot: 'dragon' },
      wall:     { w: 'dragonbone_sword', a: 'dragonbone_plate', s: 'dragonbone_shield', t: 'strength_ring', hot: 'dragon' },
      brawler:  { w: null, a: 'dragonhide_kasaya', s: 'dragonbone_shield', t: 'fistwraps_ring', hot: 'dragon' }
    },
    oblivion: {
      assassin: { w: 'oblivion_dagger', a: 'eclipse_garb', s: 'oblivion_aegis', t: 'strength_ring', hot: 'oblivion' },
      mage:     { w: 'staff_oblivion', a: 'void_mantle', s: 'oblivion_aegis', t: 'rime_ring', hot: 'oblivion' },
      wall:     { w: 'oblivion_sword', a: 'oblivion_plate', s: 'oblivion_aegis', t: 'strength_ring', hot: 'oblivion' },
      brawler:  { w: null, a: 'oblivion_kasaya', s: 'oblivion_aegis', t: 'fistwraps_ring', hot: 'oblivion' }
    },
    dawn: {
      assassin: { w: 'dawnstone_dagger', a: 'dawnweave_garb', s: 'dawnstone_aegis', t: 'strength_ring', hot: 'dawn' },
      mage:     { w: 'staff_dawnstone', a: 'dawnshroud_robe', s: 'dawnstone_aegis', t: 'rime_ring', hot: 'dawn' },
      wall:     { w: 'dawnstone_sword', a: 'dawnstone_plate', s: 'dawnstone_aegis', t: 'strength_ring', hot: 'dawn' },
      brawler:  { w: null, a: 'dawnsilk_kasaya', s: 'dawnstone_aegis', t: 'fistwraps_ring', hot: 'dawn' }
    }
  };
  const ROLE_RANKS = {
    assassin: {
      zero: {},
      partial: { dagger: { fang: 3, backstab: 1, fleet: 1, venom: 1 }, parry: { instinct: 1 }, shield: { guard: 2, rebound: 1, bulwark: 1 }, armor: { iron_skin: 3, tempered: 1, vigor: 2, ambush_ward: 5, mirror_temper: 3 } },
      max: { dagger: { fang: 5, backstab: 3, fleet: 3, venom: 3, assassin: 1 }, feint_attack: { potency: 5, surge: 3, mastery: 1 }, parry: { instinct: 3, master: 1 }, shield: { guard: 5, rebound: 3, bulwark: 3, aegis: 1 }, armor: { iron_skin: 5, tempered: 3, vigor: 3, second_wind: 3, adamant: 1, ambush_ward: 5, mirror_temper: 3 } }
    },
    mage: {
      zero: {},
      partial: { staff: { power: 3, burst: 1, echo: 1 }, fireball: { potency: 3, surge: 1, mastery: 1 }, robe: { wardweave: 3, spellward: 1, deep_font: 2, ambush_ward: 5, mirror_temper: 3 }, parry: { instinct: 1 }, shield: { guard: 2, rebound: 1, bulwark: 1 } },
      max: { staff: { power: 5, burst: 3, echo: 3, archon: 1 }, fireball: { potency: 5, surge: 3, mastery: 1 }, robe: { wardweave: 5, spellward: 3, deep_font: 3, mindveil: 3, archward: 1, ambush_ward: 5, mirror_temper: 3 }, parry: { instinct: 3, master: 1 }, shield: { guard: 5, rebound: 3, bulwark: 3, aegis: 1 } }
    },
    wall: {
      zero: {},
      partial: { sword: { edge: 3, twin: 1, execute: 1 }, shield: { guard: 2, rebound: 1, bulwark: 1 }, armor: { iron_skin: 3, tempered: 1, vigor: 2, ambush_ward: 5, mirror_temper: 3 }, parry: { instinct: 1 } },
      max: { sword: { edge: 5, twin: 3, execute: 3, crescent: 3, master: 1 }, shield: { guard: 5, rebound: 3, bulwark: 3, aegis: 1 }, armor: { iron_skin: 5, tempered: 3, vigor: 3, second_wind: 3, adamant: 1, ambush_ward: 5, mirror_temper: 3 }, parry: { instinct: 3, master: 1 } }
    },
    brawler: {
      zero: {},
      partial: { unarmed: { stance: 3, flurry: 1, palm: 2, focus: 1, drive: 1 }, kasaya: { strong_thread: 3, forceful: 1, ambush_ward: 5, mirror_temper: 3 }, parry: { instinct: 1 }, shield: { guard: 2, rebound: 1, bulwark: 1 } },
      max: { unarmed: { stance: 5, flurry: 3, palm: 3, focus: 3, drive: 3, grandmaster: 1 }, shadow_disciples: { potency: 5, surge: 3, mastery: 1 }, kasaya: { strong_thread: 5, forceful: 3, enduring: 3, iron_will: 3, warrior_monk: 1, ambush_ward: 5, mirror_temper: 3 }, parry: { instinct: 3, master: 1 }, shield: { guard: 5, rebound: 3, bulwark: 3, aegis: 1 } }
    }
  };

  // Kits: w/a/s/t ids + hotbar staff key. ALT armor ids for shootouts via kitOverride.
  const KITS = {
    steel: {
      human:      { w: 'steel_sword', a: 'steel_plate', s: 'steel_shield', t: 'strength_ring', hot: 'steel' },
      werewolf:   { w: 'steel_dagger', a: 'ranger_garb', s: 'steel_shield', t: 'strength_ring', hot: 'steel' },
      grenouille: { w: 'staff_sapphire', a: 'archmage_robe', s: 'steel_shield', t: 'rime_ring', hot: 'steel' },
      kinnatma:   { w: 'steel_sword', a: 'steel_plate', s: 'steel_shield', t: 'strength_ring', hot: 'steel' },
      quansalbar: { w: null, a: 'ironthread_kasaya', s: 'steel_shield', t: 'fistwraps_ring', hot: 'steel' },
      usaghito:   { w: 'steel_whip', a: 'ranger_garb', s: 'steel_shield', t: 'strength_ring', hot: 'steel' },
      shin:       { w: 'wand_sapphire', a: 'archmage_robe', s: 'steel_shield', t: 'obsidian_ring', hot: 'steel' },
      wose:       { w: 'steel_whip', a: 'ranger_garb', s: 'steel_shield', t: 'strength_ring', hot: 'steel' }
    },
    dragon: {
      human:      { w: 'dragonbone_sword', a: 'dragonbone_plate', s: 'dragonbone_shield', t: 'strength_ring', hot: 'dragon' },
      werewolf:   { w: 'dragonbone_dagger', a: 'eclipse_garb', s: 'dragonbone_shield', t: 'strength_ring', hot: 'dragon' },
      grenouille: { w: 'staff_dragonhorn', a: 'wyrmshroud_robe', s: 'dragonbone_shield', t: 'rime_ring', hot: 'dragon' },
      kinnatma:   { w: 'dragonbone_sword', a: 'dragonbone_plate', s: 'dragonbone_shield', t: 'strength_ring', hot: 'dragon' },
      quansalbar: { w: null, a: 'dragonhide_kasaya', s: 'dragonbone_shield', t: 'fistwraps_ring', hot: 'dragon' },
      usaghito:   { w: 'dragonbone_whip', a: 'eclipse_garb', s: 'dragonbone_shield', t: 'strength_ring', hot: 'dragon' },
      shin:       { w: 'wand_dragonhorn', a: 'wyrmshroud_robe', s: 'dragonbone_shield', t: 'obsidian_ring', hot: 'dragon' },
      wose:       { w: 'dragonbone_whip', a: 'eclipse_garb', s: 'dragonbone_shield', t: 'strength_ring', hot: 'dragon' }
    },
    dawn: {
      human:      { w: 'dawnstone_sword', a: 'dawnstone_plate', s: 'dawnstone_aegis', t: 'strength_ring', hot: 'dawn' },
      werewolf:   { w: 'dawnstone_dagger', a: 'dawnweave_garb', s: 'dawnstone_aegis', t: 'strength_ring', hot: 'dawn' },
      grenouille: { w: 'staff_dawnstone', a: 'dawnshroud_robe', s: 'dawnstone_aegis', t: 'rime_ring', hot: 'dawn' },
      kinnatma:   { w: 'dawnstone_sword', a: 'dawnstone_plate', s: 'dawnstone_aegis', t: 'strength_ring', hot: 'dawn' },
      quansalbar: { w: null, a: 'dawnsilk_kasaya', s: 'dawnstone_aegis', t: 'fistwraps_ring', hot: 'dawn' },
      usaghito:   { w: 'dawnstone_whip', a: 'dawnweave_garb', s: 'dawnstone_aegis', t: 'strength_ring', hot: 'dawn' },
      shin:       { w: 'wand_dawnstone', a: 'dawnshroud_robe', s: 'dawnstone_aegis', t: 'obsidian_ring', hot: 'dawn' },
      wose:       { w: 'dawnstone_whip', a: 'dawnweave_garb', s: 'dawnstone_aegis', t: 'strength_ring', hot: 'dawn' }
    },
    rust: {
      human:      { w: 'rusted_sword', a: 'leather_armor', s: 'wooden_buckler', t: 'strength_ring', hot: 'rust' },
      werewolf:   { w: 'rusted_dagger', a: 'leather_armor', s: 'wooden_buckler', t: 'strength_ring', hot: 'rust' },
      grenouille: { w: 'staff_quartz', a: 'cloth_robe', s: 'wooden_buckler', t: 'rime_ring', hot: 'rust' },
      kinnatma:   { w: 'rusted_sword', a: 'leather_armor', s: 'wooden_buckler', t: 'strength_ring', hot: 'rust' },
      quansalbar: { w: null, a: 'patched_kasaya', s: 'wooden_buckler', t: 'fistwraps_ring', hot: 'rust' },
      usaghito:   { w: 'rusted_whip', a: 'leather_armor', s: 'wooden_buckler', t: 'strength_ring', hot: 'rust' },
      shin:       { w: 'wand_quartz', a: 'cloth_robe', s: 'wooden_buckler', t: 'obsidian_ring', hot: 'rust' },
      wose:       { w: 'rusted_whip', a: 'leather_armor', s: 'wooden_buckler', t: 'strength_ring', hot: 'rust' }
    },
    iron: {
      human:      { w: 'iron_sword', a: 'iron_armor', s: 'iron_shield', t: 'strength_ring', hot: 'iron' },
      werewolf:   { w: 'iron_dagger', a: 'wayfarer_garb', s: 'iron_shield', t: 'strength_ring', hot: 'iron' },
      grenouille: { w: 'staff_ruby', a: 'mage_robe', s: 'iron_shield', t: 'rime_ring', hot: 'iron' },
      kinnatma:   { w: 'iron_sword', a: 'iron_armor', s: 'iron_shield', t: 'strength_ring', hot: 'iron' },
      quansalbar: { w: null, a: 'ironthread_kasaya', s: 'iron_shield', t: 'fistwraps_ring', hot: 'iron' },
      usaghito:   { w: 'iron_whip', a: 'wayfarer_garb', s: 'iron_shield', t: 'strength_ring', hot: 'iron' },
      shin:       { w: 'wand_ruby', a: 'mage_robe', s: 'iron_shield', t: 'obsidian_ring', hot: 'iron' },
      wose:       { w: 'iron_whip', a: 'wayfarer_garb', s: 'iron_shield', t: 'strength_ring', hot: 'iron' }
    },
    silver: {
      human:      { w: 'silver_sword', a: 'steel_plate', s: 'silver_shield', t: 'strength_ring', hot: 'silver' },
      werewolf:   { w: 'silver_dagger', a: 'ranger_garb', s: 'silver_shield', t: 'strength_ring', hot: 'silver' },
      grenouille: { w: 'staff_sapphire', a: 'archmage_robe', s: 'silver_shield', t: 'rime_ring', hot: 'silver' },
      kinnatma:   { w: 'silver_sword', a: 'steel_plate', s: 'silver_shield', t: 'strength_ring', hot: 'silver' },
      quansalbar: { w: null, a: 'ironthread_kasaya', s: 'silver_shield', t: 'fistwraps_ring', hot: 'silver' },
      usaghito:   { w: 'silver_whip', a: 'ranger_garb', s: 'silver_shield', t: 'strength_ring', hot: 'silver' },
      shin:       { w: 'wand_sapphire', a: 'archmage_robe', s: 'silver_shield', t: 'obsidian_ring', hot: 'silver' },
      wose:       { w: 'silver_whip', a: 'ranger_garb', s: 'silver_shield', t: 'strength_ring', hot: 'silver' }
    },
    mythril: {
      human:      { w: 'mythril_sword', a: 'mythril_plate', s: 'mythril_shield', t: 'strength_ring', hot: 'mythril' },
      werewolf:   { w: 'mythril_dagger', a: 'shadowweave_garb', s: 'mythril_shield', t: 'strength_ring', hot: 'mythril' },
      grenouille: { w: 'staff_emerald', a: 'holy_vestments', s: 'mythril_shield', t: 'rime_ring', hot: 'mythril' },
      kinnatma:   { w: 'mythril_sword', a: 'mythril_plate', s: 'mythril_shield', t: 'strength_ring', hot: 'mythril' },
      quansalbar: { w: null, a: 'sunsilk_kasaya', s: 'mythril_shield', t: 'fistwraps_ring', hot: 'mythril' },
      usaghito:   { w: 'mythril_whip', a: 'shadowweave_garb', s: 'mythril_shield', t: 'strength_ring', hot: 'mythril' },
      shin:       { w: 'wand_emerald', a: 'holy_vestments', s: 'mythril_shield', t: 'obsidian_ring', hot: 'mythril' },
      wose:       { w: 'mythril_whip', a: 'shadowweave_garb', s: 'mythril_shield', t: 'strength_ring', hot: 'mythril' }
    },
    oblivion: {
      human:      { w: 'oblivion_sword', a: 'oblivion_plate', s: 'oblivion_aegis', t: 'strength_ring', hot: 'oblivion' },
      werewolf:   { w: 'oblivion_dagger', a: 'eclipse_garb', s: 'oblivion_aegis', t: 'strength_ring', hot: 'oblivion' },
      grenouille: { w: 'staff_oblivion', a: 'void_mantle', s: 'oblivion_aegis', t: 'rime_ring', hot: 'oblivion' },
      kinnatma:   { w: 'oblivion_sword', a: 'oblivion_plate', s: 'oblivion_aegis', t: 'strength_ring', hot: 'oblivion' },
      quansalbar: { w: null, a: 'oblivion_kasaya', s: 'oblivion_aegis', t: 'fistwraps_ring', hot: 'oblivion' },
      usaghito:   { w: 'oblivion_whip', a: 'eclipse_garb', s: 'oblivion_aegis', t: 'strength_ring', hot: 'oblivion' },
      shin:       { w: 'wand_oblivion', a: 'void_mantle', s: 'oblivion_aegis', t: 'obsidian_ring', hot: 'oblivion' },
      wose:       { w: 'oblivion_whip', a: 'eclipse_garb', s: 'oblivion_aegis', t: 'strength_ring', hot: 'oblivion' }
    }
  };
  const LEVELS = [
    { lv: 1, band: 'none' }, { lv: 10, band: 'rust' },
    { lv: 20, band: 'iron' }, { lv: 30, band: 'steel' },
    { lv: 40, band: 'silver' }, { lv: 55, band: 'mythril' },
    { lv: 70, band: 'dragon' }, { lv: 85, band: 'oblivion' },
    { lv: 100, band: 'dawn' }
  ];

  function mulberry32(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function ROf(R, tree, node) { try { return (R[tree] && R[tree][node]) | 0; } catch (e) { return 0; } }

  // ---- fighter build ---------------------------------------------------------
  // opts: {kitOverride: {race: {w,a,s,t}}, ranksOverride, role}
  function buildFighter(race, lv, band, opts) {
    opts = opts || {};
    const role = opts.role || 'mixed';
    const pts = 3 * Math.max(0, lv - 1);
    const st = { str: 5, end: 5, agi: 5, int: 5, cha: 5, luk: 5, for: 5 };
    const rb = RACE_BONUS[race] || {};
    for (const k in st) st[k] += (rb[k] || 0);
    const sp = opts.splitsOverride || SPLITS[race], keys = Object.keys(sp);
    let acc = 0;
    keys.forEach(function (k, i) {
      const v = (i === keys.length - 1) ? pts - acc : Math.floor(pts * sp[k]);
      acc += v; st[k] += v;
    });
    const _bandR = (band === 'none' || band === 'rust' || band === 'iron') ? RANKS_ZERO : ((band === 'dragon' || band === 'dawn' || band === 'oblivion') ? RANKS_MAX : RANKS_STEEL);
    const _roleR = (role !== 'mixed' && ROLE_RANKS[role]) ? ROLE_RANKS[role][(band === 'none' || band === 'rust' || band === 'iron') ? 'zero' : ((band === 'dragon' || band === 'dawn' || band === 'oblivion') ? 'max' : 'partial')] : null;
    const R = _roleR ? JSON.parse(JSON.stringify(_roleR)) : _bandR;
    if (opts.ranksOverride) for (const t in opts.ranksOverride) R[t] = opts.ranksOverride[t];
    let kit = band === 'none' ? { w: null, a: null, s: null, t: null, hot: 'none' }
      : Object.assign({}, KITS[band][race]);
    if (role !== 'mixed' && band !== 'none' && ROLE_KITS[band] && ROLE_KITS[band][role]) kit = Object.assign({}, ROLE_KITS[band][role]);
    if (opts.kitOverride && opts.kitOverride[race]) Object.assign(kit, opts.kitOverride[race]);
    const up = 3.5; // v396: max workbench (up5 = +250% = x3.5 flats) at EVERY tier, per user
    function G(id) { return (id && GEAR[id]) || {}; }
    const gw = G(kit.w), ga = G(kit.a), gs = G(kit.s), gt = G(kit.t);
    const fam = gw.fam || 'unarmed';
    const cls = ga.cls || null;
    // flats
    let bAtk = (gw.atk || 0) * up + (ga.atk || 0) * up;
    let bMatk = (gw.matk || 0) * up + (ga.matk || 0) * up;
    let bDef = (ga.def || 0) * up + (gs.def || 0) * up;
    let bSdef = (ga.sdef || 0) * up + (gs.sdef || 0) * up + (ga.def || 0) * up; // legacy armor spill
    let bHp = (gw.hp || 0) * up + (ga.hp || 0) * up + (gs.hp || 0) * up;
    // tree statics
    if (cls === 'armor') {
      bDef += 3 * ROf(R, 'armor', 'iron_skin') + (ROf(R, 'armor', 'adamant') ? 8 : 0);
      bHp += 125 * ROf(R, 'armor', 'vigor');
    } else if (cls === 'robe') {
      bSdef += 3 * ROf(R, 'robe', 'wardweave') + (ROf(R, 'robe', 'archward') ? 8 : 0);
      bMatk += 6 * ROf(R, 'robe', 'deep_font');
    } else if (cls === 'kasaya') {
      bAtk += 4 * ROf(R, 'kasaya', 'strong_thread') + (ROf(R, 'kasaya', 'warrior_monk') ? 10 : 0);
    } else if (cls === 'habitus') {
      bMatk += 4 * ROf(R, 'habitus', 'prayer_weave') + (ROf(R, 'habitus', 'seraph_voice') ? 10 : 0);
    }
    if (fam === 'whip') bDef += 2 * ROf(R, 'whip', 'coils'); // Coiled Guard
    if (kit.s) { bDef += ROf(R, 'shield', 'guard') + (ROf(R, 'shield', 'aegis') ? 2 : 0); bSdef += ROf(R, 'shield', 'guard') + (ROf(R, 'shield', 'aegis') ? 2 : 0); }
    if (race === 'usaghito') { const c = st.cha; bAtk += c; bMatk += c; bDef += c; bSdef += c; } // Lucky Chorus charm share (self)
    const atk = Math.max(1, Math.round(8 + (st.str - 5) * 10 + bAtk));
    const matk = Math.max(1, Math.round(8 + (st.int - 5) * 10 + bMatk));
    const def = Math.max(0, Math.round(3 + (st.end - 5) * 10 + bDef));
    const sdef = Math.max(0, Math.round(3 + (st.for - 5) * 10 + bSdef));
    const cloneN = ((role === 'brawler' || role === 'mixed') && race === 'quansalbar' && (band === 'dragon' || band === 'dawn' || band === 'oblivion') && R.shadow_disciples) ? Math.min(4, 2 + (ROf(R, 'shadow_disciples', 'mastery') ? 1 : 0) + (ROf(R, 'shadow_disciples', 'surge') >= 3 ? 1 : 0)) : 0;
    const cloneDmgM = cloneN > 0 ? 0.5 * (1 + 0.15 * ROf(R, 'shadow_disciples', 'potency') + 0.08 * ROf(R, 'shadow_disciples', 'surge')) : 0;
    const maxHp = Math.max(1, Math.round((40 + (st.for - 5) * 50 + bHp) * (1 + 0.5 * cloneN)));
    // v365: live passive regen, simulated continuously in duel()
    const hpRegen = 5 + 5 * Math.max(0, st.for - 5) + (cls === 'armor' ? 1.0 * ROf(R, 'armor', 'second_wind') : 0);
    const lukOver = Math.max(0, st.luk - 5), strOver = Math.max(0, st.str - 5), agiOver = Math.max(0, st.agi - 5);
    const agiCd = 1 / (1 + agiOver * 0.005);
    const strM = (1 + strOver * 0.01) * (cls === 'kasaya' ? ((1 + 0.03 * ROf(R, 'kasaya', 'forceful')) * (ROf(R, 'kasaya', 'warrior_monk') ? 1.05 : 1)) : 1);
    const lukM = 1 + lukOver * 0.01;
    const habitusM = cls === 'habitus' ? ((1 + 0.03 * ROf(R, 'habitus', 'empowered')) * (ROf(R, 'habitus', 'seraph_voice') ? 1.05 : 1)) : 1;
    // weapon base mult (static part)
    let wBase = 1;
    if (fam === 'sword') wBase = (1 + 0.08 * ROf(R, 'sword', 'edge')) * (ROf(R, 'sword', 'master') ? 1.25 : 1);
    else if (fam === 'whip') wBase = (1 + 0.08 * ROf(R, 'whip', 'lash')) * (ROf(R, 'whip', 'crackmaster') ? 1.25 : 1);
    else if (fam === 'hammer') wBase = (1 + 0.08 * ROf(R, 'hammer', 'crush')) * (ROf(R, 'hammer', 'juggernaut') ? 1.25 : 1);
    else if (fam === 'unarmed') wBase = (1 + 0.08 * ROf(R, 'unarmed', 'stance')) * (ROf(R, 'unarmed', 'grandmaster') ? 1.25 : 1);
    else if (fam === 'dagger') wBase = (1 + 0.08 * ROf(R, 'dagger', 'fang')) * (ROf(R, 'dagger', 'assassin') ? 1.25 : 1);
    // wielded focus trees (spells)
    let wieldM = 1;
    if (fam === 'wand') wieldM = (1 + 0.06 * ROf(R, 'wand', 'focus')) * (ROf(R, 'wand', 'archmage') ? 1.15 : 1);
    else if (fam === 'staff') wieldM = (1 + 0.08 * ROf(R, 'staff', 'power')) * (ROf(R, 'staff', 'archon') ? 1.2 : 1);
    const fb = R.fireball || {};
    const spellPow = (1 + 0.15 * (fb.potency | 0) + 0.08 * (fb.surge | 0)) * lukM * wieldM * (STAFF_HOT[kit.hot] || 1) * (gt.ring === 'fire' ? 1.5 : 1) * habitusM;
    const ringPhys = gt.ring === 'physical' ? 1.5 : gt.ring === 'unarmed' ? 2 : 1;
    // v396: enchanted weapon element (opts.ench {id, greater}) + ring-element 1.5x melee match
    // (live items.js ringMult). Fists cannot enchant (live: only items go under the circle).
    const _ench = (opts.ench && ENCH[opts.ench.id]) ? opts.ench : null;
    const weapEl = (_ench && kit.w && fam !== 'unarmed') ? ENCH[_ench.id].el : null;
    const ringElM = (weapEl && gt.ring === weapEl) ? 1.5 : 1;
    let enchProc = null;
    if (weapEl) {
      const E = ENCH[_ench.id], gr = !!_ench.greater;
      enchProc = { type: E.type, ch: Math.min(0.75, E.ch + (gr ? 0.15 : 0)), cd: E.cd,
        dps: E.dps ? E.dps + (gr ? (E.dpsG - E.dps) : 0) : 0,
        dur: E.dur ? (gr ? E.durG : E.dur) : 0, pct: E.pct ? (gr ? E.pctG : E.pct) : 0 };
    }
    const wcd = gw.wcd || 0.38;
    const tierMult = gw.tier || 1;
    const tierSwing = Math.min(1.05, Math.max(0.85, 1 - 0.05 * (tierMult - 1)));
    let meleeInt = wcd * tierSwing * agiCd;
    if (race === 'quansalbar' && fam === 'unarmed') meleeInt *= 0.5;
    let spellCD = 2.0 * (1 - 0.08 * (fb.surge | 0)) * (fb.mastery ? 0.8 : 1) * agiCd;
    const hasFrost = band !== 'none' && (role === 'mage' || (role === 'mixed' && race === 'grenouille'));
    const frostPow = lukM * wieldM * (STAFF_HOT[kit.hot] || 1) * habitusM * (gt.ring === 'ice' ? 1.5 : 1);
    const frostCD = 2.2 * agiCd;
    const hl = R.heal || {};
    const healMult = (1 + 0.15 * (hl.potency | 0) + 0.08 * (hl.surge | 0)) * lukM * wieldM * (STAFF_HOT[kit.hot] || 1) * habitusM;
    const hasHeal = band !== 'none' && (role === 'mage' || (role === 'mixed' && (race === 'shin' || race === 'usaghito' || race === 'human')));
    const hasFireball = (role === 'mage') || (role === 'mixed'); // mixed keeps canonical LV1 fists+fireball; pure physical roles never cast
    const healCD = 5.0 * (1 - 0.08 * (hl.surge | 0)) * agiCd;
    if (fam === 'wand') spellCD *= 1 - 0.06 * ROf(R, 'wand', 'quicken');
    // parry
    const instinct = ROf(R, 'parry', 'instinct'), perfect = ROf(R, 'parry', 'master') ? 0.5 : 1;
    const parryCh = Math.min(0.5, 0.04 * instinct + (ROf(R, 'parry', 'master') ? 0.05 : 0));
    const hasShield = !!kit.s;
    const parryKind = hasShield ? 'shield' : 'fists';
    let parryFrac = parryKind === 'shield' ? (1 / 20) * (gs.parry || 1) * Math.pow(0.9, ROf(R, 'shield', 'bulwark')) * perfect
      : (1 / 10) * perfect; // wielded-weapon offhand never happens headless (shield or fists)
    if (!hasShield && fam !== 'unarmed' && kit.w) parryFrac = (1 / 10) * perfect;
    if (!hasShield && fam === 'unarmed' && !kit.w) parryFrac = (1 / 5) * perfect;
    const reboundCh = hasShield ? Math.min(0.75, 0.08 * ROf(R, 'shield', 'rebound') + (ROf(R, 'shield', 'aegis') ? 0.25 : 0)) : 0;
    const reboundPow = hasShield ? (ROf(R, 'shield', 'aegis') ? 1 : 0.5) : 0;
    // resists capped .05
    let resP = Math.min(0.05, (ga.resP || 0) + (cls === 'armor' ? Math.min(0.015, 0.002 * ROf(R, 'armor', 'tempered') + (ROf(R, 'armor', 'adamant') ? 0.004 : 0)) : 0));
    let resM = Math.min(0.05, (ga.resM || 0) + (cls === 'robe' ? Math.min(0.015, 0.002 * ROf(R, 'robe', 'spellward') + (ROf(R, 'robe', 'archward') ? 0.004 : 0)) : 0));
    // echoes / periodic / stuns
    let twinCh = 0, twinMult = 0.6;
    if (fam === 'sword' && ROf(R, 'sword', 'twin')) { twinCh = 0.15 * ROf(R, 'sword', 'twin'); twinMult = ROf(R, 'sword', 'master') ? 0.8 : 0.6; }
    if (fam === 'unarmed' && ROf(R, 'unarmed', 'flurry')) { twinCh = 0.15 * ROf(R, 'unarmed', 'flurry'); twinMult = ROf(R, 'unarmed', 'grandmaster') ? 0.8 : 0.6; }
    const crescent = fam === 'sword' && ROf(R, 'sword', 'crescent') ? { every: ROf(R, 'sword', 'master') ? 4 : 5, mult: [0, 0.6, 0.8, 1][ROf(R, 'sword', 'crescent')] || 1 } : null;
    const snap = fam === 'whip' && ROf(R, 'whip', 'snapback') ? { every: ROf(R, 'whip', 'crackmaster') ? 4 : 6, mult: 0.6 } : null;
    const execR = fam === 'sword' ? ROf(R, 'sword', 'execute') : 0;
    const palm = fam === 'unarmed' && ROf(R, 'unarmed', 'palm') ? { ch: 0.12 * ROf(R, 'unarmed', 'palm'), dur: ROf(R, 'unarmed', 'grandmaster') ? 1.5 : 1 } : null;
    let whipTree = null;
    if (fam === 'whip' && ROf(R, 'whip', 'sting')) {
      whipTree = { ch: 0.12 * ROf(R, 'whip', 'sting'), dur: 0.5 + 0.25 * ROf(R, 'whip', 'sting') + (ROf(R, 'whip', 'crackmaster') ? 0.5 : 0) };
    }
    const whipTier = fam === 'whip' && band !== 'none' ? WHIP_TIER[band] : null;
    const driveFrac = [0, 0.10, 0.20, 0.30][ROf(R, 'unarmed', 'drive')] || 0;
    const hiBand = (band === 'dragon' || band === 'dawn' || band === 'oblivion');
    let critCh = 0.05 + lukOver * 0.02 + (fam === 'unarmed' ? 0.08 * ROf(R, 'unarmed', 'focus') : 0) + (fam === 'dagger' ? 0.08 * ROf(R, 'dagger', 'backstab') : 0);
    const critMult = Math.max(1.2, 1.8 + lukOver * 0.01);
    let dodge = Math.min(0.30, lukOver * 0.001 + (fam === 'unarmed' ? 0.03 * ROf(R, 'unarmed', 'focus') : 0) + (fam === 'dagger' ? 0.03 * ROf(R, 'dagger', 'fleet') : 0));
    // ---- v7 live movement/MP/range fields ----
    const v7wRange = V7.wRange[fam] || 1.8;
    const v7spd = Math.max(1.5, 3.4 + (st.agi - 5) * 0.05 + (V7.gearSpd[kit.a] || 0) + (fam === 'dagger' ? 3.4 * 0.04 * ROf(R, 'dagger', 'fleet') : 0));
    const v7intOver = Math.max(0, st.int - 5), v7endOver = Math.max(0, st.end - 5);
    const v7maxMp = Math.max(0, Math.round(20 + v7intOver * 10 + (V7.staffMp[kit.w] || 0) + (V7.armorMp[kit.a] || 0)));
    const v7mpRegen = 5 + v7intOver * 0.25;
    const v7maxStam = Math.max(20, Math.round(100 + v7endOver * 10 + (V7.gearSt[kit.a] || 0)));
    const v7stamRegen = 5 + v7endOver * 0.25;
    const v7art = (hiBand && (role === 'mixed' || (role === 'brawler' && race === 'quansalbar'))) ? v6art(race) : null;
    // v382: deep arts are a LIST (kinnatma runs cinder_edge + holy_sword)
    const v7arts = (hiBand && (role === 'mixed' || (role === 'brawler' && race === 'quansalbar'))) ? v6arts(race) : [];
    const v7artRange = v7arts.length ? Math.max.apply(null, v7arts.map(function (a) { return a.id === 'holy_sword' ? 3 : a.id === 'thundering_crack' ? 5 : v7wRange; })) : v7wRange;
    const v7sh = (hiBand && role === 'mixed') ? v6shallow(race) : null;
    // v379: shallow is a LIST (humans run faux_chop + glancing_arc as separate arts)
    const v7shArr = v7sh ? (Array.isArray(v7sh) ? v7sh : [v7sh]) : [];
    // v382: Spirit Mend halves kinnatma shallow cooldowns (live
    // effectiveCooldown mirror — deep refire handled via artRefire below)
    if (race === 'kinnatma') for (const _s of v7shArr) _s.cd /= 2;
    const v7shallowRange = v7shArr.length ? Math.max.apply(null, v7shArr.map(function (s) { return V7.shallowRange[s.id] || 2.6; })) : v7wRange;
    const v7role = role === 'mage' ? 'kite' : (role === 'assassin' || role === 'brawler') ? 'chase' : role === 'wall' ? 'mid' : ((race === 'grenouille' || race === 'shin') ? 'kite' : (race === 'werewolf' || race === 'quansalbar' || race === 'wose') ? 'chase' : 'mid');
    const v7wantRange = v7role === 'kite' ? 5.0 : v7role === 'chase' ? v7wRange * 0.8 : 2.6;
    const v7fireRange = 8 + (fb.mastery ? 1.5 : 0);
    let v7spellReach = v7fireRange;
    const _rm = hiBand ? v6roleMids(role, race, agiCd) : [];
    for (const _m of _rm) v7spellReach = Math.max(v7spellReach, V7.midRange[_m.id] || 0);
    if (!hasFireball && !_rm.length) v7spellReach = 0;
    const v7feintReach = ((role === 'assassin' || role === 'mixed') && race === 'werewolf' && fam === 'dagger' && (band === 'dragon' || band === 'dawn' || band === 'oblivion') && R.feint_attack) ? 8 : 0;
    return {
      key: race, race: race, lv: lv, band: band, stats: st, kit: kit, fam: fam,
      maxHp: maxHp, atk: atk, matk: matk, def: def, sdef: sdef, hpRegen: hpRegen,
      shadowstep: (race === 'quansalbar' && band !== 'none'),
      lukOver: lukOver, strOver: strOver, strM: strM, lukM: lukM,
      critCh: critCh, critMult: critMult, dodge: dodge,
      wBase: wBase, execR: execR, twinCh: twinCh, twinMult: twinMult,
      crescent: crescent, snap: snap, palm: palm, whipTree: whipTree, whipTier: whipTier,
      driveFrac: driveFrac, parryCh: parryCh, parryKind: parryKind, parryFrac: parryFrac,
      reboundCh: reboundCh, reboundPow: reboundPow,
      resP: resP, resM: resM, ringPhys: ringPhys, weapEl: weapEl, ringElM: ringElM, enchProc: enchProc,
      spellPow: spellPow, spellCD: spellCD, hasFrost: hasFrost, frostPow: frostPow, frostCD: frostCD, hasHeal: hasHeal, healMult: healMult, healCD: healCD,
      hamSunder: ROf(R, 'hammer', 'sunder') ? { ch: 0.25 * ROf(R, 'hammer', 'sunder'), amt: 3 * ROf(R, 'hammer', 'sunder') } : null,
      hamShatterR: ROf(R, 'hammer', 'shatter'),
      hamConcuss: ROf(R, 'hammer', 'concuss') ? { ch: 0.12 * ROf(R, 'hammer', 'concuss'), dur: ROf(R, 'hammer', 'juggernaut') ? 1.5 : 1 } : null,
      venomR: ROf(R, 'dagger', 'venom'),
      hasAssassin: ROf(R, 'dagger', 'assassin') > 0,
      feint: ((role === 'assassin' || role === 'mixed') && race === 'werewolf' && fam === 'dagger' && (band === 'dragon' || band === 'dawn' || band === 'oblivion') && R.feint_attack) ? { dashes: 2, techMult: 1 + 0.15 * ROf(R, 'feint_attack', 'potency') + 0.08 * ROf(R, 'feint_attack', 'surge') } : null,
      clones: cloneN > 0 ? { count: cloneN, dmgMult: cloneDmgM } : null,
      quanDmg: cloneN > 0 ? 1 + cloneN * cloneDmgM : 1,
      art: (hiBand && (role === 'mixed' || (role === 'brawler' && race === 'quansalbar'))) ? v6art(race) : null, arts: v7arts,
      // v382: Kin deep refire on halved live CDs (cinder 25s->12.5s, holy
      // 60s->30s); other races fire their single deep once per duel.
      artRefire: (race === 'kinnatma' && hiBand) ? { cinder_edge: 12.5, holy_sword: 30 } : null,
      ambush: cls ? Math.min(5, ROf(R, cls, 'ambush_ward')) : 0,
      mirror: cls ? Math.min(3, ROf(R, cls, 'mirror_temper')) : 0,
      cata: (hiBand && (role === 'mage' || role === 'mixed')) ? v6cata(race) : null,
      mids: hiBand ? v6roleMids(role, race, agiCd) : [],
      icicle: (hiBand && (role === 'mage' || role === 'mixed')) ? v6icicle(race, agiCd) : null,
      shallow: v7shArr.length ? v7shArr[0] : null, shallows: v7shArr,
      reflector: hiBand && race === 'wose' && (role === 'wall' || role === 'mixed'),
      burnDps: Math.max(1, Math.round(4 * spellPow)), burnDefDown: Math.max(1, Math.round(2 * spellPow)),
      burnMs: fb.mastery ? 6000 : 4000,
      meleeInt: meleeInt, tierMult: tierMult, famDmg: FAM_DMG[fam] || 1,
      hasFireball: hasFireball, roleKey: role,
      hasSpells: true,
      spd: v7spd, maxMp: v7maxMp, mpRegen: v7mpRegen, maxStam: v7maxStam, stamRegen: v7stamRegen,
      wRange: v7wRange, fireRange: v7fireRange, frostRange: 6, artRange: v7artRange,
      shallowRange: v7shallowRange, spellReach: v7spellReach, feintReach: v7feintReach,
      role: v7role, wantRange: v7wantRange
    };
  }

  // spec = {w,a,s,t (item ids, null allowed), fb,fr,he (0/1), mids[] (ids),
  // cata (id|null), arts[] (ids), shal[] (ids), ic (0/1), ai ('kite'|'chase'|'mid')}
  function buildFree(race, lv, band, spec) {
    spec = spec || {};
    const kit = { w: (spec.w && GEAR[spec.w]) ? spec.w : null, a: (spec.a && GEAR[spec.a]) ? spec.a : null, s: (spec.s && GEAR[spec.s]) ? spec.s : null, t: (spec.t && GEAR[spec.t]) ? spec.t : null, hot: band };
    const so = {}; if (spec.split) { for (const k of ['str', 'end', 'agi', 'int', 'cha', 'luk', 'for']) so[k] = Math.max(0, +spec.split[k] || 0); }
    const f = buildFighter(race, lv, band, { role: 'mixed', kitOverride: { [race]: kit }, splitsOverride: spec.split ? so : undefined, ench: spec.ench });
    f.ench = spec.ench || null;
    const hiBand = (band === 'dragon' || band === 'dawn' || band === 'oblivion');
    const agiCd = 1 / (1 + Math.max(0, f.stats.agi - 5) * 0.005);
    f.roleKey = 'free';
    f.spec = spec;
    f.hasFireball = !!spec.fb;
    f.hasFrost = !!spec.fr && band !== 'none';
    f.hasHeal = !!spec.he && band !== 'none';
    f.mids = hiBand ? (spec.mids || []).filter(function (id) { return MID_POOL[id]; }).map(function (id) {
      const b = MID_POOL[id];
      return Object.assign({ id: id, cd: b.cdm * agiCd }, b);
    }) : [];
    f.cata = (hiBand && spec.cata && CATA_POOL[spec.cata]) ? Object.assign({}, CATA_POOL[spec.cata]) : null;
    f.arts = (hiBand && spec.arts) ? spec.arts.filter(function (id) { return ART_POOL[id]; }).map(function (id) { return Object.assign({}, ART_POOL[id]); }) : [];
    f.art = f.arts.length ? f.arts[0] : null;
    f.artRefire = (race === 'kinnatma' && hiBand && f.arts.some(function (a) { return a.id === 'cinder_edge' || a.id === 'holy_sword'; })) ? { cinder_edge: 12.5, holy_sword: 30 } : null;
    f.icicle = (hiBand && spec.ic) ? { ch: 0.825, cd: 3.2 * agiCd } : null;
    f.shallows = (hiBand && spec.shal) ? spec.shal.filter(function (id) { return SHAL_POOL[id]; }).map(function (id) { return Object.assign({}, SHAL_POOL[id]); }) : [];
    f.shallow = f.shallows.length ? f.shallows[0] : null;
    if (race === 'kinnatma') for (const _s of f.shallows) _s.cd /= 2;
    const Rb = (band === 'none' || band === 'rust' || band === 'iron') ? RANKS_ZERO : (hiBand ? RANKS_MAX : RANKS_STEEL);
    f.feint = ((race === 'werewolf') && f.fam === 'dagger' && hiBand && ROf(Rb, 'feint_attack', 'potency')) ? { dashes: 2, techMult: 1 + 0.15 * ROf(Rb, 'feint_attack', 'potency') + 0.08 * ROf(Rb, 'feint_attack', 'surge') } : null;
    f.feintReach = f.feint ? 8 : 0;
    f.wRange = V7.wRange[f.fam] || 1.8;
    f.artRange = f.arts.length ? Math.max.apply(null, f.arts.map(function (a) { return a.id === 'holy_sword' ? 3 : a.id === 'thundering_crack' ? 5 : f.wRange; })) : f.wRange;
    f.shallowRange = f.shallows.length ? Math.max.apply(null, f.shallows.map(function (s) { return V7.shallowRange[s.id] || 2.6; })) : f.wRange;
    f.role = (spec.ai === 'kite' || spec.ai === 'chase' || spec.ai === 'mid') ? spec.ai : 'mid';
    f.wantRange = f.role === 'kite' ? 5.0 : f.role === 'chase' ? f.wRange * 0.8 : 2.6;
    f.spellReach = f.hasFireball ? f.fireRange : 0;
    for (const _m of f.mids) f.spellReach = Math.max(f.spellReach, V7.midRange[_m.id] || 0);
    if (!f.hasFireball && !f.mids.length) f.spellReach = 0;
    return f;
  }
  function wolfTierOf(frac) {
    for (let i = WOLF_TIERS.length - 1; i >= 0; i--) if (frac <= WOLF_TIERS[i].hp) return i;
    return -1;
  }
  function mit(raw, def) { // dealDamage core: flat then v350 percentage cut
    const d = Math.max(1, Math.round(raw - def * 0.4));
    return Math.max(1, Math.round(d * (raw / (raw + def * 1.5))));
  }

  // ---- duel ------------------------------------------------------------------
  // MELEE_UNLOCK: closing distance takes ~2s (fireball range 8 vs melee 1.8,
  // move ~3.4-4 tiles/s from ~8 tiles out). Spells fly from 0.5s; melee is
  // locked until 2.0s. Without this, t=0 mutual melee makes every band a
  // first-strike coin flip and casters never cast. Documented assumption.
  const MELEE_UNLOCK = 2.0;
  function duel(A0, B0, order, opts) {
    opts = opts || {};
    const rand = opts.rng || Math.random;
    const timeout = 120, eps = 0.02;
    function S(F) {
      return {
        hp: F.maxHp, burn: false, burnTick: 0, flatUntil: -1, flatTick: 0, poison: false, poisonTick: 1, poisonPct: 0.03, bleed: false, bleedTick: 1, blindUntil: 0, para: false, reflectUntil: 0, crackUntil: 0, artCD: {}, cataDone: false, pending: null, chanUntil: 0, midCD: {}, shallowCD: {}, shallowNext: 0, qstacks: [], kSurge: [],
        stunUntil: 0, freezeUntil: 0, slowUntil: 0, sunderUntil: 0, sunderAmt: 0, wStacks: [], hGuardUntil: 0, driveNext: 0, whipIcd: 0, healNext: 0, stacks: [],
        nM: 0, op: false,
        mp: F.maxMp, stam: F.maxStam, x: 0, y: 0, vx: 0, vy: 0, strafeDir: 1, strafeT: 0, stillT: 0, feintNext: 0, ssNext: 0
      };
    }
    const A = S(A0), B = S(B0);
    // v372 spatial: open 10 tiles apart mid-arena; bell tricks teleport
    A.x = V7.arenaW / 2 - V7.startDist / 2; A.y = V7.arenaH / 2;
    B.x = V7.arenaW / 2 + V7.startDist / 2; B.y = V7.arenaH / 2;
    A.strafeDir = rand() < 0.5 ? 1 : -1; B.strafeDir = rand() < 0.5 ? 1 : -1;
    let curDist = V7.startDist;
    // v369 quan shadowstep: blink behind the foe at the bell, blinding them
    if (A0.shadowstep && B.hp > 0) { B.blindUntil = Math.max(B.blindUntil, 2.5); A.x = B.x - 0.9; A.y = B.y; }
    if (B0.shadowstep && A.hp > 0) { A.blindUntil = Math.max(A.blindUntil, 2.5); B.x = A.x + 0.9; B.y = A.y; }
    curDist = Math.hypot(A.x - B.x, A.y - B.y);
    let t = 0, cdMA = 0, cdMB = 0, cdSA = 0.5, cdSB = 0.5, cdFA = 0.5, cdFB = 0.5;
    let movA = 0, movB = 0;
    let kinT = 2, usT = 12, huT = 10, stT = 3, shinT = 1;
    let tPrev = 0;
    A.burnTick = 1; B.burnTick = 1; A.flatTick = 0.8; B.flatTick = 0.8;
    let guard = 0;

    function prune(arr, now) {
      let w = 0;
      for (let i = 0; i < arr.length; i++) if (arr[i] > now) arr[w++] = arr[i];
      arr.length = w; return arr;
    }
    function wolfM(F, hp) {
      if (F.race !== 'werewolf') return 1;
      const i = wolfTierOf(hp / F.maxHp);
      return i >= 0 ? WOLF_TIERS[i].mult : 1;
    }
    function wolfL(F, hp) {
      if (F.race !== 'werewolf') return 0;
      const i = wolfTierOf(hp / F.maxHp);
      return i >= 0 ? WOLF_TIERS[i].leech : 0;
    }
    // Shell arts (v364): Ambush Ward opener + Mirror Temper reflection cut.
    // Live hook order: the defender's taken-check runs before the attacker's
    // dealt-consume inside one blow, so a mutual opening exchange still
    // blunts the incoming half. At most one proc per side per duel.
    const AMBUSH_DIV = [1, 2, 5, 10, 23, 50];
    function divOf(F) { return AMBUSH_DIV[Math.min(5, F.ambush | 0)] || 1; }
    function mirOf(F) { return 1 - Math.min(3, F.mirror | 0) / 6; }
    function subHit(attF, attS, defF, defS, amt) {
      let d = amt;
      if (!defS.op && divOf(defF) > 1) d = Math.max(1, Math.round(d / divOf(defF)));
      defS.op = true; attS.op = true;
      return d;
    }
    function effDef(F, st, now) { let dd = F.def - ((st.burn && F.race !== 'kinnatma') ? F.burnDefDown : 0); if (now != null && st.sunderUntil > now) dd -= (st.sunderAmt || 0); if (F.race === 'quansalbar') dd = Math.round(dd * quanShellMult(F, st, now)); return Math.max(0, dd); }
    function effSdef(F, st) { return Math.max(0, (F.sdef) - ((st.burn && F.race !== 'kinnatma') ? F.burnDefDown : 0)); }
    // Wose Old Bark guard stacks (live v390 races.js noteWoseHit/noteWoseParry mirror): every landed
    // direct hit taken pushes a 5s stack (max 3, oldest dropped) — parried or not; DEF/SDEF
    // x(1.5 + 0.75(n-1)): 1.5x at one stack, 3x at three. Mend stays parry-gated (onParry).
    function woseStacks(F, st, now) {
      if (!F || F.race !== 'wose' || !st) return 0;
      const q = st.wStacks || (st.wStacks = []);
      if (now != null) prune(q, now);
      return Math.min(3, q.length);
    }
    function guardDef(F, st, now) {
      if (F.race === 'wose') { const n = woseStacks(F, st, now); if (n > 0) return 1.5 + 0.75 * (n - 1); }
      return 1;
    }
    function woseTaken(S_, F, now) {
      if (F.race !== 'wose') return 1;
      const g = woseStacks(F, S_, now) > 0;
      const still = (S_.stillT || 0) >= 3;
      if (g && still) return 0.5;
      if (g) return 0.7;
      if (still) return 0.8;
      return 1;
    }
   function afflicted(F, st, now) { return st.burn || now < st.stunUntil || now < st.freezeUntil || now < st.slowUntil; }
    // Human Collective Immunity (live races.js humanDmgMult mirror): +20% per
    // status on the victim (any status incl. slow/bleed/poison/para/blind) on
    // direct hits, +20% execution kicker vs foes below half HP (additive).
    function humanStatusCount(dh, dS, now) {
      let n = 0;
      if (dS.burn) n++;
      if (now < dS.stunUntil) n++;
      if (now < dS.freezeUntil) n++;
      if (now < dS.slowUntil) n++;
      if (dS.poison) n++;
      if (dS.bleed) n++;
      if (dS.para) n++;
      if ((dS.blindUntil || 0) > now) n++;
      return n;
    }
    // Wose Old Bark, deep roots (live races.js woseStunDur mirror): stuns
    // inflicted BY a wose last 2x. Race-gated — usaghito shares the whip.
    function woseStun(att, dur) { return att.race === 'wose' ? dur * 2 : dur; }
    function humanMult(att, dh, dS, now) {
      if (!att || att.race !== 'human') return 1;
      let m = 1 + 0.2 * humanStatusCount(dh, dS, now);
      if (dS.hp < dh.maxHp * 0.5) m += 0.2;
      return m;
    }
    function humanTaken(S_, F0, now) {
      if (!F0 || F0.race !== 'human') return 1;
      if ((S_.hGuardUntil || 0) > now) return 0.8;
      return 1;
    }
    // Kinnatma Spirit Mend (v398: live Dec-2026 rework): each stack its own 10s,
    // cap 10, never refreshed; every stack mends 10% max HP on gain (F0.maxHp).
    function kinSurgeN(F0, S_, now) {
      if (!F0 || F0.race !== 'kinnatma' || !S_) return 0;
      const q = S_.kSurge || (S_.kSurge = []);
      prune(q, now);
      return Math.min(10, q.length);
    }
    function kinSurgeMult(F0, S_, now) { return 1 + 0.1 * kinSurgeN(F0, S_, now); }
    function noteKinSurge(F0, S_, now) {
      if (!F0 || F0.race !== 'kinnatma' || !S_ || S_.hp <= 0) return;
      const q = S_.kSurge || (S_.kSurge = []);
      prune(q, now);
      q.push(now + 10);
      while (q.length > 10) q.shift();
      if (S_.hp < F0.maxHp) S_.hp = Math.min(F0.maxHp, S_.hp + Math.max(1, Math.round(F0.maxHp * 0.10)));
    }
    // v398: a landed direct hit on an already-burning foe stirs +1 (live noteKinBurnHit:
    // burn flag OR flat-burn active; status ticks never reach here — callers are direct hits only).
    function noteKinBurnHit(attF, aS, defS, now) {
      if (!attF || attF.race !== 'kinnatma' || !aS || !defS) return;
      if (aS.hp <= 0 || defS.hp <= 0) return;
      if (defS.burn || (defS.flatUntil || 0) > now) noteKinSurge(attF, aS, now);
    }
    // Kinnatma parry floor RETIRED Dec-2026 (live): guards cut kinnatma attacks like anyone else's.
    function kinParryFloor(att, d) {
      return null;
    }
    // Shin Arcane of the Hated (live races.js noteHatedHit mirror): ONLY
    // hostile spells kindle stacks (+2, 5s each) — physical blows grant none.
    function noteShinHit(F0, S_, now, isSpell) {
      if (!F0 || F0.race !== 'shin' || !S_) return;
      if (!isSpell) return;
      prune(S_.stacks, now);
      S_.stacks.push(now + 5); S_.stacks.push(now + 5);
      while (S_.stacks.length > 10) S_.stacks.shift();
    }
    function slowed(F, st, now) { return now < st.slowUntil; }
    function frozen(F, st, now) { return now < st.freezeUntil; }
    function grenMult(dh, dS, now) {
      const s = now < dS.slowUntil, f = now < dS.freezeUntil;
      if (s && f) return 1.5;
      if (s || f) return 1.25;
      return 1;
    }
    function shinStacks(F, st, now) {
      if (F.race !== 'shin') return 0;
      prune(st.stacks, now);
      return Math.min(10, st.stacks.length);
    }
   // Quan Shellblitz shell (v369): each landed physical direct hit pushes a 5s
    // expiry (cap 6, oldest dropped); DEF x(1+5n/6) while held (6x at 6).
    // Chip-scaled (v375, live races.js noteQuanShell mirror): heavier blows
    // stack faster — gain = frac>=0.35?4 : frac>=0.15?3 : frac>=0.05?2 : 1,
    // where frac = dealt/maxHp. Spells never harden shell. The triggering
    // blow runs first (push happens after damage is computed), so new stacks
    // cover what comes next.
    function quanShellMult(F, st, now) {
      if (!F || F.race !== 'quansalbar') return 1;
      const q = (st && st.qstacks) || [];
      if (now != null) prune(q, now);
      return 1 + (5 / 6) * Math.min(6, q.length);
    }
    function noteQuanShell(F, st, now, frac) {
      if (!F || F.race !== 'quansalbar' || !st) return;
      if (now == null) return;
      if (!st.qstacks) st.qstacks = [];
      prune(st.qstacks, now);
      const f = (typeof frac === 'number' && frac > 0) ? frac : 0;
      const gain = f >= 0.35 ? 4 : f >= 0.15 ? 3 : f >= 0.05 ? 2 : 1;
      for (let i = 0; i < gain; i++) st.qstacks.push(now + 5);
      while (st.qstacks.length > 6) st.qstacks.shift();
    }
    // Quan Shellblitz auto-parry (v370, live races.js quanParryChance): openness is
    // read BEFORE the triggering blow pushes its stack (live: parry runs
    // before noteQuanShell), so the opener of every engagement - and any
    // blow after a 5s pause - meets the soft-shell 50% guard.
    function quanOpen(F, st, now) {
      if (!F || F.race !== 'quansalbar' || !st) return false;
      const q = st.qstacks || [];
      if (now != null) prune(q, now);
      return q.length === 0;
    }
    // Hardened Shellblitz auto-parry (v375, live quanParryChance mirror): the guard
    // hardens with the shell — 0.12 + 0.15 per stack, max 0.75. A feint
    // dash-1 that chips 5%+ meets 42%+ guard on dash-2.
    function quanGuard(F, st, now) { return 0; } // v389: auto-parry removed live (bullet 3); shell DEF (bullet 2) kept

    // feint follow-up dashes pass noCrit (i > 0): only the first dash can crit
    function meleeDmg(att, aS, dh, dS, now, noCrit) {
      if ((aS.blindUntil || 0) > now && rand() < 0.2) return { miss: true };
      // returns {landed, parried, total} and applies defender-side state via caller
      if (rand() < Math.max(0, dh.dodge - (dS.para ? 0.05 : 0))) return { miss: true };
      const wM = wolfM(att, aS.hp);
      let raw = att.atk * wM * 1.25 * att.strM * att.ringPhys * att.ringElM;
      raw *= kinSurgeMult(att, aS, now);
      if (att.race === 'human') raw *= humanMult(att, dh, dS, now);
      if (att.race === 'grenouille') raw *= grenMult(dh, dS, now);
      if (att.execR && (dS.hp / dh.maxHp) < 0.30) raw *= 1 + 0.15 * att.execR; if (att.hamShatterR && (dS.sunderUntil > now || dS.stunUntil > now || dS.freezeUntil > now)) raw *= 1 + 0.15 * att.hamShatterR;
      raw *= att.wBase;
      raw *= (0.9 + rand() * 0.2);
      const gd = guardDef(dh, dS, now);
      let d = mit(raw, effDef(dh, dS, now) * gd);
      d = Math.max(1, Math.round(d * (1 - dh.resP)));
      let wasCrit = false;
      if (!noCrit && rand() < att.critCh) { d = Math.max(1, Math.round(d * att.critMult)); wasCrit = true; }
      d = Math.max(1, Math.round(d * att.tierMult * att.famDmg * att.ringPhys * att.ringElM)); // meleeMult (hero: dtype 1)
      if (dh.race === 'wose') d = Math.max(1, Math.round(d * woseTaken(dS, dh, now)));
      d = Math.max(1, Math.round(d * humanTaken(dS, dh, now)));
      // (shin gains no stacks from physical blows — spells only)
      if ((dS.reflectUntil || 0) > now) { noteKinSurge(att, aS, now); return { reflected: true, full: d }; }
      if (rand() < dh.parryCh) {
        noteQuanShell(dh, dS, now, d / Math.max(1, dh.maxHp));
        let cut = Math.max(1, Math.round(d * dh.parryFrac));
        const kinFloor = kinParryFloor(att, d);
        if (kinFloor != null) cut = Math.max(cut, kinFloor);
        noteKinSurge(att, aS, now);
        return { parried: true, full: d, dealt: cut };
      }
      noteQuanShell(dh, dS, now, d / Math.max(1, dh.maxHp));
      noteWoseTakeHit(dh, dS, now); noteEnchProc(att, aS, dh, dS, now); noteKinBurnHit(att, aS, dS, now);
      return { landed: true, dealt: d, full: d, crit: (typeof wasCrit !== 'undefined' ? wasCrit : false) };
    }
    function spellDmg(att, aS, dh, dS, now, power, dmgMult) {
      if ((aS.blindUntil || 0) > now && rand() < 0.2) return { miss: true };
      if (rand() < Math.max(0, dh.dodge - (dS.para ? 0.05 : 0))) { noteKinSurge(att, aS, now); return { miss: true }; }
      if (strafeMiss(aS, dS, now)) { noteKinSurge(att, aS, now); return { miss: true }; }
      const nAtt = shinStacks(att, aS, now);
      const dealtM = att.race === 'shin' ? Math.min(3, 1 + 0.2 * nAtt) : 1;
      let raw = att.matk * (power == null ? 2.0 : power) * att.spellPow * dealtM * (dmgMult == null ? 1 : dmgMult);
      raw *= kinSurgeMult(att, aS, now);
      if (att.race === 'human') raw *= humanMult(att, dh, dS, now);
      if (att.race === 'grenouille') raw *= grenMult(dh, dS, now);
      raw *= (0.9 + rand() * 0.2);
      const gd = guardDef(dh, dS, now);
      let d = mit(raw, effSdef(dh, dS) * gd);
      d = Math.max(1, Math.round(d * (1 - dh.resM)));
      if (rand() < att.critCh) d = Math.max(1, Math.round(d * att.critMult));
      if (dh.race === 'wose') d = Math.max(1, Math.round(d * woseTaken(dS, dh, now)));
      d = Math.max(1, Math.round(d * humanTaken(dS, dh, now)));
      noteShinHit(dh, dS, now, true);
      if (dh.race === 'shin') {
        prune(dS.stacks, now);
        const n = Math.min(10, dS.stacks.length);
        const tm = n > 0 ? Math.max(-0.5, 1 - 0.15 * n) : 0.9;
        if (tm < 0) { noteKinSurge(att, aS, now); return { mended: Math.max(1, Math.round(d * (-tm))), parryable: true }; }
        d = Math.max(1, Math.round(d * tm));
      }
      if ((dS.reflectUntil || 0) > now) { noteKinSurge(att, aS, now); return { reflected: true, full: d }; }
      if (rand() < dh.parryCh) {
        let cut = Math.max(1, Math.round(d * dh.parryFrac));
        const kinFloor = kinParryFloor(att, d);
        if (kinFloor != null) cut = Math.max(cut, kinFloor);
        noteKinSurge(att, aS, now);
        return { parried: true, full: d, dealt: cut };
      }
      noteWoseTakeHit(dh, dS, now); noteEnchProc(att, aS, dh, dS, now); noteKinBurnHit(att, aS, dS, now);
      return { landed: true, dealt: d, full: d, crit: (typeof wasCrit !== 'undefined' ? wasCrit : false) };
    }
    function frostDmg(att, aS, dh, dS, now) {
      if ((aS.blindUntil || 0) > now && rand() < 0.2) return { miss: true };
      if (rand() < Math.max(0, dh.dodge - (dS.para ? 0.05 : 0))) { noteKinSurge(att, aS, now); return { miss: true }; }
      if (strafeMiss(aS, dS, now)) { noteKinSurge(att, aS, now); return { miss: true }; }
      const nAtt = shinStacks(att, aS, now);
      const dealtM = att.race === 'shin' ? Math.min(3, 1 + 0.2 * nAtt) : 1;
      let raw = att.matk * 1.8 * att.frostPow * dealtM;
      raw *= kinSurgeMult(att, aS, now);
      if (att.race === 'human') raw *= humanMult(att, dh, dS, now);
      if (att.race === 'grenouille') raw *= grenMult(dh, dS, now);
      raw *= (0.9 + rand() * 0.2);
      const gd = guardDef(dh, dS, now);
      let d = mit(raw, effSdef(dh, dS) * gd);
      d = Math.max(1, Math.round(d * (1 - dh.resM)));
      if (rand() < att.critCh) d = Math.max(1, Math.round(d * att.critMult));
      if (dh.race === 'wose') d = Math.max(1, Math.round(d * woseTaken(dS, dh, now)));
      d = Math.max(1, Math.round(d * humanTaken(dS, dh, now)));
      noteShinHit(dh, dS, now, true);
      if (dh.race === 'shin') {
        prune(dS.stacks, now);
        const n = Math.min(10, dS.stacks.length);
        const tm = n > 0 ? Math.max(-0.5, 1 - 0.15 * n) : 0.9;
        if (tm < 0) { noteKinSurge(att, aS, now); return { mended: Math.max(1, Math.round(d * (-tm))), parryable: true }; }
        d = Math.max(1, Math.round(d * tm));
      }
      if ((dS.reflectUntil || 0) > now) { noteKinSurge(att, aS, now); return { reflected: true, full: d }; }
      if (rand() < dh.parryCh) {
        let cut = Math.max(1, Math.round(d * dh.parryFrac));
        const kinFloor = kinParryFloor(att, d);
        if (kinFloor != null) cut = Math.max(cut, kinFloor);
        noteKinSurge(att, aS, now);
        return { parried: true, full: d, dealt: cut };
      }
      noteWoseTakeHit(dh, dS, now); noteEnchProc(att, aS, dh, dS, now); noteKinBurnHit(att, aS, dS, now);
      return { landed: true, dealt: d, full: d, crit: (typeof wasCrit !== 'undefined' ? wasCrit : false) };
    }
    function applyFrostbeam(att, dS, now) {
      if (rand() < 0.20) {
        dS.freezeUntil = Math.max(dS.freezeUntil, now + 0.5);
        dS.slowUntil = Math.max(dS.slowUntil, now + 0.5);
      }
    }
    // v396 weapon enchant procs (live shops.js statusHit mirror): on a landed weapon hit (melee +
    // deep arts only), roll the enchant chance (per-victim procCd); statuses follow sim conventions.
    function noteEnchProc(attF, aS, dh, dS, now) {
      const p = attF.enchProc; if (!p) return;
      if (!(dS.hp > 0)) return;
      if ((dS.enchCdUntil || 0) > now) return;
      if (rand() >= p.ch) return;
      dS.enchCdUntil = now + p.cd;
      if (p.type === 'burn') { dS.burn = true; dS.burnTick = now + 1; dS.wBurnDps = Math.max(dS.wBurnDps || 0, p.dps); }
      else if (p.type === 'freeze') { dS.freezeUntil = Math.max(dS.freezeUntil, now + p.dur); dS.slowUntil = Math.max(dS.slowUntil, dS.freezeUntil); }
      else if (p.type === 'paralyze') { dS.para = true; }
      else if (p.type === 'poison') { dS.poison = true; dS.poisonPct = Math.max(dS.poisonPct || 0, p.pct); }
      else if (p.type === 'blind') { dS.blindUntil = Math.max(dS.blindUntil || 0, now + p.dur); }
    }
    // Wose take-hit hardening (live v390 noteWoseHit mirror): every landed direct hit taken pushes
    // a 5s guard stack (max 3, oldest dropped) — parried or not. Status ticks never reach here
    // (callers only invoke this on landed direct hits). The triggering blow already mitigated
    // above, so the new stack covers what comes next.
    function noteWoseTakeHit(defF, dS, now) {
      if (!defF || defF.race !== 'wose' || !dS) return;
      if (!(dS.hp > 0)) return;
      if (!dS.wStacks) dS.wStacks = [];
      prune(dS.wStacks, now);
      dS.wStacks.push(now + 5);
      while (dS.wStacks.length > 3) dS.wStacks.shift();
    }
    function onParry(defF, dS, attF, aS, full, now, isSpell) {
      // returns damage to attacker (reflect) ; sets guard/mend
      if (defF.race === 'wose') {
        noteWoseTakeHit(defF, dS, now);
        if (dS.hp < defF.maxHp) dS.hp = Math.min(defF.maxHp, dS.hp + Math.max(1, Math.round(defF.maxHp * 0.30)));
      }
      let back = 0;
      if (defF.race === 'wose') back += Math.max(1, Math.round(full * 0.20));
      if (defF.parryKind === 'shield' && rand() < defF.reboundCh) {
        back += Math.max(1, Math.round(full * defF.reboundPow * (defF.race === 'wose' ? 1.2 : 1)));
      }
      if (back > 0) { // rebound faces Mirror Temper + the opener like live
        if (mirOf(attF) < 1) back = Math.max(1, Math.round(back * mirOf(attF)));
        if (!aS.op && divOf(attF) > 1) back = Math.max(1, Math.round(back / divOf(attF)));
        aS.op = true;
      }
      return back;
    }

    function artStrike(att, aS, dh, dS, now, artOv) {
      if ((aS.blindUntil || 0) > now && rand() < 0.2) return { miss: true };
      if (rand() < Math.max(0, dh.dodge - (dS.para ? 0.05 : 0))) return { miss: true };
      if (strafeMiss(aS, dS, now, 0.10)) return { miss: true };
      const wM = wolfM(att, aS.hp);
      let raw = att.atk * wM * 1.25 * att.strM * att.ringPhys * att.ringElM;
      raw *= kinSurgeMult(att, aS, now);
      if (att.execR && (dS.hp / dh.maxHp) < 0.30) raw *= 1 + 0.15 * att.execR;
      if (att.hamShatterR && (dS.sunderUntil > now || dS.stunUntil > now || dS.freezeUntil > now)) raw *= 1 + 0.15 * att.hamShatterR;
      raw *= att.wBase;
      raw *= (0.9 + rand() * 0.2);
      const gd = guardDef(dh, dS, now);
      let d = mit(raw, effDef(dh, dS, now) * gd);
      d = Math.max(1, Math.round(d * (1 - dh.resP)));
      let wasCrit = false;
      if (rand() < att.critCh) { d = Math.max(1, Math.round(d * att.critMult)); wasCrit = true; }
      d = Math.max(1, Math.round(d * att.tierMult * att.famDmg * att.ringPhys * att.ringElM));
      if (dh.race === 'wose') d = Math.max(1, Math.round(d * woseTaken(dS, dh, now)));
      d = Math.max(1, Math.round(d * humanTaken(dS, dh, now)));
     const art = artOv || att.art;
     d = Math.max(1, Math.round(d * (art.mult || 1) * (art.tech || 1) * (att.quanDmg || 1) * (((aS.crackUntil || 0) > now) ? 1.3 : 1)));
      if (att.race === 'human') d = Math.max(1, Math.round(d * humanMult(att, dh, dS, now)));
     if ((dS.reflectUntil || 0) > now) { noteKinSurge(att, aS, now); return { reflected: true, full: d }; }
      if (rand() < dh.parryCh) {
        noteQuanShell(dh, dS, now, d / Math.max(1, dh.maxHp));
        let cut = Math.max(1, Math.round(d * dh.parryFrac));
        const kinFloor = kinParryFloor(att, d);
        if (kinFloor != null) cut = Math.max(cut, kinFloor);
        noteKinSurge(att, aS, now);
        return { parried: true, full: d, dealt: cut, crit: wasCrit };
      }
      noteQuanShell(dh, dS, now, d / Math.max(1, dh.maxHp));
      noteWoseTakeHit(dh, dS, now); noteEnchProc(att, aS, dh, dS, now); noteKinBurnHit(att, aS, dS, now);
      return { landed: true, dealt: d, full: d, crit: wasCrit };
    }
    function cataHit(att, aS, dh, dS, now, cata) {
      if ((aS.blindUntil || 0) > now && rand() < 0.2) return { miss: true };
      if (rand() < Math.max(0, dh.dodge - (dS.para ? 0.05 : 0))) { noteKinSurge(att, aS, now); return { miss: true }; }
      let mult = 1;
      if (cata.vsBlind && (dS.blindUntil || 0) > now) mult *= cata.vsBlind;
      if (att.race === 'human') mult *= humanMult(att, dh, dS, now);
      if (att.race === 'grenouille') mult *= grenMult(dh, dS, now);
      let raw = att.matk * cata.power * att.spellPow * mult;
      raw *= kinSurgeMult(att, aS, now);
      raw *= (0.9 + rand() * 0.2);
      const gd = guardDef(dh, dS, now);
      let d = mit(raw, effSdef(dh, dS) * gd);
      d = Math.max(1, Math.round(d * (1 - dh.resM)));
      let wasCrit2 = false;
      if (rand() < att.critCh) { d = Math.max(1, Math.round(d * att.critMult)); wasCrit2 = true; }
      if (dh.race === 'wose') d = Math.max(1, Math.round(d * woseTaken(dS, dh, now)));
      d = Math.max(1, Math.round(d * humanTaken(dS, dh, now)));
      if ((dS.reflectUntil || 0) > now) { noteKinSurge(att, aS, now); return { reflected: true, full: d }; }
      if (rand() < dh.parryCh) {
        let cut = Math.max(1, Math.round(d * dh.parryFrac));
        const kinFloor = kinParryFloor(att, d);
        if (kinFloor != null) cut = Math.max(cut, kinFloor);
        noteKinSurge(att, aS, now);
        return { parried: true, full: d, dealt: cut, crit: wasCrit2 };
      }
      noteWoseTakeHit(dh, dS, now); noteEnchProc(att, aS, dh, dS, now); noteKinBurnHit(att, aS, dS, now);
      return { landed: true, dealt: d, full: d, crit: wasCrit2 };
    }
    function reflectBack(attF, aS, rawDmg, isMagic, now) {
      if (aS.hp <= 0 || !(rawDmg > 0)) return 0;
      if (rand() < Math.max(0, attF.dodge - (aS.para ? 0.05 : 0))) return 0;
      let d = mit(rawDmg, isMagic ? effSdef(attF, aS) : effDef(attF, aS));
      d = Math.max(1, Math.round(d * (1 - (isMagic ? attF.resM : attF.resP))));
      if (rand() < attF.parryCh) d = Math.max(1, Math.round(d * attF.parryFrac));
      let rd = Math.max(1, Math.round(d * 0.5));
      if (mirOf(attF) < 1) rd = Math.max(1, Math.round(rd * mirOf(attF)));
      if (!aS.op && divOf(attF) > 1) rd = Math.max(1, Math.round(rd / divOf(attF)));
      aS.op = true;
      return rd;
    }
    let unlockA = MELEE_UNLOCK, unlockB = MELEE_UNLOCK;
    // ---- v372 spatial runtime: speeds, flight dodges, boss movement AI ----
    function effMoveSpd(F0, S_, G_, now) {
      let s = F0.spd || 3.4;
      s *= kinSurgeMult(F0, S_, now); // v379 Spirit Mend: +10% move per stack
      if (F0.race === 'werewolf') s *= wolfM(F0, S_.hp);
      if (F0.race === 'grenouille' && (((G_.slowUntil || 0) > now) || ((G_.freezeUntil || 0) > now))) s *= 1.25;
      if ((S_.crackUntil || 0) > now) s *= 1.25;
      if ((S_.slowUntil || 0) > now) s *= 0.5;
      return Math.max(0, s);
    }
    function strafeMiss(attS, defS, now, cap) {
      const dx = defS.x - attS.x, dy = defS.y - attS.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      const flight = d / V7.projSpd;
      const ux = dx / d, uy = dy / d;
      const lat = Math.abs(defS.vx * -uy + defS.vy * ux);
      return rand() < Math.min(cap == null ? 0.35 : cap, lat * flight * 0.3);
    }
    function moveAI(F0, S_, G0, G_, now) {
      if ((S_.stunUntil || 0) > now || (S_.freezeUntil || 0) > now) return { vx: 0, vy: 0 };
      const dx = G_.x - S_.x, dy = G_.y - S_.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      const ux = dx / d, uy = dy / d;
      const sp = effMoveSpd(F0, S_, G_, now);
      if (!(sp > 0)) return { vx: 0, vy: 0 };
      if ((G_.chanUntil || 0) > now) return { vx: -ux * sp, vy: -uy * sp };
      if (F0.race === 'wose' && d <= F0.wRange + 0.4) return { vx: 0, vy: 0 };
      let wx = 0, wy = 0;
      const want = F0.wantRange || 2.6;
      if (F0.role === 'kite') {
        if (d > want + 1.5) { wx = ux; wy = uy; }
        else if (d < want - 1.0) { wx = -ux * 0.9; wy = -uy * 0.9; }
      } else if (F0.role === 'chase') {
        if (d > F0.wRange * 0.75) { wx = ux; wy = uy; }
      } else {
        if (d > want + 0.5) { wx = ux; wy = uy; }
        else if (d < want - 1.0) { wx = -ux * 0.7; wy = -uy * 0.7; }
      }
      let sx = 0, sy = 0;
      const inPocket = (F0.role !== 'chase') ? (d <= want + 2.5) : (d <= F0.wRange + 1.2);
      if (inPocket) {
        if ((S_.strafeT || 0) <= now) { S_.strafeDir = (S_.strafeDir || 1) * -1; S_.strafeT = now + 2 + rand() * 2; }
        sx = -uy * (S_.strafeDir || 1) * 0.6; sy = ux * (S_.strafeDir || 1) * 0.6;
      }
      let vx = (wx + sx) * sp, vy = (wy + sy) * sp;
      const m = Math.hypot(vx, vy);
      if (m > sp) { vx = vx / m * sp; vy = vy / m * sp; }
      return { vx: vx, vy: vy };
   }
    // Bell arrival palm REMOVED (v375): the chip-scaled shell + hardened guard
    // carries the Quan counter now, per the user's vision (survive feint via
    // shell, not pre-empt it). Feint itself is untouched at full power.
    function fireFeint(F0, fS, G0, gS, now) {
      if (!F0.feint) return;
      for (let i = 0; i < F0.feint.dashes; i++) {
        if (gS.hp <= 0 || fS.hp <= 0) break;
        const fr = meleeDmg(F0, fS, G0, gS, now || 0, i > 0);
        if (fr.miss) continue;
        if (fr.reflected) {
          const rb = reflectBack(F0, fS, fr.full, false, 0);
          if (rb > 0) { fS.hp -= rb; if (fS.hp <= 0) { fS.hp = 0; break; } }
          continue;
        }
        if (fr.parried) {
          const back = onParry(G0, gS, F0, fS, fr.full, 0, false);
          gS.hp -= subHit(F0, fS, G0, gS, fr.dealt);
          if (back > 0) { fS.hp -= back; if (fS.hp <= 0) { fS.hp = 0; break; } }
          if (gS.hp <= 0) { gS.hp = 0; break; }
          continue;
        }
        const ft = Math.max(1, Math.round(fr.dealt * 2 * F0.feint.techMult * (F0.quanDmg || 1)));
        gS.hp -= subHit(F0, fS, G0, gS, ft);
        if (F0.fam === 'dagger') {
          if (F0.venomR > 0 && rand() < 0.15 * F0.venomR) gS.poison = true;
          if (F0.hasAssassin && fr.crit) gS.poison = true;
        }
        if (fS.hp > 0 && gS.hp > 0) { fS.x = gS.x + (fS.x <= gS.x ? -0.9 : 0.9); fS.y = gS.y; }
        if (gS.hp <= 0) { gS.hp = 0; break; }
      }
   }
    // (v375: no bell arrival palm — shell carries the counter; arts fire mid-duel only)
    if (order === 1) { if (B0.feint) { fireFeint(B0, B, A0, A); } if (A0.feint && A.hp > 0 && B.hp > 0) { fireFeint(A0, A, B0, B); } }
    else { if (A0.feint) { fireFeint(A0, A, B0, B); } if (B0.feint && A.hp > 0 && B.hp > 0) { fireFeint(B0, B, A0, A); } }
    if (A0.reflector && A.hp > 0) A.reflectUntil = 3;
    if (B0.reflector && B.hp > 0) B.reflectUntil = 3;
    while (t < timeout && A.hp > 0 && B.hp > 0 && guard++ < 60000) {
      let nt = Math.min(cdMA, cdMB, cdSA, cdSB, A0.hasFrost ? cdFA : 1e9, B0.hasFrost ? cdFB : 1e9, A0.hasHeal ? A.healNext : 1e9, B0.hasHeal ? B.healNext : 1e9, kinT, usT, huT, stT, shinT, A.burn ? A.burnTick : 1e9, B.burn ? B.burnTick : 1e9, A.poison ? A.poisonTick : 1e9, B.poison ? B.poisonTick : 1e9, A.bleed ? A.bleedTick : 1e9, B.bleed ? B.bleedTick : 1e9, A.pending ? A.pending.rel : 1e9, B.pending ? B.pending.rel : 1e9, (A.flatUntil > t ? A.flatTick : 1e9), (B.flatUntil > t ? B.flatTick : 1e9), movA, movB);
      if (!(nt > t)) nt = t + 0.05;
      t = nt;
      if (t >= timeout) break;
      // v365 passive HP regen (live game.js: base 5/s + bonus, always on)
      const rdt = t - tPrev; tPrev = t;
      if (rdt > 0) {
        if (A.hp > 0 && A.hp < A0.maxHp) A.hp = Math.min(A0.maxHp, A.hp + A0.hpRegen * rdt);
        if (B.hp > 0 && B.hp < B0.maxHp) B.hp = Math.min(B0.maxHp, B.hp + B0.hpRegen * rdt);
        if (A.hp > 0) { A.mp = Math.min(A0.maxMp, A.mp + A0.mpRegen * rdt); A.stam = Math.min(A0.maxStam, A.stam + A0.stamRegen * rdt); }
        if (B.hp > 0) { B.mp = Math.min(B0.maxMp, B.mp + B0.mpRegen * rdt); B.stam = Math.min(B0.maxStam, B.stam + B0.stamRegen * rdt); }
        if (A.hp > 0) {
          const anx = Math.max(1, Math.min(V7.arenaW - 1, A.x + A.vx * rdt));
          const any = Math.max(1, Math.min(V7.arenaH - 1, A.y + A.vy * rdt));
          A.stillT = (Math.hypot(anx - A.x, any - A.y) < 0.02) ? (A.stillT || 0) + rdt : 0;
          A.x = anx; A.y = any;
        }
        if (B.hp > 0) {
          const bnx = Math.max(1, Math.min(V7.arenaW - 1, B.x + B.vx * rdt));
          const bny = Math.max(1, Math.min(V7.arenaH - 1, B.y + B.vy * rdt));
          B.stillT = (Math.hypot(bnx - B.x, bny - B.y) < 0.02) ? (B.stillT || 0) + rdt : 0;
          B.x = bnx; B.y = bny;
        }
        curDist = Math.hypot(A.x - B.x, A.y - B.y);
        if (t >= movA - 1e-9 && A.hp > 0) { movA = t + V7.moveTick; const mv = moveAI(A0, A, B0, B, t); A.vx = mv.vx; A.vy = mv.vy; }
        if (t >= movB - 1e-9 && B.hp > 0) { movB = t + V7.moveTick; const mv = moveAI(B0, B, A0, A, t); B.vx = mv.vx; B.vy = mv.vy; }
      }
      // flat burn ticks (2 / 0.8s, unmitigated)
      if (A.flatUntil > t && t >= A.flatTick - 1e-9) { A.flatTick += 0.8; if (A0.race !== 'kinnatma') { A.hp -= 2; if (A.hp <= 0) { A.hp = 0; break; } } }
      if (B.flatUntil > t && t >= B.flatTick - 1e-9) { B.flatTick += 0.8; if (B0.race !== 'kinnatma') { B.hp -= 2; if (B.hp <= 0) { B.hp = 0; break; } } }
      // status burn ticks (1s, physical pipeline)
      if (A.burn && t >= A.burnTick - 1e-9) {
        A.burnTick += 1;
        if (A.hp > 0 && B.hp > 0 && A0.race !== 'kinnatma' && rand() >= A0.dodge) {
          let d = mit(Math.max(B0.burnDps, A.wBurnDps || 0), effDef(A0, A, t));
          d = Math.max(1, Math.round(d * (1 - A0.resP)));
          if (rand() < B0.critCh) d = Math.max(1, Math.round(d * B0.critMult));
          if (A0.race === 'wose') d = Math.max(1, Math.round(d * woseTaken(A, A0, t)));
          d = Math.max(1, Math.round(d * humanTaken(A, A0, t)));
          A.hp -= d;
          if (A.hp <= 0) { A.hp = 0; break; }
        }
      }
      if (B.burn && t >= B.burnTick - 1e-9) {
        B.burnTick += 1;
        if (B.hp > 0 && A.hp > 0 && B0.race !== 'kinnatma' && rand() >= B0.dodge) {
          let d = mit(Math.max(A0.burnDps, B.wBurnDps || 0), effDef(B0, B, t));
          d = Math.max(1, Math.round(d * (1 - B0.resP)));
          if (rand() < A0.critCh) d = Math.max(1, Math.round(d * A0.critMult));
          if (B0.race === 'wose') d = Math.max(1, Math.round(d * woseTaken(B, B0, t)));
          d = Math.max(1, Math.round(d * humanTaken(B, B0, t)));
          B.hp -= d;
          if (B.hp <= 0) { B.hp = 0; break; }
        }
      }
      // dagger venom ticks (3% max HP/s, unmitigated, dodgeable, skip parry)
      if (A.poison && t >= A.poisonTick - 1e-9) {
        A.poisonTick += 1;
        if (A.hp > 0 && B.hp > 0 && rand() >= A0.dodge) {
          let dp = Math.max(1, Math.round(A0.maxHp * (A.poisonPct || 0.03)));
          if (A0.race === 'wose') dp = Math.max(1, Math.round(dp * woseTaken(A, A0, t)));
          dp = Math.max(1, Math.round(dp * humanTaken(A, A0, t)));
          A.hp -= dp;
          if (A.hp <= 0) { A.hp = 0; break; }
        }
      }
      if (B.poison && t >= B.poisonTick - 1e-9) {
        B.poisonTick += 1;
        if (A.hp > 0 && B.hp > 0 && rand() >= B0.dodge) {
          let dp = Math.max(1, Math.round(B0.maxHp * (B.poisonPct || 0.03)));
          if (B0.race === 'wose') dp = Math.max(1, Math.round(dp * woseTaken(B, B0, t)));
          dp = Math.max(1, Math.round(dp * humanTaken(B, B0, t)));
          B.hp -= dp;
          if (B.hp <= 0) { B.hp = 0; break; }
        }
      }
      if (A.bleed && t >= A.bleedTick - 1e-9) {
        A.bleedTick += 1;
        if (A.hp > 0 && B.hp > 0 && rand() >= A0.dodge) {
          let db = Math.max(1, Math.round(A0.maxHp * 0.03));
          if (A0.race === 'wose') db = Math.max(1, Math.round(db * woseTaken(A, A0, t)));
          db = Math.max(1, Math.round(db * humanTaken(A, A0, t)));
          A.hp -= db;
          if (A.hp <= 0) { A.hp = 0; break; }
        }
      }
      if (B.bleed && t >= B.bleedTick - 1e-9) {
        B.bleedTick += 1;
        if (A.hp > 0 && B.hp > 0 && rand() >= B0.dodge) {
          let db = Math.max(1, Math.round(B0.maxHp * 0.03));
          if (B0.race === 'wose') db = Math.max(1, Math.round(db * woseTaken(B, B0, t)));
          db = Math.max(1, Math.round(db * humanTaken(B, B0, t)));
          B.hp -= db;
          if (B.hp <= 0) { B.hp = 0; break; }
        }
      }
      // racial timers
      if (Math.abs(t - kinT) < 1e-9) {
        if (A0.race === 'kinnatma' && A.hp > 0 && (A.burn || A.flatUntil > t)) noteKinSurge(A0, A, t);
        if (B0.race === 'kinnatma' && B.hp > 0 && (B.burn || B.flatUntil > t)) noteKinSurge(B0, B, t);
        if (A0.race === 'kinnatma' && A.hp > 0 && A.hp < A0.maxHp) A.hp = Math.min(A0.maxHp, A.hp + Math.max(1, Math.round(A0.maxHp * 0.12)));
        if (B0.race === 'kinnatma' && B.hp > 0 && B.hp < B0.maxHp) B.hp = Math.min(B0.maxHp, B.hp + Math.max(1, Math.round(B0.maxHp * 0.12)));
        kinT += 1;
      }
      if (Math.abs(t - usT) < 1e-9) {
        if (A0.race === 'usaghito' && A.hp > 0 && A.hp < A0.maxHp) A.hp = Math.min(A0.maxHp, A.hp + Math.max(1, Math.round(A0.maxHp * 0.325)));
        if (B0.race === 'usaghito' && B.hp > 0 && B.hp < B0.maxHp) B.hp = Math.min(B0.maxHp, B.hp + Math.max(1, Math.round(B0.maxHp * 0.325)));
        usT += 12;
      }
      if (Math.abs(t - huT) < 1e-9) {
        if (A0.race === 'human' && (A.burn || t < A.stunUntil || t < A.freezeUntil || t < A.slowUntil) && rand() < 0.5) { A.burn = false; A.flatUntil = -1; A.stunUntil = 0; A.freezeUntil = 0; A.slowUntil = 0; A.hGuardUntil = t + 2; }
        if (B0.race === 'human' && (B.burn || t < B.stunUntil || t < B.freezeUntil || t < B.slowUntil) && rand() < 0.5) { B.burn = false; B.flatUntil = -1; B.stunUntil = 0; B.freezeUntil = 0; B.slowUntil = 0; B.hGuardUntil = t + 2; }
        huT += 10;
      }
      if (Math.abs(t - stT) < 1e-9) {
        if (A0.race === 'wose' && A.hp > 0 && A.hp < A0.maxHp) A.hp = Math.min(A0.maxHp, A.hp + Math.max(1, Math.round(A0.maxHp * 0.20)));
        if (B0.race === 'wose' && B.hp > 0 && B.hp < B0.maxHp) B.hp = Math.min(B0.maxHp, B.hp + Math.max(1, Math.round(B0.maxHp * 0.20)));
        stT += 3;
      }
      // Shin affliction kindling (live races.js shinTick): a hated bearer carrying ANY
      // status condition gains +1 hatred stack per second.
      if (Math.abs(t - shinT) < 1e-9) {
        if (A0.race === 'shin' && A.hp > 0 && (A.burn || A.poison || A.bleed || A.flatUntil > t || t < A.blindUntil || A.para || t < A.slowUntil || t < A.freezeUntil || t < A.stunUntil || t < A.sunderUntil)) { prune(A.stacks, t); if (A.stacks.length < 10) { A.stacks.push(t + 5); while (A.stacks.length > 10) A.stacks.shift(); } }
        if (B0.race === 'shin' && B.hp > 0 && (B.burn || B.poison || B.bleed || B.flatUntil > t || t < B.blindUntil || B.para || t < B.slowUntil || t < B.freezeUntil || t < B.stunUntil || t < B.sunderUntil)) { prune(B.stacks, t); if (B.stacks.length < 10) { B.stacks.push(t + 5); while (B.stacks.length > 10) B.stacks.shift(); } }
        shinT += 1;
      }
      for (let side = 0; side < 2; side++) {
        const F0 = side ? B0 : A0, S_ = side ? B : A, G0 = side ? A0 : B0, G_ = side ? A : B;
        if (F0.cata && !S_.cataDone && t >= 0.5 && S_.hp > 0 && G_.hp > 0 && S_.mp >= (V7.mpCost[F0.cata.id] || 70)) {
          S_.cataDone = true; S_.mp -= (V7.mpCost[F0.cata.id] || 70); S_.chanUntil = t + F0.cata.ch; S_.pending = { rel: t + F0.cata.ch, kind: 'cata' };
        }
        if (S_.pending && t >= S_.pending.rel && S_.hp > 0 && G_.hp > 0) {
          const pk = S_.pending.kind; S_.pending = null;
          if (G0.race === 'shin') { G_.stacks.push(t + 5); G_.stacks.push(t + 5); while (G_.stacks.length > 10) G_.stacks.shift(); }
          if (pk === 'cata') {
            const c = F0.cata;
            if (Math.hypot(S_.x - G_.x, S_.y - G_.y) > (V7.cataRange[F0.cata.id] || 6) + 1.5) continue;
            const cr = cataHit(F0, S_, G0, G_, t, c);
            if (!cr.miss) {
              if (cr.reflected) {
                const rb = reflectBack(F0, S_, cr.full, true, t);
                if (rb > 0) S_.hp = Math.max(0, S_.hp - rb);
              } else {
                if (cr.parried) {
                  const back = onParry(G0, G_, F0, S_, cr.full, t, true);
                  G_.hp -= subHit(F0, S_, G0, G_, cr.dealt);
                  if (back > 0) S_.hp = Math.max(0, S_.hp - back);
                  if (G_.hp <= 0) G_.hp = 0;
                } else {
                  G_.hp -= subHit(F0, S_, G0, G_, cr.dealt);
                  if (G_.hp <= 0) G_.hp = 0;
                }
                if (G_.hp > 0 && cr.dealt > 0) {
                  if (c.burn) { G_.flatUntil = t + F0.burnMs / 1000; G_.flatTick = t + 0.8; if (rand() < burnCh(G0.race)) { G_.burn = true; G_.burnTick = t + 1; } if (F0.race === 'kinnatma' && (G_.burn || G_.flatUntil > t)) noteKinSurge(F0, S_, t); }
                  if (c.freeze) { G_.freezeUntil = Math.max(G_.freezeUntil, t + c.freeze); G_.slowUntil = Math.max(G_.slowUntil, G_.freezeUntil); }
                  if (c.blind) G_.blindUntil = Math.max(G_.blindUntil, t + c.blind);
                  if (c.slow) G_.slowUntil = Math.max(G_.slowUntil, t + 8);
                  if (c.poison4) { G_.poison = true; G_.poisonPct = 0.04; }
                  if (c.healBack) S_.hp = Math.min(F0.maxHp, S_.hp + cr.dealt);
                }
              }
            }
          } else if (pk === 'mid') {
            let imult = 1;
            if ((G_.freezeUntil || 0) > t) imult = 1.5;
            const ir = spellDmg(F0, S_, G0, G_, t, 2.2, imult);
            if (!ir.miss) {
              // a fully-hated shin (taken <0) is mended by the mid instead of
              // wounded (live: hostile spells close their wounds; noteShinHit
              // already pushed the 2 stacks) — without this branch ir.dealt is
              // undefined and the HP below goes NaN, voiding the duel
              if (ir.mended) { G_.hp = Math.min(G0.maxHp, G_.hp + ir.mended); }
              else if (ir.reflected) {
                const rb = reflectBack(F0, S_, ir.full, true, t);
                if (rb > 0) S_.hp = Math.max(0, S_.hp - rb);
              } else {
                if (ir.parried) {
                  const back = onParry(G0, G_, F0, S_, ir.full, t, true);
                  G_.hp -= subHit(F0, S_, G0, G_, ir.dealt);
                  if (back > 0) S_.hp = Math.max(0, S_.hp - back);
                  if (G_.hp <= 0) G_.hp = 0;
                } else {
                  G_.hp -= subHit(F0, S_, G0, G_, ir.dealt);
                  if (G_.hp <= 0) G_.hp = 0;
                }
                if (G_.hp > 0 && rand() < 0.25) { G_.freezeUntil = Math.max(G_.freezeUntil, t + 1); G_.slowUntil = Math.max(G_.slowUntil, G_.freezeUntil); }
              }
            }
          }
        }
      }
      curDist = Math.hypot(A.x - B.x, A.y - B.y);
      const acts = [];
      if (t >= cdMA - 1e-9 && t >= (A.chanUntil || 0)) {
        if (curDist <= Math.max(A0.wRange, A0.artRange || 0, A0.shallowRange || 0, A0.feintReach || 0) + 0.3) acts.push('MA');
        else cdMA = t + 0.1;
      }
      if (t >= cdMB - 1e-9 && t >= (B.chanUntil || 0)) {
        if (curDist <= Math.max(B0.wRange, B0.artRange || 0, B0.shallowRange || 0, B0.feintReach || 0) + 0.3) acts.push('MB');
        else cdMB = t + 0.1;
      }
      if (A0.hasFrost && t >= cdFA - 1e-9 && t >= (A.chanUntil || 0)) {
        if (curDist <= A0.frostRange) acts.push('FA');
        else cdFA = t + 0.15;
      }
      if (B0.hasFrost && t >= cdFB - 1e-9 && t >= (B.chanUntil || 0)) {
        if (curDist <= B0.frostRange) acts.push('FB');
        else cdFB = t + 0.15;
      }
      if (A0.hasHeal && t >= A.healNext - 1e-9 && t >= (A.chanUntil || 0)) acts.push('HA');
      if (B0.hasHeal && t >= B.healNext - 1e-9 && t >= (B.chanUntil || 0)) acts.push('HB');
      if (t >= cdSA - 1e-9 && t >= (A.chanUntil || 0) && (A0.hasFireball || (A0.mids || []).length)) {
        if (curDist <= A0.spellReach) acts.push('SA');
        else cdSA = t + 0.15;
      }
      if (t >= cdSB - 1e-9 && t >= (B.chanUntil || 0) && (B0.hasFireball || (B0.mids || []).length)) {
        if (curDist <= B0.spellReach) acts.push('SB');
        else cdSB = t + 0.15;
      }
      if (order === 1) acts.reverse();
      for (const a of acts) {
        if (A.hp <= 0 || B.hp <= 0) break;
        if (a === 'MA' && t >= cdMA - 1e-9) {
          if (t < unlockA) { cdMA = unlockA; continue; }
          cdMA = t + A0.meleeInt / kinSurgeMult(A0, A, t);
          if (t < A.stunUntil || t < A.freezeUntil) continue;
          if (A0.feint && (A.feintNext || 0) <= t && curDist > A0.wRange + 0.25 && curDist <= 8 && A.mp >= 25) {
            A.mp -= 25; A.feintNext = t + 30;
            A.x = B.x + (A.x <= B.x ? -0.9 : 0.9); A.y = B.y; curDist = Math.hypot(A.x - B.x, A.y - B.y);
            fireFeint(A0, A, B0, B, t);
            if (B.hp <= 0) { B.hp = 0; break; }
            if (A.hp <= 0) { A.hp = 0; break; }
            continue;
          }
          if (A0.shadowstep && (A.ssNext || 0) <= t && curDist > A0.wRange + 0.25 && curDist <= 8 && A.mp >= 20) {
            A.mp -= 20; A.ssNext = t + 6;
            A.x = B.x + 0.9; A.y = B.y; curDist = Math.hypot(A.x - B.x, A.y - B.y);
            B.blindUntil = Math.max(B.blindUntil, t + 2.5);
            continue;
          }
          // v382: deep arts are a LIST — fire each ready art (kinnatma: cinder_edge + holy_sword)
          if (A0.arts && A0.arts.length && t >= unlockA && curDist <= (A0.artRange || A0.wRange) + 0.3) {
            for (const _art of A0.arts) {
              if (A.hp <= 0 || B.hp <= 0) break;
              if ((A.artCD[_art.id] || 0) > t) continue;
              if (A.mp < (V7.mpCost[_art.id] || 0)) continue;
              A.mp -= (V7.mpCost[_art.id] || 0);
              if (A0.artRefire && A0.artRefire[_art.id]) A.artCD[_art.id] = t + A0.artRefire[_art.id]; else A.artCD[_art.id] = 1e9;
              if (B.hp <= 0) continue;
              const ar = artStrike(A0, A, B0, B, t, _art);
              if (!ar.miss) {
                if (ar.reflected) {
                  const rb = reflectBack(A0, A, ar.full, false, t);
                  if (rb > 0) { A.hp -= rb; if (A.hp <= 0) { A.hp = 0; break; } }
                } else if (ar.parried) {
                  A.nM++;
                  const back = onParry(B0, B, A0, A, ar.full, t, false);
                  B.hp -= subHit(A0, A, B0, B, ar.dealt);
                  if (back > 0) { A.hp -= back; if (A.hp <= 0) { A.hp = 0; break; } }
                  if (B.hp <= 0) { B.hp = 0; break; }
                  if (_art.burn) { B.flatUntil = t + A0.burnMs / 1000; B.flatTick = t + 0.8; if (rand() < burnCh(B0.race)) { B.burn = true; B.burnTick = t + 1; } if (A0.race === 'kinnatma' && (B.burn || B.flatUntil > t)) noteKinSurge(A0, A, t); }
                  if (_art.para) B.para = true;
                } else {
                  A.nM++;
                  B.hp -= subHit(A0, A, B0, B, ar.dealt);
                  if (B.hp <= 0) { B.hp = 0; break; }
                  if (_art.stun) { B.stunUntil = Math.max(B.stunUntil, t + _art.stun); B.slowUntil = Math.max(B.slowUntil, B.stunUntil); }
                  if (_art.burn) { B.flatUntil = t + A0.burnMs / 1000; B.flatTick = t + 0.8; if (rand() < burnCh(B0.race)) { B.burn = true; B.burnTick = t + 1; } if (A0.race === 'kinnatma' && (B.burn || B.flatUntil > t)) noteKinSurge(A0, A, t); }
                  if (_art.para) B.para = true;
                  if (_art.buff) A.crackUntil = t + 12;
                }
              }
            }
            if (A.hp <= 0 || B.hp <= 0) continue;
          }
          // v379: shallows is a LIST — cast each ready art (humans: faux_chop + glancing_arc)
          // v382: kinnatma adds brace_bash (sunder) as a third shallow
          if (A0.shallows && A0.shallows.length && t >= unlockA) {
            for (const sh of A0.shallows) {
              if (A.hp <= 0 || B.hp <= 0) break;
              if ((A.shallowCD[sh.id] || 0) > t) continue;
              if (curDist > (V7.shallowRange[sh.id] || 2.6) + 0.2) continue;
              if (A.mp < (V7.mpCost[sh.id] || 0) || A.stam < (V7.stCost[sh.id] || 0)) continue;
              A.shallowCD[sh.id] = t + sh.cd; A.mp -= (V7.mpCost[sh.id] || 0); A.stam -= (V7.stCost[sh.id] || 0);
              const sr = meleeDmg(A0, A, B0, B, t);
              if (sr.miss) continue;
              if (sr.reflected) {
                const rb = reflectBack(A0, A, sr.full, false, t);
                if (rb > 0) { A.hp -= rb; if (A.hp <= 0) A.hp = 0; }
                continue;
              }
              const crackM = ((A.crackUntil || 0) > t) ? 1.3 : 1;
              const stot = Math.max(1, Math.round(sr.dealt * sh.mult * 1.99 * crackM));
              if (sr.parried) {
                A.nM++;
                const back = onParry(B0, B, A0, A, stot, t, false);
                B.hp -= subHit(A0, A, B0, B, stot);
                if (back > 0) { A.hp -= back; if (A.hp <= 0) A.hp = 0; }
                if (B.hp <= 0) B.hp = 0;
              } else {
                A.nM++;
                B.hp -= subHit(A0, A, B0, B, stot);
                if (B.hp <= 0) B.hp = 0;
                else {
                  if (sh.bleed) { B.bleed = true; B.bleedTick = t + 1; }
                  if (sh.stun) { B.stunUntil = Math.max(B.stunUntil, t + sh.stun); B.slowUntil = Math.max(B.slowUntil, B.stunUntil); }
                  if (sh.sunder) { B.sunderUntil = t + (sh.sunderDur || 6); B.sunderAmt = sh.sunder; }
                }
              }
            }
            if (A.hp <= 0 || B.hp <= 0) break;
          }
          if (A.hp <= 0 || B.hp <= 0) continue;
          if (curDist > A0.wRange + 0.25) continue;
          const r = meleeDmg(A0, A, B0, B, t);
          if (r.miss) continue;
          if (r.reflected) {
            const rb = reflectBack(A0, A, r.full, false, t);
            if (rb > 0) { A.hp -= rb; if (A.hp <= 0) { A.hp = 0; break; } }
            A.nM++;
            continue;
          }
          if (r.parried) {
            A.nM++;
            const back = onParry(B0, B, A0, A, r.full, t, false);
            B.hp -= subHit(A0, A, B0, B, r.dealt);
            if (back > 0) { A.hp -= back; if (A.hp <= 0) { A.hp = 0; break; } }
            if (B.hp <= 0) { B.hp = 0; break; }
            continue;
          }
          if (r.mended) { B.hp = Math.min(B0.maxHp, B.hp + r.mended); continue; }
          A.nM++;
          const qmA = (A0.quanDmg || 1);
          let total = Math.max(1, Math.round(r.dealt * qmA * (((A.crackUntil || 0) > t) ? 1.3 : 1)));
          if (A0.twinCh > 0 && rand() < A0.twinCh) total += Math.round(r.dealt * qmA * A0.twinMult);
          if (A0.crescent && (A.nM % A0.crescent.every === 0)) total += Math.round(r.dealt * qmA * A0.crescent.mult);
          if (A0.snap && (A.nM % A0.snap.every === 0)) total += Math.round(r.dealt * qmA * A0.snap.mult);
          B.hp -= subHit(A0, A, B0, B, total);
          if (A0.fam === 'dagger' && total > 0) {
            if (A0.venomR > 0 && rand() < 0.15 * A0.venomR) B.poison = true;
            if (A0.hasAssassin && r.crit) B.poison = true;
          }
          const l = wolfL(A0, A.hp);
          if (l > 0 && total > 0) A.hp = Math.min(A0.maxHp, A.hp + total * l);
          if (A0.fam === 'unarmed' && A0.race === 'quansalbar' && total > 0) {
            if (rand() < 0.5) A.hp = Math.min(A0.maxHp, A.hp + Math.max(1, Math.round(A0.maxHp * 0.05)));
            if (A0.driveFrac > 0 && t >= A.driveNext) { A.driveNext = t + 1; A.hp = Math.min(A0.maxHp, A.hp + total * A0.driveFrac); }
          }
          if (total > 0) {
            if (A0.palm && rand() < A0.palm.ch) { B.stunUntil = Math.max(B.stunUntil, t + woseStun(A0, A0.palm.dur)); B.slowUntil = Math.max(B.slowUntil, B.stunUntil); }
            if (A0.hamConcuss && rand() < A0.hamConcuss.ch) { B.stunUntil = Math.max(B.stunUntil, t + woseStun(A0, A0.hamConcuss.dur)); B.slowUntil = Math.max(B.slowUntil, B.stunUntil); }
            if (A0.whipTree && rand() < A0.whipTree.ch) { B.stunUntil = Math.max(B.stunUntil, t + woseStun(A0, A0.whipTree.dur)); B.slowUntil = Math.max(B.slowUntil, B.stunUntil); }
            if (A0.hamSunder && rand() < A0.hamSunder.ch) { B.sunderUntil = t + 8; B.sunderAmt = A0.hamSunder.amt; }
            if (A0.whipTier && t >= A.whipIcd && rand() < A0.whipTier.ch) { B.stunUntil = Math.max(B.stunUntil, t + woseStun(A0, A0.whipTier.dur)); B.slowUntil = Math.max(B.slowUntil, B.stunUntil); A.whipIcd = t + 8; }
          }
          if (B.hp <= 0) { B.hp = 0; break; }
        } else if (a === 'MB' && t >= cdMB - 1e-9) {
          if (t < unlockB) { cdMB = unlockB; continue; }
          cdMB = t + B0.meleeInt / kinSurgeMult(B0, B, t);
          if (t < B.stunUntil || t < B.freezeUntil) continue;
          if (B0.feint && (B.feintNext || 0) <= t && curDist > B0.wRange + 0.25 && curDist <= 8 && B.mp >= 25) {
            B.mp -= 25; B.feintNext = t + 30;
            B.x = A.x + (B.x <= A.x ? -0.9 : 0.9); B.y = A.y; curDist = Math.hypot(A.x - B.x, A.y - B.y);
            fireFeint(B0, B, A0, A, t);
            if (A.hp <= 0) { A.hp = 0; break; }
            if (B.hp <= 0) { B.hp = 0; break; }
            continue;
          }
          if (B0.shadowstep && (B.ssNext || 0) <= t && curDist > B0.wRange + 0.25 && curDist <= 8 && B.mp >= 20) {
            B.mp -= 20; B.ssNext = t + 6;
            B.x = A.x + 0.9; B.y = A.y; curDist = Math.hypot(A.x - B.x, A.y - B.y);
            A.blindUntil = Math.max(A.blindUntil, t + 2.5);
            continue;
          }
          // v382: deep arts are a LIST — fire each ready art (kinnatma: cinder_edge + holy_sword)
          if (B0.arts && B0.arts.length && t >= unlockB && curDist <= (B0.artRange || B0.wRange) + 0.3) {
            for (const _art of B0.arts) {
              if (B.hp <= 0 || A.hp <= 0) break;
              if ((B.artCD[_art.id] || 0) > t) continue;
              if (B.mp < (V7.mpCost[_art.id] || 0)) continue;
              B.mp -= (V7.mpCost[_art.id] || 0);
              if (B0.artRefire && B0.artRefire[_art.id]) B.artCD[_art.id] = t + B0.artRefire[_art.id]; else B.artCD[_art.id] = 1e9;
              if (A.hp <= 0) continue;
              const ar = artStrike(B0, B, A0, A, t, _art);
              if (!ar.miss) {
                if (ar.reflected) {
                  const rb = reflectBack(B0, B, ar.full, false, t);
                  if (rb > 0) { B.hp -= rb; if (B.hp <= 0) { B.hp = 0; break; } }
                } else if (ar.parried) {
                  B.nM++;
                  const back = onParry(A0, A, B0, B, ar.full, t, false);
                  A.hp -= subHit(B0, B, A0, A, ar.dealt);
                  if (back > 0) { B.hp -= back; if (B.hp <= 0) { B.hp = 0; break; } }
                  if (A.hp <= 0) { A.hp = 0; break; }
                  if (_art.burn) { A.flatUntil = t + B0.burnMs / 1000; A.flatTick = t + 0.8; if (rand() < burnCh(A0.race)) { A.burn = true; A.burnTick = t + 1; } if (B0.race === 'kinnatma' && (A.burn || A.flatUntil > t)) noteKinSurge(B0, B, t); }
                  if (_art.para) A.para = true;
                } else {
                  B.nM++;
                  A.hp -= subHit(B0, B, A0, A, ar.dealt);
                  if (A.hp <= 0) { A.hp = 0; break; }
                  if (_art.stun) { A.stunUntil = Math.max(A.stunUntil, t + _art.stun); A.slowUntil = Math.max(A.slowUntil, A.stunUntil); }
                  if (_art.burn) { A.flatUntil = t + B0.burnMs / 1000; A.flatTick = t + 0.8; if (rand() < burnCh(A0.race)) { A.burn = true; A.burnTick = t + 1; } if (B0.race === 'kinnatma' && (A.burn || A.flatUntil > t)) noteKinSurge(B0, B, t); }
                  if (_art.para) A.para = true;
                  if (_art.buff) B.crackUntil = t + 12;
                }
              }
            }
            if (B.hp <= 0 || A.hp <= 0) continue;
          }
          // v379: shallows is a LIST — cast each ready art (humans: faux_chop + glancing_arc)
          // v382: kinnatma adds brace_bash (sunder) as a third shallow
          if (B0.shallows && B0.shallows.length && t >= unlockB) {
            for (const sh of B0.shallows) {
              if (B.hp <= 0 || A.hp <= 0) break;
              if ((B.shallowCD[sh.id] || 0) > t) continue;
              if (curDist > (V7.shallowRange[sh.id] || 2.2) + 0.2) continue;
              if (B.mp < (V7.mpCost[sh.id] || 0) || B.stam < (V7.stCost[sh.id] || 0)) continue;
              B.shallowCD[sh.id] = t + sh.cd; B.mp -= (V7.mpCost[sh.id] || 0); B.stam -= (V7.stCost[sh.id] || 0);
              const sr = meleeDmg(B0, B, A0, A, t);
              if (sr.miss) continue;
              if (sr.reflected) {
                const rb = reflectBack(B0, B, sr.full, false, t);
                if (rb > 0) { B.hp -= rb; if (B.hp <= 0) B.hp = 0; }
                continue;
              }
              const crackM = ((B.crackUntil || 0) > t) ? 1.3 : 1;
              const stot = Math.max(1, Math.round(sr.dealt * sh.mult * 1.99 * crackM));
              if (sr.parried) {
                B.nM++;
                const back = onParry(A0, A, B0, B, stot, t, false);
                A.hp -= subHit(B0, B, A0, A, stot);
                if (back > 0) { B.hp -= back; if (B.hp <= 0) B.hp = 0; }
                if (A.hp <= 0) A.hp = 0;
              } else {
                B.nM++;
                A.hp -= subHit(B0, B, A0, A, stot);
                if (A.hp <= 0) A.hp = 0;
                else {
                  if (sh.bleed) { A.bleed = true; A.bleedTick = t + 1; }
                  if (sh.stun) { A.stunUntil = Math.max(A.stunUntil, t + sh.stun); A.slowUntil = Math.max(A.slowUntil, A.stunUntil); }
                  if (sh.sunder) { A.sunderUntil = t + (sh.sunderDur || 6); A.sunderAmt = sh.sunder; }
                }
              }
            }
            if (B.hp <= 0 || A.hp <= 0) break;
          }
          if (A.hp <= 0 || B.hp <= 0) continue;
          if (curDist > B0.wRange + 0.25) continue;
          const r = meleeDmg(B0, B, A0, A, t);
          if (r.miss) continue;
          if (r.reflected) {
            const rb = reflectBack(B0, B, r.full, false, t);
            if (rb > 0) { B.hp -= rb; if (B.hp <= 0) { B.hp = 0; break; } }
            B.nM++;
            continue;
          }
          if (r.parried) {
            B.nM++;
            const back = onParry(A0, A, B0, B, r.full, t, false);
            A.hp -= subHit(B0, B, A0, A, r.dealt);
            if (back > 0) { B.hp -= back; if (B.hp <= 0) { B.hp = 0; break; } }
            if (A.hp <= 0) { A.hp = 0; break; }
            continue;
          }
          if (r.mended) { A.hp = Math.min(A0.maxHp, A.hp + r.mended); continue; }
          B.nM++;
          const qmB = (B0.quanDmg || 1);
          let total = Math.max(1, Math.round(r.dealt * qmB * (((B.crackUntil || 0) > t) ? 1.3 : 1)));
          if (B0.twinCh > 0 && rand() < B0.twinCh) total += Math.round(r.dealt * qmB * B0.twinMult);
          if (B0.crescent && (B.nM % B0.crescent.every === 0)) total += Math.round(r.dealt * qmB * B0.crescent.mult);
          if (B0.snap && (B.nM % B0.snap.every === 0)) total += Math.round(r.dealt * qmB * B0.snap.mult);
          A.hp -= subHit(B0, B, A0, A, total);
          if (B0.fam === 'dagger' && total > 0) {
            if (B0.venomR > 0 && rand() < 0.15 * B0.venomR) A.poison = true;
            if (B0.hasAssassin && r.crit) A.poison = true;
          }
          const l = wolfL(B0, B.hp);
          if (l > 0 && total > 0) B.hp = Math.min(B0.maxHp, B.hp + total * l);
          if (B0.fam === 'unarmed' && B0.race === 'quansalbar' && total > 0) {
            if (rand() < 0.5) B.hp = Math.min(B0.maxHp, B.hp + Math.max(1, Math.round(B0.maxHp * 0.05)));
            if (B0.driveFrac > 0 && t >= B.driveNext) { B.driveNext = t + 1; B.hp = Math.min(B0.maxHp, B.hp + total * B0.driveFrac); }
          }
          if (total > 0) {
            if (B0.palm && rand() < B0.palm.ch) { A.stunUntil = Math.max(A.stunUntil, t + woseStun(B0, B0.palm.dur)); A.slowUntil = Math.max(A.slowUntil, A.stunUntil); }
            if (B0.hamConcuss && rand() < B0.hamConcuss.ch) { A.stunUntil = Math.max(A.stunUntil, t + woseStun(B0, B0.hamConcuss.dur)); A.slowUntil = Math.max(A.slowUntil, A.stunUntil); }
            if (B0.whipTree && rand() < B0.whipTree.ch) { A.stunUntil = Math.max(A.stunUntil, t + woseStun(B0, B0.whipTree.dur)); A.slowUntil = Math.max(A.slowUntil, A.stunUntil); }
            if (B0.hamSunder && rand() < B0.hamSunder.ch) { A.sunderUntil = t + 8; A.sunderAmt = B0.hamSunder.amt; }
            if (B0.whipTier && t >= B.whipIcd && rand() < B0.whipTier.ch) { A.stunUntil = Math.max(A.stunUntil, t + woseStun(B0, B0.whipTier.dur)); A.slowUntil = Math.max(A.slowUntil, A.stunUntil); B.whipIcd = t + 8; }
          }
          if (A.hp <= 0) { A.hp = 0; break; }
        } else if (a === 'HA' && t >= A.healNext - 1e-9) {
          if (t < A.stunUntil || t < A.freezeUntil) { A.healNext = t + 0.5; continue; }
          if (A.hp < A0.maxHp * 0.7 && A.mp >= 20) {
            let amt = Math.max(1, Math.round(A0.maxHp * 0.125 * A0.healMult));
            if (A0.race === 'usaghito') amt += Math.max(1, Math.round(A0.maxHp * 0.20));
            A.mp -= 20; A.hp = Math.min(A0.maxHp, A.hp + amt);
            A.healNext = t + A0.healCD;
          } else { A.healNext = t + 0.5; }
          continue;
        } else if (a === 'HB' && t >= B.healNext - 1e-9) {
          if (t < B.stunUntil || t < B.freezeUntil) { B.healNext = t + 0.5; continue; }
          if (B.hp < B0.maxHp * 0.7 && B.mp >= 20) {
            let amt = Math.max(1, Math.round(B0.maxHp * 0.125 * B0.healMult));
            if (B0.race === 'usaghito') amt += Math.max(1, Math.round(B0.maxHp * 0.20));
            B.mp -= 20; B.hp = Math.min(B0.maxHp, B.hp + amt);
            B.healNext = t + B0.healCD;
          } else { B.healNext = t + 0.5; }
          continue;
        } else if (a === 'FA' && t >= cdFA - 1e-9) {
          if (A.mp < 16) { cdFA = t + 0.3; continue; } A.mp -= 16; cdFA = t + A0.frostCD / kinSurgeMult(A0, A, t);
          const r = frostDmg(A0, A, B0, B, t);
          if (r.miss) continue;
          if (r.mended) {
            B.hp = Math.min(B0.maxHp, B.hp + r.mended);

            applyFrostbeam(A0, B, t);
            continue;
          }
          if (r.reflected) {
            const rb = reflectBack(A0, A, r.full, true, t);
            if (rb > 0) { A.hp -= rb; if (A.hp <= 0) { A.hp = 0; break; } }
            continue;
          }
          if (r.parried) {
            const back = onParry(B0, B, A0, A, r.full, t, true);
            B.hp -= subHit(A0, A, B0, B, r.dealt);
            applyFrostbeam(A0, B, t);

            if (back > 0) { A.hp -= back; if (A.hp <= 0) { A.hp = 0; break; } }
            if (B.hp <= 0) { B.hp = 0; break; }
            continue;
          }
          B.hp -= subHit(A0, A, B0, B, r.dealt);
          applyFrostbeam(A0, B, t);

          if (B.hp <= 0) { B.hp = 0; break; }
        } else if (a === 'FB' && t >= cdFB - 1e-9) {
          if (B.mp < 16) { cdFB = t + 0.3; continue; } B.mp -= 16; cdFB = t + B0.frostCD / kinSurgeMult(B0, B, t);
          const r = frostDmg(B0, B, A0, A, t);
          if (r.miss) continue;
          if (r.mended) {
            A.hp = Math.min(A0.maxHp, A.hp + r.mended);

            applyFrostbeam(B0, A, t);
            continue;
          }
          if (r.reflected) {
            const rb = reflectBack(B0, B, r.full, true, t);
            if (rb > 0) { B.hp -= rb; if (B.hp <= 0) { B.hp = 0; break; } }
            continue;
          }
          if (r.parried) {
            const back = onParry(A0, A, B0, B, r.full, t, true);
            A.hp -= subHit(B0, B, A0, A, r.dealt);
            applyFrostbeam(B0, A, t);

            if (back > 0) { B.hp -= back; if (B.hp <= 0) { B.hp = 0; break; } }
            if (A.hp <= 0) { A.hp = 0; break; }
            continue;
          }
          A.hp -= subHit(B0, B, A0, A, r.dealt);
          applyFrostbeam(B0, A, t);

          if (A.hp <= 0) { A.hp = 0; break; }
        } else if (a === 'SA' && t >= cdSA - 1e-9) {
          cdSA = t + A0.spellCD / kinSurgeMult(A0, A, t);
          if (t < A.stunUntil || t < A.freezeUntil) continue;
          let sid = A0.hasFireball ? 'fireball' : null, spow = A0.hasFireball ? 2.0 : -1, smult = 1, smid = null;
          for (const m of (A0.mids || [])) {
            if ((A.midCD[m.id] || 0) <= t && m.pow > spow) { spow = m.pow; sid = m.id; smid = m; }
          }
          if (smid && smid.vsBlind && (B.blindUntil || 0) > t) smult = smid.vsBlind;
          if (smid && smid.paraVs && B.para) smult = smid.paraVs;
          if (!sid && !smid) { cdSA = t + 0.5; continue; }
          if (smid) A.midCD[smid.id] = t + smid.cd;
          const _mcA = V7.mpCost[sid] || 16, _rgA = smid ? (V7.midRange[smid.id] || 8) : A0.fireRange;
          if (curDist > _rgA) { if (smid) A.midCD[smid.id] = t; cdSA = t + 0.25; continue; }
          if (A.mp < _mcA) { if (smid) A.midCD[smid.id] = t; cdSA = t + 0.3; continue; }
          A.mp -= _mcA;
          if (A0.icicle && (A.midCD.icicle || 0) <= t && !(A.chanUntil > t) && (!A0.cata || (A.cataDone && !A.pending)) && A.mp >= 28) {
            A.midCD.icicle = t + A0.icicle.cd; A.mp -= 28;
            A.chanUntil = t + A0.icicle.ch; A.pending = { rel: t + A0.icicle.ch, kind: 'mid' };
            continue;
          }
          const r = spellDmg(A0, A, B0, B, t, spow, smult * (A0.quanDmg || 1));
          if (r.reflected) {
            const rb = reflectBack(A0, A, r.full, true, t);
            if (rb > 0) { A.hp -= rb; if (A.hp <= 0) { A.hp = 0; break; } }
            continue;
          }
          if (r.miss) continue;
          if (r.mended) {
            B.hp = Math.min(B0.maxHp, B.hp + r.mended);

            continue;
          }
          if (r.parried) {
            const back = onParry(B0, B, A0, A, r.full, t, true);
            B.hp -= subHit(A0, A, B0, B, r.dealt);
            if (sid === 'fireball') {
              B.flatUntil = t + B0.burnMs / 1000; B.flatTick = t + 0.8;
              if (rand() < burnCh(B0.race)) { B.burn = true; B.burnTick = t + 1; } if (A0.race === 'kinnatma' && (B.burn || B.flatUntil > t)) noteKinSurge(A0, A, t);
            } else if (smid && smid.id === 'venom') { B.poison = true; B.poisonPct = 0.04; }
            else if (smid && smid.id === 'tamisra') { B.blindUntil = Math.max(B.blindUntil, t + 6); }
            else if (smid && smid.id === 'lightning' && rand() < 0.25) { B.para = true; }

            if (back > 0) { A.hp -= back; if (A.hp <= 0) { A.hp = 0; break; } }
            if (B.hp <= 0) { B.hp = 0; break; }
            continue;
          }
          B.hp -= subHit(A0, A, B0, B, r.dealt);
          if (sid === 'fireball') {
            B.flatUntil = t + A0.burnMs / 1000; B.flatTick = t + 0.8;
            if (rand() < burnCh(B0.race)) { B.burn = true; B.burnTick = t + 1; } if (A0.race === 'kinnatma' && (B.burn || B.flatUntil > t)) noteKinSurge(A0, A, t);
          } else if (smid && smid.id === 'venom') { B.poison = true; B.poisonPct = 0.04; }
          else if (smid && smid.id === 'tamisra') { B.blindUntil = Math.max(B.blindUntil, t + 6); }
          else if (smid && smid.id === 'lightning' && rand() < 0.25) { B.para = true; }

          if (B.hp <= 0) { B.hp = 0; break; }
        } else if (a === 'SB' && t >= cdSB - 1e-9) {
          cdSB = t + B0.spellCD / kinSurgeMult(B0, B, t);
          if (t < B.stunUntil || t < B.freezeUntil) continue;
          let sidB = B0.hasFireball ? 'fireball' : null, spowB = B0.hasFireball ? 2.0 : -1, smultB = 1, smidB = null;
          for (const m of (B0.mids || [])) {
            if ((B.midCD[m.id] || 0) <= t && m.pow > spowB) { spowB = m.pow; sidB = m.id; smidB = m; }
          }
          if (smidB && smidB.vsBlind && (A.blindUntil || 0) > t) smultB = smidB.vsBlind;
          if (smidB && smidB.paraVs && A.para) smultB = smidB.paraVs;
          if (!sidB && !smidB) { cdSB = t + 0.5; continue; }
          if (smidB) B.midCD[smidB.id] = t + smidB.cd;
          const _mcB = V7.mpCost[sidB] || 16, _rgB = smidB ? (V7.midRange[smidB.id] || 8) : B0.fireRange;
          if (curDist > _rgB) { if (smidB) B.midCD[smidB.id] = t; cdSB = t + 0.25; continue; }
          if (B.mp < _mcB) { if (smidB) B.midCD[smidB.id] = t; cdSB = t + 0.3; continue; }
          B.mp -= _mcB;
          if (B0.icicle && (B.midCD.icicle || 0) <= t && !(B.chanUntil > t) && (!B0.cata || (B.cataDone && !B.pending)) && B.mp >= 28) {
            B.midCD.icicle = t + B0.icicle.cd; B.mp -= 28;
            B.chanUntil = t + B0.icicle.ch; B.pending = { rel: t + B0.icicle.ch, kind: 'mid' };
            continue;
          }
          const r = spellDmg(B0, B, A0, A, t, spowB, smultB * (B0.quanDmg || 1));
          if (r.reflected) {
            const rb = reflectBack(B0, B, r.full, true, t);
            if (rb > 0) { B.hp -= rb; if (B.hp <= 0) { B.hp = 0; break; } }
            continue;
          }
          if (r.miss) continue;
          if (r.mended) {
            A.hp = Math.min(A0.maxHp, A.hp + r.mended);

            continue;
          }
          if (r.parried) {
            const back = onParry(A0, A, B0, B, r.full, t, true);
            A.hp -= subHit(B0, B, A0, A, r.dealt);
            if (sidB === 'fireball') {
              A.flatUntil = t + A0.burnMs / 1000; A.flatTick = t + 0.8;
              if (rand() < burnCh(A0.race)) { A.burn = true; A.burnTick = t + 1; } if (B0.race === 'kinnatma' && (A.burn || A.flatUntil > t)) noteKinSurge(B0, B, t);
            } else if (smidB && smidB.id === 'venom') { A.poison = true; A.poisonPct = 0.04; }
            else if (smidB && smidB.id === 'tamisra') { A.blindUntil = Math.max(A.blindUntil, t + 6); }
            else if (smidB && smidB.id === 'lightning' && rand() < 0.25) { A.para = true; }

            if (back > 0) { B.hp -= back; if (B.hp <= 0) { B.hp = 0; break; } }
            if (A.hp <= 0) { A.hp = 0; break; }
            continue;
          }
          A.hp -= subHit(B0, B, A0, A, r.dealt);
          if (sidB === 'fireball') {
            A.flatUntil = t + B0.burnMs / 1000; A.flatTick = t + 0.8;
            if (rand() < burnCh(A0.race)) { A.burn = true; A.burnTick = t + 1; } if (B0.race === 'kinnatma' && (A.burn || A.flatUntil > t)) noteKinSurge(B0, B, t);
          } else if (smidB && smidB.id === 'venom') { A.poison = true; A.poisonPct = 0.04; }
          else if (smidB && smidB.id === 'tamisra') { A.blindUntil = Math.max(A.blindUntil, t + 6); }
          else if (smidB && smidB.id === 'lightning' && rand() < 0.25) { A.para = true; }

          if (A.hp <= 0) { A.hp = 0; break; }
        }
      }
    }
    const dur = Math.min(t, timeout);
    if (A.hp > 0 && B.hp > 0) {
      const fa = A.hp / A0.maxHp, fb = B.hp / B0.maxHp;
      if (Math.abs(fa - fb) < eps) return { w: 'draw', dur: dur };
      return { w: fa > fb ? 'A' : 'B', dur: dur };
    }
    if (A.hp <= 0 && B.hp <= 0) return { w: 'draw', dur: dur };
    return { w: A.hp > 0 ? 'A' : 'B', dur: dur };
  }

  // ---- tournaments -------------------------------------------------------------
  function fighterSummary(f) {
    return {
      hp: Math.round(f.maxHp), mp: Math.round(f.maxMp), spd: +f.spd.toFixed(2), rg: Math.round(f.hpRegen || 0), atk: Math.round(f.atk), matk: Math.round(f.matk),
      def: Math.round(f.def), sdef: Math.round(f.sdef),
      crit: (f.critCh * 100).toFixed(1), cm: f.critMult.toFixed(2),
      meleeInt: +f.meleeInt.toFixed(3), spellCD: +f.spellCD.toFixed(2),
      burn: f.burnDps + '/' + f.burnDefDown,
      art: (f.arts && f.arts.length ? f.arts : (f.art ? [f.art] : [])).map(function (a) { return a.id; }).join('+') || null, cata: f.cata ? f.cata.id : null,
      shal: (f.shallows || []).map(function (s) { return s.id + '(cd' + (+s.cd).toFixed(1) + ')'; }).join('+'),
      mids: (f.mids || []).map(function (m) { return m.id; }).join('+'),
      amb: f.ambush | 0, mir: f.mirror | 0,
      reflector: !!f.reflector,
      clones: f.clones ? f.clones.count : 0, feint: f.feint ? f.feint.dashes : 0,
      role: f.roleKey || 'mixed', fb: !!f.hasFireball,
      kit: f.kit ? ((f.kit.w || 'unarmed') + '+' + f.kit.a + '+' + f.kit.s + '+' + f.kit.t) : null
    };
  }
  // Full round-robin INCLUDING mirrors. table[a][b] = {w, d, l} from a's perspective.
  function tournament(levels, N, opts) {
    opts = opts || {};
    const out = { meta: { version: VERSION, N: N, seed: opts.seed != null ? opts.seed : null }, levels: {} };
    for (const L of levels) {
      const fighters = [];
      for (const r of RACES8) fighters.push(buildFighter(r, L.lv, L.band, opts));
      const table = {};
      for (const f of fighters) { table[f.key] = {}; for (const g of fighters) table[f.key][g.key] = { w: 0, d: 0, l: 0 }; }
      let durSum = 0, durN = 0;
      for (let i = 0; i < fighters.length; i++) {
        for (let j = 0; j < fighters.length; j++) {
          if (j < i) continue; // mirrors (i==j) + upper triangle; mirror table below
          const a = fighters[i], b = fighters[j];
          for (let k = 0; k < N; k++) {
            const rng = opts.seed != null ? mulberry32(opts.seed + k * 7919 + i * 131 + j * 17) : null;
            const r = duel(a, b, k % 2, { rng: rng || Math.random });
            durSum += r.dur; durN++;
            if (i === j) {
              if (r.w === 'A') table[a.key][b.key].w++;
              else if (r.w === 'B') table[a.key][b.key].l++;
              else table[a.key][b.key].d++;
            } else if (r.w === 'A') { table[a.key][b.key].w++; table[b.key][a.key].l++; }
            else if (r.w === 'B') { table[b.key][a.key].w++; table[a.key][b.key].l++; }
            else { table[a.key][b.key].d++; table[b.key][a.key].d++; }
          }
        }
      }
      const sums = {};
      for (const f of fighters) sums[f.key] = fighterSummary(f);
      out.levels['lv' + L.lv] = {
        lv: L.lv, band: L.band, N: N, fighters: sums,
        order: fighters.map(function (f) { return f.key; }), table: table,
        avgDur: +(durSum / Math.max(1, durN)).toFixed(1)
      };
    }
    return out;
  }

  // ---- v384 cross-role full factorial: every race-build vs every race-build ----
  // builds: 8 races x 5 roles = 40 fighters per level. table[a][b] from a's view.
  function crossBuilds(lv, band) {
    const out = [];
    for (const r of RACES8) for (const role of ROLES5) {
      const f = buildFighter(r, lv, band, { role: role });
      f.key = r + '/' + role;
      out.push(f);
    }
    return out;
  }
  function tournamentCross(levels, N, opts) {
    opts = opts || {};
    const out = { meta: { version: VERSION, N: N, seed: opts.seed != null ? opts.seed : null, cross: '8 races x 5 roles = 40 builds, full 40x40 incl. mirrors, STRICTLY 1v1' }, levels: {} };
    for (const L of levels) {
      const fighters = crossBuilds(L.lv, L.band);
      const table = {};
      for (const f of fighters) { table[f.key] = {}; for (const g of fighters) table[f.key][g.key] = { w: 0, d: 0, l: 0 }; }
      let durSum = 0, durN = 0;
      for (let i = 0; i < fighters.length; i++) {
        for (let j = 0; j < fighters.length; j++) {
          if (j < i) continue;
          const a = fighters[i], b = fighters[j];
          for (let k = 0; k < N; k++) {
            const rng = opts.seed != null ? mulberry32(opts.seed + k * 7919 + i * 131 + j * 17 + L.lv * 100003) : null;
            const r = duel(a, b, k % 2, { rng: rng || Math.random });
            durSum += r.dur; durN++;
            if (i === j) {
              if (r.w === 'A') table[a.key][b.key].w++;
              else if (r.w === 'B') table[a.key][b.key].l++;
              else table[a.key][b.key].d++;
            } else if (r.w === 'A') { table[a.key][b.key].w++; table[b.key][a.key].l++; }
            else if (r.w === 'B') { table[b.key][a.key].w++; table[a.key][b.key].l++; }
            else { table[a.key][b.key].d++; table[b.key][a.key].d++; }
          }
        }
      }
      const sums = {};
      for (const f of fighters) sums[f.key] = fighterSummary(f);
      out.levels['lv' + L.lv] = { lv: L.lv, band: L.band, N: N, fighters: sums, order: fighters.map(function (f) { return f.key; }), table: table, avgDur: +(durSum / Math.max(1, durN)).toFixed(1) };
    }
    return out;
  }
  function shortCross(k) { const p = k.split('/'); return (SHORT[p[0]] || p[0]) + '-' + p[1].slice(0, 3); }
  function renderCrossMarkdown(all, title) {
    let s = '# ' + (title || ('Cross-role 1v1 gauntlet (ArenaSim11 ' + VERSION + ')')) + '\n';
    s += '\nSTRICTLY 1v1 duels. 40 builds = 8 races x 5 roles (mage/assassin/wall/brawler/mixed). Full 40x40 round-robin incl. mirrors, N=' + all.meta.N + ' per cell per level, seed ' + all.meta.seed + '.\n';
    s += '\nRole loadouts (true cross-role, NOT home gear): assassin = dagger+garb+venom+feint(were), no spells/cata/deeps; mage = staff+robe, fireball+frost+heal (all races) + race mids/cata/icicle(gren), no melee arts; wall = sword+plate+guard, reflector(wose), no spells/cata/deeps; brawler = unarmed+kasaya, iron_palm+disciples(quan), no spells/cata; mixed = canonical v10 home gear + full race offenses. LV1: gearless fists; mage/mixed keep fireball, others fists only.\n';
    for (const lvKey of Object.keys(all.levels)) {
      const res = all.levels[lvKey];
      s += '\n## ' + lvKey.toUpperCase() + ' band=' + res.band + ' (N=' + res.N + ' each, 40x40 incl. mirrors)\n';
      // per-build totals
      const tot = {};
      for (const a of res.order) { tot[a] = { w: 0, d: 0, l: 0 }; for (const b of res.order) { const c = res.table[a][b]; tot[a].w += c.w; tot[a].d += c.d; tot[a].l += c.l; } }
      const rank = res.order.slice().sort(function (x, y) { return tot[y].w - tot[x].w; });
      s += 'Avg duel: ' + res.avgDur + 's.\n';
      s += 'Build ranking (wins vs all 40 builds): ' + rank.map(function (k) { return shortCross(k) + '(' + tot[k].w + ')'; }).join(' ') + '\n';
      // role x role matrix (avg win% of row-role builds vs col-role builds)
      const roles = ROLES5;
      s += 'Role-vs-role avg win% (row vs col):\n| |' + roles.join('|') + '|\n|---' .repeat(0) + '|---|---|---|---|---|\n';
      for (const rr of roles) {
        s += '|' + rr;
        for (const cc of roles) {
          let w = 0, n = 0;
          for (const a of res.order) { if (a.split('/')[1] !== rr) continue; for (const b of res.order) { if (b.split('/')[1] !== cc) continue; const c = res.table[a][b]; w += c.w + 0.5 * c.d; n += c.w + c.d + c.l; } }
          s += '|' + (100 * w / Math.max(1, n)).toFixed(1);
        }
        s += '|\n';
      }
      s += 'Per-build totals (W-D-L vs all 40 builds):\n';
      for (const k of rank) s += shortCross(k) + ' ' + tot[k].w + '-' + tot[k].d + '-' + tot[k].l + '; ';
      s += '\n';
    }
    return s;
  }
  function shortName(k) { return SHORT[k] || k.slice(0, 4); }
  function cell(c, N) {
    const w = Math.round(c.w / N * 100), d = Math.round(c.d / N * 100), l = Math.round(c.l / N * 100);
    return w + '·' + d + '·' + l;
  }
  function renderTable(res) {
    const order = res.order, N = res.N;
    let s = '| |' + order.map(shortName).join('|') + '|Tot W-D-L|\n';
    s += '|---'.repeat(order.length + 2) + '|\n';
    const tot = {};
    for (const a of order) {
      let tw = 0, td = 0, tl = 0;
      s += '|' + shortName(a) + '|';
      for (const b of order) {
        const c = res.table[a][b];
        tw += c.w; td += c.d; tl += c.l;
        s += (a === b ? '(' + cell(c, N) + ')' : cell(c, N)) + '|';
      }
      tot[a] = { w: tw, d: td, l: tl };
      s += tw + '·' + td + '·' + tl + '|\n';
    }
    const rank = order.slice().sort(function (x, y) { return tot[y].w - tot[x].w; });
    s += '\nRanking (wins): ' + rank.map(function (k) { return shortName(k) + '(' + tot[k].w + ')'; }).join(' ') + '\n';
    s += 'Avg duel: ' + res.avgDur + 's. N=' + N + ' per cell (mirrors included; mirror cells in parens).\n';
    s += '\nStats: ' + order.map(function (k) {
      const f = res.fighters[k];
      return shortName(k) + ' HP' + f.hp + ' rg' + f.rg + ' ATK' + f.atk + ' MATK' + f.matk + ' DEF' + f.def + ' SDEF' + f.sdef + ' crit' + f.crit + '%x' + f.cm + ' mInt' + f.meleeInt + 's sCD' + f.spellCD + 's burn' + f.burn + (f.clones ? ' clones' + f.clones : '') + (f.feint ? ' feint' + f.feint : '') + (f.art ? ' art:' + f.art : '') + (f.cata ? ' cata:' + f.cata : '') + (f.shal ? ' shal:' + f.shal : '') + (f.mids ? ' mids:' + f.mids : '') + (f.reflector ? ' refl' : '') + (f.amb ? ' amb' + f.amb : '') + (f.mir ? ' mir' + f.mir : '');
    }).join('; ') + '\n';
    return s;
  }
  function kitList(band) {
    if (band === 'none') return 'no gear (bare fists + fireball only), zero tree ranks';
    return RACES8.map(function (r) {
      const k = KITS[band][r];
      return r + ': ' + (k.w || 'unarmed') + ' + ' + k.a + ' + ' + k.s + ' + ' + k.t + ' + hotbar staff x' + STAFF_HOT[k.hot];
    }).join('; ');
  }
  function renderMarkdown(all, title) {
    let s = '# ' + (title || ('Race 1v1 arena (ArenaSim2 ' + VERSION + ')')) + '\n';
    s += '\nModel: spatial 1v1 duels (30x20 arena, open 10 apart; live MP pools/regen/costs, live speeds, range gates, strafe flight-dodges, kite/chase/mid AI, wose plants, gap closers, cata walk-outs). ';
    s += 'Melee = strikeDmg x tierMult x famDmg x ring-double-dip x weapon trees; ';
    s += 'fireball MATK x2.0 x full spellPowerMult incl. hotbar staff; dual burn (flat 2/0.8s 4-6s + 35% status burn dps~4xspellPow, whole-duel, DEF-shredding); ';
    s += 'auto-parry cuts, wose 3-stack Old Bark guard (1.5x–3x DEF) + 2x inflicted stuns, kinna 2s, usag heal-weave 12s, quan mend/drive, wolf fury, human per-status +20% (any status) + execute kicker, shin stacks, whip/palm stuns. Shell arts (dragon/dawn maxed): Ambush Ward ÷50 opening blow per side (striking first forfeits it), Mirror Temper halves incoming reflects. ';
    s += 'User-spec FULL ARSENAL v6: physicals get deep arts (Were pure-dagger feint all bands, Quan iron_palm + disciples legion, Wose stalwart_reflector 3s mirror + thundering_crack); mixed get deep art(s) + cataclysm + shallows + instant mids (Hum holy/volcano + faux+glancing + lightning+venom, Kin cinder+holy/meteor + faux+glancing+brace + lightning+venom, Usag thunder/blood + wrist + water); casters get cataclysm + mids (Gren crystal_prison + channeled icicle, Shin void_hole + tamisra). Kin shallow/deep CDs halved by Spirit Mend (live effectiveCooldown x0.5; sim halves Kin shallow CDs + Kin deep refire cinder 12.5s/holy 30s). Blind/para/dodge/parry/rebound on EVERY direct hit incl. arts + cataclysms. Channels (1.1s cata / 0.8s icicle, attacks held, release even if stunned) DO complete here. See arena_sim_v6.js header.\n';
    for (const lvKey of Object.keys(all.levels)) {
      const res = all.levels[lvKey];
      s += '\n## ' + lvKey.toUpperCase() + ' band=' + res.band + ' (N=' + res.N + ' each, mirrors incl.)\n';
      s += 'Kits: ' + kitList(res.band) + '\n';
      s += ((res.band === 'none' || res.band === 'rust' || res.band === 'iron') ? 'Ranks: none. ' : ((res.band === 'dragon' || res.band === 'dawn' || res.band === 'oblivion') ? 'Ranks: MAXED (see RANKS_MAX). Gear x3.5 (maxed work). ' : 'Ranks: partial (see RANKS_STEEL). Gear x1. ')) + '\n' + renderTable(res) + '\n';
    }
    return s;
  }

  root.ArenaSim13 = {
    VERSION: VERSION, RACES8: RACES8, ROLES5: ROLES5, GEAR: GEAR, KITS: KITS, ROLE_KITS: ROLE_KITS, LEVELS: LEVELS,
    RANKS_ZERO: RANKS_ZERO, RANKS_STEEL: RANKS_STEEL, RANKS_MAX: RANKS_MAX, ROLE_RANKS: ROLE_RANKS,
    BAND_GEAR: BAND_GEAR, RINGS5: RINGS5, RINGS7: RINGS7, ENCH: ENCH, MID_POOL: MID_POOL, CATA_POOL: CATA_POOL, ART_POOL: ART_POOL, SHAL_POOL: SHAL_POOL,
    buildFighter: buildFighter, buildFree: buildFree, duel: duel, setBurnVsKin: setBurnVsKin, getBurnVsKin: function () { return BURN_VS_KIN; }, tournament: tournament, tournamentCross: tournamentCross, crossBuilds: crossBuilds,
    renderTable: renderTable, renderMarkdown: renderMarkdown, renderCrossMarkdown: renderCrossMarkdown, mulberry32: mulberry32
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
