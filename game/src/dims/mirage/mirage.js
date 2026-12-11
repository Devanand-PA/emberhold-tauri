/* Mirage castles + the Mirage Dancer (window.Mirage).
 * v29: desert-surface POIs (type "mirage", dungeonId `d_cx_cy_M`) shimmer on
 * the sand. From afar they render as a great golden castle; within ~5 tiles the
 * veil drops (nothing there — it was never there). From 6 PM to 6 AM E
 * steps INTO the shimmer: a single-floor great-halls delve (theme "mirage",
 * depth fixed 4) shaped like a large castle, where the Mirage Dancer waits.
 * She never attacks first: E heals the hero fully (HP/MP + all statuses) and
 * opens her dialogue. She offers one gift (mythril-band gear or a spell tome
 * up to cataclysm). Take it and she asks the hero to stay forever:
 *   stay   -> she KEEPS you: you wake inside, and every way out (stairs,
 *             portal, travel, hearth — death just starts the hunt) is veiled
 *             shut until you ask HER to let you out.
 *   ask out-> she releases you on the spot — and turns hostile: the hunt.
 *   leave  -> she turns hostile on the spot.
 * Refuse the gift outright, strike her, walk out of the castle after taking
 * the gift, or die escaping while kept -> hostile. Hostile, she hunts the hero into the
 * overworld, folding through the air to the hero's side (teleport catch-up
 * like a party member) until she is killed. Far from her castle her power
 * wanes (weakened pursuit body at the hero's level); inside, she is a full
 * tier-4 warlord (boss lv ~50).
 */
