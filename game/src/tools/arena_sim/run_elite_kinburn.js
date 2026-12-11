/* run_elite_kinburn.js — BURN-KIN elite re-run: same showdown, kinnatma goes burn.
 *
 * HOW TO RUN (execute_js has no path param, so paste or eval):
 *   const src = await fs.readTextFile('src/tools/arena_sim/run_elite_kinburn.js');
 *   eval(src);
 *   return await globalThis.runEliteKinBurn(fs, {});
 *
 * WHAT IT DOES:
 *   - Engine: src/tools/arena_sim/arena_sim_v17.js PINNED (v397.0-luck-nerf,
 *     the exact engine + in-memory patches of the elite showdown).
 *   - Roster: REUSED scratch/arena_sim/elite_top10/elite_roster.json
 *     (same 80 elites/tier, same indices). Same duel RNG stream
 *     (seed 20261129, N=250) so every non-kin pairing is bit-identical
 *     and kin pairings differ ONLY by the kin kit change.
 *   - Kit change (worker-side, kinnatma only, all 10 base builds):
 *       ench -> { id: 'fire', greater: true }   (burn proc on landed
 *         sword + deep-art hits: 50% chance, 8 dps whole-duel status burn
 *         + DEF/SDEF shred; live shops.js mirror)
 *       fb -> 1  (all kin builds already had fireball; forced for safety)
 *     Everything else (splits, rings, armor, mids, catas, arts, shallows)
 *     is untouched. LV1 none band runs gearless (ench:null) so kin there
 *     is unchanged by construction — expect LV1 ~= previous run.
 *   - 12,960 pairings x 250 duels = 3.24M duels, 10 nested workers.
 *   - Saves into scratch/arena_sim/elite_kinburn/: roster copy, per-chunk
 *     pair files, elite_kinburn_summary.json, elite_kinburn_report.md.
 */

