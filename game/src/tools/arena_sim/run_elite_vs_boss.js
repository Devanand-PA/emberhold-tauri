/* run_elite_vs_boss.js — ELITE 80/tier vs ALL 74 BOSSES, STRICTLY 1v1, N=100.
 *
 * HOW TO RUN (execute_js has no path param, so paste or eval):
 *   const src = await fs.readTextFile('src/tools/arena_sim/run_elite_vs_boss.js');
 *   eval(src);
 *   return await globalThis.runEliteVsBoss(fs, {});
 *
 * WHAT IT DOES:
 *   - Elites: scratch/arena_sim/elite_top10/elite_roster.json (top-10 fighters
 *     per race per tier, 80/tier). Bosses: scratch/arena_sim/elite_vs_boss/
 *     boss_dump.json (live dump of all 74 boss templates + growth + bulk).
 *   - Per tier band (none/steel/dragon/dawn, lv 1/30/70/100): every elite
 *     1v1s every same-level boss, N=100, both orders alternating.
 *     80*74 = 5920 pairings/tier x100 = 592k duels/tier, ~2.37M total.
 *   - Latest engine + same in-memory patches as the 800-field/elite runs.
 *     Boss fighters: live growth formulas (verbatim, incl. tier bulk + trim),
 *     melee wcd from live spd, mapped live abilities only (fireball/frost/
 *     heal/icicle/4 mids/5 catas/holy_sword/shadowstep); 28 unmapped boss
 *     abilities (whirlwind, smite, tideburst, ...) fight as melee. Bosses use
 *     role 'chase' (close + cast). All other hero-only fields neutral.
 *   - 10 nested workers, stride-split tasks; completed chunk files are
 *     skipped on re-run (resume). Duel RNG: seed + kk*7919 + gi*131 +
 *     bo*17 + lv*100003 (gi = elite global idx).
 *   - Saves into scratch/arena_sim/elite_vs_boss/: boss chunks,
 *     boss_summary.json, boss_report.md, boss_report.pdf.
 */

