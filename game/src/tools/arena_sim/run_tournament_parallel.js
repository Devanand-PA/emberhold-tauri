/* run_tournament_parallel.js — TRUE-PARALLEL 800-build 1v1 arena tournament.
 *
 * HOW TO RUN (execute_js has no path param, so paste or eval):
 *   const src = await fs.readTextFile('src/tools/arena_sim/run_tournament_parallel.js');
 *   eval(src);
 *   return await globalThis.runParallelTournament(fs, {});
 *
 * WHAT IT DOES (default, true parallel — no flag needed):
 *   - Finds the LATEST src/tools/arena_sim/arena_sim_v*.js engine automatically.
 *   - 800 fighters per tier: 8 races x 10 unique builds x 10 stat splits
 *     (builds from scratch/arena_sim/results/base_builds.json).
 *   - STRICTLY 1v1 duels only, mirrors included, N=100 per pairing.
 *   - Tiers: LV1 (none), LV30 (steel), LV70 (dragon), LV100 (dawn).
 *   - Spawns 10 nested Web Workers (Blob URLs) so all hardware threads are
 *     used. Single-threaded fallback is NOT provided on purpose: the user
 *     explicitly requires true parallel every time.
 *   - Saves per-shard JSON in scratch/arena_sim/results/tier_<band>_shard_<s>_of_16.json,
 *     plus aggregate summary + markdown + PDF report with tables/charts.
 *
 * ENGINE PATCHES (documented, latest file untouched — patched in memory):
 *   axe items (live formula), multi-cataclysm support (catas[]), extra shallows
 *   (hammer/axe/unarmed/dagger). See scratch/arena_sim/results/shard_lib.js
 *   for the original patch list; this file applies the same set to whatever
 *   the latest engine version is.
 */

