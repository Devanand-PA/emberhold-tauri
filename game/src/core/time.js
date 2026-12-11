/* Time: single authority for gameplay timestamps. window.Time
   All combat/status/movement durations run on the SESSION clock
   (performance.now, ms since page load). That clock resets to ~0 on every
   page load, so an absolute timestamp must NEVER survive a save/load cycle:
   a value baked in the old session sits thousands of seconds in the future
   of the new one and reads as "still active" (stuck root, phantom guard,
   permanent slow...). Rule: persist remaining intentions (cooldowns wiped,
   corpses on the wall clock), never session absolutes.
   Date.now (wall clock) is for record-keeping only: quest history, corpse
   rot, MP locks, shop/inn real-time jobs. Never compare the two clocks. */
window.Time = (() => {
  function nowMs() { try { return performance.now(); } catch (e) { return Date.now(); } }
  function nowSec() { return nowMs() / 1000; }
  function wallMs() { return Date.now(); }
  function afterMs(ms) { return nowMs() + Math.max(0, +ms || 0); }
  function afterSec(s) { return nowSec() + Math.max(0, +s || 0); }
  // live read with stale-future healing: an `until` more than maxAhead past
  // now can only be a previous session's stamp (every legit duration is far
  // shorter) — drop it and report expired instead of pinning the victim.
  function liveMs(until, maxAheadMs) {
    try {
      const u = +until || 0;
      if (!(u > 0)) return false;
      const n = nowMs();
      if (u - n > Math.max(1, +maxAheadMs || 0)) return false;
      return n < u;
    } catch (e) { return false; }
  }
  function liveSec(until, maxAheadSec) {
    try {
      const u = +until || 0;
      if (!(u > 0)) return false;
      const n = nowSec();
      if (u - n > Math.max(0.001, +maxAheadSec || 0)) return false;
      return n < u;
    } catch (e) { return false; }
  }
  // remaining time, clamped >= 0; heals stale-future stamps on the owner.
  function leftMs(ent, key, maxAheadMs) {
    try {
      const u = +(ent && ent[key]) || 0;
      if (!(u > 0)) return 0;
      const n = nowMs(), cap = Math.max(1, +maxAheadMs || 0);
      if (u - n > cap) { try { ent[key] = 0; } catch (e) {} return 0; }
      return Math.max(0, u - n);
    } catch (e) { return 0; }
  }
  function leftSec(ent, key, maxAheadSec) {
    try {
      const u = +(ent && ent[key]) || 0;
      if (!(u > 0)) return 0;
      const n = nowSec(), cap = Math.max(0.001, +maxAheadSec || 0);
      if (u - n > cap) { try { ent[key] = 0; } catch (e) {} return 0; }
      return Math.max(0, u - n);
    } catch (e) { return 0; }
  }
  // cosmetic flash stamps (profile chips): only trust near-term futures.
  function fresh(until, maxMs) {
    try {
      const u = +until || 0, n = nowMs();
      return typeof u === "number" && u > n && (u - n) <= Math.max(1, +maxMs || 0);
    } catch (e) { return false; }
  }
  // Volatile session-clocked fields (zeroed on save AND load). Suffix _S =
  // seconds clock (performance.now()/1000), _MS = ms clock (performance.now).
  // Wall-clock persistence (deadUntil/deadAt/deadDay/hostLockUntil/lastSeen)
  // and countdown numbers (atkCd/atkDur) are NOT volatile — never list them.
  const VOLATILE_SEC = ["parryUntil", "parryCdUntil", "reflectUntil",
    "shallowRootUntil", "shallowGuardUntil", "aidCd"];
  const VOLATILE_MS = ["slowUntil", "burnUntil", "hostileUntil", "hurtUntil",
    "atkUntil", "_deadAt", "_statusFlashUntil", "_statusFlashColor",
    "crackSpdUntil", "spinUntil", "pushedUntil", "tameOfferUntil",
    "_lastMoveT", "_focusWarnT", "_heavWarnCd", "_quanImmuneUntil",
    "_raceHumanGuardUntil", "_grenouilleSpdUntil", "freezeUntil",
    "_raceHumanAt", "_raceKinnaAt", "_raceShinAt", "_raceMeadowAt",
    "_raceWoseFlash", "_raceHumanFlash", "_raceKinnaFlash", "_raceKinnaSurgeFlash"];
  // Sane-ahead caps (generous over every legit duration): reads beyond these
  // are previous-session stamps. Mirrors VOLATILE_* units.
  const CAP_SEC = { parryUntil: 5, parryCdUntil: 30, reflectUntil: 30,
    shallowRootUntil: 5, shallowGuardUntil: 10, aidCd: 60 };
  const CAP_MS = { slowUntil: 60000, burnUntil: 120000, hostileUntil: 300000,
    hurtUntil: 30000, atkUntil: 30000, _deadAt: 60000, _statusFlashUntil: 30000,
    _statusFlashColor: 30000, crackSpdUntil: 600000, spinUntil: 30000,
    pushedUntil: 60000, tameOfferUntil: 120000, _lastMoveT: 600000,
    _focusWarnT: 600000, _heavWarnCd: 60000, _quanImmuneUntil: 600000,
    _raceHumanGuardUntil: 60000, _grenouilleSpdUntil: 60000, freezeUntil: 120000,
    _raceHumanAt: 600000, _raceKinnaAt: 600000, _raceShinAt: 600000,
    _raceMeadowAt: 60000, _raceWoseFlash: 30000, _raceHumanFlash: 30000,
    _raceKinnaFlash: 30000, _raceKinnaSurgeFlash: 30000 };
  function zeroVolatile(ent) {
    if (!ent || typeof ent !== "object") return ent;
    try {
      for (const k of VOLATILE_SEC) { try { if (ent[k]) ent[k] = 0; } catch (e) {} }
      for (const k of VOLATILE_MS) { try { if (ent[k]) ent[k] = 0; } catch (e) {} }
      try { if (ent.shallowGuardPool) ent.shallowGuardPool = 0; } catch (e) {}
      try { ent.techFocus = null; } catch (e) {}
      try { ent.waveRide = null; } catch (e) {}
      try { ent.feint = null; } catch (e) {}
      try { ent.tameOffer = false; } catch (e) {}
      try { ent.cooldowns = {}; } catch (e) {}
      try { ent.buffs = {}; } catch (e) {}
      try { ent.status = {}; } catch (e) {}
      try { ent.spinDur = 0; ent.spinTurns = 0; } catch (e) {}
      try { ent.hurtAng = 0; ent.atkKind = null; ent.atkDur = 0; } catch (e) {}
      try { ent.targetRef = null; } catch (e) {}
    } catch (e) {}
    return ent;
  }
  // Save-time: volatile timers never persist (fresh on load).
  function stripTimers(ent) {
    if (!ent || typeof ent !== "object") return ent;
    try {
      const c = ent;
      zeroVolatile(c);
      try {
        if (Array.isArray(c.tames)) for (const t of c.tames) {
          if (t && typeof t === "object") zeroVolatile(t);
        }
      } catch (eT) {}
    } catch (e) {}
    return ent;
  }
  // Load-time: legacy saves already carry stale absolutes — drop any volatile
  // stamp sitting impossibly far in the future, plus any unknown *Until key
  // that isn't intentional wall-clock persistence.
  const KEEP_UNTIL = { deadUntil: 1, hostLockUntil: 1 };
  function sanitizeTimers(ent) {
    if (!ent || typeof ent !== "object") return ent;
    try {
      const ns = nowSec(), nm = nowMs();
      for (const k of VOLATILE_SEC) {
        try {
          const u = +ent[k] || 0;
          if (u && (u - ns > (CAP_SEC[k] || 30))) ent[k] = 0;
        } catch (e) {}
      }
      for (const k of VOLATILE_MS) {
        try {
          const u = +ent[k] || 0;
          if (u && (u - nm > (CAP_MS[k] || 60000))) ent[k] = 0;
        } catch (e) {}
      }
      // unknown future *Until keys from older/newer code: previous-session
      // stamps read as eternal. Wall-clock persistence is allowlisted.
      try {
        for (const k of Object.keys(ent)) {
          if (k === "cooldowns" || k === "buffs" || k === "status") continue;
          if (k.slice(-5) !== "Until" || KEEP_UNTIL[k]) continue;
          if (VOLATILE_SEC.indexOf(k) >= 0 || VOLATILE_MS.indexOf(k) >= 0) continue;
          const u = +ent[k] || 0;
          if (u > 1e9) continue; // wall-clock stamp, not a session stamp
          if (u - nm > 600000 || u / 1000 - ns > 600) {
            try { ent[k] = 0; } catch (e2) {}
          }
        }
      } catch (e) {}
      try {
        if (ent.cooldowns && typeof ent.cooldowns === "object") {
          for (const k of Object.keys(ent.cooldowns)) {
            try {
              const u = +ent.cooldowns[k] || 0;
              if (u && (u - ns > 3600)) ent.cooldowns[k] = 0;
            } catch (e2) {}
          }
        }
      } catch (e) {}
      try {
        if (ent.status && typeof ent.status === "object") {
          for (const k of Object.keys(ent.status)) {
            try {
              const s = ent.status[k];
              const u = s && +s.until;
              if (u && (u - nm > 600000)) delete ent.status[k];
            } catch (e2) {}
          }
        }
      } catch (e) {}
      try {
        if (ent.techFocus && ent.techFocus.releaseAt) {
          const r = +ent.techFocus.releaseAt || 0;
          if (r && (r - nm > 60000)) ent.techFocus = null;
        }
      } catch (e) {}
      // An orphaned catch-pool (guard window died with the old page) pays out
      // to nothing — drop it only when the guard is impossibly far-future
      // (previous session) or long past (its release timeout died with the
      // old page). A live or just-expired window is never touched: the
      // pending riposte still owns it.
      try {
        const g = +ent.shallowGuardUntil || 0;
        if (g && ent.shallowGuardPool) {
          if ((g - ns > (CAP_SEC.shallowGuardUntil || 10)) || (nm - g * 1000 > 30000)) {
            ent.shallowGuardPool = 0;
          }
        }
      } catch (e) {}
    } catch (e) {}
    return ent;
  }
  return { nowMs, nowSec, wallMs, afterMs, afterSec,
    liveMs, liveSec, leftMs, leftSec, fresh,
    VOLATILE_SEC, VOLATILE_MS, CAP_SEC, CAP_MS,
    stripTimers, sanitizeTimers, zeroVolatile };
})();