globalThis.runEliteVsBoss = async function (fs, opts) {
  opts = opts || {};
  const SEED = opts.seed != null ? opts.seed : 20261129;
  const N = opts.N != null ? opts.N : 100;
  const NWORKERS = opts.workers != null ? opts.workers : 10;
  const SRC_DIR = 'scratch/arena_sim/results';
  const ELITE_DIR = 'scratch/arena_sim/elite_top10';
  const OUT_DIR = opts.outDir || 'scratch/arena_sim/elite_vs_boss';
  const LEVELS = [
    { lv: 1, band: 'none' },
    { lv: 30, band: 'steel' },
    { lv: 70, band: 'dragon' },
    { lv: 100, band: 'dawn' }
  ];
  const R8 = ['human', 'werewolf', 'grenouille', 'kinnatma', 'quansalbar', 'usaghito', 'shin', 'wose'];
  const SHORT = { human: 'Hum', werewolf: 'Were', grenouille: 'Gren', kinnatma: 'Kin', quansalbar: 'Quan', usaghito: 'Usag', shin: 'Shin', wose: 'Wose' };

  // ---- latest engine ----
  const allFiles = await fs.listFiles();
  const engines = allFiles.map(function (f) { return f.path; }).filter(function (p) {
    return /^src\/tools\/arena_sim\/arena_sim_v\d+\.js$/.test(p);
  });
  if (!engines.length) throw new Error('no arena_sim_v*.js engine found');
  engines.sort(function (a, b) {
    return parseInt(a.match(/v(\d+)\.js$/)[1], 10) - parseInt(b.match(/v(\d+)\.js$/)[1], 10);
  });
  const ENGINE_PATH = opts.engine || engines[engines.length - 1];
  let engineSrc = await fs.readTextFile(ENGINE_PATH);
  function mustReplace(src, from, to) {
    if (src.indexOf(from) < 0) throw new Error('engine patch anchor missing: ' + from.slice(0, 80));
    return src.split(from).join(to);
  }
  engineSrc = mustReplace(engineSrc,
    "mpCost: { fireball: 16, frostbite: 16, heal: 20, lightning: 36, venom: 18, water_jet: 16, tamisra: 40, icicle_line: 28, raging_volcano: 76, meteorfall: 76, blood_hole: 76, crystal_prison: 70, void_hole: 84, holy_sword: 40, cinder_edge: 20, iron_palm: 8, thundering_crack: 22, feint_attack: 25, shadow_disciples: 30, stalwart_reflector: 20, glancing_arc: 4, faux_chop: 2, wrist_snap: 2, brace_bash: 3 }",
    "mpCost: { fireball: 16, frostbite: 16, heal: 20, lightning: 36, venom: 18, water_jet: 16, tamisra: 40, icicle_line: 28, raging_volcano: 76, meteorfall: 76, blood_hole: 76, crystal_prison: 70, void_hole: 84, holy_sword: 40, cinder_edge: 20, iron_palm: 8, thundering_crack: 22, feint_attack: 25, shadow_disciples: 30, stalwart_reflector: 20, glancing_arc: 4, faux_chop: 2, wrist_snap: 2, brace_bash: 3, knockback_tap: 4, splinter_hewn: 2, flowing_strikes: 3, one_armed_guard: 4, wasp_sting: 2 }");
  engineSrc = mustReplace(engineSrc,
    "stCost: { glancing_arc: 4, faux_chop: 6, wrist_snap: 4, brace_bash: 5 }",
    "stCost: { glancing_arc: 4, faux_chop: 6, wrist_snap: 4, brace_bash: 5, knockback_tap: 4, splinter_hewn: 6, flowing_strikes: 6, one_armed_guard: 4, wasp_sting: 4 }");
  engineSrc = mustReplace(engineSrc,
    "shallowRange: { glancing_arc: 2.6, faux_chop: 2.6, wrist_snap: 3.4, brace_bash: 2.2 }",
    "shallowRange: { glancing_arc: 2.6, faux_chop: 2.6, wrist_snap: 3.4, brace_bash: 2.2, knockback_tap: 2.6, splinter_hewn: 2.6, flowing_strikes: 2.6, one_armed_guard: 2.2, wasp_sting: 2.6 }");
  engineSrc = mustReplace(engineSrc,
    "  const SHAL_POOL = {\n    faux_chop: { id: 'faux_chop', mult: 3, cd: 6, bleed: true },\n    glancing_arc: { id: 'glancing_arc', mult: 2.5, cd: 7, stun: 1 },\n    wrist_snap: { id: 'wrist_snap', mult: 2.5, cd: 6, stun: 1 },\n    brace_bash: { id: 'brace_bash', mult: 2.5, cd: 8, sunder: 6, sunderDur: 6 }\n  };",
    "  const SHAL_POOL = {\n    faux_chop: { id: 'faux_chop', mult: 3, cd: 6, bleed: true },\n    glancing_arc: { id: 'glancing_arc', mult: 2.5, cd: 7, stun: 1 },\n    wrist_snap: { id: 'wrist_snap', mult: 2.5, cd: 6, stun: 1 },\n    brace_bash: { id: 'brace_bash', mult: 2.5, cd: 8, sunder: 6, sunderDur: 6 },\n    knockback_tap: { id: 'knockback_tap', mult: 2.5, cd: 6, stun: 1 },\n    splinter_hewn: { id: 'splinter_hewn', mult: 3, cd: 6, sunder: 6, sunderDur: 6 },\n    flowing_strikes: { id: 'flowing_strikes', mult: 3, cd: 6, bleed: true },\n    one_armed_guard: { id: 'one_armed_guard', mult: 2.5, cd: 8, sunder: 6, sunderDur: 6 },\n    wasp_sting: { id: 'wasp_sting', mult: 2.5, cd: 5, bleed: true }\n  };");
  engineSrc = mustReplace(engineSrc,
    "    f.cata = (hiBand && spec.cata && CATA_POOL[spec.cata]) ? Object.assign({}, CATA_POOL[spec.cata]) : null;",
    "    var _cataList = hiBand ? ((spec.catas && spec.catas.length ? spec.catas : (spec.cata ? [spec.cata] : []))) : [];\n    _cataList = _cataList.filter(function(id){ return CATA_POOL[id]; }).map(function(id){ return Object.assign({}, CATA_POOL[id]); });\n    f.catas = _cataList;\n    f.cata = _cataList.length ? _cataList[0] : null;");
  engineSrc = mustReplace(engineSrc, "artCD: {}, cataDone: false, pending: null,", "artCD: {}, cataDone: false, cataIdx: 0, pending: null,");
  engineSrc = mustReplace(engineSrc,
    "        if (F0.cata && !S_.cataDone && t >= 0.5 && S_.hp > 0 && G_.hp > 0 && S_.mp >= (V7.mpCost[F0.cata.id] || 70)) {\n          S_.cataDone = true; S_.mp -= (V7.mpCost[F0.cata.id] || 70); S_.chanUntil = t + F0.cata.ch; S_.pending = { rel: t + F0.cata.ch, kind: 'cata' };",
    "        var _catas = F0.catas && F0.catas.length ? F0.catas : (F0.cata ? [F0.cata] : []);\n        if (_catas.length && (S_.cataIdx|0) < _catas.length && t >= 0.5 && S_.hp > 0 && G_.hp > 0 && S_.mp >= (V7.mpCost[_catas[S_.cataIdx|0].id] || 70)) {\n          var _cc = _catas[S_.cataIdx|0]; S_.cataIdx = (S_.cataIdx|0)+1; S_.cataDone = S_.cataIdx >= _catas.length; S_.mp -= (V7.mpCost[_cc.id] || 70); S_.chanUntil = t + _cc.ch; S_.pending = { rel: t + _cc.ch, kind: 'cata', cata: _cc };");
  engineSrc = mustReplace(engineSrc, "const pk = S_.pending.kind; S_.pending = null;", "const pk = S_.pending.kind; const pkCata = S_.pending.cata; S_.pending = null;");
  engineSrc = mustReplace(engineSrc, "if (pk === 'cata') {\n            const c = F0.cata;", "if (pk === 'cata') {\n            const c = pkCata || F0.cata;");
  engineSrc = mustReplace(engineSrc, "if (Math.hypot(S_.x - G_.x, S_.y - G_.y) > (V7.cataRange[F0.cata.id] || 6) + 1.5) continue;", "if (Math.hypot(S_.x - G_.x, S_.y - G_.y) > (V7.cataRange[c.id] || 6) + 1.5) continue;");
  const engineVersion = (engineSrc.match(/const VERSION = '([^']+)'/) || [0, 'unknown'])[1];

  const baseBuildsRaw = await fs.readTextFile(SRC_DIR + '/base_builds.json');
  const roster = JSON.parse(await fs.readTextFile(ELITE_DIR + '/elite_roster.json')).roster;
  const bossDump = JSON.parse(await fs.readTextFile(OUT_DIR + '/boss_dump.json'));
  const BOSS_KEYS = Object.keys(bossDump.mobs);
  const NB = BOSS_KEYS.length;

  // ---- task list (stride-split for load balance: slow timeouts spread out) ----
  const allTasks = [];
  for (let li = 0; li < LEVELS.length; li++) {
    for (let ei = 0; ei < 80; ei++) {
      for (let bo = 0; bo < NB; bo++) {
        allTasks.push({ lv: LEVELS[li].lv, band: LEVELS[li].band, ei: ei, gi: roster[LEVELS[li].band][ei].gi, bo: bo });
      }
    }
  }
  const chunks = [];
  for (let w = 0; w < NWORKERS; w++) chunks.push([]);
  for (let i = 0; i < allTasks.length; i++) chunks[i % NWORKERS].push(allTasks[i]);

  // ---- worker ----
  function bossWorkerMain() {
    var Sim = null, BB = null, DUMP = null, ROSTER = null;
    var WM = {
      steel: { dagger: 'steel_dagger', sword: 'steel_sword', axe: 'steel_axe', hammer: 'steel_hammer', whip: 'steel_whip', wand: 'wand_sapphire', staff: 'staff_sapphire' },
      dragon: { dagger: 'dragonbone_dagger', sword: 'dragonbone_sword', axe: 'dragonbone_axe', hammer: 'dragonbone_hammer', whip: 'dragonbone_whip', wand: 'wand_dragonhorn', staff: 'staff_dragonhorn' },
      dawn: { dagger: 'dawnstone_dagger', sword: 'dawnstone_sword', axe: 'dawnstone_axe', hammer: 'dawnstone_hammer', whip: 'dawnstone_whip', wand: 'wand_dawnstone', staff: 'staff_dawnstone' }
    };
    var AM = {
      steel: { plate: 'steel_plate', robe: 'archmage_robe', garb: 'ranger_garb', kasaya: 'ironthread_kasaya', habitus: 'canon_habit' },
      dragon: { plate: 'dragonbone_plate', robe: 'wyrmshroud_robe', garb: 'eclipse_garb', kasaya: 'dragonhide_kasaya', habitus: 'seraph_habit' },
      dawn: { plate: 'dawnstone_plate', robe: 'dawnshroud_robe', garb: 'dawnweave_garb', kasaya: 'dawnsilk_kasaya', habitus: 'dawnchoir_habit' }
    };
    var SM = { steel: 'steel_shield', dragon: 'dragonbone_shield', dawn: 'dawnstone_aegis' };
    var R8 = ['human', 'werewolf', 'grenouille', 'kinnatma', 'quansalbar', 'usaghito', 'shin', 'wose'];
    function levelFactor(lv) { var n = Math.max(0, (lv | 0) - 1); return n * (1 + n / 30); }
    function growStat(base, rate, cap, lf) { base = base | 0; if (!(base > 0)) return 0; return Math.max(1, Math.round(base * Math.min(cap, 1 + rate * lf))); }
    function buildElite(band, lv, ei) {
      var r = ROSTER[band][ei];
      var race = r.race, b = BB[race][r.bi];
      var spec;
      if (band === 'none') {
        spec = { fb: 1, fr: 0, he: 0, mids: [], catas: [], arts: [], shal: [], ic: 0, ai: 'mid', ench: null, split: r.split };
      } else {
        spec = { w: b.weaponKind === 'unarmed' ? null : WM[band][b.weaponFam], a: AM[band][b.armorCls], s: SM[band], t: b.ring, fb: b.fb ? 1 : 0, fr: b.fr ? 1 : 0, he: b.he ? 1 : 0, mids: b.mids, catas: b.catas, arts: b.arts, shal: b.shal, ic: b.ic ? 1 : 0, ai: b.ai, ench: b.ench, split: r.split };
      }
      return Sim.buildFree(race, lv, band, spec);
    }
    function buildBoss(kind, lv) {
      var entry = DUMP.mobs[kind], t = entry.template, g = entry.growth, L = levelFactor(lv), bulk = DUMP.bulk || {};
      var maxHp = growStat(t.hp, g.hp, g.hpCap, L), atk = growStat(t.atk, g.atk, g.atkCap, L);
      var matk = growStat(t.matk, g.matk, g.matkCap != null ? g.matkCap : g.atkCap, L);
      var def = growStat(t.def, g.def, g.defCap != null ? g.defCap : g.atkCap, L);
      var sdef = growStat(t.sdef, g.sdef, g.sdefCap != null ? g.sdefCap : g.atkCap, L);
      if (bulk.HP) maxHp = Math.max(1, Math.round(maxHp * (bulk.HP[entry.tier] || 1)));
      if (bulk.ATK) atk = Math.max(1, Math.round(atk * (bulk.ATK[entry.tier] || 1)));
      if (bulk.MATK) matk = Math.max(1, Math.round(matk * (bulk.MATK[entry.tier] || 1)));
      if (bulk.DEF) def = Math.max(0, Math.round(def * (bulk.DEF[entry.tier] || 1)));
      if (entry.trim && entry.trim !== 1) maxHp = Math.max(1, Math.round(maxHp * entry.trim));
      var n = Math.max(0, (lv | 0) - 1);
      var spd = Math.round(((t.spd || 3) + Math.min(g.spdCap, g.spdRate * n * (1 + n / 60))) * 10) / 10;
      var wcd = Math.max(0.25, Math.min(1.0, 0.38 * (3.2 / Math.max(0.5, spd))));
      var abs = t.abilities || [];
      var hasFireball = abs.indexOf('fireball') >= 0;
      var hasFrost = abs.indexOf('frostbite') >= 0 || abs.indexOf('glacier') >= 0;
      var hasHeal = abs.indexOf('heal') >= 0;
      var mids = abs.filter(function (a) { return Sim.MID_POOL[a]; }).map(function (a) { return Object.assign({ id: a, cd: Sim.MID_POOL[a].cdm }, Sim.MID_POOL[a]); });
      var catas = abs.filter(function (a) { return Sim.CATA_POOL[a]; }).map(function (a) { return Object.assign({}, Sim.CATA_POOL[a]); });
      var arts = abs.filter(function (a) { return Sim.ART_POOL[a]; }).map(function (a) { return Object.assign({}, Sim.ART_POOL[a]); });
      var shals = abs.filter(function (a) { return (Sim.SHAL_POOL || {})[a]; }).map(function (a) { return Object.assign({}, Sim.SHAL_POOL[a]); });
      var icicle = abs.indexOf('icicle_line') >= 0 ? { ch: 0.825, cd: 3.2 } : null;
      var shadowstep = abs.indexOf('shadowstep') >= 0;
      var maxMp = Math.max(0, growStat(t.mp, g.mp, g.mpCap, L));
      var spellReach = hasFireball ? 8 : 0;
      for (var mi = 0; mi < mids.length; mi++) spellReach = Math.max(spellReach, 8);
      return {
        key: kind, label: t.name || kind, kind: 'boss', race: null, lv: lv, band: null, stats: null, kit: null, fam: 'boss',
        maxHp: maxHp, atk: atk, matk: matk, def: def, sdef: sdef, hpRegen: 0,
        critCh: 0, critMult: 1.8, dodge: 0, strM: 1, wBase: 1, tierMult: 1, famDmg: 1, ringPhys: 1, ringElM: 1,
        resP: 0, resM: 0, parryCh: 0, parryKind: 'fists', parryFrac: 0.2, reboundCh: 0, reboundPow: 0,
        execR: 0, twinCh: 0, twinMult: 0.6, crescent: null, snap: null, palm: null, whipTree: null, whipTier: null, driveFrac: 0,
        hamSunder: null, hamShatterR: 0, hamConcuss: null, venomR: 0, hasAssassin: false, quanDmg: 1, enchProc: null, ench: null, spec: null,
        artRefire: null, feintReach: 0, lukOver: 0, strOver: 0, lukM: 1, weapEl: null,
        spellPow: 1, spellCD: 2.0, hasFrost: hasFrost, frostPow: 1, frostCD: 2.2, frostRange: 6,
        hasHeal: hasHeal, healMult: 1, healCD: 5.0,
        hasFireball: hasFireball, fireRange: 8, mids: mids, cata: catas[0] || null, catas: catas,
        arts: arts, art: arts[0] || null, shallows: shals, shallow: shals[0] || null, icicle: icicle,
        reflector: false, clones: null, feint: null, shadowstep: shadowstep, ambush: 0, mirror: 0,
        burnDps: 4, burnDefDown: 2, burnMs: 4000, meleeInt: wcd, spd: spd,
        maxMp: maxMp, mpRegen: 5, maxStam: 100, stamRegen: 5,
        wRange: 1.8, artRange: arts.length ? 3 : 1.8, shallowRange: 1.8,
        role: 'chase', wantRange: 1.44, spellReach: spellReach, roleKey: 'boss', hasSpells: true
      };
    }
    onmessage = function (e) {
      var d = e.data;
      if (d.type === 'init') {
        eval(d.engineSrc);
        Sim = globalThis.ArenaSim13;
        var axe = {
          rusted_axe: { atk: 15, tier: 1, fam: 'axe', dmgType: 'pierce', wcd: 0.45 },
          iron_axe: { atk: 29, tier: 1.2, fam: 'axe', dmgType: 'pierce', wcd: 0.45 },
          steel_axe: { atk: 60, tier: 1.5, fam: 'axe', dmgType: 'pierce', wcd: 0.45 },
          silver_axe: { atk: 80, tier: 1.5, fam: 'axe', dmgType: 'pierce', wcd: 0.45 },
          mythril_axe: { atk: 136, tier: 2, fam: 'axe', dmgType: 'pierce', wcd: 0.45 },
          dragonbone_axe: { atk: 285, tier: 3, fam: 'axe', dmgType: 'pierce', wcd: 0.45 },
          oblivion_axe: { atk: 543, tier: 4, fam: 'axe', dmgType: 'pierce', wcd: 0.45 },
          dawnstone_axe: { atk: 674, tier: 4.5, fam: 'axe', dmgType: 'pierce', wcd: 0.45 }
        };
        for (var k in axe) Sim.GEAR[k] = axe[k];
        BB = JSON.parse(d.baseBuildsRaw).builds;
        DUMP = JSON.parse(d.bossDumpRaw);
        ROSTER = JSON.parse(d.rosterRaw).roster;
        postMessage({ type: 'ready' });
        return;
      }
      if (d.type === 'run') {
        var eliteCache = {}, bossCache = {};
        var out = [], t0 = Date.now();
        for (var ti = 0; ti < d.tasks.length; ti++) {
          var t = d.tasks[ti];
          var ek = t.band + t.lv + ':' + t.ei, bk = t.band + t.lv + ':' + d.bossKeys[t.bo];
          if (!eliteCache[ek]) eliteCache[ek] = buildElite(t.band, t.lv, t.ei);
          if (!bossCache[bk]) bossCache[bk] = buildBoss(d.bossKeys[t.bo], t.lv);
          var E = eliteCache[ek], Bf = bossCache[bk];
          var wA = 0, dr = 0, wB = 0, kills = 0, durSum = 0;
          for (var kk = 0; kk < d.N; kk++) {
            var rng = Sim.mulberry32(d.seed + kk * 7919 + t.gi * 131 + t.bo * 17 + t.lv * 100003);
            var r = Sim.duel(E, Bf, kk % 2, { rng: rng });
            if (!isFinite(r.dur)) { postMessage({ type: 'nanAlert', band: t.band, ei: t.ei, bo: t.bo, kk: kk }); }
            if (r.w === 'A') wA++; else if (r.w === 'B') wB++; else dr++;
            if (r.w === 'A' && r.dur < 119.9) kills++;
            durSum += r.dur;
          }
          out.push([t.band, t.ei, t.bo, wA, dr, wB, kills, Math.round(durSum * 10) / 10]);
        }
        postMessage({ type: 'chunkDone', chunk: d.chunk, pairs: out, ms: Date.now() - t0 });
        postMessage({ type: 'workerDone' });
      }
    };
  };

  // ---- resume: skip finished chunks ----
  const existing = await fs.listFiles();
  const doneChunks = {};
  for (const f of existing) {
    if (f.path.indexOf(OUT_DIR + '/') !== 0) continue;
    const m = f.path.match(/elite_vs_boss_chunk_(\d+)_of_\d+\.json$/);
    if (m) {
      try {
        const c = JSON.parse(await fs.readTextFile(f.path));
        if (c && c.N === N && c.pairs && c.pairs.length === chunks[+m[1]].length && c.pairs[0] && c.pairs[0].length === 8) doneChunks[+m[1]] = true;
      } catch (e) { /* corrupt/old format -> redo */ }
    }
  }

  const summaryOnly = !!opts.summaryOnly;
  const workerSrc = '(' + bossWorkerMain.toString() + ')()';
  const blobUrl = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' }));
  const rosterRaw = await fs.readTextFile(ELITE_DIR + '/elite_roster.json');
  const bossDumpRaw = await fs.readTextFile(OUT_DIR + '/boss_dump.json');
  const workers = [];
  if (!summaryOnly) {
  for (let i = 0; i < NWORKERS; i++) workers.push(new Worker(blobUrl));
  await Promise.all(workers.map(function (w, i) {
    return new Promise(function (res, rej) {
      const to = setTimeout(function () { rej(new Error('worker init timeout ' + i)); }, 60000);
      w.onmessage = function (e) { if (e.data && e.data.type === 'ready') { clearTimeout(to); res(); } };
      w.onerror = function (e) { clearTimeout(to); rej(new Error('worker init ' + i + ': ' + (e.message || e.type))); };
      w.postMessage({ type: 'init', engineSrc: engineSrc, baseBuildsRaw: baseBuildsRaw, bossDumpRaw: bossDumpRaw, rosterRaw: rosterRaw });
    });
  }));
  }

  const tStart = Date.now();
  const agg = {};
  for (let li = 0; li < LEVELS.length; li++) {
    agg[LEVELS[li].band] = {
      lv: LEVELS[li].lv,
      eliteW: new Array(80).fill(0), eliteD: new Array(80).fill(0), eliteL: new Array(80).fill(0),
      bossW: new Array(NB).fill(0), bossD: new Array(NB).fill(0), bossL: new Array(NB).fill(0),
      eliteKills: new Array(80).fill(0), bossKilledBy: new Array(NB).fill(0)
    };
  }
  function tally(A, pr) {
    A.eliteW[pr[1]] += pr[3]; A.eliteD[pr[1]] += pr[4]; A.eliteL[pr[1]] += pr[5];
    A.bossW[pr[2]] += pr[5]; A.bossD[pr[2]] += pr[4]; A.bossL[pr[2]] += pr[3];
    A.eliteKills[pr[1]] += pr[6]; A.bossKilledBy[pr[2]] += pr[6];
  }
  const allPairs = [];
  let nanAlerts = 0;
  let summaryOnlyWallMs = 0;
  if (summaryOnly) {
    for (let _ci = 0; _ci < NWORKERS; _ci++) {
      const _c = JSON.parse(await fs.readTextFile(OUT_DIR + '/elite_vs_boss_chunk_' + _ci + '_of_' + NWORKERS + '.json'));
      if (_c.ms > summaryOnlyWallMs) summaryOnlyWallMs = _c.ms;
      for (const pr of _c.pairs) { allPairs.push(pr); tally(agg[pr[0]], pr); }
    }
  } else {
  await Promise.all(workers.map(function (w, wi) {
    return new Promise(function (res, rej) {
      if (doneChunks[wi]) {
        // reload prior results into agg
        fs.readTextFile(OUT_DIR + '/elite_vs_boss_chunk_' + wi + '_of_' + NWORKERS + '.json').then(function (txt) {
          const c = JSON.parse(txt);
          for (const pr of c.pairs) { allPairs.push(pr); tally(agg[pr[0]], pr); }
          res();
        }).catch(rej);
        w.terminate();
        return;
      }
      w.onmessage = function (e) {
        const m = e.data;
        if (!m) return;
        if (m.type === 'nanAlert') { nanAlerts++; return; }
        if (m.type === 'chunkDone') {
          const p = OUT_DIR + '/elite_vs_boss_chunk_' + m.chunk + '_of_' + NWORKERS + '.json';
          const payload = JSON.stringify({ seed: SEED, N: N, chunk: m.chunk, ms: m.ms, pairs: m.pairs });
          fs.writeTextFile(p, payload).then(function () {
            for (const pr of m.pairs) { allPairs.push(pr); tally(agg[pr[0]], pr); }
          }).catch(rej);
        } else if (m.type === 'workerDone') res();
      };
      w.onerror = function (e) { rej(new Error('worker run ' + wi + ': ' + (e.message || e.type))); };
      w.postMessage({ type: 'run', tasks: chunks[wi], seed: SEED, N: N, chunk: wi, bossKeys: BOSS_KEYS });
    });
  }));
  }
  for (let wq = 0; wq < workers.length; wq++) try { workers[wq].terminate(); } catch (e2) {}
  const wallMs = summaryOnly ? summaryOnlyWallMs : (Date.now() - tStart);
  if (nanAlerts > 0) throw new Error('NaN duels detected: ' + nanAlerts);

  // ---- summary ----
  const ros = JSON.parse(rosterRaw).roster;
  function wr(o) { return (o.w + o.d * 0.5) / Math.max(1, o.w + o.d + o.l); }
  const summary = { engine: ENGINE_PATH, version: engineVersion, seed: SEED, N: N, workers: NWORKERS, wallMs: wallMs, bosses: BOSS_KEYS, tiers: {} };
  // boss meta
  summary.bossMeta = {};
  for (const k of BOSS_KEYS) {
    const e = bossDump.mobs[k];
    summary.bossMeta[k] = { name: (e.template.name || k), tier: e.tier || 0, trim: e.trim || 1, abilities: e.template.abilities || [] };
  }
  for (let li = 0; li < LEVELS.length; li++) {
    const band = LEVELS[li].band, lv = LEVELS[li].lv, A = agg[band];
    const perElite = [], perBoss = [], perRace = {}, raceVsTier = {};
    for (let ri = 0; ri < 8; ri++) { perRace[R8[ri]] = { w: 0, d: 0, l: 0, k: 0, soloKills: 0, murders: 0 }; raceVsTier[R8[ri]] = {}; }
    for (let ei = 0; ei < 80; ei++) {
      const r = ros[band][ei];
      const o = { w: A.eliteW[ei], d: A.eliteD[ei], l: A.eliteL[ei] };
      // bosses this elite beats head-to-head (>=50 of 100 incl draws as half)
      // and bosses it outright KILLS (>=50 kill duels of 100)
      let kills = 0, murdered = 0;
      for (const pr of allPairs) {
        if (pr[0] !== band || pr[1] !== ei) continue;
        if (pr[3] + pr[4] * 0.5 >= N * 0.5) kills++;
        if (pr[6] >= N * 0.5) murdered++;
      }
      perElite.push({ ei: ei, race: r.race, bi: r.bi, si: r.si, w: o.w, d: o.d, l: o.l, winRate: wr(o), bossKills: kills, bossesMurdered: murdered, killDuels: A.eliteKills[ei] });
      perRace[r.race].w += o.w; perRace[r.race].d += o.d; perRace[r.race].l += o.l; perRace[r.race].k += A.eliteKills[ei];
    }
    for (let bo = 0; bo < NB; bo++) {
      const o = { w: A.bossW[bo], d: A.bossD[bo], l: A.bossL[bo] };
      // best elite win% vs this boss + best elite KILL% vs this boss
      let best = 0, bestEi = -1, favored = 0, bestK = 0, bestKEi = -1, killedBy = 0;
      for (const pr of allPairs) {
        if (pr[0] !== band || pr[2] !== bo) continue;
        const ewr = (pr[3] + pr[4] * 0.5) / N;
        if (ewr > best) { best = ewr; bestEi = pr[1]; }
        if (ewr >= 0.5) favored++;
        const ekr = pr[6] / N;
        if (ekr > bestK) { bestK = ekr; bestKEi = pr[1]; }
        if (ekr >= 0.5) killedBy++;
      }
      const be = bestEi >= 0 ? ros[band][bestEi] : null;
      const bk = bestKEi >= 0 ? ros[band][bestKEi] : null;
      perBoss.push({ bo: bo, key: BOSS_KEYS[bo], w: o.w, d: o.d, l: o.l, bossWinRate: wr(o), bestEliteWinRate: best, bestElite: be ? (be.race + '/b' + be.bi + 's' + be.si) : null, elitesFavored: favored, bestEliteKillRate: bestK, bestKiller: bk ? (bk.race + '/b' + bk.bi + 's' + bk.si) : null, killers: killedBy });
      if (best >= 0.5 && be) perRace[be.race].soloKills++;
      if (bestK >= 0.5 && bk) perRace[bk.race].murders++;
    }
    // race vs boss-tier matrix
    const tiers = {};
    for (const pr of allPairs) {
      if (pr[0] !== band) continue;
      const race = ros[band][pr[1]].race;
      const tier = 't' + (bossDump.mobs[BOSS_KEYS[pr[2]]].tier || 0);
      tiers[tier] = tiers[tier] || {};
      tiers[tier][race] = tiers[tier][race] || { w: 0, d: 0, l: 0 };
      tiers[tier][race].w += pr[3]; tiers[tier][race].d += pr[4]; tiers[tier][race].l += pr[5];
    }
    const raceRank = Object.keys(perRace).sort(function (a, c) { return wr(perRace[c]) - wr(perRace[a]); });
    const bossByVuln = perBoss.slice().sort(function (a, b) { return (b.killers - a.killers) || (b.bestEliteKillRate - a.bestEliteKillRate) || (b.bestEliteWinRate - a.bestEliteWinRate) || (b.elitesFavored - a.elitesFavored); });
    summary.tiers[band] = { lv: lv, perRace: perRace, raceRank: raceRank, perBoss: perBoss, perElite: perElite, raceVsTier: tiers, easiestBosses: bossByVuln.slice(0, 8), hardestBosses: bossByVuln.slice(-8).reverse() };
  }
  await fs.writeTextFile(OUT_DIR + '/boss_summary.json', JSON.stringify(summary));

  // ---- markdown ----
  const BBall = JSON.parse(baseBuildsRaw).builds;
  function specLine(race, bi) {
    const s = BBall[race][bi];
    if (!s) return '';
    return (s.weaponKind === 'unarmed' ? 'fists' : s.weaponFam) + '/' + s.armorCls + '/mids[' + (s.mids || []).join('+') + ']/cata[' + (s.catas || []).join('+') + ']/art[' + (s.arts || []).join('+') + ']/ai:' + s.ai;
  }
  function killerSpec(ks) {
    if (!ks) return 'n/a';
    const m = ks.match(/^([a-z_]+)\/b(\d+)s(\d+)$/);
    if (!m) return ks;
    return ks + ' (' + specLine(m[1], +m[2]) + ')';
  }
  let md = '# Elites vs Bosses — 80 elites/tier 1v1 all ' + NB + ' bosses, N=' + N + '\n';
  md += '\nEngine: ' + ENGINE_PATH + ' (' + engineVersion + '), STRICTLY 1v1, both orders alternating. ';
  md += 'Elites = top-10 fighters/race/tier from the 800-field. Bosses = live templates at the same level (verbatim growth + tier bulk + trim). ';
  md += ' mapped boss abilities: fireball/frostbite+glacier/heal/icicle_line/lightning/venom/water_jet/tamisra/5 cataclysms/holy_sword/shadowstep; everything else (whirlwind, smite, tideburst, ...) fights as melee. Bosses chase (close + cast). ';
  md += 'Seed ' + SEED + '. Workers: ' + NWORKERS + '. Wall ' + Math.round(wallMs / 1000) + 's. ' + allPairs.length + ' pairings x ' + N + ' duels.\n';
  md += '\nBosses whose best-elite winRate >= 50% count as SOLOABLE at that tier (an elite build exists that beats it heads-up); bosses whose best-elite KILL rate >= 50% count as MURDERED (an elite actually kills it, not just a 120s HP-fraction timeout).\n';
  for (let li2 = 0; li2 < LEVELS.length; li2++) {
    const bd = LEVELS[li2].band, t = summary.tiers[bd];
    const soloable = t.perBoss.filter(function (x) { return x.bestEliteWinRate >= 0.5; }).length;
    const murdered = t.perBoss.filter(function (x) { return x.bestEliteKillRate >= 0.5; }).length;
    md += '\n## LV' + t.lv + ' band=' + bd + ' — soloable: ' + soloable + '/' + NB + ', murdered: ' + murdered + '/' + NB + '\n';
    md += 'Race solo power (elite win% vs all bosses, kill% in brackets): ' + t.raceRank.map(function (r) { const tot = t.perRace[r].w + t.perRace[r].d + t.perRace[r].l; return SHORT[r] + '(' + (wr(t.perRace[r]) * 100).toFixed(1) + '%,k' + (t.perRace[r].k / Math.max(1, tot) * 100).toFixed(1) + '%)'; }).join(' ') + '\n';
    const topElites = t.perElite.slice().sort(function (a, b) { return (b.bossesMurdered - a.bossesMurdered) || (b.bossKills - a.bossKills); }).slice(0, 10);
    md += 'Top solo killers (bosses murdered >=50% kills): ' + topElites.map(function (f) { return f.race + '/b' + f.bi + 's' + f.si + '(' + f.bossesMurdered + 'k/' + f.bossKills + 'w)'; }).join(' ') + '\n';
    md += 'Easiest bosses: ' + t.easiestBosses.map(function (x) { return x.key + '(' + x.killers + ' killers, ' + (x.bestEliteWinRate * 100).toFixed(0) + '% by ' + x.bestElite + ')'; }).join(' ') + '\n';
    md += 'Hardest bosses (fewest killers): ' + t.hardestBosses.map(function (x) { return x.key + '(t' + summary.bossMeta[x.key].tier + ',' + x.killers + ' killers, bestK ' + (x.bestEliteKillRate * 100).toFixed(0) + '% by ' + x.bestKiller + ')'; }).join(' ') + '\n';
    const wb = t.hardestBosses[0];
    if (wb && wb.bestKiller) md += 'Wall-breaker kit vs ' + wb.key + ': ' + killerSpec(wb.bestKiller) + '\n';
  }
  await fs.writeTextFile(OUT_DIR + '/boss_report.md', md);

  // ---- PDF ----
  const pdfLib = await import('https://esm.sh/pdf-lib@1.17.1');
  const doc = await pdfLib.PDFDocument.create();
  const Helvetica = pdfLib.StandardFonts.Helvetica, HelveticaBold = pdfLib.StandardFonts.HelveticaBold;
  const font = await doc.embedFont(Helvetica), bold = await doc.embedFont(HelveticaBold);
  function page() { return doc.addPage([595, 842]); }
  function text(pg, s, x, y, size, b) { pg.drawText(String(s), { x: x, y: y, size: size || 9, font: b ? bold : font, color: pdfLib.rgb(0, 0, 0) }); }
  let pg = page(), y = 800;
  text(pg, 'Elites vs Bosses — 80 elites/tier vs ' + NB + ' bosses, N=' + N, 40, y, 13, true); y -= 17;
  text(pg, 'Engine ' + ENGINE_PATH + ' (' + engineVersion + ') — strictly 1v1, both orders', 40, y, 9); y -= 13;
  text(pg, 'LV1 none / LV30 steel / LV70 dragon / LV100 dawn, same-level pits. Seed ' + SEED + '. Workers: ' + NWORKERS + '. Wall ' + Math.round(wallMs / 1000) + 's.', 40, y, 9); y -= 13;
  text(pg, allPairs.length + ' pairings x ' + N + ' = ' + (allPairs.length * N / 1e6).toFixed(2) + 'M duels.', 40, y, 9); y -= 18;
  text(pg, 'Boss model: live growth + tier bulk + trim (verbatim); melee wcd from live', 40, y, 8); y -= 12;
  text(pg, 'spd. Mapped abilities: fireball, frostbite/glacier, heal, icicle_line, lightning,', 40, y, 8); y -= 12;
  text(pg, 'venom, water_jet, tamisra, 5 cataclysms, holy_sword, shadowstep. 28 others', 40, y, 8); y -= 12;
  text(pg, '(whirlwind, panacea, smite, tideburst, ...) fight as melee — so solo rates are', 40, y, 8); y -= 12;
  text(pg, 'OPTIMISTIC vs live bosses. Bosses chase (close + cast). Soloable = an elite', 40, y, 8); y -= 12;
  text(pg, 'build exists with >=50% head-to-head vs that boss at that tier; MURDERED =', 40, y, 8); y -= 12;
  text(pg, '>=50% of those duels end in an actual kill (not a 120s HP-fraction timeout).', 40, y, 8); y -= 20;
  for (let li3 = 0; li3 < LEVELS.length; li3++) {
    const bd = LEVELS[li3].band, tt = summary.tiers[bd];
    pg = page(); y = 800;
    const soloable = tt.perBoss.filter(function (x) { return x.bestEliteWinRate >= 0.5; }).length;
    const murdered = tt.perBoss.filter(function (x) { return x.bestEliteKillRate >= 0.5; }).length;
    text(pg, 'LV' + tt.lv + ' band=' + bd + ' — soloable ' + soloable + '/' + NB + ', murdered ' + murdered + '/' + NB, 40, y, 11, true); y -= 18;
    let maxS = 0;
    const scores = {};
    for (let ri = 0; ri < 8; ri++) { scores[R8[ri]] = wr(tt.perRace[R8[ri]]); maxS = Math.max(maxS, scores[R8[ri]]); }
    for (let ri2 = 0; ri2 < 8; ri2++) {
      const r = tt.raceRank[ri2], v = tt.perRace[r];
      const bw = 260 * scores[r] / Math.max(0.01, maxS);
      text(pg, (ri2 + 1) + '. ' + SHORT[r], 40, y, 9, true);
      pg.drawRectangle({ x: 110, y: y - 3, width: bw, height: 10, color: pdfLib.rgb(0.2, 0.45, 0.75) });
      text(pg, (scores[r] * 100).toFixed(1) + '%  ' + v.w + '-' + v.d + '-' + v.l, 385, y, 8);
      y -= 15;
    }
    y -= 6;
    text(pg, 'Top solo killers (bosses murdered / beaten >=50%):', 40, y, 10, true); y -= 13;
    const topEl = tt.perElite.slice().sort(function (a, b) { return (b.bossesMurdered - a.bossesMurdered) || (b.bossKills - a.bossKills); }).slice(0, 8);
    for (let fi = 0; fi < topEl.length; fi++) {
      const f = topEl[fi];
      text(pg, (fi + 1) + '. ' + f.race + ' b' + f.bi + ' s' + f.si + ' — ' + f.bossesMurdered + ' murdered, ' + f.bossKills + ' beaten, ' + (f.winRate * 100).toFixed(1) + '% overall', 40, y, 8);
      y -= 12;
    }
    y -= 6;
    text(pg, 'Easiest 5 bosses (best elite win%):', 40, y, 10, true); y -= 13;
    for (let ei2 = 0; ei2 < 5; ei2++) {
      const x = tt.easiestBosses[ei2];
      text(pg, x.key + ' (t' + summary.bossMeta[x.key].tier + ') — ' + (x.bestEliteWinRate * 100).toFixed(0) + '% by ' + x.bestElite, 40, y, 8);
      y -= 12;
    }
    y -= 6;
    text(pg, 'Hardest 5 bosses (fewest killers):', 40, y, 10, true); y -= 13;
    const hardK = tt.hardestBosses.slice(0, 5);
    for (let hi = 0; hi < hardK.length; hi++) {
      const x = hardK[hi];
      text(pg, x.key + ' (t' + summary.bossMeta[x.key].tier + ') — ' + x.killers + ' killers, best ' + (x.bestEliteKillRate * 100).toFixed(0) + '% (' + (x.bestKiller || 'no kills') + ')', 40, y, 8);
      y -= 12;
    }
    const wb0 = tt.hardestBosses[0];
    if (wb0 && wb0.bestKiller && y > 60) { const ksp = killerSpec(wb0.bestKiller); text(pg, 'Wall-breaker vs ' + wb0.key + ': ' + ksp.slice(0, 110), 40, y, 7); y -= 11; }
  }
  // progression wall: elite win% vs boss tier
  pg = page(); y = 800;
  text(pg, 'The progression wall: elite win% vs boss tier', 40, y, 11, true); y -= 20;
  const bands = ['none', 'steel', 'dragon', 'dawn'];
  const lvls = [1, 30, 70, 100];
  const X0 = 70, X1 = 540, Y0 = 540, Y1 = 740;
  pg.drawRectangle({ x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, borderColor: pdfLib.rgb(0, 0, 0), borderWidth: 1 });
  const cols = [pdfLib.rgb(0.2, 0.45, 0.75), pdfLib.rgb(0.8, 0.25, 0.25), pdfLib.rgb(0.25, 0.65, 0.3), pdfLib.rgb(0.55, 0.35, 0.65)];
  const allTiers = [];
  for (const k of BOSS_KEYS) {
    const tr = summary.bossMeta[k].tier || 0;
    if (allTiers.indexOf(tr) < 0) allTiers.push(tr);
  }
  allTiers.sort(function (a, b) { return a - b; });
  for (let bi2 = 0; bi2 < 4; bi2++) {
    let prev = null;
    for (let qi = 0; qi < allTiers.length; qi++) {
      const tr = allTiers[qi];
      let w = 0, d = 0, l = 0;
      for (const pr of allPairs) {
        if (pr[0] !== bands[bi2]) continue;
        if ((summary.bossMeta[BOSS_KEYS[pr[2]]].tier || 0) !== tr) continue;
        w += pr[3]; d += pr[4]; l += pr[5];
      }
      const s2 = (w + d * 0.5) / Math.max(1, w + d + l);
      const x = X0 + (X1 - X0) * qi / Math.max(1, allTiers.length - 1), yy = Y0 + (Y1 - Y0) * s2;
      pg.drawCircle({ x: x, y: yy, size: 4, color: cols[bi2] });
      if (prev) pg.drawLine({ start: prev, end: { x: x, y: yy }, thickness: 2, color: cols[bi2] });
      prev = { x: x, y: yy };
    }
  }
  for (let qi2 = 0; qi2 < allTiers.length; qi2++) {
    const x = X0 + (X1 - X0) * qi2 / Math.max(1, allTiers.length - 1);
    text(pg, 't' + allTiers[qi2], x - 6, Y0 - 16, 7);
  }
  text(pg, '0%', X0 - 28, Y0 - 4, 8); text(pg, '100%', X0 - 34, Y1 - 4, 8);
  for (let bi3 = 0; bi3 < 4; bi3++) {
    const lx = X0 + (bi3 % 2) * 120, ly = Y0 - 34 - Math.floor(bi3 / 2) * 14;
    pg.drawCircle({ x: lx, y: ly + 3, size: 4, color: cols[bi3] });
    text(pg, 'LV' + lvls[bi3], lx + 8, ly, 8);
  }
  y = Y0 - 70;
  text(pg, 'Soloable / murdered bosses per tier:', 40, y, 10, true); y -= 14;
  // murdered-by-boss-tier table: rows = boss tiers, cols = elite LV bands.
  // (At LV30/70/100 every boss is murdered, so name lists would fill pages.)
  text(pg, 'bossTier (n) : LV1 LV30 LV70 LV100 murdered/total', 40, y, 8, true); y -= 12;
  for (let qi3 = 0; qi3 < allTiers.length; qi3++) {
    const tr = allTiers[qi3];
    const inTier = BOSS_KEYS.filter(function (k) { return (summary.bossMeta[k].tier || 0) === tr; });
    let row = 't' + tr + ' (n=' + inTier.length + '):';
    for (let li5 = 0; li5 < 4; li5++) {
      const te2 = summary.tiers[bands[li5]];
      let m = 0;
      for (const k of inTier) {
        const pb = te2.perBoss.filter(function (x) { return x.key === k; })[0];
        if (pb && pb.bestEliteKillRate >= 0.5) m++;
      }
      row += '  ' + m + '/' + inTier.length;
    }
    text(pg, row, 60, y, 8); y -= 11;
    if (y < 80 && qi3 < allTiers.length - 1) { pg = page(); y = 800; }
  }
  y -= 4;
  for (let li4b = 0; li4b < 4; li4b++) {
    const te = summary.tiers[bands[li4b]];
    const sol = te.perBoss.filter(function (x) { return x.bestEliteWinRate >= 0.5; });
    const mur = te.perBoss.filter(function (x) { return x.bestEliteKillRate >= 0.5; });
    text(pg, 'LV' + te.lv + ': ' + sol.length + '/' + NB + ' beaten, ' + mur.length + '/' + NB + ' murdered', 40, y, 8, true);
    y -= 12;
  }
  // per-race graph: grouped bars of elite win% (top) and kill% (bottom) vs all bosses, by LV band
  pg = page(); y = 800;
  text(pg, 'Per-race winrate vs bosses (80 elites/race-tier vs 74 bosses)', 40, y, 11, true); y -= 14;
  text(pg, 'win% = (w + 0.5d)/duels; kill% = duels ending in a real kill (not 120s timeout)', 40, y, 8); y -= 18;
  function raceChart(top, title, getV) {
    text(pg, title, 40, top + 8, 10, true);
    const cx0 = 70, cx1 = 540, cy0 = top - 150, cy1 = top - 10;
    pg.drawRectangle({ x: cx0, y: cy0, width: cx1 - cx0, height: cy1 - cy0, borderColor: pdfLib.rgb(0, 0, 0), borderWidth: 1 });
    text(pg, '0%', cx0 - 26, cy0 - 4, 8); text(pg, '50%', cx0 - 30, (cy0 + cy1) / 2 - 4, 8); text(pg, '100%', cx0 - 34, cy1 - 4, 8);
    pg.drawLine({ start: { x: cx0, y: (cy0 + cy1) / 2 }, end: { x: cx1, y: (cy0 + cy1) / 2 }, thickness: 0.5, color: pdfLib.rgb(0.7, 0.7, 0.7) });
    const gw = (cx1 - cx0) / 8, bw = 11;
    for (let ri3 = 0; ri3 < 8; ri3++) {
      const r = R8[ri3];
      for (let bi4 = 0; bi4 < 4; bi4++) {
        const vv = summary.tiers[bands[bi4]].perRace[r];
        const tot = vv.w + vv.d + vv.l;
        const val = getV(vv, tot);
        const bh = Math.max(1, (cy1 - cy0) * val);
        pg.drawRectangle({ x: cx0 + ri3 * gw + 6 + bi4 * (bw + 1), y: cy0, width: bw, height: bh, color: cols[bi4] });
      }
      const lbl = SHORT[r];
      text(pg, lbl, cx0 + ri3 * gw + 6, cy0 - 13, 7, true);
    }
    return cy0 - 44;
  }
  y = raceChart(y, 'Elite win% vs bosses by race', function (vv, tot) { return (vv.w + 0.5 * vv.d) / Math.max(1, tot); });
  y = raceChart(y, 'Elite kill% vs bosses by race', function (vv, tot) { return vv.k / Math.max(1, tot); });
  y -= 4;
  for (let bi5 = 0; bi5 < 4; bi5++) {
    const lx = 70 + (bi5 % 2) * 120, ly = y - Math.floor(bi5 / 2) * 14;
    pg.drawCircle({ x: lx, y: ly + 3, size: 4, color: cols[bi5] });
    text(pg, 'LV' + lvls[bi5] + ' ' + bands[bi5], lx + 8, ly, 8);
  }
  const pdfBytes = await doc.save();
  await fs.writeFile(OUT_DIR + '/boss_report.pdf', pdfBytes);
  return { ok: true, engine: ENGINE_PATH, version: engineVersion, pairings: allPairs.length, nanAlerts: nanAlerts, wallMs: wallMs, out: [OUT_DIR + '/boss_summary.json', OUT_DIR + '/boss_report.md', OUT_DIR + '/boss_report.pdf'] };
};
