/* src/tools/npc_monitor.js — live NPC movement / corpse-animation monitor.
   Answers: "which NPC teleports, when, and what code path did it?"
   Covers both reported symptoms:
     1. walkers (e.g. Chott Birchstead) stepping out then snapping back;
     2. corpses (e.g. Quod) replaying the fall-over animation (~0.5s cycle).

   No game code is modified: it polls G.npcs at 10Hz and installs temporary
   accessor watchers (hp/corpse/_deadAt/deadAt/deadUntil) on tracked NPCs so
   even inter-poll flickers are caught with a stack trace of the writer.

   Usage (devtools console or page_eval):
     NpcMonitor.start("Quod")      // track by name substring (also matches id/role)
     NpcMonitor.start()              // track all currently-loaded NPCs
     NpcMonitor.track("Chott")       // add another filter
     NpcMonitor.report()             // markdown summary -> string (copy it)
     NpcMonitor.events()             // raw event array
     NpcMonitor.stop()               // remove watchers + panel + timer
     NpcMonitor.toggle()             // show/hide the floating panel
*/
window.NpcMonitor = (() => {
  "use strict";
  const POLL_MS = 100;
  const TELEPORT_TILES = 1.5;   // per 100ms poll (>15 tiles/sec: impossible on foot)
  const BIG_SNAP_TILES = 12;    // the d>12 follow/schedule catch-up radius
  const MAX_EVENTS = 400;
  const WATCH_PROPS = ["hp", "corpse", "_deadAt", "deadAt", "deadUntil", "deadDay"];

  const tracked = new Map(); // id -> rec
  const filters = [];
  let timer = null, panel = null, logEl = null, tableEl = null, paused = false;
  let seq = 0;

  function now() { try { return performance.now(); } catch (e) { return Date.now(); } }
  function wall() { return new Date().toISOString().slice(11, 23); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }

  function gameNpcs() {
    try {
      const G = window.Game && window.Game.G;
      return (G && Array.isArray(G.npcs)) ? G.npcs : [];
    } catch (e) { return []; }
  }
  function schedInfo(n) {
    try {
      if (window.Schedule && window.Schedule.scheduleTarget) {
        const s = window.Schedule.scheduleTarget(n);
        if (s) return s.mode + (isFinite(s.x) && isFinite(s.y) ? (" @" + s.x.toFixed(1) + "," + s.y.toFixed(1)) : "");
      }
    } catch (e) {}
    return "?";
  }
  function shortStack(st) {
    try {
      const lines = String(st || "").split("\n").slice(1, 6);
      return lines.map(l => l.replace(/^\s*at\s+/, "").slice(0, 120)).join(" <- ");
    } catch (e) { return ""; }
  }

  function pushEvent(rec, type, detail) {
    seq++;
    const ev = { n: seq, t: wall(), id: rec ? rec.id : "-", name: rec ? rec.name : "-", type, detail: detail || "" };
    const G = window.Game && window.Game.G;
    try { (G._npcMonEvents = G._npcMonEvents || []).push(ev); } catch (e) {}
    // cap
    try {
      const arr = G._npcMonEvents;
      if (arr.length > MAX_EVENTS) arr.splice(0, arr.length - MAX_EVENTS);
    } catch (e) {}
    renderLog();
    return ev;
  }
  function allEvents() {
    try { return (window.Game.G._npcMonEvents) || []; } catch (e) { return []; }
  }

  // ---- property watchers: catch the writer, even between polls ----
  function installWatchers(rec) {
    const o = rec.obj;
    if (!o || o.__npcMonWatched) return;
    try { o.__npcMonWatched = true; } catch (e) { return; }
    rec.watchStore = {};
    for (const k of WATCH_PROPS) {
      let val;
      try { val = o[k]; } catch (e) { val = undefined; }
      rec.watchStore[k] = val;
      try {
        Object.defineProperty(o, k, {
          configurable: true, enumerable: true,
          get() { return rec.watchStore[k]; },
          set(nv) {
            const ov = rec.watchStore[k];
            rec.watchStore[k] = nv;
            // HP regenerates every tick (inn/sleep/aura): only report the
            // alive<->dead edge, never the regen noise in between.
            if (k === "hp") {
              const wasD = !(ov > 0), isD = !(nv > 0);
              if (wasD !== isD) pushEvent(rec, isD ? "DIED" : "REVIVED?",
                "hp from " + fmtV(ov) + " to " + fmtV(nv) + " | " + shortStack(new Error().stack));
              return;
            }
            if (!Object.is(ov, nv)) {
              pushEvent(rec, "set:" + k, "from " + fmtV(ov) + " to " + fmtV(nv) + " | " + shortStack(new Error().stack));
              // animation-restart smoking gun: _deadAt cleared while staying dead
              if (k === "_deadAt" && deadish(rec.watchStore.hp, rec.watchStore.corpse) && !rec.watchStore._deadAt) {
                pushEvent(rec, "ANIM-RESET?", "_deadAt cleared while hp=" + fmtV(rec.watchStore.hp) + " corpse=" + fmtV(rec.watchStore.corpse) + " -> fall replays");
              }
            }
          }
        });
      } catch (e) { /* frozen/sealed object: fall back to polling */ }
    }
  }
  function removeWatchers(rec) {
    const o = rec.obj;
    if (!o || !o.__npcMonWatched) return;
    try {
      for (const k of WATCH_PROPS) {
        let v;
        try { v = rec.watchStore ? rec.watchStore[k] : o[k]; } catch (e) { v = undefined; }
        try { delete o[k]; } catch (e) {}
        try { o[k] = v; } catch (e) {}
      }
      try { delete o.__npcMonWatched; } catch (e) {}
    } catch (e) {}
  }
  function fmtV(v) {
    if (v === undefined) return "undef";
    if (v === null) return "null";
    if (typeof v === "number") return Number.isFinite(v) ? String(Math.round(v * 100) / 100) : String(v);
    return String(v);
  }
  function deadish(hp, corpse) {
    try { return (hp <= 0) || !!corpse; } catch (e) { return !!corpse; }
  }

  // ---- tracking ----
  function matchFilter(n, f) {
    if (!f) return true;
    f = String(f).toLowerCase();
    try {
      return String(n.name || "").toLowerCase().includes(f) ||
        String(n.id || "").toLowerCase().includes(f) ||
        String(n.role || "").toLowerCase().includes(f);
    } catch (e) { return false; }
  }
  function sweep() {
    // adopt newly matching NPCs (chunk streaming loads more over time)
    const list = gameNpcs();
    for (const n of list) {
      if (!n || !n.id) continue;
      if (tracked.has(n.id)) continue;
      if (filters.length && !filters.some(f => matchFilter(n, f))) continue;
      const rec = {
        id: n.id, name: n.name || n.id, obj: n,
        last: null, stuckAcc: 0, lastSched: null, lastGuild: null,
      };
      tracked.set(n.id, rec);
      installWatchers(rec);
      pushEvent(rec, "track", "now watching " + (n.role || "?") + " hp=" + fmtV(n.hp) + " corpse=" + fmtV(n.corpse));
    }
    // notice replacements (same id, different object identity)
    for (const n of list) {
      if (!n || !n.id || !tracked.has(n.id)) continue;
      const rec = tracked.get(n.id);
      if (rec.obj !== n) {
        pushEvent(rec, "REF-SWAPPED", "G.npcs object identity changed (refreshNpcCache/allNpcs re-read?) — old x,y may be stale");
        try { removeWatchers(rec); } catch (e) {}
        rec.obj = n;
        installWatchers(rec);
      }
    }
  }

  function sample(rec) {
    const n = rec.obj;
    if (!n) return;
    // re-resolve: refreshNpcCache rebuilds the G.npcs array (same refs normally)
    const list = gameNpcs();
    const cur = list.find(x => x && x.id === rec.id);
    if (cur && cur !== rec.obj) {
      pushEvent(rec, "REF-SWAPPED", "array now holds a different object for this id");
      try { removeWatchers(rec); } catch (e) {}
      rec.obj = cur;
      installWatchers(rec);
    }
    const o = rec.obj;
    let x, y, hp, corpse, dat, dunt, dday, moving, sleeping;
    try {
      x = o.x; y = o.y; hp = o.hp; corpse = o.corpse;
      dat = o._deadAt; dunt = o.deadUntil; dday = o.deadDay;
      moving = !!o.moving; sleeping = !!o.sleeping;
    } catch (e) { return; }
    const sched = schedInfo(o);
    let guild = "";
    try { guild = o.guildComm ? (o.guildComm.stage + "@" + (o.guildComm.tx | 0) + "," + (o.guildComm.ty | 0)) : "-"; } catch (e) { guild = "?"; }
    let host = "";
    try { host = (o.hostLockUntil && Date.now() < o.hostLockUntil) ? ("lock→" + o.hostTx + "," + o.hostTy) : "-"; } catch (e) { host = "?"; }
    let walk = "";
    try {
      const G = window.Game;
      walk = (G && G.npcWalkable) ? (G.npcWalkable(o, x, y) ? "ok" : "SOLID") : "?";
    } catch (e) { walk = "?"; }
    let homeD = "";
    try { homeD = (o.homeGx != null) ? Math.hypot(x - o.homeGx, y - o.homeGy).toFixed(2) : "nohome"; } catch (e) { homeD = "?"; }

    const s = { t: now(), x, y, hp, corpse, dat, dunt, moving, sleeping, sched, guild, host };
    const p = rec.last;
    rec.last = s;
    if (!p) return;

    // --- teleport detection ---
    if (isFinite(p.x) && isFinite(p.y) && isFinite(x) && isFinite(y)) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d >= TELEPORT_TILES) {
        let cause = "unknown";
        try {
          if (host !== "-") cause = "host-authoritative snap/glide (MP joiner path)";
          else if (guild !== "-" && guild !== "?") cause = "guild commission travel (Guild.tick) vs schedule AI?";
          else if (/sleep|work/.test(sched)) cause = "schedule snap? (schedStep far/stuck pop -> " + sched + ")";
          else cause = "schedule/wander/home-leash fight? mode=" + sched;
          if (d >= BIG_SNAP_TILES) cause += " [BIG ≥12: catch-up/far-player/host snap]";
        } catch (e) {}
        pushEvent(rec, d >= BIG_SNAP_TILES ? "TELEPORT-BIG" : "teleport",
          "moved " + d.toFixed(2) + " tiles in ~" + POLL_MS + "ms (" +
          Number(p.x).toFixed(2) + "," + Number(p.y).toFixed(2) + " -> " +
          Number(x).toFixed(2) + "," + Number(y).toFixed(2) + ") cause? " + cause +
          " | sched=" + sched + " guild=" + guild + " host=" + host);
      }
    }
    // --- life/death edges (also caught by watchers with stacks; poll is backup) ---
    const wasDead = (p.hp <= 0), isDead = (hp <= 0);
    if (wasDead !== isDead) pushEvent(rec, isDead ? "DIED" : "REVIVED?",
      "hp " + fmtV(p.hp) + " -> " + fmtV(hp) + " corpse " + fmtV(p.corpse) + "->" + fmtV(corpse));
    if (!!p.corpse !== !!corpse) pushEvent(rec, "corpse-flip", fmtV(p.corpse) + " -> " + fmtV(corpse));
    // --- animation restart while staying dead (the Quod symptom) ---
    if (wasDead && isDead) {
      const hadTimer = !!p.dat, hasTimer = !!dat;
      if (hadTimer && !hasTimer) pushEvent(rec, "ANIM-RESET", "_deadAt cleared while continuously dead (hp " + fmtV(hp) + ") -> death-fall replays from upright");
      else if (hadTimer && hasTimer && dat > p.dat + 50 && (now() - dat) < 200)
        pushEvent(rec, "ANIM-RESTART", "_deadAt re-stamped while continuously dead -> fall replays");
    }
    if (p.dunt !== dunt) pushEvent(rec, "deadUntil", fmtV(p.dunt) + " -> " + fmtV(dunt));
    // --- stuck (mirrors the game's own 3s detector) ---
    if (moving && isFinite(p.x) && isFinite(x)) {
      const stepped = Math.hypot(x - p.x, y - p.y);
      if (stepped < 0.02) rec.stuckAcc += POLL_MS / 1000;
      else rec.stuckAcc = 0;
      if (rec.stuckAcc >= 3 && !rec.stuckLogged) {
        rec.stuckLogged = true;
        pushEvent(rec, "STUCK?", "moving=true but <0.02 tiles/poll for 3s+ | sched=" + sched + " walkHere=" + walk + " homeDist=" + homeD + " guild=" + guild);
      }
      if (rec.stuckAcc === 0) rec.stuckLogged = false;
    } else rec.stuckAcc = 0;
    if (rec.lastSched !== sched) {
      if (rec.lastSched !== null) pushEvent(rec, "sched", rec.lastSched + " -> " + sched);
      rec.lastSched = sched;
    }
    if (rec.lastGuild !== guild) {
      if (rec.lastGuild !== null) pushEvent(rec, "guild", rec.lastGuild + " -> " + guild);
      rec.lastGuild = guild;
    }
    rec.live = { x, y, hp, corpse, sched, guild, host, walk, homeD, moving, sleeping };
  }

  function poll() {
    if (paused) return;
    try { sweep(); } catch (e) {}
    for (const rec of tracked.values()) {
      try { sample(rec); } catch (e) {}
    }
    renderTable();
  }

  // ---- panel ----
  function ensurePanel() {
    if (panel) return;
    panel = document.createElement("div");
    panel.id = "npcMonPanel";
    panel.style.cssText = "position:fixed;right:8px;bottom:8px;width:430px;max-width:94vw;max-height:60vh;display:flex;flex-direction:column;background:rgba(8,10,12,0.95);border:1px solid #7fc4ff;border-radius:10px;color:#d0f0ff;font:12px/1.4 monospace;z-index:9999;box-shadow:0 4px 24px rgba(0,0,0,0.6);";
    panel.innerHTML =
      '<div style="display:flex;gap:6px;align-items:center;padding:6px 8px;border-bottom:1px solid #2a3644;">' +
      '<b>👁 NPC monitor</b><span id="npcMonCount" style="opacity:0.7"></span>' +
      '<span style="flex:1"></span>' +
      '<button id="npcMonPause" title="pause polling">⏸</button>' +
      '<button id="npcMonCopy" title="copy markdown report">📋</button>' +
      '<button id="npcMonClear" title="clear events">🧹</button>' +
      '<button id="npcMonHide" title="hide (keeps tracking)">–</button>' +
      '<button id="npcMonStop" title="stop + remove watchers">✕</button></div>' +
      '<div style="display:flex;gap:6px;padding:6px 8px;border-bottom:1px solid #2a3644;">' +
      '<input id="npcMonFilter" placeholder="name/id/role filter, e.g. Quod" style="flex:1;background:#0d141b;color:#fff;border:1px solid #3a4a5a;border-radius:6px;padding:4px 6px;font:12px monospace;">' +
      '<button id="npcMonWatch">watch</button></div>' +
      '<div id="npcMonTable" style="padding:4px 8px;overflow-x:auto;border-bottom:1px solid #2a3644;max-height:30vh;overflow-y:auto;"></div>' +
      '<ol id="npcMonLog" style="margin:0;padding:4px 8px 4px 26px;overflow-y:auto;flex:1;min-height:80px;"></ol>';
    document.body.appendChild(panel);
    tableEl = panel.querySelector("#npcMonTable");
    logEl = panel.querySelector("#npcMonLog");
    const q = (s) => panel.querySelector(s);
    q("#npcMonHide").onclick = () => { panel.style.display = "none"; };
    q("#npcMonStop").onclick = () => api.stop();
    q("#npcMonClear").onclick = () => { try { window.Game.G._npcMonEvents = []; } catch (e) {} renderLog(); };
    q("#npcMonPause").onclick = (e) => { paused = !paused; e.target.textContent = paused ? "▶" : "⏸"; };
    q("#npcMonCopy").onclick = async () => {
      const txt = api.report();
      try { await navigator.clipboard.writeText(txt); toast("NPC report copied (" + txt.length + " chars)"); }
      catch (e) { console.log(txt); toast("clipboard blocked — report in console"); }
    };
    q("#npcMonWatch").onclick = () => { const v = q("#npcMonFilter").value; if (v) api.track(v); q("#npcMonFilter").value = ""; };
    // floating show button (created once)
    if (!document.getElementById("npcMonShow")) {
      const b = document.createElement("button");
      b.id = "npcMonShow";
      b.textContent = "👁 NPC";
      b.title = "NPC monitor (movement + corpse animation)";
      b.style.cssText = "position:fixed;right:8px;bottom:8px;z-index:9998;background:rgba(10,16,24,0.85);color:#fff;border:1px solid #7fc4ff;border-radius:8px;padding:6px 9px;font-size:13px;cursor:pointer;display:none;";
      b.onclick = () => { if (panel) panel.style.display = ""; };
      document.body.appendChild(b);
    }
    renderLog();
  }
  function toast(msg) {
    try { if (window.UI && window.UI.toast) window.UI.toast(msg, 2500); } catch (e) {}
  }
  function renderTable() {
    if (!panel || !tableEl || panel.style.display === "none") return;
    try {
      let h = "<table style='border-collapse:collapse;width:100%'><tr style='opacity:0.6'><th align=left>who</th><th align=left>pos</th><th>hp</th><th>corpse</th><th align=left>mode</th></tr>";
      for (const rec of tracked.values()) {
        const L = rec.live || {};
        h += "<tr><td>" + esc(String(rec.name).slice(0, 18)) + "</td><td>" +
          (isFinite(L.x) ? Number(L.x).toFixed(1) + "," + Number(L.y).toFixed(1) : "?") + "</td><td align=center>" +
          esc(fmtV(L.hp)) + "</td><td align=center>" + (L.corpse ? "💀" : "·") + "</td><td>" + esc(String(L.sched || "")) + "</td></tr>";
      }
      h += "</table>";
      tableEl.innerHTML = h;
      const c = panel.querySelector("#npcMonCount");
      if (c) c.textContent = tracked.size + " tracked · " + allEvents().length + " events";
    } catch (e) {}
  }
  function renderLog() {
    if (!panel || !logEl || panel.style.display === "none") return;
    try {
      const evs = allEvents().slice(-40);
      logEl.innerHTML = evs.map(e =>
        "<li><b>" + esc(e.t) + "</b> [" + esc(e.type) + "] <b>" + esc(String(e.name).slice(0, 20)) +
        "</b> " + esc(e.detail).slice(0, 220) + "</li>").join("");
      logEl.scrollTop = logEl.scrollHeight;
    } catch (e) {}
  }

  const api = {
    start(f) {
      ensurePanel();
      panel.style.display = "";
      const sh = document.getElementById("npcMonShow");
      if (sh) sh.style.display = "none";
      if (f) api.track(f);
      if (!timer) timer = setInterval(poll, POLL_MS);
      try { sweep(); } catch (e) {}
      toast("👁 monitoring " + tracked.size + " NPCs (10Hz)");
      return tracked.size;
    },
    track(f) {
      if (f && !filters.includes(f)) filters.push(String(f));
      ensurePanel();
      panel.style.display = "";
      if (!timer) timer = setInterval(poll, POLL_MS);
      try { sweep(); } catch (e) {}
      return tracked.size;
    },
    stop() {
      try { if (timer) clearInterval(timer); } catch (e) {}
      timer = null;
      for (const rec of tracked.values()) { try { removeWatchers(rec); } catch (e) {} }
      tracked.clear();
      filters.length = 0;
      try { if (panel) panel.remove(); } catch (e) {}
      panel = null;
      const sh = document.getElementById("npcMonShow");
      if (sh) sh.remove();
      try { if (window.Game && window.Game.G) window.Game.G._npcMonEvents = []; } catch (e) {}
    },
    toggle() {
      ensurePanel();
      panel.style.display = (panel.style.display === "none") ? "" : "none";
    },
    events() { return allEvents().slice(); },
    report() {
      const evs = allEvents();
      let out = "# NPC monitor report (" + new Date().toISOString() + ")\n";
      out += "tracked: " + [...tracked.values()].map(r => r.name + " [" + r.id + "]").join(", ") + "\n\n";
      for (const r of tracked.values()) {
        const L = r.live || {};
        out += "## " + r.name + " [" + r.id + "]\n";
        try {
          const o = r.obj;
          out += "- role=" + o.role + " pos=" + o.x + "," + o.y + " gx,gy=" + o.gx + "," + o.gy +
            " home=" + o.homeGx + "," + o.homeGy + " hp=" + o.hp + "/" + o.maxHp + " corpse=" + o.corpse +
            " _deadAt=" + o._deadAt + " deadAt=" + o.deadAt + " deadUntil=" + o.deadUntil + " deadDay=" + o.deadDay +
            " moving=" + o.moving + " sleeping=" + o.sleeping + " guild=" + JSON.stringify(o.guildComm || null) +
            " hostLockUntil=" + o.hostLockUntil + " hostTx,Ty=" + o.hostTx + "," + o.hostTy + "\n";
        } catch (e) { out += "- (unreadable)\n"; }
        out += "- live: " + JSON.stringify(L) + "\n";
      }
      out += "\n## events (" + evs.length + ")\n";
      for (const e of evs) out += "- " + e.t + " [" + e.type + "] " + e.name + " " + e.detail + "\n";
      return out;
    }
  };
  return api;
})();