globalThis.runParallelTournament = async function (fs, opts) {
  opts = opts || {};
  const SEED = opts.seed != null ? opts.seed : 20261129;
  const N = opts.N != null ? opts.N : 100;
  const NSHARDS = 16;
  const NWORKERS = opts.workers != null ? opts.workers : 10;
  const OUT_DIR = 'scratch/arena_sim/results';
  const LEVELS = opts.levels || [
    { lv: 1, band: 'none' },
    { lv: 30, band: 'steel' },
    { lv: 70, band: 'dragon' },
    { lv: 100, band: 'dawn' }
  ];
  const R8 = ['human', 'werewolf', 'grenouille', 'kinnatma', 'quansalbar', 'usaghito', 'shin', 'wose'];
  const SHORT = { human: 'Hum', werewolf: 'Were', grenouille: 'Gren', kinnatma: 'Kin', quansalbar: 'Quan', usaghito: 'Usag', shin: 'Shin', wose: 'Wose' };

  // ---- find latest engine ----
  const allFiles = await fs.listFiles();
  const engines = allFiles.map(function (f) { return f.path; }).filter(function (p) {
    return /^src\/tools\/arena_sim\/arena_sim_v\d+\.js$/.test(p);
  });
  if (!engines.length) throw new Error('no arena_sim_v*.js engine found');
  engines.sort(function (a, b) {
    return parseInt(a.match(/v(\d+)\.js$/)[1], 10) - parseInt(b.match(/v(\d+)\.js$/)[1], 10);
  });
  const ENGINE_PATH = engines[engines.length - 1];
  let engineSrc = await fs.readTextFile(ENGINE_PATH);

  // ---- in-memory patches (same set as shard_lib.js) ----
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
  engineSrc = mustReplace(engineSrc,
    "artCD: {}, cataDone: false, pending: null,",
    "artCD: {}, cataDone: false, cataIdx: 0, pending: null,");
  engineSrc = mustReplace(engineSrc,
    "        if (F0.cata && !S_.cataDone && t >= 0.5 && S_.hp > 0 && G_.hp > 0 && S_.mp >= (V7.mpCost[F0.cata.id] || 70)) {\n          S_.cataDone = true; S_.mp -= (V7.mpCost[F0.cata.id] || 70); S_.chanUntil = t + F0.cata.ch; S_.pending = { rel: t + F0.cata.ch, kind: 'cata' };",
    "        var _catas = F0.catas && F0.catas.length ? F0.catas : (F0.cata ? [F0.cata] : []);\n        if (_catas.length && (S_.cataIdx|0) < _catas.length && t >= 0.5 && S_.hp > 0 && G_.hp > 0 && S_.mp >= (V7.mpCost[_catas[S_.cataIdx|0].id] || 70)) {\n          var _cc = _catas[S_.cataIdx|0]; S_.cataIdx = (S_.cataIdx|0)+1; S_.cataDone = S_.cataIdx >= _catas.length; S_.mp -= (V7.mpCost[_cc.id] || 70); S_.chanUntil = t + _cc.ch; S_.pending = { rel: t + _cc.ch, kind: 'cata', cata: _cc };");
  engineSrc = mustReplace(engineSrc,
    "          const pk = S_.pending.kind; S_.pending = null;",
    "          const pk = S_.pending.kind; const pkCata = S_.pending.cata; S_.pending = null;");
  engineSrc = mustReplace(engineSrc,
    "          if (pk === 'cata') {\n            const c = F0.cata;",
    "          if (pk === 'cata') {\n            const c = pkCata || F0.cata;");
  engineSrc = mustReplace(engineSrc,
    "            if (Math.hypot(S_.x - G_.x, S_.y - G_.y) > (V7.cataRange[F0.cata.id] || 6) + 1.5) continue;",
    "            if (Math.hypot(S_.x - G_.x, S_.y - G_.y) > (V7.cataRange[c.id] || 6) + 1.5) continue;");

  const baseBuildsRaw = await fs.readTextFile(OUT_DIR + '/base_builds.json');
  const BBall = JSON.parse(baseBuildsRaw);
  const BB = BBall.builds || BBall;
  const engineVersion = (engineSrc.match(/const VERSION = '([^']+)'/) || [0, 'unknown'])[1];

  // ---- nested worker main (no outer closure refs; stringified into Blob) ----
  function arenaWorkerMain() {
    var Sim = null, BB = null;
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
    function buildAll(lv, band) {
      var fighters = [];
      for (var ri = 0; ri < 8; ri++) {
        var race = R8[ri];
        for (var bi = 0; bi < 10; bi++) {
          var b = BB[race][bi];
          for (var si = 0; si < 10; si++) {
            var spec;
            if (band === 'none') {
              spec = { w: null, a: null, s: null, t: null, fb: 1, fr: 0, he: 0, mids: [], catas: [], arts: [], shal: [], ic: 0, ai: 'mid', ench: null, split: b.splits[si] };
            } else {
              var w = b.weaponKind === 'unarmed' ? null : WM[band][b.weaponFam];
              var a = AM[band][b.armorCls];
              var s = SM[band];
              spec = { w: w, a: a, s: s, t: b.ring, fb: b.fb ? 1 : 0, fr: b.fr ? 1 : 0, he: b.he ? 1 : 0, mids: b.mids, catas: b.catas, arts: b.arts, shal: b.shal, ic: b.ic ? 1 : 0, ai: b.ai, ench: b.ench, split: b.splits[si] };
            }
            var f = Sim.buildFree(race, lv, band, spec);
            fighters.push(f);
          }
        }
      }
      return fighters;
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
        postMessage({ type: 'ready' });
        return;
      }
      if (d.type === 'run') {
        var cache = {};
        for (var ti = 0; ti < d.tasks.length; ti++) {
          var t = d.tasks[ti];
          var key = t.lv + t.band;
          if (!cache[key]) cache[key] = buildAll(t.lv, t.band);
          var fighters = cache[key];
          var total = 800 * 801 / 2, per = Math.ceil(total / d.nShards);
          var start = t.shard * per, end = Math.min(total, (t.shard + 1) * per);
          var pairs = [], idx = 0, t0 = Date.now();
          for (var i = 0; i < 800 && idx < end; i++) {
            for (var j = i; j < 800 && idx < end; j++) {
              if (idx >= start) {
                var wA = 0, dr = 0, wB = 0;
                for (var kk = 0; kk < d.N; kk++) {
                  var rng = Sim.mulberry32(d.seed + kk * 7919 + i * 131 + j * 17 + t.lv * 100003);
                  var r = Sim.duel(fighters[i], fighters[j], kk % 2, { rng: rng });
                  if (r.w === 'A') wA++; else if (r.w === 'B') wB++; else dr++;
                }
                pairs.push([i, j, wA, dr, wB]);
              }
              idx++;
            }
          }
          postMessage({ type: 'shardDone', lv: t.lv, band: t.band, shard: t.shard, pairs: pairs, ms: Date.now() - t0 });
        }
        postMessage({ type: 'workerDone' });
      }
    };
  }

  var workerSrc = '(' + arenaWorkerMain.toString() + ')()';
  var blobUrl = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' }));

  // ---- balanced assignment: slow tiers (none/steel) spread over 8 workers,
  //      fast tiers (dragon/dawn) packed onto 2 workers. ~equal wall time. ----
  function shardTask(lv, band, shard) { return { lv: lv, band: band, shard: shard }; }
  var assignments = [];
  if (NWORKERS === 10) {
    for (var w = 0; w < 8; w++) assignments.push([shardTask(1, 'none', 2 * w), shardTask(1, 'none', 2 * w + 1), shardTask(30, 'steel', 2 * w), shardTask(30, 'steel', 2 * w + 1)]);
    var d1 = [], d2 = [];
    for (var s = 0; s < 8; s++) { d1.push(shardTask(70, 'dragon', s)); d1.push(shardTask(100, 'dawn', s)); }
    for (var s2 = 8; s2 < 16; s2++) { d2.push(shardTask(70, 'dragon', s2)); d2.push(shardTask(100, 'dawn', s2)); }
    assignments.push(d1); assignments.push(d2);
  } else {
    var all = [];
    for (var li = 0; li < LEVELS.length; li++) for (var sh = 0; sh < NSHARDS; sh++) all.push(shardTask(LEVELS[li].lv, LEVELS[li].band, sh));
    for (var wi = 0; wi < NWORKERS; wi++) assignments.push([]);
    for (var ai = 0; ai < all.length; ai++) assignments[ai % NWORKERS].push(all[ai]);
  }
  if (opts.onlyTiers) {
    var keep = {};
    for (var oi = 0; oi < opts.onlyTiers.length; oi++) keep[opts.onlyTiers[oi]] = true;
    for (var aw = 0; aw < assignments.length; aw++) assignments[aw] = assignments[aw].filter(function (t) { return keep[t.band]; });
  }

  var workers = [];
  for (var i = 0; i < NWORKERS; i++) workers.push(new Worker(blobUrl));
  await Promise.all(workers.map(function (w, i) {
    return new Promise(function (res, rej) {
      var to = setTimeout(function () { rej(new Error('worker init timeout ' + i)); }, 60000);
      w.onmessage = function (e) { if (e.data && e.data.type === 'ready') { clearTimeout(to); res(); } };
      w.onerror = function (e) { clearTimeout(to); rej(new Error('worker init ' + i + ': ' + (e.message || e.type))); };
      w.postMessage({ type: 'init', engineSrc: engineSrc, baseBuildsRaw: baseBuildsRaw });
    });
  }));

  // ---- run + write shards as they arrive (true parallel: all workers busy) ----
  var tStart = Date.now();
  var doneShards = 0, totalShards = 0;
  for (var a = 0; a < assignments.length; a++) totalShards += assignments[a].length;
  var fighterAgg = {}; // band -> {fW:[],fD:[],fL:[],rW:{}, files:[]}
  for (var li2 = 0; li2 < LEVELS.length; li2++) {
    var b = LEVELS[li2].band;
    fighterAgg[b] = { lv: LEVELS[li2].lv, fW: new Array(800).fill(0), fD: new Array(800).fill(0), fL: new Array(800).fill(0) };
  }
  function raceOf(idx) { return R8[Math.floor(idx / 100)]; }
  await Promise.all(workers.map(function (w, wi) {
    return new Promise(function (res, rej) {
      w.onmessage = function (e) {
        var m = e.data;
        if (!m) return;
        if (m.type === 'shardDone') {
          var p = OUT_DIR + '/tier_' + m.band + '_shard_' + m.shard + '_of_' + NSHARDS + '.json';
          var payload = JSON.stringify({ lv: m.lv, band: m.band, N: N, seed: SEED, shard: m.shard, nShards: NSHARDS, ms: m.ms, pairs: m.pairs });
          fs.writeTextFile(p, payload).then(function () {
            doneShards++;
            var agg = fighterAgg[m.band];
            for (var pi = 0; pi < m.pairs.length; pi++) {
              var pr = m.pairs[pi], ii = pr[0], jj = pr[1], wA = pr[2], dr = pr[3], wB = pr[4];
              if (ii === jj) { agg.fW[ii] += wA; agg.fD[ii] += dr; agg.fL[ii] += wB; }
              else { agg.fW[ii] += wA; agg.fD[ii] += dr; agg.fL[ii] += wB; agg.fW[jj] += wB; agg.fD[jj] += dr; agg.fL[jj] += wA; }
            }
          }).catch(rej);
        } else if (m.type === 'workerDone') res();
      };
      w.onerror = function (e) { rej(new Error('worker run ' + wi + ': ' + (e.message || e.type))); };
      w.postMessage({ type: 'run', tasks: assignments[wi], seed: SEED, N: N, nShards: NSHARDS });
    });
  }));
  for (var wq = 0; wq < workers.length; wq++) try { workers[wq].terminate(); } catch (e) {}
  var wallMs = Date.now() - tStart;

  // ---- aggregate summary ----
  var summary = { engine: ENGINE_PATH, version: engineVersion, seed: SEED, N: N, nShards: NSHARDS, workers: NWORKERS, wallMs: wallMs, tiers: {} };
  for (var li3 = 0; li3 < LEVELS.length; li3++) {
    var band = LEVELS[li3].band, lv = LEVELS[li3].lv;
    var agg2 = fighterAgg[band];
    if (!agg2) continue;
    var perFighter = [];
    for (var fi = 0; fi < 800; fi++) {
      perFighter.push({ idx: fi, race: raceOf(fi), bi: Math.floor((fi % 100) / 10), si: fi % 10, w: agg2.fW[fi], d: agg2.fD[fi], l: agg2.fL[fi] });
    }
    var perRace = {}, perBuild = {};
    for (var ri = 0; ri < 8; ri++) perRace[R8[ri]] = { w: 0, d: 0, l: 0 };
    for (var fx = 0; fx < 800; fx++) {
      var pf = perFighter[fx];
      perRace[pf.race].w += pf.w; perRace[pf.race].d += pf.d; perRace[pf.race].l += pf.l;
      var bk = pf.race + '/b' + pf.bi;
      if (!perBuild[bk]) perBuild[bk] = { race: pf.race, bi: pf.bi, w: 0, d: 0, l: 0 };
      perBuild[bk].w += pf.w; perBuild[bk].d += pf.d; perBuild[bk].l += pf.l;
    }
    var raceRank = Object.keys(perRace).sort(function (a, c) { return perRace[c].w - perRace[a].w; });
    var buildRank = Object.keys(perBuild).sort(function (a, c) { return perBuild[c].w - perBuild[a].w; });
    var bestPerRace = {};
    for (var ri2 = 0; ri2 < 8; ri2++) {
      var rc = R8[ri2];
      var cands = Object.keys(perBuild).filter(function (k) { return perBuild[k].race === rc; }).sort(function (a, c) { return perBuild[c].w - perBuild[a].w; });
      bestPerRace[rc] = cands.slice(0, 3).map(function (k) {
        var pb = perBuild[k], spec = BB[rc][pb.bi];
        return { build: k, w: pb.w, d: pb.d, l: pb.l, spec: { weaponKind: spec.weaponKind, weaponFam: spec.weaponFam, armorCls: spec.armorCls, ring: spec.ring, ench: spec.ench, fb: spec.fb, fr: spec.fr, he: spec.he, mids: spec.mids, catas: spec.catas, arts: spec.arts, shal: spec.shal, ic: spec.ic, ai: spec.ai } };
      });
    }
    summary.tiers[band] = { lv: lv, raceRank: raceRank, perRace: perRace, buildRank: buildRank.slice(0, 20), bestPerRace: bestPerRace, perFighter: perFighter };
  }
  await fs.writeTextFile(OUT_DIR + '/aggregate_summary.json', JSON.stringify(summary));

  // ---- markdown ----
  var md = '# Race 1v1 spatial tournament — 800 builds (8 races x 10 builds x 10 splits), N=' + N + '\n';
  md += '\nEngine: ' + ENGINE_PATH + ' (' + engineVersion + '), STRICTLY 1v1 duels incl. mirrors. ';
  md += 'Tiers: LV1 none, LV30 steel, LV70 dragon, LV100 dawn. Seed ' + SEED + '. Workers: ' + NWORKERS + ' true parallel nested workers. Wall ' + Math.round(wallMs / 1000) + 's.\n';
  md += '\nBuild rules: shield off-hand (gear tiers); physical XOR wand/staff focus XOR bare fists; shallows match weapon (none if focus); random weapon enchant; per-race constraints (Human status variety, Quan unarmed, Gren/Shin always focus +2 catas, Kin double-deep, Were dagger+feint, Wose/Usag any). Uniqueness is order-insensitive on spells/arts. Max workbench x3.5 at every gear tier.\n';
  for (var li4 = 0; li4 < LEVELS.length; li4++) {
    var bd = LEVELS[li4].band, t = summary.tiers[bd];
    if (!t) continue;
    md += '\n## LV' + t.lv + ' band=' + bd + '\n';
    md += 'Race ranking (wins): ' + t.raceRank.map(function (r) { return SHORT[r] + '(' + t.perRace[r].w + ')'; }).join(' ') + '\n';
    for (var ri3 = 0; ri3 < 8; ri3++) {
      var rr = R8[ri3], pr = t.perRace[rr];
      md += SHORT[rr] + ' ' + pr.w + '-' + pr.d + '-' + pr.l + '; ';
    }
    md += '\nTop builds: ' + t.buildRank.slice(0, 10).join(' ') + '\n';
    for (var ri4 = 0; ri4 < 8; ri4++) {
      var rc2 = R8[ri4];
      md += SHORT[rc2] + ' best: ' + t.bestPerRace[rc2].map(function (x) { return x.build + '(' + x.w + ')'; }).join(' ') + '\n';
    }
  }
  await fs.writeTextFile(OUT_DIR + '/tournament_report.md', md);

  // ---- PDF (pdf-lib, vector tables + bar charts) ----
  var pdfLib = await import('https://esm.sh/pdf-lib@1.17.1');
  var doc = await pdfLib.PDFDocument.create();
  var Helvetica = pdfLib.StandardFonts.Helvetica, HelveticaBold = pdfLib.StandardFonts.HelveticaBold;
  var font = await doc.embedFont(Helvetica), bold = await doc.embedFont(HelveticaBold);
  function page() { return doc.addPage([595, 842]); }
  function text(pg, s, x, y, size, b) { pg.drawText(String(s), { x: x, y: y, size: size || 9, font: b ? bold : font, color: pdfLib.rgb(0, 0, 0) }); }
  var pg = page(), y = 800;
  text(pg, 'Race 1v1 spatial tournament — 800 builds, N=' + N, 40, y, 14, true); y -= 18;
  text(pg, 'Engine ' + ENGINE_PATH + ' (' + engineVersion + ') — strictly 1v1 incl. mirrors', 40, y, 9); y -= 13;
  text(pg, 'LV1 none / LV30 steel / LV70 dragon / LV100 dawn. Seed ' + SEED + '. Workers: ' + NWORKERS + ' parallel. Wall ' + Math.round(wallMs / 1000) + 's.', 40, y, 9); y -= 13;
  text(pg, '10 unique builds/race (order-insensitive) x 10 stat splits = 100 fighters/race, 800/tier. 320,400 pairings/tier x ' + N + ' = 32.0M duels/tier.', 40, y, 8); y -= 20;
  for (var li5 = 0; li5 < LEVELS.length; li5++) {
    var b5 = LEVELS[li5].band, tt = summary.tiers[b5];
    if (!tt) continue;
    if (y < 260) { pg = page(); y = 800; }
    text(pg, 'LV' + tt.lv + ' band=' + b5 + ' — race ranking', 40, y, 12, true); y -= 16;
    var maxW = 0, kk;
    for (kk in tt.perRace) maxW = Math.max(maxW, tt.perRace[kk].w);
    for (var ri5 = 0; ri5 < 8; ri5++) {
      var r5 = R8[ri5], v = tt.perRace[r5];
      var bw = 280 * v.w / Math.max(1, maxW);
      text(pg, SHORT[r5], 40, y, 9, true);
      pg.drawRectangle({ x: 90, y: y - 3, width: bw, height: 10, color: pdfLib.rgb(0.2, 0.45, 0.75) });
      text(pg, v.w + '-' + v.d + '-' + v.l, 380, y, 8);
      y -= 14;
    }
    y -= 6;
    text(pg, 'Best builds (' + b5 + '):', 40, y, 10, true); y -= 13;
    for (var ri6 = 0; ri6 < 8; ri6++) {
      var rc3 = R8[ri6];
      var line = SHORT[rc3] + ': ' + tt.bestPerRace[rc3].map(function (x) {
        var s = x.spec;
        return x.build + ' ' + (s.weaponKind === 'unarmed' ? 'fists' : s.weaponFam) + '/' + s.armorCls + '/' + (s.ench ? s.ench.id : 'noench') + ' (' + x.w + ')';
      }).join(' | ');
      if (y < 60) { pg = page(); y = 800; }
      text(pg, line.slice(0, 130), 40, y, 6.5); y -= 10;
    }
    y -= 10;
  }
  if (y < 200) { pg = page(); y = 800; }
  text(pg, 'Method + caveats', 40, y, 12, true); y -= 15;
  var notes = [
    '1v1 only (30x20 arena, open 10 apart; kite/chase/mid AI; MP/stamina/range gates). No FFA.',
    'Engine patches (in-memory, file untouched): axe ATK ladder, multi-cataclysm refire,',
    'hammer/axe/unarmed/dagger shallows. Max workbench x3.5 at every gear tier.',
    'Were feint is automatic (dagger + dragon/dawn); Quan clones + reflector derived.',
    'Shallow/deep arts deed-gated to dragon/dawn; LV1/steel have no arts/mids/cata.',
    'Boards: 800 fighters/tier; upper-triangle incl. mirrors; both sides updated per duel.',
    'Direction over gospel: face-tank TTK short vs live kiting; use for kit comparison.'
  ];
  for (var ni = 0; ni < notes.length; ni++) { text(pg, notes[ni], 40, y, 8); y -= 12; }
  var pdfBytes = await doc.save();
  await fs.writeFile(OUT_DIR + '/tournament_report.pdf', pdfBytes);
  return { ok: true, engine: ENGINE_PATH, version: engineVersion, shards: doneShards + '/' + totalShards, wallMs: wallMs, out: [OUT_DIR + '/aggregate_summary.json', OUT_DIR + '/tournament_report.md', OUT_DIR + '/tournament_report.pdf'] };
};
