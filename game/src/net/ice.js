/* MP_ICE — central ICE (STUN+TURN) config for Emberhold multiplayer.
   Why this file exists:
   - Symmetric NATs (and symmetric-to-symmetric pairs) cannot be punched
     through with STUN alone — both sides need a TURN relay candidate to
     fall back to. STUN-only configs connect fine on home WiFi but fail on
     campus/corporate/carrier-grade NATs and most mobile data.
   - "freeice" (github.com/Datanauten/freeice) is often suggested here, but
     it is STUN-only: it hands you a list of free STUN servers, which does
     NOT solve symmetric NAT. You still need TURN (bandwidth costs money,
     so there is no unlimited free TURN — only shared demo relays + the
     option to bring your own).
   What this module does:
   - Ships a freeice-style STUN list (several independent STUN endpoints so
     gathering survives one being down).
   - Ships built-in TURN relays: PeerJS cloud TURN (peerjs/peerjsp, for the
     PeerJS DataConnections) + OpenRelay demo TURN (openrelayproject /
     openrelayproject, UDP 80/443 + TURNS/TCP 443 for firewall piercing).
     Both are shared public demos: fine for play, may be slow/limited.
   - Lets each player add their OWN TURN (e.g. a free Metered/Twilio/Cloudflare
     account, or a self-hosted coturn) in the title-screen Multiplayer pane.
     Custom TURN is stored per-browser in localStorage and applies to the
     next host/join. Both ends should configure a relay for symmetric pairs.
   - Exposes a one-click relay self-test (gather candidates, report host /
     srflx / relay) so players can verify TURN works BEFORE hosting.
   Load order: ice.js BEFORE mp_host.js / mp_net.js / multiplayer.js.
   multiplayer.js getIceServers() and mp_net.js iceServers() both delegate
   here when present, so the PeerJS signalling channel AND the raw fast-lane
   RTCPeerConnections share one config. */
