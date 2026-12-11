/* run_elite_top10.js — ELITE 1v1: top-10 fighters per race per tier from the 800-build tournament.
 *
 * HOW TO RUN (execute_js has no path param, so paste or eval):
 *   const src = await fs.readTextFile('src/tools/arena_sim/run_elite_top10.js');
 *   eval(src);
 *   return await globalThis.runEliteTop10(fs, {});
 *
 * WHAT IT DOES:
 *   - Reads scratch/arena_sim/results/aggregate_summary.json (full 800-field).
 *   - Per tier band (none/steel/dragon/dawn) and per race, picks the top 10
 *     fighters (build+split) by full-field score (w + 0.5*d, tiebreak w).
 *     => 80 elite fighters per tier (8 races x 10).
 *   - STRICTLY 1v1 duels only, mirrors included, N=100 per pairing:
 *     80*81/2 = 3240 pairings/tier x100 = 324k duels/tier, ~1.3M total.
 *   - Uses the LATEST src/tools/arena_sim/arena_sim_v*.js engine with the same
 *     in-memory patches as run_tournament_parallel.js (axe ladder,
 *     multi-cataclysm refire, extra shallows). Engine file untouched.
 *   - 10 nested Web Workers (Blob URLs), flat task list split into 10 chunks.
 *   - Duel RNG reuses the original stream (seed + kk*7919 + gi*131 + gj*17 +
 *     lv*100003 with GLOBAL fighter indices) so elite rematches are comparable.
 *   - Saves into scratch/arena_sim/elite_top10/: elite_roster.json,
 *     elite_chunk_<c>_of_10.json, elite_summary.json, elite_report.md,
 *     elite_report.pdf (original results/ untouched).
 */