globalThis.runEliteKinBurn = async function (fs, opts) {
  opts = opts || {};
  const SEED = opts.seed != null ? opts.seed : 20261129;
  const N = opts.N != null ? opts.N : 250;
  const NWORKERS = opts.workers != null ? opts.workers : 10;
  const OUT_DIR = 'scratch/arena_sim/elite_kinburn';
  const LEVELS = [
    { lv: 1, band: 'none' },
    { lv: 30, band: 'steel' },
    { lv: 70, band: 'dragon' },
    { lv: 100, band: 'dawn' }
  ];
  const R8 = ['human', 'werewolf', 'grenouille', 'kinnatma', 'quansalbar', 'usaghito', 'shin', 'wose'];
  const SHORT = { human: 'Hum', werewolf: 'Were', grenouille: 'Gren', kinnatma: 'Kin', quansalbar: 'Quan', usaghito: 'Usag', shin: 'Shin', wose: 'Wose' };

  // ---- pinned engine (same as the elite showdown) ----
  const ENGINE_PATH = 'src/tools/arena_sim/arena_sim_v17.js';
  let engineSrc = await fs.readTextFile(ENGINE_PATH);
  if (engineSrc.indexOf('v397.0-luck-nerf') < 0) throw new Error('not the v17 engine: ' + ENGINE_PATH);
  const engineVersion = (engineSrc.match(/const VERSION = '([^']+)'/) || [0, 'unknown'])[1];

  // ---- in-memory patches (identical set to run_elite_top10.js) ----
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

  const baseBuildsRaw = await fs.readTextFile('scratch/arena_sim/results/base_builds.json');
  const BB0 = JSON.parse(baseBuildsRaw).builds;
  const kinChanges = BB0.kinnatma.map(function (b, bi) {
    return 'b' + bi + ': ' + (b.ench ? b.ench.id + (b.ench.greater ? '+' : '') : 'none') + ' fb=' + b.fb + ' -> fire+ fb=1';
  });
  const prevRoster = JSON.parse(await fs.readTextFile('scratch/arena_sim/elite_top10/elite_roster.json'));
  const roster = prevRoster.roster; // same 80 elites/tier as the elite showdown
  await fs.writeTextFile(OUT_DIR + '/elite_kinburn_roster.json', JSON.stringify({ seed: SEED, N: N, kinChanges: kinChanges, roster: roster }));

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
        // BURN-KIN: all kinnatma builds go fire-greater + fireball. Nothing else changes.
        for (var _bi = 0; _bi < BB.kinnatma.length; _bi++) {
          BB.kinnatma[_bi].fb = 1;
          BB.kinnatma[_bi].ench = { id: 'fire', greater: true };
        }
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
  const agg = {};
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
          const p = OUT_DIR + '/elite_kinburn_chunk_' + m.chunk + '_of_' + NWORKERS + '.json';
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

  // ---- summary + comparison vs previous elite run ----
  function wr(o) { return (o.w + o.d * 0.5) / Math.max(1, o.w + o.d + o.l); }
  const prev = JSON.parse(await fs.readTextFile('scratch/arena_sim/elite_top10/elite_summary.json'));
  const summary = { engine: ENGINE_PATH, version: engineVersion, seed: SEED, N: N, workers: NWORKERS, wallMs: wallMs, kinChanges: kinChanges, tiers: {} };
  for (let li = 0; li < LEVELS.length; li++) {
    const band = LEVELS[li].band, lv = LEVELS[li].lv;
    const A = agg[band], ros = roster[band];
    const perFighter = [];
    for (let ei = 0; ei < 80; ei++) {
      const r = ros[ei];
      const tot = A.fW[ei] + A.fD[ei] + A.fL[ei];
      perFighter.push({ ei: ei, gi: r.gi, race: r.race, bi: r.bi, si: r.si, w: A.fW[ei], d: A.fD[ei], l: A.fL[ei], winRate: (A.fW[ei] + A.fD[ei] * 0.5) / Math.max(1, tot) });
    }
    const perRace = {};
    for (let ri = 0; ri < 8; ri++) perRace[R8[ri]] = { w: 0, d: 0, l: 0 };
    for (let ei2 = 0; ei2 < 80; ei2++) {
      const pf = perFighter[ei2];
      perRace[pf.race].w += pf.w; perRace[pf.race].d += pf.d; perRace[pf.race].l += pf.l;
    }
    const raceMat = {};
    for (let a = 0; a < 8; a++) { raceMat[R8[a]] = {}; for (let b = 0; b < 8; b++) raceMat[R8[a]][R8[b]] = { w: 0, d: 0, l: 0, n: 0 }; }
    for (let pi = 0; pi < allPairs.length; pi++) {
      const pr = allPairs[pi];
      if (pr[0] !== band) continue;
      const ra = roster[band][pr[1]].race, rb = roster[band][pr[2]].race;
      const cell = raceMat[ra][rb];
      cell.w += pr[3]; cell.d += pr[4]; cell.l += pr[5]; cell.n += pr[3] + pr[4] + pr[5];
      if (ra !== rb) {
        const cell2 = raceMat[rb][ra];
        cell2.w += pr[5]; cell2.d += pr[4]; cell2.l += pr[3]; cell2.n += pr[3] + pr[4] + pr[5];
      }
    }
    const raceRank = Object.keys(perRace).sort(function (a, c) { return wr(perRace[c]) - wr(perRace[a]); });
    const fighterRank = perFighter.slice().sort(function (a, b) { return (b.winRate - a.winRate) || (b.w - a.w); });
    const bestPerRace = {};
    for (let ri2 = 0; ri2 < 8; ri2++) {
      const rc = R8[ri2];
      bestPerRace[rc] = perFighter.filter(function (f) { return f.race === rc; }).sort(function (a, b) { return (b.winRate - a.winRate) || (b.w - a.w); }).slice(0, 3);
    }
    const pk = prev.tiers[band].perRace.kinnatma, nk = perRace.kinnatma;
    summary.tiers[band] = {
      lv: lv, raceRank: raceRank, prevRaceRank: prev.tiers[band].raceRank, perRace: perRace, perFighter: perFighter,
      fighterRank: fighterRank.slice(0, 20), bestPerRace: bestPerRace, raceMat: raceMat,
      kinPrev: { w: pk.w, d: pk.d, l: pk.l, winRate: +wr(pk).toFixed(4) },
      kinNew: { w: nk.w, d: nk.d, l: nk.l, winRate: +wr(nk).toFixed(4) },
      kinDeltaPp: +((wr(nk) - wr(pk)) * 100).toFixed(2)
    };
  }
  summary.verify = {};
  for (let li2 = 0; li2 < LEVELS.length; li2++) {
    const band2 = LEVELS[li2].band;
    let n = 0;
    for (const pr of allPairs) if (pr[0] === band2) n++;
    const kk = summary.tiers[band2].kinNew;
    summary.verify[band2] = { pairs: n, kinGames: kk.w + kk.d + kk.l };
  }
  await fs.writeTextFile(OUT_DIR + '/elite_kinburn_summary.json', JSON.stringify(summary));

  // ---- markdown ----
  let md = '# Burn-kin elite re-run (v17, N=' + N + ')\n';
  md += '\nEngine: ' + ENGINE_PATH + ' (' + engineVersion + '), same patches as the elite showdown. Roster: same 80 elites/tier, same RNG stream — non-kin pairings are bit-identical, kin pairings differ ONLY by the kit change below. Wall ' + Math.round(wallMs / 1000) + 's.\n';
  md += '\nKin kit change (all 10 kinnatma base builds): ' + kinChanges.join('; ') + '\n';
  md += '\nNote: LV1 none band runs gearless (ench:null), so LV1 kin is unchanged by construction — LV1 is a control (expect ~identical).\n';
  for (let li3 = 0; li3 < LEVELS.length; li3++) {
    const bd = LEVELS[li3].band, t = summary.tiers[bd];
    md += '\n## LV' + t.lv + ' band=' + bd + '\n';
    md += 'Prev race order: ' + t.prevRaceRank.map(function (r) { return SHORT[r]; }).join('>') + '\n';
    md += 'New race order:  ' + t.raceRank.map(function (r) { return SHORT[r] + '(' + (wr(t.perRace[r]) * 100).toFixed(1) + '%)'; }).join(' ') + '\n';
    md += 'KIN: ' + (t.kinPrev.winRate * 100).toFixed(2) + '% (' + t.kinPrev.w + '-' + t.kinPrev.d + '-' + t.kinPrev.l + ') -> ' + (t.kinNew.winRate * 100).toFixed(2) + '% (' + t.kinNew.w + '-' + t.kinNew.d + '-' + t.kinNew.l + ')  delta ' + (t.kinDeltaPp >= 0 ? '+' : '') + t.kinDeltaPp + 'pp\n';
    md += 'Kin best: ' + t.bestPerRace.kinnatma.map(function (x) { return 'b' + x.bi + 's' + x.si + '(' + (x.winRate * 100).toFixed(1) + '%)'; }).join(' ') + '\n';
  }
  md += '\n## Verification (expect pairs=3240, kin games=200000 per tier)\n';
  for (let li4 = 0; li4 < LEVELS.length; li4++) {
    const bd2 = LEVELS[li4].band, v = summary.verify[bd2];
    md += bd2 + ': pairs=' + v.pairs + ', kin games=' + v.kinGames + '\n';
  }
  await fs.writeTextFile(OUT_DIR + '/elite_kinburn_report.md', md);

  return { ok: true, engine: ENGINE_PATH, version: engineVersion, pairings: allTasks.length, wallMs: wallMs, verify: summary.verify,
    kinDelta: Object.fromEntries(LEVELS.map(function (L) { return [L.band, summary.tiers[L.band].kinDeltaPp]; })) };
};