window.MP_ICE = (() => {
  const CUSTOM_KEY = "emberhold-turn-v1";

  // Free STUN endpoints (freeice-style redundancy). All unauthenticated.
  const DEFAULT_STUN = [
    "stun:stun.l.google.com:19302",
    "stun:stun1.l.google.com:19302",
    "stun:stun2.l.google.com:19302",
    "stun:stun3.l.google.com:19302",
    "stun:stun4.l.google.com:19302",
    "stun:stun.metered.ca:80",
    "stun:openrelay.metered.ca:80",
    "stun:stun.cloudflare.com:3478",
  ];

  // Built-in TURN relays (shared public demos — expect limits).
  const DEFAULT_TURN = [
    // PeerJS cloud TURN (keeps the PeerJS DataConnection path working;
    // same credentials PeerJS itself ships as its default config).
    { urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478"], username: "peerjs", credential: "peerjsp" },
    // OpenRelay demo TURN (UDP for speed, TURNS/TCP 443 for strict firewalls).
    { urls: "turn:openrelay.metered.ca:80", username: "openrelayproject", credential: "openrelayproject" },
    { urls: "turn:openrelay.metered.ca:443", username: "openrelayproject", credential: "openrelayproject" },
    { urls: "turns:openrelay.metered.ca:443?transport=tcp", username: "openrelayproject", credential: "openrelayproject" },
  ];

  function dedupeServers(list) {
    const seen = new Set(), out = [];
    for (const s of (list || [])) {
      if (!s) continue;
      try {
        const urls = Array.isArray(s.urls) ? s.urls : [s.urls];
        const key = urls.slice().sort().join(",") + "|" + (s.username || "") + "|" + (s.credential || "");
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(s);
      } catch (e) {}
    }
    return out;
  }

  function getCustom() {
    try {
      const raw = JSON.parse(localStorage.getItem(CUSTOM_KEY) || "null");
      if (!raw) return null;
      const urls = Array.isArray(raw.urls) ? raw.urls.filter((u) => typeof u === "string" && /^(turns?|stuns?):/i.test(u)) : [];
      if (!urls.length) return null;
      const out = { urls: urls.slice(0, 8) };
      if (typeof raw.username === "string" && raw.username) out.username = raw.username.slice(0, 128);
      if (typeof raw.credential === "string" && raw.credential) out.credential = raw.credential.slice(0, 256);
      return out;
    } catch (e) { return null; }
  }

  function setCustom(cfg) {
    try {
      if (!cfg) localStorage.removeItem(CUSTOM_KEY);
      else localStorage.setItem(CUSTOM_KEY, JSON.stringify(cfg));
    } catch (e) {}
  }

  function clearCustom() { setCustom(null); }

  // Parse the title-screen TURN form into a stored custom entry.
  // urlsText: one URI per line ("turn:host:port", "turns:host:443?transport=tcp", ...).
  function parseForm(urlsText, username, credential) {
    const urls = String(urlsText || "").split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean)
      .filter((u) => /^(turns?|stuns?):[^:]+/i.test(u)).slice(0, 8);
    if (!urls.length) return { error: "Add at least one turn:/turns: URL (one per line)." };
    const cfg = { urls: urls };
    const u = String(username || "").trim(), p = String(credential || "").trim();
    if (u) cfg.username = u.slice(0, 128);
    if (p) cfg.credential = p.slice(0, 256);
    return { cfg: cfg };
  }

  function getIceServers() {
    const out = [];
    try {
      for (const u of DEFAULT_STUN) out.push({ urls: u });
      for (const t of DEFAULT_TURN) out.push(t);
      const c = getCustom();
      if (c) {
        if (c.urls.length === 1) out.push(c.urls[0].toLowerCase().startsWith("stun") && !c.username ? { urls: c.urls[0] } : { urls: c.urls[0], username: c.username, credential: c.credential });
        else out.push({ urls: c.urls.slice(), username: c.username, credential: c.credential });
      }
    } catch (e) {}
    return dedupeServers(out);
  }

  function describe() {
    try {
      const s = getIceServers();
      let stun = 0, turn = 0;
      for (const e of s) {
        const urls = Array.isArray(e.urls) ? e.urls : [e.urls];
        for (const u of urls) {
          if (String(u).toLowerCase().startsWith("stun")) stun++;
          else if (String(u).toLowerCase().startsWith("turn")) turn++;
        }
      }
      return { servers: s.length, stunUrls: stun, turnUrls: turn, custom: !!getCustom() };
    } catch (e) { return { servers: 0, stunUrls: 0, turnUrls: 0, custom: false }; }
  }

  // One-click relay self-test: gather ICE candidates with the live config
  // and report which candidate types showed up. "relay" present = TURN
  // works here and symmetric-NAT pairs have a fallback path.
  async function testRelay(timeoutMs) {
    timeoutMs = Math.max(3000, Math.min(20000, +timeoutMs || 10000));
    const servers = getIceServers();
    let pc = null;
    try {
      pc = new RTCPeerConnection({ iceServers: servers });
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e), servers: servers.length };
    }
    return new Promise((resolve) => {
      const found = new Set(), samples = [], iceErrors = [];
      let done = false;
      const finish = (timedOut) => {
        if (done) return; done = true;
        try { pc.close(); } catch (e) {}
        resolve({
          ok: true, timedOut: !!timedOut,
          hasHost: found.has("host"), hasSrflx: found.has("srflx"), hasRelay: found.has("relay"),
          types: Array.from(found), samples: samples.slice(0, 12),
          iceErrors: iceErrors.slice(0, 8), servers: servers.length,
        });
      };
      const to = setTimeout(() => finish(true), timeoutMs);
      try {
        pc.onicecandidate = (ev) => {
          try {
            if (!ev || !ev.candidate) { clearTimeout(to); finish(false); return; }
            const c = String(ev.candidate.candidate || "");
            const m = /typ\s+(host|srflx|relay|prflx)/i.exec(c);
            const typ = m ? m[1].toLowerCase() : "?";
            found.add(typ);
            if (samples.length < 12) samples.push(c.slice(0, 160));
          } catch (e) {}
        };
        // 701 = TURN unreachable/DNS, 401 = bad credentials — surfaced in the
        // UI so a dead demo relay or a typo'd custom TURN is distinguishable
        // from a firewall that silently drops TURN.
        pc.onicecandidateerror = (ev) => {
          try {
            if (iceErrors.length < 8) iceErrors.push({ url: String((ev && ev.url) || ""), code: (ev && ev.errorCode) || 0, text: String((ev && ev.errorText) || "") });
          } catch (e) {}
        };
        try { pc.createDataChannel("mp-ice-test"); } catch (e) {}
        pc.createOffer().then((offer) => pc.setLocalDescription(offer)).catch(() => finish(false));
      } catch (e) { clearTimeout(to); finish(false); }
    });
  }

  return {
    CUSTOM_KEY: CUSTOM_KEY,
    DEFAULT_STUN: DEFAULT_STUN, DEFAULT_TURN: DEFAULT_TURN,
    getCustom: getCustom, setCustom: setCustom, clearCustom: clearCustom,
    parseForm: parseForm, getIceServers: getIceServers, describe: describe,
    testRelay: testRelay,
  };
})();