globalThis.runEliteTop10 = async function (fs, opts) {
  opts = opts || {};
  const SEED = opts.seed != null ? opts.seed : 20261129;
  const N = opts.N != null ? opts.N : 100;
  const NWORKERS = opts.workers != null ? opts.workers : 10;
  const SRC_DIR = 'scratch/arena_sim/results';
  const OUT_DIR = 'scratch/arena_sim/elite_top10';
  const LEVELS = [
    { lv: 1, band: 'none' },
    { lv: 30, band: 'steel' },
    { lv: 70, band: 'dragon' },
    { lv: 100, band: 'dawn' }
  ];
  const R8 = ['human', 'werewolf', 'grenouille', 'kinnatma', 'quansalbar', 'usaghito', 'shin', 'wose'];
  const SHORT = { human: 'Hum', werewolf: 'Were', grenouille: 'Gren', kinnatma: 'Kin', quansalbar: 'Quan', usaghito: 'Usag', shin: 'Shin', wose: 'Wose' };
  const TOPK = 10;

  // ---- latest engine ----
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

  // ---- in-memory patches (identical set to run_tournament_parallel.js) ----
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

  const baseBuildsRaw = await fs.readTextFile(SRC_DIR + '/base_builds.json');
  const fullSummary = JSON.parse(await fs.readTextFile(SRC_DIR + '/aggregate_summary.json'));
  const engineVersion = (engineSrc.match(/const VERSION = '([^']+)'/) || [0, 'unknown'])[1];

  // ---- elite roster: top TOPK fighters per race per band by full-field score ----
  const BB = JSON.parse(baseBuildsRaw).builds;
  const roster = {}; // band -> [{ei, gi, race, bi, si, fullW, fullD, fullL, fullScore}]
  for (let li = 0; li < LEVELS.length; li++) {
    const band = LEVELS[li].band;
    const pf = fullSummary.tiers[band].perFighter;
    const list = [];
    for (let ri = 0; ri < 8; ri++) {
      const race = R8[ri];
      const cand = pf.filter(function (f) { return f.race === race; }).map(function (f) {
        const tot = f.w + f.d + f.l;
        return { gi: f.idx, race: race, bi: f.bi, si: f.si, w: f.w, d: f.d, l: f.l, sc: (f.w + f.d * 0.5) / tot };
      }).sort(function (a, b) { return (b.sc - a.sc) || (b.w - a.w); });
      const top = cand.slice(0, TOPK);
      for (let k = 0; k < top.length; k++) {
        const t = top[k];
        const spec = BB[race][t.bi];
        list.push({ ei: list.length, gi: t.gi, race: race, bi: t.bi, si: t.si, fullW: t.w, fullD: t.d, fullL: t.l, fullScore: t.sc, split: spec.splits[t.si] });
      }
    }
    roster[band] = list; // 80 entries, race-major: ei = ri*10+k
  }
  await fs.writeTextFile(OUT_DIR + '/elite_roster.json', JSON.stringify({ seed: SEED, N: N, topK: TOPK, roster: roster }));

  // ---- flat task list: all (band, ei<=ej) pairs ----
  const allTasks = [];
  for (let li = 0; li < LEVELS.length; li++) {
    const lv = LEVELS[li].lv, band = LEVELS[li].band;
    for (let ei = 0; ei < 80; ei++) {
      for (let ej = ei; ej < 80; ej++) {
        allTasks.push({ lv: lv, band: band, ei: ei, ej: ej, gi: roster[band][ei].gi, gj: roster[band][ej].gi });
      }
    }
  }
  const chunks = [];
  for (let w = 0; w < NWORKERS; w++) chunks.push([]);
  for (let i = 0; i < allTasks.length; i++) chunks[i % NWORKERS].push(allTasks[i]);

  // ---- nested worker ----
  function eliteWorkerMain() {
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
            fighters.push(Sim.buildFree(race, lv, band, spec));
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
        var out = [], t0 = Date.now();
        for (var ti = 0; ti < d.tasks.length; ti++) {
          var t = d.tasks[ti];
          var key = t.lv + t.band;
          if (!cache[key]) cache[key] = buildAll(t.lv, t.band);
          var F = cache[key];
          var wA = 0, dr = 0, wB = 0;
          for (var kk = 0; kk < d.N; kk++) {
            var rng = Sim.mulberry32(d.seed + kk * 7919 + t.gi * 131 + t.gj * 17 + t.lv * 100003);
            var r = Sim.duel(F[t.gi], F[t.gj], kk % 2, { rng: rng });
            if (r.w === 'A') wA++; else if (r.w === 'B') wB++; else dr++;
          }
          out.push([t.band, t.ei, t.ej, wA, dr, wB]);
        }
        postMessage({ type: 'chunkDone', chunk: d.chunk, pairs: out, ms: Date.now() - t0 });
        postMessage({ type: 'workerDone' });
      }
    };
  }

  const workerSrc = '(' + eliteWorkerMain.toString() + ')()';
  const blobUrl = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' }));
  const workers = [];
  for (let i = 0; i < NWORKERS; i++) workers.push(new Worker(blobUrl));
  await Promise.all(workers.map(function (w, i) {
    return new Promise(function (res, rej) {
      const to = setTimeout(function () { rej(new Error('worker init timeout ' + i)); }, 60000);
      w.onmessage = function (e) { if (e.data && e.data.type === 'ready') { clearTimeout(to); res(); } };
      w.onerror = function (e) { clearTimeout(to); rej(new Error('worker init ' + i + ': ' + (e.message || e.type))); };
      w.postMessage({ type: 'init', engineSrc: engineSrc, baseBuildsRaw: baseBuildsRaw });
    });
  }));

  const tStart = Date.now();
  const agg = {}; // band -> {fW:[80],fD:[80],fL:[80], raceMat:{}}
  for (let li = 0; li < LEVELS.length; li++) {
    const band = LEVELS[li].band;
    agg[band] = { lv: LEVELS[li].lv, fW: new Array(80).fill(0), fD: new Array(80).fill(0), fL: new Array(80).fill(0) };
  }
  const allPairs = [];
  await Promise.all(workers.map(function (w, wi) {
    return new Promise(function (res, rej) {
      w.onmessage = function (e) {
        const m = e.data;
        if (!m) return;
        if (m.type === 'chunkDone') {
          // aggregate SYNCHRONOUSLY first: workerDone may arrive while the file
          // write is still pending, and resolving on it must not skip pairs.
          for (let pi = 0; pi < m.pairs.length; pi++) {
            const pr = m.pairs[pi];
            const band = pr[0], ei = pr[1], ej = pr[2], wA = pr[3], dr = pr[4], wB = pr[5];
            allPairs.push(pr);
            const A = agg[band];
            if (ei === ej) { A.fW[ei] += wA; A.fD[ei] += dr; A.fL[ei] += wB; }
            else { A.fW[ei] += wA; A.fD[ei] += dr; A.fL[ei] += wB; A.fW[ej] += wB; A.fD[ej] += dr; A.fL[ej] += wA; }
          }
          const p = OUT_DIR + '/elite_chunk_' + m.chunk + '_of_' + NWORKERS + '.json';
          const payload = JSON.stringify({ seed: SEED, N: N, chunk: m.chunk, ms: m.ms, pairs: m.pairs });
          fs.writeTextFile(p, payload).catch(rej);
        } else if (m.type === 'workerDone') res();
      };
      w.onerror = function (e) { rej(new Error('worker run ' + wi + ': ' + (e.message || e.type))); };
      w.postMessage({ type: 'run', tasks: chunks[wi], seed: SEED, N: N, chunk: wi });
    });
  }));
  for (let wq = 0; wq < workers.length; wq++) try { workers[wq].terminate(); } catch (e2) {}
  const wallMs = Date.now() - tStart;

  // ---- summary ----
  const summary = { engine: ENGINE_PATH, version: engineVersion, seed: SEED, N: N, workers: NWORKERS, wallMs: wallMs, topK: TOPK, tiers: {} };
  for (let li = 0; li < LEVELS.length; li++) {
    const band = LEVELS[li].band, lv = LEVELS[li].lv;
    const A = agg[band], ros = roster[band];
    const perFighter = [];
    for (let ei = 0; ei < 80; ei++) {
      const r = ros[ei];
      const tot = A.fW[ei] + A.fD[ei] + A.fL[ei];
      perFighter.push({ ei: ei, gi: r.gi, race: r.race, bi: r.bi, si: r.si, w: A.fW[ei], d: A.fD[ei], l: A.fL[ei], winRate: (A.fW[ei] + A.fD[ei] * 0.5) / Math.max(1, tot), fullScore: r.fullScore });
    }
    const perRace = {};
    for (let ri = 0; ri < 8; ri++) perRace[R8[ri]] = { w: 0, d: 0, l: 0 };
    for (let ei2 = 0; ei2 < 80; ei2++) {
      const pf = perFighter[ei2];
      perRace[pf.race].w += pf.w; perRace[pf.race].d += pf.d; perRace[pf.race].l += pf.l;
    }
    // race matchup matrix
    const raceMat = {};
    for (let a = 0; a < 8; a++) { raceMat[R8[a]] = {}; for (let b = 0; b < 8; b++) raceMat[R8[a]][R8[b]] = { w: 0, d: 0, l: 0, n: 0 }; }
    for (let pi = 0; pi < allPairs.length; pi++) {
      const pr = allPairs[pi];
      if (ros === null) continue;
      if (pr[0] !== band) continue;
      const ra = roster[band][pr[1]].race, rb = roster[band][pr[2]].race;
      const cell = raceMat[ra][rb];
      cell.w += pr[3]; cell.d += pr[4]; cell.l += pr[5]; cell.n += pr[3] + pr[4] + pr[5];
      if (ra !== rb) {
        const cell2 = raceMat[rb][ra];
        cell2.w += pr[5]; cell2.d += pr[4]; cell2.l += pr[3]; cell2.n += pr[3] + pr[4] + pr[5];
      }
    }
    function wr(o) { return (o.w + o.d * 0.5) / Math.max(1, o.w + o.d + o.l); }
    const raceRank = Object.keys(perRace).sort(function (a, c) { return wr(perRace[c]) - wr(perRace[a]); });
    const fighterRank = perFighter.slice().sort(function (a, b) { return (b.winRate - a.winRate) || (b.w - a.w); });
    // best elite fighter per race
    const bestPerRace = {};
    for (let ri2 = 0; ri2 < 8; ri2++) {
      const rc = R8[ri2];
      bestPerRace[rc] = perFighter.filter(function (f) { return f.race === rc; }).sort(function (a, b) { return (b.winRate - a.winRate) || (b.w - a.w); }).slice(0, 3);
    }
    summary.tiers[band] = { lv: lv, raceRank: raceRank, perRace: perRace, perFighter: perFighter, fighterRank: fighterRank.slice(0, 20), bestPerRace: bestPerRace, raceMat: raceMat };
  }
  // full-field ranks for comparison
  summary.fullFieldRaceRank = {};
  for (let li2 = 0; li2 < LEVELS.length; li2++) {
    summary.fullFieldRaceRank[LEVELS[li2].band] = fullSummary.tiers[LEVELS[li2].band].raceRank;
  }
  await fs.writeTextFile(OUT_DIR + '/elite_summary.json', JSON.stringify(summary));

  // ---- markdown ----
  let md = '# Elite 1v1 — top-10 fighters per race per tier (80 elites/tier), N=' + N + '\n';
  md += '\nEngine: ' + ENGINE_PATH + ' (' + engineVersion + '), STRICTLY 1v1 incl. mirrors. ';
  md += 'Elites picked from the full 800-field by full-field score (w+0.5d). Tiers LV1 none / LV30 steel / LV70 dragon / LV100 dawn. Seed ' + SEED + '. Workers: ' + NWORKERS + '. Wall ' + Math.round(wallMs / 1000) + 's. 3240 pairings/tier x ' + N + ' = 324k duels/tier, ~1.3M total.\n';
  md += '\nCaveat: at LV1 (no gear/spells) within-race gaps are ~0.1pp noise, so the LV1 elite cut is near-random within each race; steel+ cuts are meaningful (build gaps up to ~6pp, e.g. steel Hum b2 vs rest).\n';
  for (let li3 = 0; li3 < LEVELS.length; li3++) {
    const bd = LEVELS[li3].band, t = summary.tiers[bd];
    md += '\n## LV' + t.lv + ' band=' + bd + '\n';
    md += 'Full-field race order: ' + summary.fullFieldRaceRank[bd].map(function (r) { return SHORT[r]; }).join('>') + '\n';
    md += 'Elite race order: ' + t.raceRank.map(function (r) { const o = t.perRace[r]; const tot = o.w + o.d + o.l; return SHORT[r] + '(' + ((o.w + o.d * 0.5) / tot * 100).toFixed(1) + '%)'; }).join(' ') + '\n';
    for (let ri3 = 0; ri3 < 8; ri3++) {
      const rr = R8[ri3], pr = t.perRace[rr];
      md += SHORT[rr] + ' ' + pr.w + '-' + pr.d + '-' + pr.l + '; ';
    }
    md += '\nTop 20 elite fighters: ' + t.fighterRank.map(function (f) { return f.race + '/b' + f.bi + 's' + f.si + '(' + (f.winRate * 100).toFixed(1) + '%)'; }).join(' ') + '\n';
    for (let ri4 = 0; ri4 < 8; ri4++) {
      const rc2 = R8[ri4];
      md += SHORT[rc2] + ' best: ' + t.bestPerRace[rc2].map(function (x) { return 'b' + x.bi + 's' + x.si + '(' + (x.winRate * 100).toFixed(1) + '%)'; }).join(' ') + '\n';
    }
  }
  await fs.writeTextFile(OUT_DIR + '/elite_report.md', md);

  // ---- PDF ----
  const pdfLib = await import('https://esm.sh/pdf-lib@1.17.1');
  const doc = await pdfLib.PDFDocument.create();
  const Helvetica = pdfLib.StandardFonts.Helvetica, HelveticaBold = pdfLib.StandardFonts.HelveticaBold;
  const font = await doc.embedFont(Helvetica), bold = await doc.embedFont(HelveticaBold);
  function page() { return doc.addPage([595, 842]); }
  function text(pg, s, x, y, size, b) { pg.drawText(String(s), { x: x, y: y, size: size || 9, font: b ? bold : font, color: pdfLib.rgb(0, 0, 0) }); }
  let pg = page(), y = 800;
  text(pg, 'Elite 1v1 — top-10 fighters per race per tier (80 elites/tier), N=' + N, 40, y, 13, true); y -= 17;
  text(pg, 'Engine ' + ENGINE_PATH + ' (' + engineVersion + ') — strictly 1v1 incl. mirrors', 40, y, 9); y -= 13;
  text(pg, 'LV1 none / LV30 steel / LV70 dragon / LV100 dawn. Seed ' + SEED + '. Workers: ' + NWORKERS + '. Wall ' + Math.round(wallMs / 1000) + 's.', 40, y, 9); y -= 13;
  text(pg, 'Elites = top 10 fighters (build+split) per race per tier by full-field score. 3240 pairings/tier x ' + N + ' = ~1.3M duels.', 40, y, 8); y -= 20;
  for (let li5 = 0; li5 < LEVELS.length; li5++) {
    const b5 = LEVELS[li5].band, tt = summary.tiers[b5];
    pg = page(); y = 800;
    text(pg, 'LV' + tt.lv + ' band=' + b5 + ' — elite race ranking (win% incl. draws as half)', 40, y, 11, true); y -= 16;
    text(pg, 'Full-field order: ' + summary.fullFieldRaceRank[b5].map(function (r) { return SHORT[r]; }).join(' > '), 40, y, 8); y -= 18;
    let maxS = 0;
    const scores = {};
    for (let ri5 = 0; ri5 < 8; ri5++) {
      const o = tt.perRace[R8[ri5]];
      scores[R8[ri5]] = (o.w + o.d * 0.5) / Math.max(1, o.w + o.d + o.l);
      maxS = Math.max(maxS, scores[R8[ri5]]);
    }
    for (let ri6 = 0; ri6 < 8; ri6++) {
      const r5 = tt.raceRank[ri6], v = tt.perRace[r5];
      const bw = 260 * scores[r5] / Math.max(0.01, maxS);
      text(pg, (ri6 + 1) + '. ' + SHORT[r5], 40, y, 9, true);
      pg.drawRectangle({ x: 110, y: y - 3, width: bw, height: 10, color: pdfLib.rgb(0.2, 0.45, 0.75) });
      text(pg, (scores[r5] * 100).toFixed(1) + '%  ' + v.w + '-' + v.d + '-' + v.l, 385, y, 8);
      y -= 15;
    }
    y -= 6;
    text(pg, 'Top 10 elite fighters:', 40, y, 10, true); y -= 13;
    for (let fi = 0; fi < 10; fi++) {
      const f = tt.fighterRank[fi];
      text(pg, (fi + 1) + '. ' + f.race + ' b' + f.bi + ' s' + f.si + ' — ' + (f.winRate * 100).toFixed(1) + '% (' + f.w + '-' + f.d + '-' + f.l + ')  full-field ' + (f.fullScore * 100).toFixed(1) + '%', 40, y, 8);
      y -= 12;
    }
    y -= 6;
    text(pg, 'Best elite per race:', 40, y, 10, true); y -= 13;
    for (let ri7 = 0; ri7 < 8; ri7++) {
      const rc3 = R8[ri7];
      const line = SHORT[rc3] + ': ' + tt.bestPerRace[rc3].map(function (x) { return 'b' + x.bi + 's' + x.si + ' ' + (x.winRate * 100).toFixed(1) + '%'; }).join(' | ');
      text(pg, line, 40, y, 8); y -= 12;
    }
  }
  // comparison page: elite win% vs tier line chart
  pg = page(); y = 800;
  text(pg, 'Elite win% vs tier (all 4 tiers, elites re-picked per tier)', 40, y, 11, true); y -= 20;
  const bands = ['none', 'steel', 'dragon', 'dawn'];
  const lvls = [1, 30, 70, 100];
  const X0 = 70, X1 = 540, Y0 = 560, Y1 = 740;
  pg.drawRectangle({ x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, borderColor: pdfLib.rgb(0, 0, 0), borderWidth: 1 });
  const cols = { human: pdfLib.rgb(0.2, 0.45, 0.75), werewolf: pdfLib.rgb(0.8, 0.25, 0.25), grenouille: pdfLib.rgb(0.25, 0.65, 0.3), kinnatma: pdfLib.rgb(0.55, 0.35, 0.65), quansalbar: pdfLib.rgb(0.9, 0.6, 0.1), usaghito: pdfLib.rgb(0.1, 0.7, 0.7), shin: pdfLib.rgb(0.9, 0.3, 0.55), wose: pdfLib.rgb(0.45, 0.55, 0.2) };
  for (let ri8 = 0; ri8 < 8; ri8++) {
    const rc4 = R8[ri8];
    let prev = null;
    for (let bi2 = 0; bi2 < 4; bi2++) {
      const o = summary.tiers[bands[bi2]].perRace[rc4];
      const s2 = (o.w + o.d * 0.5) / Math.max(1, o.w + o.d + o.l);
      const x = X0 + (X1 - X0) * bi2 / 3, yy = Y0 + (Y1 - Y0) * s2;
      pg.drawCircle({ x: x, y: yy, size: 4, color: cols[rc4] });
      if (prev) pg.drawLine({ start: prev, end: { x: x, y: yy }, thickness: 2, color: cols[rc4] });
      prev = { x: x, y: yy };
    }
  }
  for (let bi3 = 0; bi3 < 4; bi3++) {
    const x = X0 + (X1 - X0) * bi3 / 3;
    text(pg, 'LV' + lvls[bi3], x - 12, Y0 - 16, 8);
  }
  text(pg, '0%', X0 - 28, Y0 - 4, 8); text(pg, '100%', X0 - 34, Y1 - 4, 8);
  // color legend (2 rows of 4) below the chart — avoids end-label collisions
  for (let riL = 0; riL < 8; riL++) {
    const lx = X0 + (riL % 4) * 120, ly = Y0 - 34 - Math.floor(riL / 4) * 14;
    pg.drawCircle({ x: lx, y: ly + 3, size: 4, color: cols[R8[riL]] });
    text(pg, SHORT[R8[riL]], lx + 8, ly, 8);
  }
  y = Y0 - 70;
  text(pg, 'Full-field vs elite race order per tier:', 40, y, 10, true); y -= 14;
  for (let li6 = 0; li6 < 4; li6++) {
    const bd2 = bands[li6], te = summary.tiers[bd2];
    text(pg, 'LV' + te.lv + ' full: ' + summary.fullFieldRaceRank[bd2].map(function (r) { return SHORT[r]; }).join('>'), 40, y, 7); y -= 11;
    text(pg, 'LV' + te.lv + ' elite: ' + te.raceRank.map(function (r) { return SHORT[r]; }).join('>'), 40, y, 7); y -= 15;
  }
  y -= 6;
  const notes = [
    'Method: same engine + patches as the 800-field; duel RNG reuses the original stream',
    '(global indices) so shared pairings are directly comparable. Original results/ untouched.',
    'LV1 elite cut is near-noise (no gear/spells, ~0.1pp within-race gaps); steel/dragon/dawn',
    'cuts isolate genuinely stronger builds (often 1-2 builds dominate each race).'
  ];
  for (let ni = 0; ni < notes.length; ni++) { text(pg, notes[ni], 40, y, 8); y -= 12; }
  const pdfBytes = await doc.save();
  await fs.writeFile(OUT_DIR + '/elite_report.pdf', pdfBytes);
  return { ok: true, engine: ENGINE_PATH, version: engineVersion, pairings: allTasks.length, wallMs: wallMs, out: [OUT_DIR + '/elite_summary.json', OUT_DIR + '/elite_report.md', OUT_DIR + '/elite_report.pdf'] };
};