window.Mirage = (() => {
  const KIND = "mirage_dancer";
  // render veil: nearer than this the castle simply isn't drawn.
  // The camera only spans ~7 tiles each way, so the veil sits at 5: the
  // whole 5-wide mass fills the screen on approach, then dissolves away.
  const VEIL_R = 5;
  // day fade zone: full shimmer at VEIL_R + FADE_W, fully gone at VEIL_R.
  // The castle melts into blowing sand across ~8 tiles of approach, and
  // rebuilds out of the sand across the same stretch on the way out —
  // no popping at the veil edge (alpha hits exactly 0 there, seamless
  // with the md < veil cull in game.js).
  const FADE_W = 8;
  // how often the stalker folds to the hero (s) + leash before folding
  const STALK_FOLD_S = 4, STALK_LEASH = 14;

  function G() { try { return window.Game && window.Game.G; } catch (e) { return null; } }
  function P() { try { const g = G(); return g ? g.player : null; } catch (e) { return null; } }
  function isNight() { try { return window.Game && window.Game.isNight ? window.Game.isNight() : false; } catch (e) { return false; } }
  // The shimmer opens 6 PM – 6 AM (not the 8 PM – 6 AM night): dusk and dawn
  // belong to her too. Entry, E prompt and render all share this window.
  function mirageOpen() {
    try {
      if (window.Game && window.Game.dayHour) {
        const h = window.Game.dayHour();
        return h >= 18 || h < 6;
      }
      return isNight();
    } catch (e) { return false; }
  }
  // Trapped by staying: accepted her invitation, not yet released. The veils
  // hold every exit until she lets you out (which turns her hostile).
  function isKept(p) {
    try {
      p = p || P();
      if (!p || !p.inDungeon) return false;
      if (!isMirageDelve()) return false;
      return mi(p).state === "kept";
    } catch (e) { return false; }
  }

  function isMirageBase(baseId) { try { return /_M$/.test(String(baseId || "")); } catch (e) { return false; } }
  function isMirageDelve() {
    try {
      const g = G();
      if (!g || !g.dungeon) return false;
      if (g.dungeon.theme === "mirage") return true;
      return isMirageBase(g.dungeon.baseId || g.player.inDungeon);
    } catch (e) { return false; }
  }
  // per-hero dancer saga state (saved on the player record)
  function mi(p) {
    try {
      p = p || P();
      if (!p) return { state: "none" };
      if (!p.mirage || typeof p.mirage !== "object") p.mirage = { state: "none", base: null };
      return p.mirage;
    } catch (e) { return { state: "none" }; }
  }

  // ---------- overworld POI: entering ----------
  async function enterMirage(poi, chunk) {
    try {
      const p = P();
      if (!p || !poi || poi.taken) return;
      if (p.hp <= 0) return;
      if (!mirageOpen()) { try { window.UI.toast("🏰 Heat-shimmer on the dunes — gone when you look straight at it. Perhaps, after dusk… (the shimmer opens 6 PM – 6 AM)", 3500); } catch (e) {} return; }
      try { window.Sfx.stairs(); } catch (e) {}
      try { window.UI.toast("🏰 You step INTO the shimmer — stone underfoot where no stone should be…", 4000); } catch (e2) {}
      await window.Game.travelDungeonTo(window.Game.dungeonBaseOf(poi.dungeonId), 1);
    } catch (e) {}
  }

  // ---------- dungeon: dancer placement ----------
  function liveDancer(did) {
    try {
      const g = G();
      if (!g) return null;
      for (const m of (g.mobs || [])) {
        if (m && m.kind === KIND && !m.corpse && m.hp > 0 && (!did || m.dungeonId === did)) return m;
      }
    } catch (e) {}
    return null;
  }
  function onEnterFloor() {
    try {
      const g = G(), p = P();
      if (!g || !g.dungeon || !p) return false;
      if (!isMirageDelve()) return false;
      if (g.dungeon.theme !== "mirage") { try { g.dungeon.theme = "mirage"; } catch (e) {} }
      const st = mi(p).state;
      if (st === "dead" || st === "peace") return false; // empty castle now
      if (liveDancer(g.dungeon.id)) { try { g.bossSpawned = true; } catch (e) {} return true; }
      // Near-gate (v325 fix): she only takes the floor when someone is close
      // enough to meet her. Placing her on entry put her 100+ tiles from the
      // stairs, and the 45-tile boss cull then deleted her long before the
      // hero walked over — bossSpawned stayed true, so she never came back
      // (the empty throne room). Same 20-tile rule as every other warlord.
      try {
        const bp = g.dungeon.bossPos || null;
        if (bp) {
          let near = false;
          try {
            const dx = (p.x || 0) - bp.x, dy = (p.y || 0) - bp.y;
            if (dx * dx + dy * dy < 22 * 22) near = true;
          } catch (e) { near = true; }
          if (!near) {
            try {
              if (window.MP && window.MP.M && window.MP.M.active && window.MP.getRemotes) {
                const myDid = g.dungeon.id;
                for (const r of (window.MP.getRemotes() || [])) {
                  if (!r || !r.dun || !isFinite(+r.x) || !isFinite(+r.y)) continue;
                  try { if (myDid && r.dId && String(r.dId) !== String(myDid)) continue; } catch (e) {}
                  const dx = (+r.x) - bp.x, dy = (+r.y) - bp.y;
                  if (dx * dx + dy * dy < 22 * 22) { near = true; break; }
                }
              }
            } catch (e) {}
          }
          if (!near) return false;
        }
      } catch (e) {}
      const lv = Math.max(1, window.Game.bossLevelFor(4));
      const m = window.Entities.makeMob(KIND, lv, 120, 4);
      let bx = g.dungeon.bossPos.x, by = g.dungeon.bossPos.y;
      try {
        const s = window.Game.nearWalkable(bx, by);
        if (s) { bx = s.x; by = s.y; }
      } catch (e) {}
      m.x = bx; m.y = by; m.homeX = bx; m.homeY = by;
      m.hp = m.maxHp; m.mp = m.maxMp;
      m.dungeonId = g.dungeon.id;
      m.isBoss = true;
      m.mirageDancer = true;
      try { if (window.MP && window.MP.M && window.MP.M.active && window.MP.M.hash) m.ownerHash = String(window.MP.M.hash).toLowerCase(); } catch (e) {}
      if (st === "hostile") {
        // returned to a fight still owed: no courtesy, steel out
        m.mirageCalm = false; m.mirageHostile = true;
        try { m.targetId = "player"; m.targetRef = p; m.hostileUntil = performance.now() + 30000; m.aggro = true; } catch (e) {}
      } else {
        // she waits, serene — docile drift, no hunt, no tricks (see guards)
        m.mirageCalm = true; m.mirageHostile = false;
        try { m.targetId = null; m.targetRef = null; m.hostileUntil = 0; m.aggro = false; } catch (e) {}
      }
      m.bossT = 4 + Math.random() * 3; m.bossT2 = 9 + Math.random() * 4;
      m.phase = 0; m.bossEnraged = false; m.strikes = null;
      g.mobs.push(m);
      g.bossSpawned = true; // the castle's lord is placed — no generic wake
      if (st === "hostile") {
        try { window.UI.toast(`💃 "Back again, oathbreaker? Then DANCE."`, 3500); } catch (e) {}
        try { window.Game.addDmgNum(m.x, m.y - 0.5, "!", "#e88bb0"); } catch (e2) {}
      }
      return true;
    } catch (e) { return false; }
  }

  // ---------- dialogue ----------
  function dancerPseudo(m) {
    try {
      return {
        id: "mirage_dancer_" + ((G() && G().dungeon && G().dungeon.id) || "wild"),
        name: "Mirage Dancer", role: "Lady of the Shimmer · lv " + ((m && m.lv) || 50),
        lv: (m && m.lv) || 50, hp: 100, maxHp: 100, gold: 0,
        memories: { summary: "", tail: [] },
        isMirageDancer: true, noTrade: true, kind: KIND, tint: "#e88bb0",
        appearance: null, persona: "💃 She dances even standing still.",
      };
    } catch (e) { return { id: "mirage_dancer", name: "Mirage Dancer", isMirageDancer: true, noTrade: true, kind: KIND, tint: "#e88bb0" }; }
  }
  function chatBtns(log, mk) { return { log, mk }; }
  function openDancer(m) {
    try {
      const p = P();
      if (!p || !m || m.corpse || !(m.hp > 0)) return;
      if (m.mirageHostile || !m.mirageCalm) return; // steel only now
      // she receives you: every wound closes, every venom/hex lifts
      try {
        p.hp = p.maxHp; p.mp = p.maxMp;
        if (window.Status && window.Status.cureAll) window.Status.cureAll(p);
        try { window.Game.addParticles(p.x, p.y, "#e88bb0", 16); } catch (e2) {}
        try { window.UI.updateHUD(); window.UI.updateHotbar(); } catch (e3) {}
        try { window.UI.toast("💃 Her veil brushes you — whole again. HP/MP restored, afflictions lifted.", 4000); } catch (e4) {}
      } catch (e) {}
      const U = window.UI;
      if (!U || !U.openChat) return;
      try { U.openChat(dancerPseudo(m)); } catch (e) { return; }
      setTimeout(() => {
        try {
          const log = document.getElementById("chatLog");
          if (!log) return;
          try {
            for (const id of ["chatInput", "chatSend", "recruitBtn", "chatQuestBtn", "chatReportBtn", "healBtn", "giftBtn", "tradeBtn", "allyBtn"]) {
              const el = document.getElementById(id); if (el) el.hidden = true;
            }
            const tp = document.getElementById("npcTradePane"); if (tp) tp.hidden = true;
          } catch (e) {}
          showIntro(log, m);
        } catch (e) {}
      }, 60);
    } catch (e) {}
  }
  function mkBtn(log, label, fn) {
    try {
      const b = document.createElement("button");
      b.textContent = label;
      b.style.cssText = "display:block;width:100%;text-align:left;margin:4px 0;padding:8px 10px;";
      b.onclick = () => { try { fn(); } catch (e) {} };
      log.appendChild(b);
    } catch (e) {}
  }
  function sayLine(log, who, text) {
    try {
      log.innerHTML = "";
      const t = document.createElement("div");
      t.className = "msg npc";
      t.innerHTML = "<span><b>" + who + ":</b> " + text + "</span>";
      log.appendChild(t);
      try { log.scrollTop = 0; } catch (e) {}
    } catch (e) {}
  }
  function showIntro(log, m) {
    try {
      const p = P();
      // Kept heroes don't get the gift speech again — they get the terms of
      // their keeping (the only way out is to ask, and asking ends it).
      try { if (p && mi(p).state === "kept") { showKept(log, m); return; } } catch (e) {}
      const wins = (p && p.mirage && p.mirage.met) | 0;
      sayLine(log, "Mirage Dancer", wins
        ? "“You again, thirsty ghost. The sand gives you back, and I am still here, and the veils are still thin. Come — take, or refuse, but do not linger undecided. Indecision is so… mortal.”"
        : "“Oh. Oh, a walker stepped <i>inside</i> the dream. How long since — no. Look at you: sunburnt, bleeding, dragging the desert in with you.” She circles you once, bare feet silent on cool marble. “I am the last lady of a castle that never was. You may call me thirst, or mercy. And because you found me…” A slow, devastating smile. “…I will give you a gift. Mythril of the deep vaults, or a spell from my sealed library — even a cataclysm, if your heart can hold it. Take, and stay a while. Or refuse, and see what the sand does to the rude.”");
      try { if (p) { p.mirage = p.mirage || {}; p.mirage.met = ((p.mirage && p.mirage.met) | 0) + 1; } } catch (e) {}
      mkBtn(log, "💠 Accept her gift (mythril gear or a spell tome)", () => showOffer(log, m));
      mkBtn(log, "🚶 Refuse her gift", () => {
        try { window.UI.closeChat(); } catch (e) {}
        goHostile(m, "refused");
      });
      mkBtn(log, "🚪 Take your leave (say nothing, for now)", () => { try { window.UI.closeChat(); } catch (e) {} });
    } catch (e) {}
  }
  function giftChoices(p) {
    // one mythril-band prize or one sealed tome (best unlearned ≤ cataclysm)
    const out = [];
    try {
      const fam = (() => {
        try {
          const wp = (p && p.weaponPerks) || {};
          let best = "sword", bv = -1;
          for (const k of Object.keys(wp)) {
            const v = wp[k];
            const n = (v && typeof v === "object") ? Object.keys(v).length : 0;
            if (n > bv) { bv = n; best = k; }
          }
          return best;
        } catch (e) { return "sword"; }
      })();
      const blade = { sword: "mythril_sword", dagger: "mythril_dagger", axe: "mythril_axe", hammer: "mythril_hammer", spear: "mythril_spear", whip: "mythril_whip", bow: "frostwood_bow", wand: "wand_emerald", staff: "staff_emerald" }[fam] || "mythril_sword";
      out.push({ id: blade, label: "🗡️ Mythril " + fam + " (deep-vault steel)" });
      out.push({ id: "mythril_plate", label: "🛡️ Mythril plate (ward of the vaults)" });
      let tome = null;
      try {
        if (window.Items) {
          const catas = window.Items.unknownCataTomes ? window.Items.unknownCataTomes(p) : [];
          if (catas && catas.length) tome = catas[(Math.random() * catas.length) | 0];
          else {
            const unk = window.Items.unknownTomes ? window.Items.unknownTomes(p) : [];
            if (unk && unk.length) tome = unk[(Math.random() * unk.length) | 0];
          }
        }
      } catch (e) {}
      if (tome) {
        let tn = tome;
        try { tn = (window.Items.ITEMS[tome] || {}).name || tome; } catch (e2) {}
        out.push({ id: tome, label: "📕 Sealed tome — " + tn });
      }
    } catch (e) {}
    return out;
  }
  function showOffer(log, m) {
    try {
      const p = P();
      const gifts = giftChoices(p);
      sayLine(log, "Mirage Dancer", "“Wise. Kneel — no, stand, I like looking up at heroes.” Her fingers trail light across the air and it <i>stays</i>, coiling into shapes. “One prize from my vaults, no more: a blade or ward of sky-blue mythril, or a sealed tome from my library — the deep pages, if you dare them. Choose.”");
      if (!gifts.length) {
        sayLine(log, "Mirage Dancer", "“Hm. My vaults find nothing worthy of you — take my kiss instead.” She laughs at your expression. “It heals, hero. It only heals.”");
      }
      for (const g of gifts) {
        mkBtn(log, g.label + " — accept", () => {
          try {
            if (window.Items && window.Items.addItem(p, g.id, 1)) {
              try { window.Game.announceLoot("💃 Mirage Dancer", 0, [{ id: g.id, n: 1 }]); } catch (e2) {}
              try { window.UI.updateHUD(); window.UI.updateHotbar(); } catch (e3) {}
            }
          } catch (e) {}
          try {
            const st = mi(p);
            st.state = "offered"; st.base = (G() && G().dungeon && (G().dungeon.baseId || G().dungeon.id)) || st.base;
            try { window.Game.saveGame(true); } catch (e2) {}
          } catch (e) {}
          showStayQ(log, m);
        });
      }
      mkBtn(log, "🚶 Refuse after all", () => {
        try { window.UI.closeChat(); } catch (e) {}
        goHostile(m, "refused");
      });
    } catch (e) {}
  }
  function showStayQ(log, m) {
    try {
      sayLine(log, "Mirage Dancer", "“It suits you. Everything suits you, which is the trouble.” She takes your hand — cool, impossibly soft. “The castle is empty, hero, and I have danced alone a hundred years. <i>Stay.</i> Stay forever. The veils will feed you, the marble will remember your name, and no sand will ever touch you again.”");
      mkBtn(log, "💞 Stay with her — forever", () => stayNight(m));
      mkBtn(log, "🚶 Take your leave (keep the gift, go)", () => {
        try { window.UI.closeChat(); } catch (e) {}
        goHostile(m, "left");
      });
    } catch (e) {}
  }
  function showKept(log, m) {
    try {
      sayLine(log, "Mirage Dancer", "“Back so soon, my kept one? The veils hum your name now — the marble has memorized your step.” She does not rise. She never needs to rise. “The castle provides. The night provides. I provide. Is there something you lack, that you come to me with that look?”");
      mkBtn(log, "💃 Ask her to let you out", () => releaseKept(m));
      mkBtn(log, "🌙 Stay longer (say nothing)", () => { try { window.UI.closeChat(); } catch (e) {} });
    } catch (e) {}
  }
  async function releaseKept(m) {
    // She opens the way out — and the parting is a hunt. Hostile first, then
    // the stairs work again (the veil only holds the kept), then out into
    // the shimmer's shadow, where her stalker is already waiting.
    try {
      const p = P();
      try { window.UI.closeChat(); } catch (e) {}
      try {
        const st = mi(p);
        st.state = "hostile"; st.base = (G() && G().dungeon && (G().dungeon.baseId || G().dungeon.id)) || st.base;
        try { window.Game.saveGame(true); } catch (e2) {}
      } catch (e) {}
      try { window.UI.toast("💃 “…Go, then.” The smile stays, but her eyes go cold as deep water. “Walk out while the way is open. But hear me, oathbreaker: the desert will not have you — for I will have you FIRST. Run.”", 6000); } catch (e2) {}
      try { window.Sfx.death(); } catch (e3) {}
      try { await window.Game.exitDungeon(); } catch (e4) {}
    } catch (e) {}
  }
  async function stayNight(m) {
    try {
      const p = P();
      try { window.UI.closeChat(); } catch (e) {}
      // Staying no longer ends the saga — it KEEPS you. No exit at dawn, no
      // POI consumed: the veils hold every way out until she releases you
      // (which turns her hostile). The gift is already yours.
      try { window.UI.toast("💞 You stay. Music like water, veils like dusk — and at dawn you wake on cool marble, still inside. The gate shimmers… and does not open. Her voice, fond and final: “Forever begins, hero. Ask me to let you out, if you ever tire of me.”", 7000); } catch (e2) {}
      try {
        const st = mi(p);
        st.state = "kept"; st.base = (G() && G().dungeon && (G().dungeon.baseId || G().dungeon.id)) || st.base;
      } catch (e) {}
      // a night passes, inside: the clock skips to dawn, the hero does not
      try {
        const g = G();
        if (g) g.dayTime = Math.ceil((g.dayTime || 0) / 1440) * 1440 + 5.6 * 60;
        try { p.dayTime = g.dayTime; } catch (e2) {}
      } catch (e) {}
      try { window.Game.saveGame(true); } catch (e2) {}
    } catch (e) {}
  }

  // ---------- hostility ----------
  function goHostile(m, reason) {
    try {
      const g = G(), p = P();
      if (!m || m.corpse || !(m.hp > 0) || m.mirageHostile) return;
      m.mirageCalm = false; m.mirageHostile = true;
      try {
        const st = mi(p);
        st.state = "hostile"; st.base = (g && g.dungeon && (g.dungeon.baseId || g.dungeon.id)) || st.base || m.dungeonId;
        try { window.Game.saveGame(true); } catch (e) {}
      } catch (e) {}
      try { m.targetId = "player"; m.targetRef = p; m.hostileUntil = performance.now() + 30000; m.aggro = true; } catch (e) {}
      try {
        if (reason === "struck") window.UI.toast(`💃 The Mirage Dancer's smile does not move. “Oh. You wound me — literally. Then bleed, hero.”`, 4500);
        else if (reason === "refused") { try { window.Game.addDmgNum(m.x, m.y - 0.5, "!", "#e88bb0"); } catch (e2) {} window.UI.toast(`💃 “Rude.” The veils ignite. “Then give me back my mercy — in BLOOD.”`, 4500); }
        else window.UI.toast(`💃 “Leaving? AFTER taking my gift?” The castle screams. “Then the sand can have you — after I am DONE with you.”`, 4500);
      } catch (e) {}
      try { window.Sfx.death(); } catch (e2) {}
    } catch (e) {}
  }
  function onDancerStruck(tgt, src) {
    try {
      if (!tgt || tgt.kind !== KIND || tgt.mirageHostile || tgt.corpse) return;
      goHostile(tgt, "struck");
    } catch (e) {}
  }
  // leaving the floors: stairs/portal/travel while the gift is taken but the
  // night is undecided counts as leaving after accepting -> hunt begins.
  // The kept can only leave dead (forced exit): dying to escape her is still
  // an escape, so the hunt begins on the far side of death too.
  function onLeaveDelve() {
    try {
      const g = G(), p = P();
      if (!g || !p || !p.inDungeon || !g.dungeon) return;
      if (!isMirageDelve()) return;
      const st = mi(p);
      if (st.state === "offered") {
        st.state = "hostile"; st.base = g.dungeon.baseId || g.dungeon.id || st.base;
        try { window.UI.toast("💃 Her voice follows you up the stairs: “OATHBREAKER. Run — I love a chase.”", 5000); } catch (e) {}
        try { window.Game.saveGame(true); } catch (e2) {}
      } else if (st.state === "kept") {
        st.state = "hostile"; st.base = g.dungeon.baseId || g.dungeon.id || st.base;
        try { window.UI.toast("💃 Her laughter follows you back from death: “Clever. Dying to leave me? Then I will simply never leave YOU.”", 6000); } catch (e) {}
        try { window.Game.saveGame(true); } catch (e2) {}
      }
    } catch (e) {}
  }
  function onSurfaceReturn() {
    try {
      const p = P();
      if (!p || p.inDungeon) return;
      if (mi(p).state === "hostile") spawnStalker(true);
    } catch (e) {}
  }

  // ---------- pursuit ----------
  function spawnStalker(announce) {
    try {
      const g = G(), p = P();
      if (!g || !p || p.hp <= 0 || p.inDungeon) return null;
      if (liveDancer(null)) return null;
      // far from her castle her power wanes: a hunter's body at the hero's
      // own level, tuned so the fight is hard but winnable (~30 hero-HP of
      // meat, ~6%-of-hero hits). Inside, she stays a full tier-4 warlord.
      const lv = Math.max(1, Math.min(125, p.lv | 0 || 1));
      const m = window.Entities.makeMob(KIND, lv, 120, 0);
      let bx = p.x + 6, by = p.y;
      try {
        const spots = [[6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, -4], [4, -4], [-4, 4]];
        for (const [ox, oy] of spots) {
          try { if (window.Game.walkable(p.x + ox, p.y + oy)) { bx = p.x + ox; by = p.y + oy; break; } } catch (e) {}
        }
      } catch (e) {}
      m.x = bx; m.y = by; m.homeX = bx; m.homeY = by;
      // weakened pursuit body (post-scale, so growth math stays honest)
      try {
        const pmax = Math.max(20, p.maxHp | 0 || 60);
        m.maxHp = Math.max(50, Math.round(pmax * 30)); m.hp = m.maxHp;
        let pdef = 0, psdef = 0;
        try { pdef = window.Game.combatDef(p) | 0 || 0; } catch (e) {}
        try { psdef = window.Game.combatSdef(p) | 0 || 0; } catch (e2) {}
        const want = Math.max(4, Math.round(pmax * 0.06));
        // Invert the mitigation pipeline (finishHit flat 0.55, dealDamage
        // flat 0.4, then the bulk percentage cut x amt/(amt + def*1.5) —
        // keep in sync with dealDamage in game.js) so she still lands ~6%.
        // Fixed-point via bisection (monotonic: more ATK never deals less).
        // Solved against the rounded pipeline so the ~6% intent holds.
        function solveWant(want, pdef) {
          const dmgOf = (a) => {
            const r = Math.max(1, a * 1.25 - pdef * 0.55);
            const amt = Math.max(1, Math.round(r - pdef * 0.4));
            return Math.max(1, Math.round(amt * (r / (r + pdef * 1.5))));
          };
          let lo = 10, hi = Math.max(10, (want + pdef * 0.55 + pdef * 0.4) / 1.25);
          for (let i = 0; i < 60 && dmgOf(hi) < want; i++) hi *= 2;
          for (let i = 0; i < 40; i++) {
            const mid = (lo + hi) / 2;
            if (dmgOf(mid) < want) lo = mid; else hi = mid;
          }
          return Math.max(10, Math.round(hi));
        }
        try { m.atk = solveWant(want, pdef); }
        catch (e) { m.atk = Math.max(10, Math.round((want + pdef * 0.55 + pdef * 0.4) / 1.25)); }
        try { m.matk = solveWant(want, psdef); }
        catch (e) { m.matk = Math.max(10, Math.round((want + psdef * 0.55 + psdef * 0.4) / 1.25)); }
        m.def = Math.max(4, Math.round(10 + lv * 0.8));
        m.sdef = Math.max(4, Math.round(10 + lv * 0.8));
        m.maxMp = Math.max(m.maxMp, 400); m.mp = m.maxMp;
      } catch (e) {}
      m.dungeonId = null;
      m.isBoss = true;
      m.mirageDancer = true; m.mirageCalm = false; m.mirageHostile = true;
      m.mirageStalker = true;
      m._stkT = 0;
      try { m.targetId = "player"; m.targetRef = p; m.hostileUntil = performance.now() + 30000; m.aggro = true; } catch (e) {}
      m.bossT = 4 + Math.random() * 3; m.bossT2 = 9 + Math.random() * 4;
      m.phase = 0; m.bossEnraged = false; m.strikes = null;
      try { if (window.MP && window.MP.M && window.MP.M.active && window.MP.M.hash) m.ownerHash = String(window.MP.M.hash).toLowerCase(); } catch (e2) {}
      g.mobs.push(m);
      if (announce) {
        try { window.UI.toast("💃 The air shimmers — she is HERE. The Mirage Dancer will hound you until one of you falls.", 6000); } catch (e3) {}
        try { window.Game.addParticles(m.x, m.y, "#e88bb0", 14); } catch (e4) {}
      }
      return m;
    } catch (e) { return null; }
  }
  let _ensureT = 0;
  function ensureStalker() {
    try {
      const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      if (now - _ensureT < 4000) return;
      _ensureT = now;
      const p = P();
      if (!p || p.hp <= 0 || p.inDungeon) return;
      if (mi(p).state !== "hostile") return;
      if (liveDancer(null)) return;
      spawnStalker(true);
    } catch (e) {}
  }
  // per-mob tick hook (called from the main mob loop): overworld stalkers
  // fold through the air to the hero's side when left behind, then hunt.
  // Returns true when the stalk fully handled this tick (skip normal AI).
  function stalkerTick(m, dt) {
    try {
      if (!m || m.kind !== KIND || !m.mirageStalker || m.corpse || !(m.hp > 0)) return false;
      const g = G(), p = P();
      if (!g || !p) return false;
      if (p.hp <= 0) return true; // the dead are not worth chasing
      if (p.inDungeon) return true; // she cannot follow down — she waits
      // hard lock: no other prey, ever
      try {
        if (!m.targetRef || m.targetRef.hp <= 0) { m.targetId = "player"; m.targetRef = p; m.aggro = true; }
      } catch (e) {}
      m._stkT = (m._stkT == null ? 2 : m._stkT) - (dt || 0);
      const d = Math.hypot((p.x || 0) - (m.x || 0), (p.y || 0) - (m.y || 0));
      if (d > STALK_LEASH && m._stkT <= 0) {
        m._stkT = STALK_FOLD_S + Math.random() * 2;
        try {
          const spots = [[2, 0], [-2, 0], [0, 2], [0, -2], [1.6, 1.6], [-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6]];
          for (const [ox, oy] of spots) {
            const nx = p.x + ox, ny = p.y + oy;
            try {
              if (window.Game.walkable(nx, ny)) {
                try { window.Game.addParticles(m.x, m.y, "#e88bb0", 10); } catch (e2) {}
                m.x = nx; m.y = ny; m.homeX = nx; m.homeY = ny;
                try { window.Game.addParticles(nx, ny, "#e88bb0", 12); } catch (e3) {}
                try { if (d > 30) window.UI.toast("💃 The shimmer folds — she is beside you again.", 2500); } catch (e4) {}
                break;
              }
            } catch (e) {}
          }
        } catch (e) {}
      }
      return false; // normal hunt/chase AI still runs (she walks the last yards)
    } catch (e) { return false; }
  }

  // ---------- death ----------
  async function onKillDancer(tgt) {
    try {
      const p = P();
      if (!tgt || tgt.kind !== KIND) return;
      const st = mi(p);
      // Only an ENGAGED dancer's death ends the saga. Killing a dancer you
      // never spoke to (state none/calm — e.g. party/tame splash or mob
      // infighting one-shot her before E) spends only this castle; the
      // saga continues so later castles still spawn her.
      if (st.state === "hostile" || st.state === "offered" || st.state === "kept") {
        st.state = "dead"; st.base = st.base || tgt.dungeonId || null;
        try { window.Game.saveGame(true); } catch (e) {}
      }
      if (tgt.mirageStalker) {
        try { window.UI.toast("💃 The Mirage Dancer comes apart like heat-haze. The desert keeps the castle — and you keep your life.", 6000); } catch (e2) {}
        try { await consumeMiragePoi(); } catch (e3) {}
      } else {
        try { window.UI.toast("💃 The Mirage Dancer falls — silk and sunlight, nothing more. The castle shudders around you.", 6000); } catch (e4) {}
        // slain inside her own halls: the castle is spent, no haunting after
        try { await consumeMiragePoi(); } catch (e5) {}
      }
    } catch (e) {}
  }
  async function consumeMiragePoi() {
    try {
      const p = P(), g = G();
      const base = (p && p.mirage && p.mirage.base) || (g && g.dungeon && (g.dungeon.baseId || g.dungeon.id));
      if (!base || !isMirageBase(base)) return;
      const bc = window.Game.dungeonBaseCoords(base);
      // resident surface map first; inside the castle that map is dropped,
      // so fall back to a storage fetch (explicit surf dim — the shimmer
      // only ever stands on the surface).
      let ch = null;
      try { ch = (g.chunks && g.chunks.get(bc.cx + "," + bc.cy)) || null; } catch (e) {}
      if (!ch) { try { ch = await window.World.getChunk(bc.cx, bc.cy, "surf"); } catch (e) {} }
      if (!ch || !Array.isArray(ch.pois)) return;
      let dirty = false;
      for (const poi of ch.pois) {
        if (poi && poi.type === "mirage" && !poi.taken) { poi.taken = true; dirty = true; }
      }
      if (dirty) { try { await window.World.saveChunk(ch); } catch (e) {} }
    } catch (e) {}
  }

  return {
    KIND, VEIL_R, FADE_W, isMirageBase, isMirageDelve, mirageState: mi, mirageOpen, isKept,
    enterMirage, onEnterFloor, openDancer, goHostile, onDancerStruck,
    onLeaveDelve, onSurfaceReturn, spawnStalker, ensureStalker, stalkerTick,
    onKillDancer, consumeMiragePoi, liveDancer, draw,
  };

  // ---------- overworld render: a LARGE golden castle that isn't there ----------
  // A 5-tile-wide, ~5-tall shimmering keep anchored on the POI tile (base =
  // the tile's bottom edge, mass rising above it): curtain wall + crenels,
  // two outer and two inner towers with onion domes, a central keep with a
  // great dome and finial, a dark arched gate, lit windows, war banners.
  // By day the shimmer lives on a distance fade: full marvel far off,
  // dissolving into wind-torn sand as you close in (and rebuilding out of
  // the sand as you walk away) — alpha reaches exactly 0 at VEIL_R so the
  // handoff to the md < veil cull is seamless, never a pop. The whole
  // keepsake shivers like hot air, worse near the crown, and the wind
  // shear on the stonework grows as the fade drops, so the top blows off
  // first like a sand-sculpture in a gale. Pure pixels (no terrain,
  // collision or POI data changes), so no world-regen bump is needed for this.
  function draw(ctx, sx, sy, ts, t, seed, dist) {
    try {
      const u = ts / 32;
      const cx = sx + ts / 2, base = sy + ts;
      const raw = Math.max(0, Math.min(1, ((dist == null ? 20 : dist) - VEIL_R) / FADE_W));
      if (raw <= 0.003) return; // fully veiled — seamless with the md < veil cull
      const fade = raw * raw * (3 - 2 * raw); // smoothstep: slow off both ends
      const sandK = 1 - fade; // 0 far (solid) -> 1 at the veil (torn apart)
      const shim = 0.62 + 0.24 * Math.sin(t * 3 + seed) + 0.10 * Math.sin(t * 7.3 + seed * 2);
      const a = fade * (0.55 + 0.45 * Math.max(0, Math.min(1, shim)));
      if (a <= 0.004) return;
      const frac = (x) => x - Math.floor(x);
      const gold = "#e8c96a", ivory = "#fff2c8", rose = "#e88bb0", shade = "#b08a3a", dark = "#3a2a1a", lit = "#ffe9a8";
      const sandL = "#f2dd9e", sandD = "#d9b96a";
      // wind shear: tears harder the nearer (less faded) the shimmer, and
      // harder the higher up — the crown blows off first.
      const shear = (y) => sandK * Math.sin(t * 5.2 + seed * 2.0 + y * 0.13) * 11 * u * Math.min(1, y / 150);
      // rect in castle units: x = 1/32-tiles right of center, y = height above ground
      const R = (x, y, w, h, c) => {
        const sway = Math.sin(t * 2.2 + seed + y * 0.05) * 1.5 * u * Math.min(1.4, y / 110) + shear(y + h / 2);
        ctx.fillStyle = c;
        ctx.fillRect(cx + x * u + sway, base - (y + h) * u, w * u, h * u);
      };
      // dome: ivory half-dome + rose cap, swaying with its height
      const dome = (dx, yB, r) => {
        const wob = Math.sin(t * 2.2 + seed + yB * 0.05) * 1.5 * u * Math.min(1.4, yB / 110) + shear(yB);
        const px = cx + dx * u + wob, py = base - yB * u;
        ctx.fillStyle = ivory;
        ctx.beginPath(); ctx.arc(px, py, r * u, Math.PI, 0); ctx.fill();
        ctx.fillStyle = rose;
        ctx.beginPath(); ctx.arc(px, py, r * u, Math.PI * 1.15, Math.PI * 1.85); ctx.fill();
      };
      // lit window: warm rect centered on (x, y)
      const W = (x, y, w, h) => {
        ctx.fillStyle = lit;
        ctx.fillRect(cx + x * u - (w * u) / 2 + shear(y), base - (y + h) * u, w * u, h * u);
      };
      // halo spilling past the walls — visible from screens away, gone at veil
      ctx.globalAlpha = 0.22 * a;
      ctx.fillStyle = gold;
      ctx.fillRect(cx - 3.2 * ts, base - 5.6 * ts, 6.4 * ts, 6.6 * ts);
      ctx.globalAlpha = 1;
      ctx.globalAlpha = a;
      // outer towers (centers -64 / +64), crowns ~3.6 tiles up
      R(-77, 0, 26, 86, gold); R(51, 0, 26, 86, gold);
      R(-77, 78, 26, 8, ivory); R(51, 78, 26, 8, ivory);
      R(-77, 0, 4, 78, shade); R(73, 0, 4, 78, shade);
      dome(-64, 86, 19); dome(64, 86, 19);
      R(-66, 105, 4, 12, gold); R(62, 105, 4, 12, gold);
      // inner towers (centers -32 / +32), crowns ~4.4 tiles up
      R(-47, 0, 30, 108, gold); R(17, 0, 30, 108, gold);
      R(-47, 100, 30, 8, ivory); R(17, 100, 30, 8, ivory);
      R(-47, 0, 4, 100, shade); R(43, 0, 4, 100, shade);
      dome(-32, 108, 22); dome(32, 108, 22);
      R(-34, 130, 4, 14, gold); R(30, 130, 4, 14, gold);
      // curtain wall across the front + crenels
      R(-78, 0, 156, 30, gold);
      R(-78, 30, 156, 5, ivory);
      R(-78, 0, 4, 30, shade); R(74, 0, 4, 30, shade);
      for (let bx = -78; bx < 78; bx += 13) R(bx, 35, 7, 9, gold);
      // central keep + great dome, crown ~5 tiles up
      R(-24, 0, 48, 96, gold);
      R(-24, 0, 4, 96, shade); R(20, 0, 4, 96, shade);
      dome(0, 96, 38);
      R(-2, 134, 4, 26, gold);
      R(-4, 158, 8, 4, rose);
      // arched gate (dark — an invitation), shivering with the same wind
      const gateX = cx + shear(13);
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.ellipse(gateX, base - 13 * u, 13 * u, 17 * u, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#ffd9ec";
      ctx.beginPath(); ctx.ellipse(gateX, base - 12 * u, 5.5 * u, 8 * u, 0, 0, 7); ctx.fill();
      // lit windows — it is night, and someone is home
      W(-64, 56, 5, 8); W(-64, 38, 5, 8); W(64, 56, 5, 8); W(64, 38, 5, 8);
      W(-32, 88, 5, 8); W(-32, 40, 5, 8); W(32, 88, 5, 8); W(32, 40, 5, 8);
      W(-13, 66, 5, 8); W(13, 66, 5, 8); W(-13, 46, 5, 8); W(13, 46, 5, 8);
      // war banners hung on the inner towers
      R(-38, 52, 12, 34, rose); R(26, 52, 12, 34, rose);
      R(-38, 52, 12, 4, gold); R(26, 52, 12, 4, gold);
      // ---- sand forming / deforming: the veil trades stone for sand ----
      // Blowing streaks + seething base dust, peaking mid-fade (solid far
      // away, gone up close): walking in, the castle comes apart into the
      // wind; walking out, the sand gathers itself back into towers.
      const sandVis = Math.sin(Math.PI * Math.min(1, Math.max(0, fade)));
      if (sandVis > 0.02) {
        for (let i = 0; i < 30; i++) {
          const h1 = frac(Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453);
          const h2 = frac(Math.sin(i * 39.425 + seed * 11.31) * 24634.6345);
          const bandY = 6 + h1 * 165;
          const span = 200;
          const drift = (t * (26 + h2 * 44) + h1 * 431 + h2 * 173) % span;
          const px = cx + (drift - span / 2) * u + Math.sin(t * 3.1 + i * 1.3) * 3 * u;
          const py = base - bandY * u + Math.cos(t * 2.3 + i * 2.7) * 2 * u;
          const len = (10 + h2 * 22) * u;
          ctx.globalAlpha = a * sandVis * (0.16 + 0.30 * h2) * (bandY > 120 ? 1 : 0.6);
          ctx.fillStyle = h2 > 0.5 ? sandL : sandD;
          ctx.fillRect(px, py, len, Math.max(1.5, 1.8 * u));
        }
        // base dust: the ground seethes while stone becomes sand
        for (let i = 0; i < 10; i++) {
          const h1 = frac(Math.sin(i * 91.17 + seed * 3.7) * 12543.214);
          const w = (26 + h1 * 60) * u;
          const px = cx + Math.sin(t * 1.7 + i * 2.4) * 30 * u - w / 2 + h1 * 20 * u;
          const py = base - (2 + h1 * 12) * u;
          ctx.globalAlpha = a * sandVis * 0.16;
          ctx.fillStyle = sandD;
          ctx.fillRect(px, py, w, Math.max(2, 5 * u));
        }
        ctx.globalAlpha = a;
      }
      // veil sparkles across the whole mass
      const sp = [[-88, 20], [-70, 100], [-50, 140], [-20, 120], [0, 162], [24, 118], [48, 142], [70, 96], [88, 30], [-8, 62], [40, 40], [-52, 48]];
      for (let i = 0; i < sp.length; i++) {
        const ph = (t * 2 + seed + i * 1.7) % 1;
        if (ph < 0.45) {
          ctx.fillStyle = i % 2 ? ivory : "#ffd9ec";
          ctx.fillRect(cx + (sp[i][0] + Math.sin(t * 3 + i) * 1.5) * u, base - sp[i][1] * u, Math.max(1, 1.6 * u), Math.max(1, 1.6 * u));
        }
      }
      ctx.globalAlpha = 1;
    } catch (e) { try { ctx.globalAlpha = 1; } catch (e2) {} }
  }
})();
