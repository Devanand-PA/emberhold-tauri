/* Root Hollow — the yggdrasil spirit grove (window.Grove).
 * Great world-trees (POI type "greattree") rise rarely in surface forests. E on
 * one steps into its roots: a single-floor open natural hollow (id `d_cx_cy_G`,
 * theme "roothollow") holding an underground abode — mossy open ground with
 * rock ribs, ponds, brooks, winding dirt ways, wild trees, vines, flowers and
 * glowing crystals — and a peaceful spirit village of wose + kinnatma NPCs in
 * treehouse huts, ruled by a wose elder who trades Hell Fragments for Dawn Embers.
 * No dungeon layout, no chests, no boss, no portal, no mobs — a quiet place
 * to live in accordance with nature.
 *
 * Plumbing mirrors the Mirage Castle: deterministic gen (per-tree seed, so
 * co-delvers share one layout), dungeonId-stamped session villagers that
 * persist like delvers, no boss, no bottom portal (stairs out only).
 */
window.Grove = (() => {
  function G() { try { return window.Game && window.Game.G; } catch (e) { return null; } }
  function P() { try { const g = G(); return g ? g.player : null; } catch (e) { return null; } }
  function T() { try { return window.CFG.T; } catch (e) { return null; } }
  function SOLID() { try { return window.CFG.SOLID; } catch (e) { return new Set(); } }
  function hash2(x, y) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function isGroveBase(id) { try { return /_G(_L\d+)?$/.test(String(id || "")); } catch (e) { return false; } }
  function isGroveDelve() {
    try {
      const g = G();
      if (!g || !g.dungeon) return false;
      if (g.dungeon.theme === "roothollow") return true;
      return isGroveBase(g.dungeon.baseId || (g.player && g.player.inDungeon));
    } catch (e) { return false; }
  }
  function groveBaseOf(id) { try { return String(id || "").replace(/_L\d+$/, ""); } catch (e) { return String(id || ""); } }

  // ---------- surface POI: the great tree ----------
  // Rare forest POI on a living tree tile. Shared by fresh bakes, the worker
  // completion path and the getChunk backfill — same chunk, same tree.
  function grovePoiFor(cx, cy, tiles, pois) {
    try {
      const T = window.CFG.T;
      if (!T) return null;
      if (hash2(cx * 13 + 101, cy * 17 + 57) >= 0.02) return null; // ~2% of forest chunks
      const CH = 16, gx0 = cx * CH, gy0 = cy * CH;
      const TREES = {};
      try { for (const tt of (window.CFG.TREE_TILES || [])) TREES[tt] = true; } catch (e) {}
      if (!Object.keys(TREES).length) { TREES[T.TREE] = true; TREES[T.PINE] = true; }
      const used = new Set((pois || []).map(p => p.lx + "," + p.ly));
      // the mass stands ~5 wide with ~3-tile roots: keep its local tile
      // clear of every other POI so roots never swallow a neighbor.
      const nearOther = (tx, ty) => {
        try {
          for (const q of (pois || [])) {
            if (Math.abs((q.lx | 0) - tx) <= 3 && Math.abs((q.ly | 0) - ty) <= 3) return true;
          }
        } catch (e) {}
        return false;
      };
      for (let r = 0; r <= 7; r++) for (let a = 0; a < 20; a++) {
        const tx = 8 + Math.round(Math.cos(a / 20 * 6.283) * r), ty = 8 + Math.round(Math.sin(a / 20 * 6.283) * r);
        if (tx < 1 || ty < 1 || tx > 14 || ty > 14) continue;
        if (used.has(tx + "," + ty) || nearOther(tx, ty)) continue;
        const tt = tiles[ty * CH + tx];
        if (!TREES[tt]) continue; // rooted in a living tree, never on bare ground
        return { id: `greattree_${cx}_${cy}`, type: "greattree", lx: tx, ly: ty, gx: gx0 + tx, gy: gy0 + ty, dungeonId: `d_${cx}_${cy}_G`, taken: false };
      }
    } catch (e) {}
    return null;
  }

  // Clear the ground around a great-tree's base (root mound + doorway
  // approach) so nothing non-walkable crowds it. Shared by fresh bakes and
  // the stored-chunk backfill in world.js, so new and old ground converge.
  // Keeps the trunk tile itself and every row north of it — northern trees
  // stay, the canopy covers them. Structure tiles are never stamped over
  // (neighbour buildings spilling across the boundary, tower rings, dungeon
  // walls/doors, lamps, sandstone) — only nature goes (wild trees, water,
  // lava, crystal, blood...). Returns true when any tile changed.
  function clearGroveBase(tiles, cx, cy, lx, ly) {
    try {
      const T = window.CFG.T;
      if (!T || !tiles) return false;
      const CH = 16;
      let ground = T.GRASS;
      try {
        let b = null;
        if (window.World && window.World.biomeAt) b = window.World.biomeAt(cx * CH + 8, cy * CH + 8);
        if (b === "dark_forest" && T.MOSS != null) ground = T.MOSS;
        else if (T.GRASS != null) ground = T.GRASS;
      } catch (e) {}
      let solidSet = null;
      try { solidSet = window.CFG.SOLID; } catch (e) {}
      const KEEP = {};
      try {
        KEEP[T.HOUSEWALL] = true; KEEP[T.STONEWALL] = true; KEEP[T.ROOF] = true;
        KEEP[T.WINDOW] = true; KEEP[T.DWALL] = true; KEEP[T.DDOOR] = true;
        KEEP[T.LANTERN] = true; KEEP[T.SANDSTONE] = true;
      } catch (e) {}
      const clearable = (t) => {
        try {
          if (solidSet && solidSet.has) {
            if (!solidSet.has(t)) return false;
          } else if (t !== T.TREE && t !== T.PINE) return false;
        } catch (e2) { return t === T.TREE || t === T.PINE; }
        try { if (KEEP[t]) return false; } catch (e3) {}
        return true;
      };
      let changed = false;
      for (let dx = -4; dx <= 4; dx++) for (let dy = 0; dy <= 2; dy++) {
        if (!dx && !dy) continue; // keep the world-tree's own trunk tile
        const tx = (lx | 0) + dx, ty = (ly | 0) + dy;
        if (tx < 0 || ty < 0 || tx >= CH || ty >= CH) continue;
        const idx = ty * CH + tx;
        if (!clearable(tiles[idx])) continue;
        tiles[idx] = ground;
        changed = true;
      }
      return changed;
    } catch (e) { return false; }
  }

  // Great world-tree, after the old carving: a mirage-scale mass anchored on
  // the POI tile — ~6 wide, ~7 tall. A tall ropey trunk with carved diamond
  // marks rises out of a piled, interwoven root-mound; gnarled branches fork
  // against the sunset under a broad domed canopy; a rock-ringed mere laps
  // the glowing hollow door. Units: 1/32 tile, y = height above ground
  // (like Mirage.draw); cx = tile center, base = tile bottom.
  // Layering: draw(part) splits the mass into a Penrose-style cycle.
  // The ground pass ("under": root mound + trunk foot, bole backing,
  // runners, hollow door) renders under entities; "rest"
  // (trunk rows parted around the doorway, limbs, canopy, ember flames,
  // fireflies) renders over them. Net effect: the door reads OVER the
  // bole behind it, walkers read OVER the door and its step, and
  // walkers behind the mass still vanish behind bole and leaves.
  // "roots" still draws just the ground assembly incl. trunk foot
  // (back-compat); "door" just the doorway; omit part (or pass anything
  // else) to draw the whole tree, as before.
  // Solid footprint: the trunk tile is already a solid tree tile; the
  // sprawling surface roots (+ doorway apron) sit
  // on open ground, so they get an explicit solid ellipse ~±3.3 tiles
  // wide, ~±0.55 tall around the trunk tile center. E still bites from
  // outside it (interact range 1.8 + 0.4 slack out-reaches the rim).
  const ROOT_RX = 3.3, ROOT_RY = 0.55;
  function forEachNearTree(x, y, fn) {
    const G = window.Game && window.Game.G;
    if (!G || !G.chunks) return null;
    const CH = 16;
    const ccx = Math.floor(x / CH), ccy = Math.floor(y / CH);
    for (let ax = -1; ax <= 1; ax++) for (let ay = -1; ay <= 1; ay++) {
      const ch = G.chunks.get((ccx + ax) + "," + (ccy + ay));
      if (!ch || !ch.pois) continue;
      for (const poi of ch.pois) {
        if (!poi || poi.type !== "greattree" || poi.taken) continue;
        const r = fn(poi);
        if (r) return r;
      }
    }
    return null;
  }
  function rootBlocksAt(x, y, r) {
    try {
      const rr = r || 0;
      const pts = rr > 0 ? [[0, 0], [rr, 0], [-rr, 0], [0, rr], [0, -rr]] : [[0, 0]];
      const trees = [];
      forEachNearTree(x, y, (poi) => { trees.push(poi); return null; });
      if (!trees.length) return false;
      for (const [ox, oy] of pts) {
        const px = x + ox, py = y + oy;
        for (const poi of trees) {
          const dx = (px - (poi.gx + 0.5)) / ROOT_RX, dy = (py - (poi.gy + 0.5)) / ROOT_RY;
          if (dx * dx + dy * dy <= 1) return true;
        }
      }
    } catch (e) {}
    return false;
  }
  // Saves parked inside the new footprint (it used to be walkable): shove
  // out to the doorstep apron south of the roots, validated walkable.
  function nudgeOutOfRoots(p) {
    try {
      if (!p || !rootBlocksAt(p.x, p.y, 0)) return false;
      const poi = forEachNearTree(p.x, p.y, (q) => {
        const dx = (p.x - (q.gx + 0.5)) / ROOT_RX, dy = (p.y - (q.gy + 0.5)) / ROOT_RY;
        return (dx * dx + dy * dy <= 1) ? q : null;
      });
      if (!poi) return false;
      const spots = [
        [p.x, poi.gy + 1.5], [poi.gx + 0.5, poi.gy + 1.5],
        [poi.gx - 0.5, poi.gy + 1.5], [poi.gx + 1.5, poi.gy + 1.5],
        [poi.gx - 3.9, poi.gy + 0.5], [poi.gx + 4.4, poi.gy + 0.5],
      ];
      for (const [sx, sy] of spots) {
        if (rootBlocksAt(sx, sy, 0.28)) continue;
        try { if (window.Game && window.Game.walkable && !window.Game.walkable(sx, sy)) continue; } catch (e2) {}
        p.x = sx; p.y = sy;
        return true;
      }
      p.y = poi.gy + 1.5;
      return true;
    } catch (e) {}
    return false;
  }
  function draw(rctx, sx, sy, ts, time, seed, part) {
    try {
      const ctx = rctx, u = ts / 32;
      const wantRest = (!part || part === "rest"), wantRoots = (!part || part === "roots" || part === "under"), wantDoor = (!part || part === "door" || part === "under");
      const cx = sx + ts / 2, base = sy + ts;
      const t = (time || 0), sd = (seed || 0);
      const swayAt = (y, k) => Math.sin(t * 1.6 + sd + y * 0.04) * 1.6 * u * Math.min(1.3, y / 80) * (k == null ? 1 : k);
      const R = (x, y, w, h, c, k) => {
        const s = (k === 0) ? 0 : swayAt(y + h / 2, k);
        ctx.fillStyle = c;
        ctx.fillRect(cx + x * u + s, base - (y + h) * u, w * u, h * u);
      };
      // Every blob on this tree is stacked axis-aligned rects (scanline bands
      // for round masses) — one pixel-block language for trunk, limbs,
      // canopy, roots, mere and door, like the small-tree px() painters.
      const E = (x, y, rx, ry, c, k) => {
        ctx.fillStyle = c;
        const H = Math.max(1, Math.round(2 * u));
        const yT0 = Math.round(base - (y + ry) * u);
        const n = Math.max(1, Math.ceil((2 * ry * u) / H));
        for (let j = 0; j < n; j++) {
          const unitY = y + ry - ((j + 0.5) * H) / u;
          const f = (unitY - y) / ry;
          if (f <= -1 || f >= 1) continue;
          const w = rx * Math.sqrt(1 - f * f);
          const s = (k === 0) ? 0 : swayAt(unitY, k);
          const cxR = Math.round(cx + x * u + s);
          const wR = Math.max(1, Math.round(w * u));
          ctx.fillRect(cxR - wR, yT0 + j * H, wR * 2, H);
        }
      };
      // Flat cel light: no translucent veils or gradient sunset washes (the
      // small-tree painters are opaque flat blocks + one baked rim). All
      // depth here is hard stepped bands: dark outline outside, flat base,
      // dark side, light top ridge — same pixel-block language.
      const INK_TRUNK = "#140b04", INK_LEAF = "#0e2414";
      if (wantRest) {
      // ---- tall ropey trunk: strong taper, warm golden-brown bark, its
      // crown-top rising INTO the canopy (leaves cover wood, never wood
      // over leaves). Each row rides a wider dark slab so the silhouette
      // carries a baked-style rim like the small-tree bakeOutline.
      // Penrose part: the doorway (ground pass) owns the opening
      // |x|<14 below y=42, so the low rows part around the arch and the
      // door reads OVER the bole — while the upper rows stay whole and
      // keep covering walkers behind the tree.
      for (let y0 = 18; y0 < 176; y0 += 8) {
        const w = 44 - (y0 - 18) * (24 / 150);
        if (y0 < 42) {
          for (const s of [-1, 1]) {
            const xa = s < 0 ? -w / 2 : 14, xb = s < 0 ? -14 : w / 2;
            R(xa - 1.4, y0, (xb - xa) + 2.8, 8, INK_TRUNK, 0);
            R(xa, y0, xb - xa, 8, "#5a3a20", 0);
            if (s < 0) { R(xa, y0, 6, 8, "#a06a35", 0); R(xa + 1, y0, 2, 8, "#d8a05a", 0); }
            else { R(xb - 5, y0, 5, 8, "#2a1608", 0); }
          }
        } else {
          R(-w / 2 - 1.4, y0, w + 2.8, 8, INK_TRUNK, 0);
          R(-w / 2, y0, w, 8, "#5a3a20", 0);
          R(-w / 2, y0, 6, 8, "#a06a35", 0);
          R(-w / 2 + 1, y0, 2, 8, "#d8a05a", 0);
          R(w / 2 - 5, y0, 5, 8, "#2a1608", 0);
        }
      }
      // ropey verticals catching the light + deep cracks (kept out of the
      // doorway opening: bark never paints over the arch)
      for (let i = 0; i < 14; i++) {
        const yy = 24 + i * 10;
        if (yy >= 41) {
          R(-9 + Math.sin(i * 1.3 + sd) * 2, yy, 3.5, 9, "#b07a3a", 0);
          R(5 + Math.cos(i * 1.1 + sd) * 2, yy + 5, 3, 8, "#6e4525", 0);
        } else if (yy >= 33) {
          // straddles the opening top: keep only the part above y=41
          const v2x = 5 + Math.cos(i * 1.1 + sd) * 2;
          if (yy + 13 > 41) R(v2x, 41, 3, yy + 13 - 41, "#6e4525", 0);
        }
      }
      R(-3, 41, 2, 25, "#2a1608", 0); R(10, 90, 2, 30, "#2a1608", 0);
      // carved diamond marks down the trunk (the old signs)
      const diamond = (dy0, r) => {
        for (let i = 0; i < r; i++) {
          const w = (i < r / 2) ? (3 + i * 2.4) : (3 + (r - 1 - i) * 2.4);
          R(-w / 2, dy0 + i * 2, w, 2, "#a5763a", 0);
        }
        R(-1.5, dy0 + 1, 3, r * 2 - 2, "#241207", 0);
      };
      diamond(48, 5); diamond(76, 6); diamond(104, 6); diamond(130, 5); diamond(150, 4);
      // (buttress flare lives in the ground pass now — see the root mound:
      // the trunk foot sits at step level, so walkers stand ON it.)
      // ---- gnarled branches: forking limbs that wander outward under the
      // canopy (drawn before it, so the crown swallows their inner halves).
      // Twig tips + tufts peek from beneath the hem.
      {
        const limbCol = "#2e1c0d", limbHi = "#b07a3a";
        const bar = (x0, y0, x1, y1, w, k) => {
          if (w <= 0.5) return;
          // pinned at the trunk, free at the tips: sway grows with distance
          // from the bole so limb bases never detach from the static trunk
          const kk = Math.max(0.1, Math.min(1, (Math.abs((x0 + x1) / 2) - 6) / 24));
          const dx = x1 - x0, dy = y1 - y0;
          if (Math.abs(dx) >= Math.abs(dy)) {
            const xa = Math.min(x0, x1) - 0.5, xb = Math.max(x0, x1) + 0.5;
            const midy = (y0 + y1) / 2;
            R(xa, midy - w / 2 - 1, xb - xa, w + 2, INK_TRUNK, kk);
            R(xa, midy - w / 2, xb - xa, w, limbCol, kk);
            R(xa, midy - w / 2, xb - xa, 2, limbHi, kk);
            R(xa, midy + w / 2 - 1.6, xb - xa, 1.6, "#1d1007", kk);
          } else {
            const ya = Math.min(y0, y1) - 0.5, yb = Math.max(y0, y1) + 0.5;
            const midx = (x0 + x1) / 2;
            R(midx - w / 2 - 1, ya, w + 2, yb - ya, INK_TRUNK, kk);
            R(midx - w / 2, ya, w, yb - ya, limbCol, kk);
            R(midx - w / 2, ya, 1.5, yb - ya, limbHi, kk);
            R(midx + w / 2 - 1.5, ya, 1.5, yb - ya, "#1d1007", kk);
          }
        };
        const tuft = (x, y, s) => {
          E(x, y, 8 * s + 1.2, 6 * s + 1, INK_LEAF, 1);
          E(x, y, 8 * s, 6 * s, "#1e4d2a", 1);
          E(x, y + 2 * s, 5.5 * s, 4 * s, "#2f6b3a", 1);
          E(x - 2 * s, y + 3 * s, 3 * s, 2.4 * s, "#418641", 1);
        };
        let bk = 0;
        const branch = (x, y, ang, len, w, depth, arc) => {
          let px = x, py = y, a = ang, ww = w, forks = 0;
          const steps = Math.max(4, Math.round(len / 4));
          for (let i = 0; i < steps; i++) {
            const f = i / steps;
            bk++;
            const jig = (hash2(bk * 3 + 1, (sd * 7 + depth * 131) | 0) - 0.5) * 0.7;
            a = Math.max(ang - 1.0, Math.min(ang + 1.0, a + jig + arc / steps));
            const st = len / steps;
            const nx = Math.max(-108, Math.min(108, px + Math.cos(a) * st));
            const ny = Math.max(130, py + Math.sin(a) * st);
            const nw = ww * (0.88 + hash2(bk * 5 + 3, (sd * 11 + i) | 0) * 0.08);
            bar(px, py, nx, ny, (ww + nw) / 2, 1);
            if (forks < 2 - Math.min(1, depth) && depth < 2 && f > 0.3 && f < 0.78 && hash2(bk * 7 + 2, (sd * 13 + depth * 17) | 0) < 0.5) {
              forks++;
              const fk = Math.max(0.1, Math.min(1, (Math.abs(px) - 6) / 24));
              R(px - 4.2, py - 4.2, 8.4, 8.4, INK_TRUNK, fk); // fork knuckle
              R(px - 3, py - 3, 6, 6, limbCol, fk); // fork knuckle
              R(px - 3, py - 3, 6, 2, limbHi, fk);
              const fa = a + (hash2(bk * 11 + 5, (sd * 3) | 0) < 0.6 ? 1 : -1) * (0.5 + hash2(bk * 13 + 7, sd | 0) * 0.4);
              branch(px, py, fa, len * (0.5 - depth * 0.1), ww * 0.62, depth + 1, arc * 0.5);
            }
            px = nx; py = ny; ww = nw;
            if (ww < 0.9) break;
          }
          bar(px, py, px + Math.cos(a) * 5, py + Math.sin(a) * 5, Math.max(0.8, ww), 1); // twig
          tuft(px + Math.cos(a) * 5, py + Math.sin(a) * 5, 0.7 + hash2(bk * 17 + 3, sd | 0) * 0.4);
        };
        for (const side of [-1, 1]) {
          const A = (la) => side > 0 ? la : Math.PI - la;
          branch(side * 10, 142, A(-0.08), 82, 6.5, 0, -0.7);
          branch(side * 9, 152, A(0.14), 88, 6, 0, -0.25);
          branch(side * 8, 161, A(0.38), 66, 4.5, 0, 0.45);
          branch(side * 7, 158, A(1.02), 46, 4, 0, 0.25);
          // knuckles where the limbs leave the trunk (static, like the trunk)
          E(side * 10, 144, 6.2, 5, INK_TRUNK, 0);
          E(side * 9, 153, 5.7, 5, INK_TRUNK, 0);
          E(side * 8, 161, 5.2, 4.5, INK_TRUNK, 0);
          E(side * 10, 144, 5, 4, limbCol, 0);
          E(side * 9, 153, 4.5, 4, limbCol, 0);
          E(side * 8, 161, 4, 3.5, limbCol, 0);
        }
      }
      // ---- ragged crown: dark under-shell (no sky through the heart) +
      // lobed leaf-puffs, sunlit left/top, with a broken top line and a
      // ragged hem the sky shows through in places. Outlines first (one
      // pass, like bakeOutline), then every flat interior on top — so rims
      // survive only on the outer silhouette, never between puff neighbors.
      E(0, 196, 73.8, 27.4, INK_LEAF);
      E(-46, 190, 33.6, 18.2, INK_LEAF); E(46, 190, 33.6, 18.2, INK_LEAF);
      E(0, 214, 57.6, 17.2, INK_LEAF);
      E(0, 196, 72, 26, "#1a4224");
      E(-46, 190, 32, 17, "#1a4224"); E(46, 190, 32, 17, "#1a4224");
      E(0, 214, 56, 16, "#1a4224");
      const puffs = [];
      for (let i = 0; i < 30; i++) {
        const h1 = hash2(i * 3 + 11, (sd * 10) | 0), h2 = hash2(i * 7 + 23, (sd * 7) | 0), h3 = hash2(i * 13 + 37, (sd * 5) | 0);
        const pa = h1 * 6.283, pr = Math.sqrt(h2);
        const px = Math.cos(pa) * pr * 96, py = 206 + Math.sin(pa) * pr * 26 + (h3 - 0.5) * 10;
        if (py < 172) continue;
        const rx = 9 + h3 * 11, ry = 6 + h1 * 7;
        const sun = (-px / 96) * 0.5 + ((py - 180) / 60) * 0.5;
        puffs.push({ px, py, rx, ry, sun, h3 });
      }
      for (const q of puffs) E(q.px, q.py, q.rx + 1.6, q.ry + 1.4, INK_LEAF);
      for (const q of puffs) {
        E(q.px, q.py, q.rx, q.ry, "#1e4d2a");
        E(q.px, q.py + 2, q.rx * 0.72, q.ry * 0.66, q.sun > -0.2 ? "#2f6b3a" : "#245233");
        if (q.sun > 0.25 || q.h3 > 0.6) E(q.px - q.rx * 0.18, q.py + 4, q.rx * 0.42, q.ry * 0.4, q.sun > 0.55 ? "#6fbf6f" : "#418641");
      }
      // emergent top breaks the dome line
      E(-30, 240, 17.6, 9.2, INK_LEAF); E(25, 243, 19.6, 10.2, INK_LEAF); E(2, 247, 13.6, 7.2, INK_LEAF);
      E(-30, 240, 16, 8, "#2f6b3a"); E(-28, 242, 10, 5, "#418641");
      E(25, 243, 18, 9, "#2f6b3a"); E(28, 245, 11, 5, "#5cab5c");
      E(2, 247, 12, 6, "#2f6b3a");
      // ragged hem: bumps at varying heights, gaps where the sky shows through
      const hem = [];
      for (let i = 0; i < 15; i++) {
        if (hash2(i * 31 + 9, (sd * 13) | 0) < 0.18) continue;
        const hx = -88 + i * 12.5 + (hash2(i * 17 + 6, (sd * 11) | 0) - 0.5) * 8;
        const hy = 172 + hash2(i * 29 + 3, (sd * 3) | 0) * 10;
        hem.push({ hx, hy });
      }
      for (const b of hem) E(b.hx, b.hy, 9.6, 7.2, INK_LEAF);
      for (const b of hem) {
        E(b.hx, b.hy, 8, 6, "#1e4d2a");
        E(b.hx - 2, b.hy + 1, 5, 3.5, "#2f6b3a");
      }
      // dappled flecks, denser sunward
      for (let i = 0; i < 96; i++) {
        const a = hash2(i * 3 + 1, (sd * 10) | 0) * 6.283;
        const rr = Math.sqrt(hash2(i * 7 + 2, (sd * 7) | 0));
        const fx = Math.cos(a) * rr * 94, fy = 206 + Math.sin(a) * rr * 25;
        const fc = (i % 4 === 0) ? "#2a5f33" : (i % 4 === 1) ? "#55a055" : (i % 4 === 2) ? "#6fbf6f" : "#3f8a3f";
        R(fx - (fx < 0 ? rr * 4 : 0), fy, 3, 2.5, fc);
      }
      // hanging moss off the hem
      for (let i = 0; i < 8; i++) {
        const mx = -70 + i * 18 + (hash2(i * 11 + 4, (sd * 5) | 0) - 0.5) * 10;
        const my = 174 + hash2(i * 5 + 9, (sd * 3) | 0) * 6;
        const ml = 4 + hash2(i * 13 + 3, (sd * 13) | 0) * 5;
        R(mx, my - ml, 2, ml, "#3f8a3f");
        R(mx, my - ml, 1, ml, "#5cab5c");
      }
      } // wantRest (trunk, limbs, canopy)
      // ---- root mound: dark bed, then interwoven sunlit runners
      // (the trunk's buttress flare sits here too — trunk foot at step
      // level, drawn UNDER walkers so it never bars across a hero).
      if (wantRoots) {
      E(0, 11, 77.6, 18.4, INK_TRUNK, 0);
      E(0, 11, 76, 17, "#241207", 0);
      E(0, 15, 54, 13, "#160b05", 0);
      R(-33.5, -1, 67, 10.5, INK_TRUNK, 0);
      R(-28, 0, 56, 9, "#5a3a20", 0);
      R(-32, 0, 64, 5, "#3d2716", 0);
      R(-28, 0, 6, 9, "#a06a35", 0);
      R(22, 0, 6, 9, "#2a1608", 0);
      // bole behind the arch: trunk bands backing the doorway opening
      // (the over-pass rows part around |x|<14, so this fills the gap —
      // the arch then reads OVER the bole while walkers cover the arch).
      for (const by0 of [18, 26, 34, 42]) {
        R(-16, by0, 32, 8, "#5a3a20", 0);
        R(-16, by0, 6, 8, "#a06a35", 0);
        R(-15, by0, 2, 8, "#d8a05a", 0);
        R(11, by0, 5, 8, "#2a1608", 0);
      }
      const runners = [
        { len: 92, y0: 2, peak: 15, th: 11 },
        { len: 78, y0: 4, peak: 19, th: 10 },
        { len: 62, y0: 6, peak: 21, th: 10 },
        { len: 46, y0: 8, peak: 18, th: 9 },
        { len: 32, y0: 10, peak: 13, th: 8 },
        { len: 20, y0: 12, peak: 8, th: 7 },
      ];
      for (const side of [-1, 1]) {
        const ridge = side > 0 ? "#7a4a24" : "#a06a35"; // light from the left, dimmer than the trunk's highlight so no root band glows
        for (let ri = 0; ri < runners.length; ri++) {
          const rt = runners[ri];
          const body = (ri % 2) ? "#7a4a24" : "#8a5527";
          const steps = 8;
          for (let i = 0; i < steps; i++) {
            const f0 = i / steps, f1 = (i + 1) / steps;
            const x0 = side * (10 + f0 * rt.len), x1 = side * (10 + f1 * rt.len);
            const yb0 = rt.y0 + Math.sin(f0 * Math.PI) * rt.peak + f0 * 3;
            const yb1 = rt.y0 + Math.sin(f1 * Math.PI) * rt.peak + f1 * 3;
            const th0 = rt.th * (1 - f0 * 0.7);
            const xa = Math.min(x0, x1), w = Math.abs(x1 - x0) + 1.5;
            const yb = Math.min(yb0, yb1);
            R(xa - 1, yb - 1, w + 2, th0 + 2, INK_TRUNK, 0);
            R(xa, yb, w, th0, body, 0);
            R(xa, yb, w, 2, "#241207", 0);
            R(xa, yb + th0 - 2.5, w, 2.5, ridge, 0);
          }
          const tipX = side * (10 + rt.len);
          R(Math.min(tipX, tipX + side * 5) - 1, rt.y0 + 2, 7, 5, INK_TRUNK, 0);
          R(Math.min(tipX, tipX + side * 5), rt.y0 + 3, 5, 3, body, 0);
        }
        // knot where the runners leave the trunk
        R(side * 13 - 4.7, 4, 10.4, 12, INK_TRUNK, 0);
        R(side * 13 - 3.5, 5, 8, 10, "#3d2716", 0);
        R(side * 13 - 3.5, 11, 8, 3.5, ridge, 0);
      }
      // (the mere pools used to sit here — removed, the mound runs clean)
      // foreground runners: short thick roots gripping the mound edge
      for (const side of [-1, 1]) {
        const fr = side > 0 ? "#7a4a24" : "#a06a35";
        R(side * 22 - 1, -1, 18, 9, INK_TRUNK, 0);
        R(side * 22, 0, 16, 7, side > 0 ? "#7a4a24" : "#8a5527", 0);
        R(side * 22, 0, 16, 2, "#241207", 0);
        R(side * 22, 5, 16, 2, fr, 0);
        R(side * 36 - 1, -1, 14, 7, INK_TRUNK, 0);
        R(side * 36, 0, 12, 5, side > 0 ? "#6b3f20" : "#7a4a24", 0);
        R(side * 36, 3.5, 12, 1.8, fr, 0);
      }
      } // wantRoots (mound)
      // ---- hollow door: tall dark arch + gold rim + breathing glow ----
      // Drawn UNDER walkers (ground pass): the hero stands ON the step
      // and the light spill, while trunk + canopy still cover them.
      if (wantDoor) {
      // The pulse rect is a hard-edged light spill, not a gradient wash —
      // kept (it marks the entrance); the arch itself gets a baked-style
      // dark frame behind the gold rim, like the timber door tile.
      const pulse = 0.6 + 0.25 * Math.sin(t * 2.2 + sd);
      ctx.globalAlpha = 0.35 * pulse;
      ctx.fillStyle = "#ffd93d";
      ctx.fillRect(cx - 14 * u, base - 38 * u, 28 * u, 40 * u);
      ctx.globalAlpha = 1;
      R(-13.2, -1, 26.4, 34, "#0a0603", 0);
      R(-11.2, 32, 22.4, 5, "#0a0603", 0);
      R(-9.2, 36, 18.4, 4, "#0a0603", 0);
      R(-10, 0, 20, 30, "#0a0805", 0);
      R(-10, 30, 20, 4, "#0a0805", 0);
      R(-8, 34, 16, 3, "#0a0805", 0);
      R(-5, 37, 10, 3, "#0a0805", 0);
      R(-12, 0, 2, 32, "#8a6a3a", 0); R(10, 0, 2, 32, "#8a6a3a", 0);
      R(-12, 32, 3, 3, "#8a6a3a", 0); R(9, 32, 3, 3, "#8a6a3a", 0);
      R(-9, 35, 3, 3, "#8a6a3a", 0); R(6, 35, 3, 3, "#8a6a3a", 0);
      R(-6, 38, 3, 2.5, "#8a6a3a", 0); R(3, 38, 2.5, 2.5, "#8a6a3a", 0);
      R(-10, 0, 20, 3, "#1e3a24", 0); // mossy lintel
      R(-7, 0, 14, 3, "#5a5e63", 0); // stepping stone over the mere
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 2.2 + sd);
      ctx.fillStyle = "#c8ff9a";
      ctx.fillRect(cx - 1.5 * u, base - 9 * u, 3 * u, 3 * u);
      ctx.globalAlpha = 1;
      } // wantDoor (hollow door, under walkers)
      // ember flames flanking the door + fireflies in the crown: small live
      // lights that play OVER walkers, with trunk + canopy.
      if (wantRest) {
      for (const ex of [-17, 17]) {
        ctx.globalAlpha = 0.55 + 0.35 * Math.abs(Math.sin(t * 3.1 + ex + sd));
        ctx.fillStyle = "#ff9a3d";
        ctx.fillRect(cx + (ex - 1.5) * u, base - 7 * u, 3 * u, 4 * u);
        ctx.fillStyle = "#ffe9a8";
        ctx.fillRect(cx + (ex - 1) * u, base - 6 * u, 2 * u, 2 * u);
        ctx.globalAlpha = 1;
        R(ex - 3, 0, 6, 2.5, "#43474c", 0);
      }
      // fireflies drifting the crown
      for (let i = 0; i < 9; i++) {
        const fx = -76 + ((hash2(i * 7 + 1, (sd * 10) | 0) * 152 + t * (2 + (i % 3))) % 152);
        const fy = 182 + ((hash2(i * 13 + 5, (sd * 7) | 0) * 46 + Math.sin(t * 1.3 + i * 2) * 5 + 48) % 48);
        ctx.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(t * 3 + i * 1.7 + sd));
        ctx.fillStyle = "#e8ff9a";
        ctx.fillRect(cx + fx * u, base - fy * u, Math.max(1.5, 2 * u), Math.max(1.5, 2 * u));
      }
      ctx.globalAlpha = 1;
      } // wantRest (flames, fireflies — over walkers)
    } catch (e) {}
  }


  // ---------- spirit wisps: tiny drifting spirits with sparkling trails ----------
  // Stateless (pure function of dungeon seed + G.time): 96 small wisps roam
  // the whole Hollow on slow two-tone drifts, twinkling. Each wisp is a
  // bright circular core with a small round halo plus a trail of 5-8 tiny
  // sparkling particles (white dots, colored plus-sparkles and diamonds —
  // the count is per-wisp random, 5-8) scattered back along its own past
  // path. game.js punches one small roaming light-hole per visible wisp
  // (the lit air) and draws them additively after the darkness wash.
  // Cosmetic only — no state, no save footprint, identical for every
  // co-delver up to clock skew.
  const GROVE_MOTE_COLORS = ["#7df9ff", "#ff7ad9", "#ffd93d", "#9dff7a", "#c49bff", "#7aa2ff", "#ff9a5a", "#7dffc4"];
  function groveMoteTime() { try { const g = G(); return (g && typeof g.time === "number") ? g.time : 0; } catch (e) { return 0; } }
  // Deterministic wisp bases from the dungeon seed (rebuilt every call in
  // the same order — no cache, no state).
  function groveMoteBases(d) {
    try {
      const W = d.w | 0, H = d.h | 0;
      const rng = mulberry(((d.cx | 0) * 73856093) ^ ((d.cy | 0) * 19349663) ^ 0x9e3779b9);
      const N = 96, out = new Array(N);
      for (let i = 0; i < N; i++) {
        out[i] = {
          bx: 8 + rng() * (W - 16), by: 8 + rng() * (H - 16),
          a1: 1.5 + rng() * 3, a2: 1.5 + rng() * 3,
          s1: 0.10 + rng() * 0.22, s2: 0.10 + rng() * 0.22,
          p1: rng() * 6.283, p2: rng() * 6.283, p3: rng() * 6.283,
          tw: 1.2 + rng() * 2.4, i,
        };
      }
      return out;
    } catch (e) { return []; }
  }
  function motePosAt(b, t) {
    return [
      b.bx + Math.sin(t * b.s1 + b.p1) * b.a1 + Math.sin(t * b.s1 * 0.37 + b.p3) * b.a1 * 0.35,
      b.by + Math.sin(t * b.s2 + b.p2) * b.a2 - 0.25, // airborne: rides just above the ground
    ];
  }
  function hfrac(n) { const s = Math.sin(n) * 43758.5453; return s - Math.floor(s); }
  // Visible wisps in tile coords: [{x, y, a, color, r, sz, ph, trail}].
  // r = light-hole radius (tiles), sz = halo sprite radius (tiles),
  // trail = 5-8 {x, y, f, kind} sparkling particles back along its path
  // (f = 1 newest … 0 oldest; kind 0 white dot, 1 plus-sparkle, 2 diamond).
  function groveMotes(gx0, gy0, gx1, gy1) {
    try {
      const g = G();
      const d = g && g.dungeon;
      if (!d || d.theme !== "roothollow") return null;
      const W = d.w | 0, H = d.h | 0;
      if (!W || !H) return null;
      const t = groveMoteTime();
      const out = [];
      for (const b of groveMoteBases(d)) {
        const hp = motePosAt(b, t);
        const x = hp[0], y = hp[1];
        if (x < gx0 - 2 || x > gx1 + 2 || y < gy0 - 2 || y > gy1 + 2) continue;
        // 5-8 sparkling trail particles back along its own path (the count
        // is per-wisp random, deterministic from its index)
        const nP = 5 + ((b.i * 53 + 11) % 4);
        const trail = [];
        for (let k = 1; k <= nP; k++) {
          const pp = motePosAt(b, t - k * 0.18);
          const h1 = hfrac(b.i * 12.9898 + k * 78.233) - 0.5;
          const h2 = hfrac(b.i * 39.346 + k * 11.135) - 0.5;
          trail.push({
            x: pp[0] + h1 * 0.6, y: pp[1] + h2 * 0.6,
            f: 1 - k / (nP + 1),
            kind: (b.i + k) % 3,
          });
        }
        const a = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * b.tw + b.p3));
        out.push({
          x, y, a,
          color: GROVE_MOTE_COLORS[b.i % GROVE_MOTE_COLORS.length],
          r: 1.4 + (b.i % 5) * 0.15,
          sz: 0.24 + (((b.i * 37) % 10) / 10) * 0.14,
          ph: b.p3,
          trail,
        });
      }
      return out;
    } catch (e) { return null; }
  }
  const _moteSpr = {};
  function moteSprite(color) {
    try {
      if (_moteSpr[color]) return _moteSpr[color];
      const S = 64, cv = document.createElement("canvas");
      cv.width = S; cv.height = S;
      const c2 = cv.getContext("2d");
      let r = 255, gg = 255, b = 255;
      try {
        const h = String(color).replace("#", "");
        r = parseInt(h.slice(0, 2), 16); gg = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
      } catch (e) {}
      const g0 = c2.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      g0.addColorStop(0, "rgba(255,255,255,1)");
      g0.addColorStop(0.22, "rgba(" + r + "," + gg + "," + b + ",0.95)");
      g0.addColorStop(0.55, "rgba(" + r + "," + gg + "," + b + ",0.35)");
      g0.addColorStop(1, "rgba(" + r + "," + gg + "," + b + ",0)");
      c2.fillStyle = g0; c2.fillRect(0, 0, S, S);
      _moteSpr[color] = cv;
      return cv;
    } catch (e) { return null; }
  }
  // Additive wisp pass for a list from groveMotes: sparkling particle
  // trail, then a small circular halo with a bright round core per wisp.
  // One cached radial sprite per color — no per-frame gradients.
  function drawGroveMotes(ctx, ts, ox, oy, list) {
    try {
      if (!list || !list.length) return;
      const tNow = groveMoteTime();
      ctx.save();
      try {
        ctx.globalCompositeOperation = "lighter";
        for (const m of list) {
          const sx = m.x * ts + ox, sy = m.y * ts + oy;
          if (sx < -ts * 2 || sy < -ts * 2) continue;
          const a = Math.max(0, Math.min(1, m.a == null ? 0.8 : m.a));
          const coreR = Math.max(1.5, 0.075 * ts);
          // trail: 5-8 tiny sparkling particles back along its path —
          // white dots, colored plus-sparkles and diamonds, fading with age
          try {
            const tr = m.trail;
            if (tr && tr.length) {
              const tw = 0.6 + 0.4 * Math.sin(tNow * 3.1 + (m.ph || 0) + tr.length);
              for (const tp of tr) {
                const px = tp.x * ts + ox, py = tp.y * ts + oy;
                const al = a * tp.f * 0.85 * tw;
                if (al <= 0.01) continue;
                ctx.globalAlpha = al;
                if (tp.kind === 1) {
                  const L = Math.max(1.5, coreR * 0.9 * tp.f + 1);
                  ctx.strokeStyle = m.color;
                  ctx.lineWidth = Math.max(1, coreR * 0.22);
                  ctx.beginPath();
                  ctx.moveTo(px - L, py); ctx.lineTo(px + L, py);
                  ctx.moveTo(px, py - L); ctx.lineTo(px, py + L);
                  ctx.stroke();
                } else if (tp.kind === 2) {
                  const L = Math.max(1.2, coreR * 0.55 * tp.f + 0.8);
                  ctx.fillStyle = m.color;
                  ctx.beginPath();
                  ctx.moveTo(px, py - L); ctx.lineTo(px + L * 0.7, py);
                  ctx.lineTo(px, py + L); ctx.lineTo(px - L * 0.7, py);
                  ctx.closePath(); ctx.fill();
                } else {
                  ctx.fillStyle = "#ffffff";
                  ctx.beginPath(); ctx.arc(px, py, Math.max(0.8, coreR * 0.4 * tp.f + 0.5), 0, 7); ctx.fill();
                }
              }
            }
          } catch (eT) {}
          // halo: small circular glow (the wisp's round aura)
          const spr = moteSprite(m.color);
          if (spr) {
            const R = Math.max(2, (m.sz || 0.3) * ts);
            ctx.globalAlpha = a * 0.9;
            ctx.drawImage(spr, sx - R, sy - R, R * 2, R * 2);
          }
          // bright circular core: white heart with a colored crown dot
          try {
            ctx.globalAlpha = Math.min(1, a + 0.25);
            ctx.fillStyle = "#ffffff";
            ctx.beginPath(); ctx.arc(sx, sy, coreR * 0.7, 0, 7); ctx.fill();
            ctx.globalAlpha = a * 0.9;
            ctx.fillStyle = m.color;
            ctx.beginPath(); ctx.arc(sx, sy, coreR * 0.35, 0, 7); ctx.fill();
          } catch (eC) {}
        }
      } finally {
        try { ctx.globalAlpha = 1; } catch (e) {}
        try { ctx.restore(); } catch (e) {}
      }
    } catch (e) {}
  }

  async function enterGrove(poi) {
    try {
      const p = P();
      if (!p || !poi) return;
      if (p.hp <= 0) return;
      try { window.Sfx.stairs(); } catch (e) {}
      try { window.UI.toast("🌳 The hollow trunk opens — roots spiral down into green dark…", 4000); } catch (e2) {}
      await window.Game.travelDungeonTo(groveBaseOf(poi.dungeonId), 1);
    } catch (e) {}
  }

  // ---------- floor shaping: stamp the village into the cavern ----------
  function shapeFloor(d) {
    try {
      const T = window.CFG.T, SL = SOLID();
      if (!T || !d || !d.tiles) return null;
      const W = d.w | 0, H = d.h | 0, tiles = d.tiles;
      const rng = mulberry(((d.cx | 0) * 73856093) ^ ((d.cy | 0) * 19349663) ^ 0x9e3779b9);
      const at = (x, y) => ((x >= 1 && y >= 1 && x < W - 1 && y < H - 1) ? tiles[y * W + x] : T.DWALL);
      const set = (x, y, t) => { if (x >= 1 && y >= 1 && x < W - 1 && y < H - 1) tiles[y * W + x] = t; };
      const walk = (x, y) => { try { return !SL.has(at(x | 0, y | 0)); } catch (e) { return false; } };
      const occ = new Set();
      const k2 = (x, y) => x + "," + y;
      const claim = (x, y) => { occ.add(k2(x | 0, y | 0)); };
      // village anchor: largest chamber, biased to the map middle
      let ax = (W / 2) | 0, ay = (H / 2) | 0;
      try {
        const rms = (d.rooms || []).filter(r => r && r.rw >= 10 && r.rh >= 8);
        rms.sort((a, b) => (b.rw * b.rh) - (a.rw * a.rh));
        for (const r of rms) {
          const cx0 = r.rx + (r.rw >> 1), cy0 = r.ry + (r.rh >> 1);
          if (Math.abs(cx0 - W / 2) < W / 3 && Math.abs(cy0 - H / 2) < H / 3) { ax = cx0; ay = cy0; break; }
        }
        if ((rms[0] && (ax === ((W / 2) | 0)) && rms.length)) { const r = rms[0]; ax = r.rx + (r.rw >> 1); ay = r.ry + (r.rh >> 1); }
      } catch (e) {}
      // keep the entry stairs clear
      const ex0 = (d.entryPos && d.entryPos.x | 0) || 2, ey0 = (d.entryPos && d.entryPos.y | 0) || 2;
      const nearEntry = (x, y) => Math.hypot(x - ex0, y - ey0) < 7;
      // green: living floor — Root ground (dirt/grass with world-tree roots)
      // with meadow patches, never the old fungal carpet.
      const GX0 = ax - 28, GX1 = ax + 28, GY0 = ay - 18, GY1 = ay + 20;
      for (let y = GY0; y <= GY1; y++) for (let x = GX0; x <= GX1; x++) {
        if (nearEntry(x, y)) continue;
        if (at(x, y) === T.DWALL || at(x, y) === T.STONEWALL) {
          const pr = hash2(x * 3 + 7, y * 5 + 1);
          set(x, y, pr < 0.55 ? T.ROOT : pr < 0.8 ? T.GRASS : T.PATH);
        }
      }
      // open hollow: no dungeon rooms, ribs or stone masses inside — every
      // leftover dungeon/stone wall in the interior becomes living ground
      // (hut walls stamp later, so nothing built is touched; dead-room
      // floors become Root with it), and the rim ring grows into
      // world-tree foliage instead of dungeon stone: a living leaf
      // boundary, solid as rock and untargetable, so it can never be
      // broken open.
      try {
        const floorG = d.floorT || T.ROOT;
        const FOL = (T.FOLIAGE != null ? T.FOLIAGE : T.DWALL);
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
          const t = at(x, y);
          if (t === T.DWALL || t === T.STONEWALL) {
            const pr = hash2(x * 3 + 7, y * 5 + 1);
            set(x, y, pr < 0.65 ? floorG : T.GRASS);
          } else if (t === T.DFLOOR) set(x, y, floorG);
        }
        // Living boundary: a DEEP canopy band (not a single ring) so the
        // spirit village reads ringed by forest — no dungeon stone anywhere
        // near the rim, and no thin line with void behind it. The band is
        // solid foliage, untargetable, so it can never be broken open. The
        // entry stairs + approach stay carved walkable below.
        const BAND = 6;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (x < BAND || y < BAND || x >= W - BAND || y >= H - BAND) tiles[y * W + x] = FOL;
        }
        // re-open the entry stairs + a walkable approach through the band
        try {
          const exx = (d.entryPos && d.entryPos.x | 0) || (W >> 1), eyy = (d.entryPos && d.entryPos.y | 0) || (H - 8);
          for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) {
            const x = exx + ox, y = eyy + oy;
            if (x >= 1 && y >= 1 && x < W - 1 && y < H - 1) {
              if (x === exx && y === eyy) tiles[y * W + x] = T.STAIRS;
              else if (tiles[y * W + x] === FOL) tiles[y * W + x] = floorG;
            }
          }
        } catch (eBand) {}
        // the bake's own wall id is foliage too, so out-of-bounds renders
        // as canopy (tileAtGx returns wallT beyond the map) — never stone.
        try { d.wallT = FOL; } catch (eWT) {}
      } catch (eClear) {}
      // meadow patches inside the green: grass / tall grass / blooms
      try {
        for (let i = 0; i < 26; i++) {
          const cxp = GX0 + 2 + ((rng() * (GX1 - GX0 - 4)) | 0), cyp = GY0 + 2 + ((rng() * (GY1 - GY0 - 4)) | 0);
          const r = 1 + ((rng() * 3) | 0);
          const kind = rng() < 0.4 ? T.GRASS : rng() < 0.65 ? T.TALLGRASS : rng() < 0.85 ? T.FLOWER : T.ROOT;
          for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
            if (ox * ox + oy * oy > r * r + r) continue;
            const x = cxp + ox, y = cyp + oy;
            if (nearEntry(x, y) || occ.has(k2(x, y))) continue;
            const t = at(x, y);
            if (t === T.ROOT || t === T.GRASS || t === T.PATH || t === (d.floorT || T.ROOT)) set(x, y, kind);
          }
        }
      } catch (eMeadow) {}
      // stream: east-west water band with plank bridges (south of the green)
      const sy = ay + 8;
      const bridges = [ax - 17, ax - 5, ax + 7, ax + 17];
      for (let x = ax - 26; x <= ax + 26; x++) {
        if (nearEntry(x, sy) || nearEntry(x, sy + 1)) continue;
        const isBridge = bridges.some(b => x >= b && x < b + 3);
        set(x, sy, isBridge ? T.BRIDGE : T.WATER);
        set(x, sy + 1, isBridge ? T.BRIDGE : T.WATER);
        claim(x, sy); claim(x, sy + 1);
      }
      // ponds: one north-west of the green, one south-east past the stream
      const px = ax - 13, py = ay - 7;
      for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) {
        if (nearEntry(px + x, py + y)) continue;
        set(px + x, py + y, T.WATER); claim(px + x, py + y);
      }
      try {
        const qx = ax + 12, qy = ay + 13;
        for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) {
          if (nearEntry(qx + x, qy + y)) continue;
          if (at(qx + x, qy + y) === T.BRIDGE || at(qx + x, qy + y) === T.WATER) continue;
          set(qx + x, qy + y, T.WATER); claim(qx + x, qy + y);
        }
      } catch (ePond2) {}
      // treehouse huts: three exteriors sharing a 7-wide footprint, every one
      // grown around living trunks — (A) open-front timber hut, (B) round
      // root-pod with a root-arch door, (C) stilt platform with a rope
      // ladder under a broad grandfather crown.
      const furn = [];
      const hutDoors = [];
      const huts = [];
      // Hut records: each treehouse is a real building — a custom canvas
      // exterior drawn over its plot (see drawHutExteriors) that lifts
      // X-ray-style when the player steps inside, revealing the walled
      // room + furniture underneath. Same contract as surface buildings.
      function hutRec(kind, hx, hy, x1, y1, dx, dy, seed) {
        huts.push({ id: "gh" + seed, kind, hx, hy, x0: hx, y0: hy, x1, y1, dx, dy, seed });
      }
      function hutA(hx, hy) {
        // walls: top + flanks (south stays open)
        for (let x = hx; x <= hx + 6; x++) { if (!nearEntry(x, hy)) set(x, hy, T.HOUSEWALL); claim(x, hy); }
        for (let y = hy + 1; y <= hy + 6; y++) {
          if (!nearEntry(hx, y)) { set(hx, y, T.HOUSEWALL); claim(hx, y); }
          if (!nearEntry(hx + 6, y)) { set(hx + 6, y, T.HOUSEWALL); claim(hx + 6, y); }
        }
        for (let y = hy + 1; y <= hy + 5; y++) for (let x = hx + 1; x <= hx + 5; x++) {
          if (!nearEntry(x, y)) set(x, y, T.PLANKS);
        }
        // living trunk behind the hut + canopy crown above it
        if (!nearEntry(hx + 3, hy - 1)) set(hx + 3, hy - 1, T.TREE);
        if (!nearEntry(hx + 3, hy - 2)) set(hx + 3, hy - 2, T.TREE);
        claim(hx + 3, hy - 1); claim(hx + 3, hy - 2);
        furn.push({ x: hx + 3, y: hy - 2, gx: hx + 3, gy: hy - 2, kind: "treecanopy" });
        furn.push({ x: hx + 3, y: hy + 7, gx: hx + 3, gy: hy + 7, kind: "rootarch" });
        furn.push({ x: hx + 1, y: hy + 1, gx: hx + 1, gy: hy + 1, kind: "bed" });
        furn.push({ x: hx + 4, y: hy + 2, gx: hx + 4, gy: hy + 2, kind: "table" });
        furn.push({ x: hx + 2, y: hy + 4, gx: hx + 2, gy: hy + 4, kind: "lantern_f" });
        hutDoors.push({ x: hx + 3, y: hy + 7 });
      }
      function hutB(hx, hy) {
        // round root-pod: clipped corners, plank nest floor, trunk living
        // INSIDE the back wall, root-arch door to the south.
        for (let x = hx + 1; x <= hx + 5; x++) { if (!nearEntry(x, hy)) set(x, hy, T.HOUSEWALL); claim(x, hy); }
        for (let y = hy + 1; y <= hy + 5; y++) {
          if (!nearEntry(hx, y)) { if (!(y === hy + 5)) { set(hx, y, T.HOUSEWALL); claim(hx, y); } }
          if (!nearEntry(hx + 6, y)) { if (!(y === hy + 5)) { set(hx + 6, y, T.HOUSEWALL); claim(hx + 6, y); } }
        }
        for (let x = hx + 1; x <= hx + 5; x++) { if (!nearEntry(x, hy + 6)) set(x, hy + 6, T.HOUSEWALL); claim(x, hy + 6); }
        // open the door Arch (two tiles, center-south)
        if (!nearEntry(hx + 2, hy + 6)) set(hx + 2, hy + 6, T.PLANKS);
        if (!nearEntry(hx + 3, hy + 6)) set(hx + 3, hy + 6, T.PLANKS);
        for (let y = hy + 1; y <= hy + 5; y++) for (let x = hx + 1; x <= hx + 5; x++) {
          if (!nearEntry(x, y)) set(x, y, T.PLANKS);
        }
        // living heart-trunk at the back + canopy above it
        if (!nearEntry(hx + 3, hy)) set(hx + 3, hy, T.TREE);
        claim(hx + 3, hy);
        furn.push({ x: hx + 3, y: hy, gx: hx + 3, gy: hy, kind: "treecanopy" });
        furn.push({ x: hx + 3, y: hy + 6, gx: hx + 3, gy: hy + 6, kind: "rootarch" });
        furn.push({ x: hx + 1, y: hy + 2, gx: hx + 1, gy: hy + 2, kind: "bed" });
        furn.push({ x: hx + 4, y: hy + 3, gx: hx + 4, gy: hy + 3, kind: "table" });
        furn.push({ x: hx + 2, y: hy + 4, gx: hx + 2, gy: hy + 4, kind: "lantern_f" });
        hutDoors.push({ x: hx + 3, y: hy + 7 });
      }
      function hutC(hx, hy) {
        // stilt platform: low rails north + posts, full plank deck, rope
        // ladder up the grandfather trunk behind, broad crown above.
        for (let x = hx; x <= hx + 6; x++) { if (!nearEntry(x, hy)) set(x, hy, T.HOUSEWALL); claim(x, hy); }
        for (const [pxx, pyy] of [[hx, hy + 1], [hx, hy + 2], [hx + 6, hy + 1], [hx + 6, hy + 2]]) {
          if (!nearEntry(pxx, pyy)) { set(pxx, pyy, T.HOUSEWALL); claim(pxx, pyy); }
        }
        for (let y = hy + 1; y <= hy + 5; y++) for (let x = hx + 1; x <= hx + 5; x++) {
          if (!nearEntry(x, y)) set(x, y, T.PLANKS);
        }
        // grandfather trunk behind the deck + broad crown + ladder
        if (!nearEntry(hx + 1, hy - 1)) set(hx + 1, hy - 1, T.TREE);
        if (!nearEntry(hx + 1, hy - 2)) set(hx + 1, hy - 2, T.TREE);
        claim(hx + 1, hy - 1); claim(hx + 1, hy - 2);
        furn.push({ x: hx + 1, y: hy - 2, gx: hx + 1, gy: hy - 2, kind: "canopy_big" });
        furn.push({ x: hx + 5, y: hy + 1, gx: hx + 5, gy: hy + 1, kind: "treeladder" });
        furn.push({ x: hx + 3, y: hy + 7, gx: hx + 3, gy: hy + 7, kind: "rootarch" });
        furn.push({ x: hx + 2, y: hy + 2, gx: hx + 2, gy: hy + 2, kind: "bed" });
        furn.push({ x: hx + 4, y: hy + 3, gx: hx + 4, gy: hy + 3, kind: "table" });
        furn.push({ x: hx + 1, y: hy + 4, gx: hx + 1, gy: hy + 4, kind: "lantern_f" });
        hutDoors.push({ x: hx + 3, y: hy + 7 });
      }
      function hut(hx, hy, v) {
        const kind = (v % 3) === 1 ? "hutB" : (v % 3) === 2 ? "hutC" : "hutA";
        hutRec(kind, hx, hy, hx + 6, hy + 6, hx + 3, hy + 6, hutSeed());
        if (kind === "hutB") hutB(hx, hy);
        else if (kind === "hutC") hutC(hx, hy);
        else hutA(hx, hy);
      }
      let hutN = 0;
      function hutSeed() { return hutN++; }
      // elder hall: 11x8 open-front great hut north of the green
      function hall(ex, ey) {
        for (let x = ex; x <= ex + 10; x++) { if (!nearEntry(x, ey)) set(x, ey, T.HOUSEWALL); claim(x, ey); }
        for (let y = ey + 1; y <= ey + 7; y++) {
          if (!nearEntry(ex, y)) { set(ex, y, T.HOUSEWALL); claim(ex, y); }
          if (!nearEntry(ex + 10, y)) { set(ex + 10, y, T.HOUSEWALL); claim(ex + 10, y); }
        }
        for (let y = ey + 1; y <= ey + 7; y++) for (let x = ex + 1; x <= ex + 9; x++) {
          if (!nearEntry(x, y)) set(x, y, T.PLANKS);
        }
        // hall plot record (longhouse exterior, same X-ray contract)
        hutRec("hall", ex, ey, ex + 10, ey + 7, ex + 5, ey + 7, 99);
        // flanking trunks with crowns
        for (const tx of [ex + 1, ex + 9]) {
          if (!nearEntry(tx, ey - 1)) set(tx, ey - 1, T.TREE);
          if (!nearEntry(tx, ey - 2)) set(tx, ey - 2, T.TREE);
          claim(tx, ey - 1); claim(tx, ey - 2);
          furn.push({ x: tx, y: ey - 2, gx: tx, gy: ey - 2, kind: "treecanopy" });
        }
        furn.push({ x: ex + 5, y: ey + 1, gx: ex + 5, gy: ey + 1, kind: "altar" });
        furn.push({ x: ex + 5, y: ey + 3, gx: ex + 5, gy: ey + 3, kind: "longtable" });
        furn.push({ x: ex + 3, y: ey + 2, gx: ex + 3, gy: ey + 2, kind: "candle" });
        furn.push({ x: ex + 7, y: ey + 2, gx: ex + 7, gy: ey + 2, kind: "candle" });
        furn.push({ x: ex + 1, y: ey + 6, gx: ex + 1, gy: ey + 6, kind: "lantern_f" });
        furn.push({ x: ex + 9, y: ey + 6, gx: ex + 9, gy: ey + 6, kind: "lantern_f" });
        hutDoors.push({ x: ex + 5, y: ey + 8 });
      }
      // a real village now: fourteen treehouses in three exteriors ringing
      // the green plus the great elder hall to the north.
      const hutSpots = [
        [ax - 25, ay - 14], [ax - 17, ay - 15], [ax - 9, ay - 15], [ax - 1, ay - 15], [ax + 7, ay - 14],
        [ax - 27, ay - 3], [ax + 20, ay - 3],
        [ax - 10, ay - 4], [ax + 3, ay - 4],
        [ax - 25, ay + 12], [ax - 17, ay + 13], [ax - 9, ay + 13], [ax - 1, ay + 13], [ax + 7, ay + 12],
      ];
      hutSpots.forEach(([hx, hy], i) => hut(hx, hy, i));
      const hallX = ax - 5, hallY = ay - 28;
      hall(hallX, hallY);
      // interior grove: a CLEARED settlement inside a forest ring. The
      // village heart (green, hut door-fronts, ways) stays open — trees
      // grow in CLUSTERS on the outskirts, thickening toward the green's
      // edges, like a forest cleared to make room for homes. Near homes
      // crowns keep one tile of breathing room; out on the rim they close
      // into true groves (capped at 2 crown neighbours + no 2x2 solid
      // block, so paths and door-fronts never seal).
      const treeKinds = [T.TREE, T.TREE, T.TREE, T.PINE, T.PINE, T.WILLOW, T.SAKURA, T.BIRCH, T.REDWOOD, T.BIRCH];
      const crownAt = (x, y) => {
        const t = at(x, y);
        return t === T.TREE || t === T.PINE || t === T.WILLOW || t === T.SAKURA || t === T.BIRCH || t === T.REDWOOD || t === T.CRYSTAL;
      };
      const crownNear = (x, y) => {
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          if (!ox && !oy) continue;
          if (crownAt(x + ox, y + oy)) return true;
        }
        return false;
      };
      const crownCount = (x, y) => {
        let n = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          if (!ox && !oy) continue;
          if (crownAt(x + ox, y + oy)) n++;
        }
        return n;
      };
      // planting (x,y) as a crown would close a 2x2 solid block with its
      // neighbours — the one seal that reads as a wall across a path.
      const makesBlock = (x, y) => {
        const sq = [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]];
        for (const [sx, sy] of sq) {
          if (crownAt(sx, sy) && crownAt(sx + 1, sy) && crownAt(sx, sy + 1) && crownAt(sx + 1, sy + 1)) return true;
          // same test with (x,y) assumed crown: the three OTHER cells grown
          if (!(sx <= x && x <= sx + 1 && sy <= y && y <= sy + 1)) continue;
          let others = 0;
          for (const [ox, oy] of [[sx, sy], [sx + 1, sy], [sx, sy + 1], [sx + 1, sy + 1]]) {
            if (ox === x && oy === y) continue;
            if (crownAt(ox, oy)) others++;
          }
          if (others === 3) return true;
        }
        return false;
      };
      // cluster seeds ring the green: 14 groves at ~0.72-0.97 of the green
      // half-size, so the middle stays clear and the rim turns to forest.
      const groveClusters = [];
      try {
        const NC = 14;
        for (let i = 0; i < NC; i++) {
          const ang = (i / NC) * Math.PI * 2 + (rng() - 0.5) * 0.5;
          const rr = 0.72 + rng() * 0.25;
          let cxp = Math.round(ax + Math.cos(ang) * 28 * rr);
          let cyp = Math.round(ay + Math.sin(ang) * 19 * rr);
          if (cxp < GX0 + 2) cxp = GX0 + 2;
          if (cxp > GX1 - 2) cxp = GX1 - 2;
          if (cyp < GY0 + 2) cyp = GY0 + 2;
          if (cyp > GY1 - 2) cyp = GY1 - 2;
          groveClusters.push({ x: cxp, y: cyp, r: 2.5 + rng() * 3.5 });
        }
      } catch (eCl) {}
      // normalized heart distance: <0.5 = village core (cleared),
      // 0.5-0.75 = mid ring (thinned), >0.75 = outskirts (forest).
      const heartClear = (x, y) => {
        const nx = (x - ax) / 26, ny = (y - ay) / 18;
        return Math.sqrt(nx * nx + ny * ny);
      };
      let placed = 0;
      for (let t = 0; t < 12000 && placed < 700; t++) {
        let x, y;
        if (rng() < 0.78 && groveClusters.length) {
          const c = groveClusters[(rng() * groveClusters.length) | 0];
          const dx = (rng() + rng() + rng() - 1.5) / 1.5 * c.r * 1.7;
          const dy = (rng() + rng() + rng() - 1.5) / 1.5 * c.r * 1.7;
          x = Math.round(c.x + dx); y = Math.round(c.y + dy);
        } else {
          x = GX0 + 1 + ((rng() * (GX1 - GX0 - 1)) | 0); y = GY0 + 1 + ((rng() * (GY1 - GY0 - 1)) | 0);
        }
        if (x < GX0 + 1 || x > GX1 - 1 || y < GY0 + 1 || y > GY1 - 1) continue;
        if (nearEntry(x, y) || occ.has(k2(x, y))) continue;
        if (at(x, y) !== T.ROOT && at(x, y) !== T.GRASS && at(x, y) !== T.PATH && at(x, y) !== (d.floorT || T.ROOT)) continue;
        let clear = true;
        for (const hd of hutDoors) if (Math.hypot(hd.x - x, hd.y - y) < 2.5) { clear = false; break; }
        if (!clear) continue;
        const nd = heartClear(x, y);
        const pick = rng();
        if (pick < 0.85) {
          if (nd < 0.5) continue; // the cleared heart: no trees at all
          if (nd < 0.75) {
            if (rng() > 0.35) continue; // mid ring: thin scatter only
            if (crownNear(x, y)) continue;
          } else {
            if (crownCount(x, y) > 2) continue; // outskirts: true groves
            if (makesBlock(x, y)) continue;
          }
          set(x, y, treeKinds[(rng() * treeKinds.length) | 0]);
        }
        else if (pick < 0.90) set(x, y, T.TALLGRASS);
        else if (pick < 0.96) set(x, y, T.FLOWER);
        else if (pick < 0.985) set(x, y, T.GRASS);
        else {
          if (nd < 0.6) continue;
          if (crownNear(x, y)) continue;
          set(x, y, T.CRYSTAL);
        }
        claim(x, y); placed++;
      }
      // outer wilds: the Hollow breathes beyond the village — winding dirt
      // ways from the roots to the homes and hall, a north brook + side
      // ponds with plank causeways, and scattered wild trees, blooms and
      // glow-crystals. Deterministic (same rng stream), kept outside the
      // home/stream/pond/entry claims so the wilds never crowd the village.
      const inHeart = (x, y, pad) => (x >= GX0 - (pad || 0) && x <= GX1 + (pad || 0) && y >= GY0 - (pad || 0) && y <= GY1 + (pad || 0));
      const hallX0 = hallX - 2, hallX1 = hallX + 12, hallY0 = hallY - 4, hallY1 = hallY + 9;
      const inHall = (x, y, pad) => (x >= hallX0 - (pad || 0) && x <= hallX1 + (pad || 0) && y >= hallY0 - (pad || 0) && y <= hallY1 + (pad || 0));
      const wildOk = (x, y, pad) => {
        if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3) return false;
        if (nearEntry(x, y)) return false;
        if (inHeart(x, y, pad || 2)) return false;
        if (inHall(x, y, pad || 2)) return false;
        if (occ.has(k2(x, y))) return false;
        const t = at(x, y);
        return t === T.ROOT || t === T.GRASS || t === T.PATH || t === T.TALLGRASS || t === T.FLOWER || t === (d.floorT || T.ROOT);
      };
      // winding dirt ways: roots -> village south, village -> hall mouth,
      // and an east-west wander through the green. Claimed so ponds/wilds keep off.
      function stampWay(x0, y0, x1, y1) {
        let x = Math.round(x0), y = Math.round(y0);
        const tx = Math.round(x1), ty = Math.round(y1);
        let guard = 0;
        const carve = (cx, cy) => {
          for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
            if (Math.abs(ox) + Math.abs(oy) > 1) continue;
            const px = cx + ox, py = cy + oy;
            if (px < 2 || py < 2 || px >= W - 2 || py >= H - 2) continue;
            if (occ.has(k2(px, py))) continue;
            const t = at(px, py);
            if (t === T.ROOT || t === T.GRASS || t === T.PATH || t === (d.floorT || T.ROOT) || t === T.TALLGRASS || t === T.FLOWER) { set(px, py, T.PATH); claim(px, py); }
          }
        };
        carve(x, y);
        while ((x !== tx || y !== ty) && guard++ < 300) {
          if (x !== tx && (y === ty || rng() < 0.6)) x += Math.sign(tx - x);
          else if (y !== ty) y += Math.sign(ty - y);
          else x += Math.sign(tx - x);
          if (rng() < 0.3) {
            if (rng() < 0.5) x = Math.max(2, Math.min(W - 3, x + (rng() < 0.5 ? -1 : 1)));
            else y = Math.max(2, Math.min(H - 3, y + (rng() < 0.5 ? -1 : 1)));
          }
          carve(x, y);
        }
        carve(tx, ty);
      }
      try {
        stampWay(ex0, ey0 - 1, ax, ay + 11);
        stampWay(ax, ay - 13, hallX + 5, hallY + 8);
        stampWay(ax - 14, ay + 2, ax + 14, ay + 2);
      } catch (eWay) {}
      // north brook: an east-west run far above the hall, crossed by two
      // plank bridges. Stamped whole (village claims never reach this far).
      try {
        const by = ay - 38;
        if (by > 4) {
          const bx0 = Math.max(3, ax - 26), bx1 = Math.min(W - 4, ax + 26);
          const brs = [ax - 8, ax + 9];
          for (let x = bx0; x <= bx1; x++) {
            for (let oy = 0; oy < 2; oy++) {
              const y = by + oy;
              if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) continue;
              if (nearEntry(x, y)) continue;
              const isBridge = brs.some(b => x >= b && x < b + 3);
              set(x, y, isBridge ? T.BRIDGE : T.WATER);
              claim(x, y);
            }
          }
        }
      } catch (eBrook) {}
      // side ponds with plank causeways (walkable around AND across).
      function stampPond(px, py, pw, ph) {
        for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
          if (!wildOk(px + x, py + y, 0)) return false;
        }
        for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { set(px + x, py + y, T.WATER); claim(px + x, py + y); }
        const jy = py + ((rng() * ph) | 0);
        for (let x = px - 1; x <= px + pw; x++) {
          if (x < 2 || x >= W - 2) continue;
          if (at(x, jy) === T.DWALL || at(x, jy) === T.STONEWALL) continue;
          set(x, jy, T.PLANKS); claim(x, jy);
        }
        return true;
      }
      try {
        stampPond(ax - 32, ay - 14, 4, 3);
        stampPond(ax + 27, ay - 12, 4, 3);
        stampPond(ax - 30, ay + 16, 5, 3);
      } catch (ePond) {}
      // wild planting outside the claims: the forest the village was cut
      // from. Same cluster grammar as the interior rim — ~22 groves in the
      // annulus between the homes and the canopy band, closing into dense
      // stands (up to 2 crown neighbours, never a 2x2 block) so the wilds
      // read as forest with glades, not scattered park trees.
      const wildTrees = [T.TREE, T.TREE, T.PINE, T.PINE, T.WILLOW, T.SAKURA, T.BIRCH, T.REDWOOD, T.BIRCH, T.WILLOW];
      const wildCrown = (x, y) => {
        const t = at(x, y);
        return t === T.TREE || t === T.PINE || t === T.WILLOW || t === T.SAKURA || t === T.BIRCH || t === T.REDWOOD || t === T.CRYSTAL;
      };
      const wildCount = (x, y) => {
        let n = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          if (!ox && !oy) continue;
          if (wildCrown(x + ox, y + oy)) n++;
        }
        return n;
      };
      const wildBlock = (x, y) => {
        const sq = [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]];
        for (const [sx, sy] of sq) {
          if (!(sx <= x && x <= sx + 1 && sy <= y && y <= sy + 1)) continue;
          let others = 0;
          for (const [ox, oy] of [[sx, sy], [sx + 1, sy], [sx, sy + 1], [sx + 1, sy + 1]]) {
            if (ox === x && oy === y) continue;
            if (wildCrown(ox, oy)) others++;
          }
          if (others === 3) return true;
        }
        return false;
      };
      const wildClusters = [];
      try {
        for (let i = 0; i < 22; i++) {
          let bx = -1, by = -1;
          for (let tr = 0; tr < 20; tr++) {
            const tx = 3 + ((rng() * (W - 6)) | 0), ty = 3 + ((rng() * (H - 6)) | 0);
            if (!wildOk(tx, ty, 4)) continue;
            if (Math.hypot(tx - ax, ty - ay) < 26) continue; // keep the cleared view out from the green
            bx = tx; by = ty; break;
          }
          if (bx < 0) continue;
          wildClusters.push({ x: bx, y: by, r: 3 + rng() * 3 });
        }
      } catch (eWCl) {}
      try {
        let wt = 0;
        for (let t = 0; t < 14000 && wt < 900; t++) {
          let x, y;
          if (rng() < 0.85 && wildClusters.length) {
            const c = wildClusters[(rng() * wildClusters.length) | 0];
            const dx = (rng() + rng() + rng() - 1.5) / 1.5 * c.r * 1.6;
            const dy = (rng() + rng() + rng() - 1.5) / 1.5 * c.r * 1.6;
            x = Math.round(c.x + dx); y = Math.round(c.y + dy);
          } else {
            x = 3 + ((rng() * (W - 6)) | 0); y = 3 + ((rng() * (H - 6)) | 0);
          }
          if (!wildOk(x, y, 1)) continue;
          const pick = rng();
          if (pick < 0.88) {
            if (wildCount(x, y) > 2) continue;
            if (wildBlock(x, y)) continue;
            set(x, y, wildTrees[(rng() * wildTrees.length) | 0]);
          }
          else if (pick < 0.93) set(x, y, T.TALLGRASS);
          else set(x, y, T.FLOWER);
          claim(x, y); wt++;
        }
      } catch (eWT) {}
      try {
        let wc = 0;
        for (let t = 0; t < 120 && wc < 6; t++) {
          const x = 3 + ((rng() * (W - 6)) | 0), y = 3 + ((rng() * (H - 6)) | 0);
          if (!wildOk(x, y, 2)) continue;
          if (solidNear(x, y)) continue;
          set(x, y, T.CRYSTAL); claim(x, y); wc++;
        }
      } catch (eWC) {}
      // Root veins out in the wilds: dirt/grass ground laced with runners.
      try {
        let rv = 0;
        for (let t = 0; t < 300 && rv < 40; t++) {
          const x = 3 + ((rng() * (W - 6)) | 0), y = 3 + ((rng() * (H - 6)) | 0);
          if (!wildOk(x, y, 1)) continue;
          if (solidNear(x, y)) continue;
          set(x, y, T.ROOT); claim(x, y); rv++;
        }
      } catch (eRV) {}
      // (rock teeth retired: no freestanding dungeon stone inside the
      // hollow — the wilds plant trees there instead.)
      // connectivity repair: every hut door, the hall mouth, bridge ends and
      // the elder spot must reach the entry stairs — carve living floor back
      // through any wall the stamp sealed off.
      function carveL(ax0, ay0, bx0, by0) {
        let x = Math.max(1, Math.min(W - 2, Math.round(ax0))), y = Math.max(1, Math.min(H - 2, Math.round(ay0)));
        const tx = Math.max(1, Math.min(W - 2, Math.round(bx0))), ty = Math.max(1, Math.min(H - 2, Math.round(by0)));
        let guard = 0;
        while ((x !== tx || y !== ty) && guard++ < 400) {
          if (x !== tx) x += Math.sign(tx - x);
          else if (y !== ty) y += Math.sign(ty - y);
          const cur = at(x, y);
          if (cur === T.DWALL || cur === T.STONEWALL || cur === T.ROOF || cur === T.TREE) set(x, y, T.ROOT);
        }
      }
      const seen = new Uint8Array(W * H);
      const q = [[ex0, ey0]];
      try {
        if (walk(ex0, ey0)) seen[ey0 * W + ex0] = 1;
        while (q.length) {
          const [qx, qy] = q.pop();
          for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = qx + ox, ny = qy + oy;
            if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1 || seen[ny * W + nx]) continue;
            if (!walk(nx, ny)) continue;
            seen[ny * W + nx] = 1; q.push([nx, ny]);
          }
        }
      } catch (e) {}
      const mustReach = hutDoors.concat([{ x: hallX + 5, y: hallY + 8 }, { x: ax - 17, y: sy }, { x: ax - 5, y: sy }, { x: ax + 7, y: sy }, { x: ax + 17, y: sy }]);
      for (const pt of mustReach) {
        try {
          const xi = Math.round(pt.x), yi = Math.round(pt.y);
          if (xi < 1 || yi < 1 || xi >= W - 1 || yi >= H - 1) continue;
          if (!seen[yi * W + xi]) carveL(ex0, ey0, xi, yi);
        } catch (e) {}
      }
      // villager spots: hut door-fronts + green wanderers; elders in the hall.
      // One villager per treehouse plus a crowd of wanderers, so the whole
      // village reads alive. Wanderer anchors are nudged to the nearest
      // walkable tile, so nobody spawns inside a trunk, wall or the stream.
      const spots = hutSpots.map(([hx, hy]) => ({ x: hx + 3.5, y: hy + 7.5 }));
      const wanderAnchors = [
        [ax - 6, ay - 2], [ax + 6, ay - 2], [ax - 12, ay + 1], [ax + 12, ay + 1],
        [ax - 4, ay + 5], [ax + 4, ay + 5], [ax - 9, ay + 6], [ax + 9, ay + 6],
        [ax - 14, ay - 2], [ax + 14, ay - 2], [ax, ay - 6], [ax, ay - 11],
        [ax - 18, ay + 5], [ax + 18, ay + 5], [ax - 6, ay - 9], [ax + 6, ay - 9],
      ];
      for (const [wx, wy] of wanderAnchors) {
        const sx = Math.round(wx), syy = Math.round(wy);
        let done = false;
        for (let rr = 0; rr <= 6 && !done; rr++) {
          for (let oy = -rr; oy <= rr && !done; oy++) for (let ox = -rr; ox <= rr && !done; ox++) {
            if (Math.max(Math.abs(ox), Math.abs(oy)) !== rr) continue;
            const nx = sx + ox, ny = syy + oy;
            if (nx < 2 || ny < 2 || nx >= W - 2 || ny >= H - 2) continue;
            if (nearEntry(nx, ny)) continue;
            if (walk(nx, ny)) { spots.push({ x: nx + 0.5, y: ny + 0.5 }); done = true; }
          }
        }
        if (!done) spots.push({ x: sx + 0.5, y: syy + 0.5 });
      }
      const elder = { x: hallX + 5.5, y: hallY + 4.5 };
      const elders = [elder, { x: hallX + 2.5, y: hallY + 5.5 }, { x: hallX + 8.5, y: hallY + 5.5 }];
      return {
        furn, portalPos: null,
        grove: {
          v: 7,
          village: { x: ax, y: ay }, spots, elder, elders, huts,
          treeGx: (d.cx * 16 + 8), treeGy: (d.cy * 16 + 8),
        },
      };
    } catch (e) { return null; }
  }

  // ---------- treehouse exteriors (surface-buildings X-ray contract) ----------
  // Each hut is a real building: the walled room + furniture are map tiles
  // (always baked), and a custom canvas exterior draws over the hut's plot
  // every frame — except the one the player stands inside, which lifts to
  // reveal the interior. Same split as townhouses/stables: outside the
  // building looks like one thing (a treehouse), inside like another.
  function groveHuts() {
    try {
      const g = G();
      const d = g && g.dungeon;
      if (!d || !d.grove || !d.grove.huts) return [];
      return d.grove.huts;
    } catch (e) { return []; }
  }
  function hutAt(gx, gy) {
    try {
      const x = Math.floor(gx), y = Math.floor(gy);
      for (const h of groveHuts()) {
        if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return h;
      }
    } catch (e) {}
    return null;
  }
 function hutPlot(h) {
    // paint region: the room rect itself — exteriors + lawn must fit within
    // the hut's own wall/fence footprint, never overhanging neighbor plots.
    // (hutAt X-ray test uses the same rect.)
    return { x0: h.x0, y0: h.y0, x1: h.x1, y1: h.y1 };
  }
  // Bounds order matches the caller (and Buildings.drawRoofs): x-bounds, then
  // y-bounds. (These were once (gx0, gy0, gx1, gy1) while the call passed
  // (gx0-1, gx1+1, gy0-1, gy1+1) — every hut failed the cull and exteriors
  // blinked on/off as the camera moved, reading as phantom X-ray lifts.)
  function drawHutExteriors(ctx, ts, ox, oy, insideHut, gx0, gx1, gy0, gy1) {
    try {
      const list = groveHuts();
      if (!list.length) return;
      for (const h of list) {
        if (!h) continue;
        if (insideHut && h.id === insideHut.id) continue;
        const pl = hutPlot(h);
        if (pl.x1 < gx0 || pl.x0 > gx1 || pl.y1 < gy0 || pl.y0 > gy1) continue;
        try { drawHutExterior(ctx, ts, ox, oy, h, pl); } catch (e) {}
      }
    } catch (e) {}
  }
  function drawHutExterior(ctx, ts, ox, oy, h, pl) {
    const u = ts / 32;
    const X = (gx) => gx * ts + ox, Y = (gy) => gy * ts + oy;
    const R = (gx, gy, w, hh, c) => { ctx.fillStyle = c; ctx.fillRect(X(gx), Y(gy), w * ts, hh * ts); };
    const E = (cx, cy, rx, ry, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(X(cx), Y(cy), Math.max(0.5, rx * ts), Math.max(0.5, ry * ts), 0, 0, 7); ctx.fill(); };
    const H2 = (n) => { const s = Math.sin(h.seed * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); };
    const INK = "#140b04", BARK = "#4a2f1a", BARKL = "#6b4423", BARKD = "#241207";
    const LEAF = "#1e4d2a", LEAFL = "#2f6b3a", LEAFH = "#418641";
    try { ctx.save(); } catch (e) {}
    try { ctx.beginPath(); ctx.rect(X(pl.x0), Y(pl.y0), (pl.x1 - pl.x0 + 1) * ts, (pl.y1 - pl.y0 + 1) * ts); ctx.clip(); } catch (e) {}
    try {
      const cx = (h.x0 + h.x1 + 1) / 2; // room center x (tiles)
      // opaque glade plot: the exterior covers the whole footprint like a
      // surface lawn, hiding walls/floors until X-ray — except a gate notch
      // at the door, so the way in (and the folk by it) stay readable.
      const gx0 = pl.x0, gy0 = pl.y0, gx1 = pl.x1 + 1, gy1 = h.y1 + 1;
      R(gx0, gy0, gx1 - gx0, gy1 - gy0, "#33552e");
      for (let i = 0; i < 60; i++) {
        const fx = gx0 + H2(i * 3 + 1) * (gx1 - gx0), fy = gy0 + H2(i * 7 + 2) * (gy1 - gy0);
        R(fx, fy, 0.18, 0.18, H2(i * 13) < 0.5 ? "#2a4726" : "#3e6638");
      }
      R(gx0, gy0, gx1 - gx0, 0.2, "rgba(0,0,0,0.28)");
      // gate notch: clear the fill over the door tiles (one row — the greeter
      // on the apron below stays on real ground, visible through the gate)
      const nxx0 = h.dx - 1, nxx1 = h.dx + 2;
      // (notch redraws ground: base dirt with grass flecks)
      R(nxx0, h.y1, nxx1 - nxx0, 1, "#6e5636");
      for (let i = 0; i < 6; i++) {
        const fx = nxx0 + H2(900 + i * 3) * (nxx1 - nxx0), fy = h.y1 + H2(900 + i * 7);
        R(fx, fy, 0.18, 0.18, H2(900 + i) < 0.5 ? "#5e4630" : "#3f8a41");
      }
      // ground shadow under the mass
      E(cx, pl.y1 + 0.4, (pl.x1 - pl.x0) * 0.42, 0.5, "rgba(0,0,0,0.32)");
      // shrink the grown mass a touch so a fence reads around it: scale
      // about the gate row (bottom-center), so tops/sides pull inward while
      // the door stays pinned at the gate. Fence/arch/gate stay unshrunk.
      const SHK = (h.kind === "hall" ? 0.88 : 0.84);
      const _spx = X(cx), _spy = Y(pl.y1 + 1);
      const shrinkOn = () => {
        try {
          ctx.save();
          ctx.translate(_spx, _spy); ctx.scale(SHK, SHK); ctx.translate(-_spx, -_spy);
        } catch (e) {}
      };
      const shrinkOff = () => { try { ctx.restore(); } catch (e) {} };
      // living crown shared by all four: lobed blobs over a dark shell
      const crown = (lobes) => {
        for (const L of lobes) E(L[0], L[1], L[2] + 0.12, L[3] + 0.12, INK);
        for (const L of lobes) E(L[0], L[1], L[2], L[3], LEAF);
        for (const L of lobes) E(L[0] - L[2] * 0.15, L[1] - L[3] * 0.35, L[2] * 0.7, L[3] * 0.55, LEAFL);
        for (const L of lobes) if (L[4]) E(L[0] - L[2] * 0.2, L[1] - L[3] * 0.5, L[2] * 0.34, L[3] * 0.28, LEAFH);
      };
      const moss = (x, y, len) => {
        R(x, y, 0.12, len, "#3f8a3f");
        R(x, y, 0.05, len, "#5cab5c");
      };
      // bark column with grain + rim light
      const bole = (x, y0, y1, w) => {
        R(x - 0.1, y0, w + 0.2, y1 - y0, INK);
        R(x, y0, w, y1 - y0, BARK);
        R(x, y0, w * 0.3, y1 - y0, BARKL);
        R(x + w - 0.22, y0, 0.22, y1 - y0, BARKD);
        for (let i = 0; i < Math.floor((y1 - y0) * 1.4); i++) {
          const yy = y0 + 0.3 + H2(x * 9 + i * 3 + y0) * (y1 - y0 - 0.6);
          R(x + 0.3 + H2(i + x) * (w - 0.6), yy, 0.12, 0.5 + H2(i * 2) * 0.5, BARKD);
        }
      };
      // diagonal limb with dark outline + sunlit top ridge (grove bar grammar)
      const limb = (x0, y0, x1, y1, w) => {
        const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
        const steps = Math.max(2, Math.round(len * 2));
        for (let i = 0; i <= steps; i++) {
          const f = i / steps, px = x0 + dx * f, py = y0 + dy * f;
          const ww = w * (1 - f * 0.45);
          E(px, py, ww / 2 + 0.1, ww / 2 + 0.1, INK);
          E(px, py, ww / 2, ww / 2, "#2e1c0d");
        }
        for (let i = 0; i <= steps; i++) {
          const f = i / steps, px = x0 + dx * f, py = y0 + dy * f - w * 0.18;
          E(px, py, w * (1 - f * 0.45) / 2.6, w / 5, "#b07a3a");
        }
      };
      // root-hedge border with a gate gap at the door column
      const hedge = () => {
        // flush with the walls: the hut plot IS its wall footprint, so the
        // ring runs down the center of the edge-wall tiles — the analogue
        // of the surface-plot boundary fence — with a 2-wide gate gap at
        // the real door (covers the 2-tile pod/south openings too).
        const gx0 = pl.x0 + 0.5, gx1 = pl.x1 + 0.5, gy0 = pl.y0 + 0.5, gy1 = pl.y1 + 0.5;
        const gap0 = h.dx - 1, gap1 = h.dx + 1;
        const seg = (x0, x1, y) => {
          if (x1 - x0 <= 0.1) return;
          R(x0, y - 0.22, x1 - x0, 0.5, "rgba(0,0,0,0.3)");
          R(x0, y - 0.22, x1 - x0, 0.44, "#2e7d3a");
          R(x0, y - 0.22, x1 - x0, 0.16, "#3f9a46");
          for (let xx = x0 + 0.2; xx < x1; xx += 0.55) R(xx, y - 0.3, 0.14, 0.14, "#5cab5c");
          for (let xx = x0 + 0.5; xx < x1; xx += 1.6) {
            R(xx - 0.1, y - 0.5, 0.2, 0.9, "#4a2f1a");
            R(xx - 0.1, y - 0.5, 0.2, 0.18, "#6b4423");
          }
        };
      const segV = (y0, y1, x) => {
          if (y1 - y0 <= 0.1) return;
          R(x - 0.22, y0, 0.5, y1 - y0, "rgba(0,0,0,0.3)");
          R(x - 0.22, y0, 0.44, y1 - y0, "#2e7d3a");
          R(x - 0.22, y0, 0.16, y1 - y0, "#3f9a46");
          for (let yy = y0 + 0.5; yy < y1; yy += 1.6) {
            R(x - 0.1, yy - 0.1, 0.2, 0.9, "#4a2f1a");
          }
        };
        seg(gx0, gx1, gy0); segV(gy0, gy1, gx0); segV(gy0, gy1, gx1);
        seg(gx0, gap0, gy1); seg(gap1, gx1, gy1);
        // gate posts at the gap ends (surface-plot grammar) + taller corners
        const post = (x, y) => {
          R(x - 0.14, y - 0.55, 0.28, 1.05, INK);
          R(x - 0.09, y - 0.55, 0.18, 1.05, "#4a2f1a");
          R(x - 0.09, y - 0.55, 0.18, 0.14, "#6b4423");
          E(x, y - 0.62, 0.16, 0.13, LEAFL);
        };
        post(gap0, gy1); post(gap1, gy1);
        for (const [qx, qy] of [[gx0, gy0], [gx1, gy0], [gx0, gy1], [gx1, gy1]]) post(qx, qy);
      };
      // root-arch door marker at the real door tile: bark-skinned posts, a
      // curved beam crowned with leaves, walkway left open so folk show
      // through the gate
      const arch = () => {
        const dx = h.dx, dy = h.dy;
        for (const s of [0, 0.76]) {
          R(dx + s - 0.09, dy - 1.4, 0.32, 2.0, INK);
          R(dx + s - 0.04, dy - 1.4, 0.22, 2.0, s ? "#7a4a24" : "#8a5f36");
          R(dx + s - 0.04, dy - 1.4, 0.08, 2.0, "#c9a06a");
          E(dx + s + 0.07, dy + 0.55, 0.3, 0.14, INK);
          E(dx + s + 0.07, dy + 0.55, 0.22, 0.09, BARK);
        }
        // curved beam: stepped side blocks + raised middle crowned with leaves
        R(dx - 0.15, dy - 1.78, 0.5, 0.34, INK); R(dx + 0.65, dy - 1.78, 0.5, 0.34, INK);
        R(dx - 0.08, dy - 1.72, 0.4, 0.24, "#6e4a26"); R(dx + 0.68, dy - 1.72, 0.4, 0.24, "#6e4a26");
        R(dx + 0.2, dy - 1.85, 0.6, 0.3, INK); R(dx + 0.28, dy - 1.8, 0.44, 0.2, "#7a5230");
        E(dx + 0.1, dy - 1.95, 0.3, 0.22, LEAF); E(dx + 0.9, dy - 1.92, 0.24, 0.2, LEAFL);
        E(dx + 0.5, dy - 2.05, 0.26, 0.2, LEAFH);
        // hanging vine + dew glow
        R(dx + 1.05, dy - 1.7, 0.08, 0.7, "#2e7d3a");
        E(dx + 1.09, dy - 1.0, 0.1, 0.12, "#bfe8ff");
      };
      const win = (x, y) => {
        R(x - 0.06, y - 0.06, 0.62, 0.72, INK);
        R(x, y, 0.5, 0.6, "#ffd93d");
        R(x, y, 0.5, 0.16, "#fff2b0");
        R(x + 0.2, y, 0.1, 0.6, "#4a2f1a");
        R(x, y + 0.25, 0.5, 0.1, "#4a2f1a");
      };
      const leafEmblem = (x, y, s) => {
        R(x - 0.06 * s, y - 0.06 * s, 0.62 * s, 0.62 * s, INK);
        R(x, y, 0.5 * s, 0.5 * s, "#3f8a46");
        R(x + 0.08 * s, y + 0.08 * s, 0.2 * s, 0.2 * s, "#7ddf6b");
      };
      if (h.kind === "hutA") {
        // fork-timber lodge: twin trunks + the crown THEY carry do the
        // talking — the timber lodge nestles small between them.
        const hx = h.hx, hy = h.hy;
        shrinkOn();
        crown([[cx - 1.9, h.y0 + 1.2, 1.5, 1.1, 1], [cx, h.y0 + 0.9, 1.7, 1.2, 1], [cx + 1.9, h.y0 + 1.2, 1.5, 1.1, 0], [cx - 0.9, h.y0 + 1.9, 1.1, 0.75, 0], [cx + 0.9, h.y0 + 1.9, 1.1, 0.75, 1]]);
        moss(cx - 3.0, h.y0 + 1.6, 1.0); moss(cx + 3.0, h.y0 + 1.6, 1.2); moss(cx - 0.3, h.y0 + 1.8, 0.8);
        bole(hx + 0.9, hy + 0.1, hy + 6.3, 1.5);
        bole(hx + 4.6, hy + 0.1, hy + 6.3, 1.5);
        // root flares gripping the lawn
        E(hx + 1.65, hy + 6.1, 1.15, 0.55, INK); E(hx + 1.65, hy + 6.1, 1.0, 0.42, BARK);
        E(hx + 5.35, hy + 6.1, 1.15, 0.55, INK); E(hx + 5.35, hy + 6.1, 1.0, 0.42, BARK);
        // forking limbs meet over the roof, carrying the crown
        limb(hx + 1.5, hy + 1.6, cx - 0.4, hy + 0.9, 1.2);
        limb(hx + 5.5, hy + 1.6, cx + 0.4, hy + 0.9, 1.2);
        E(cx - 0.4, hy + 0.9, 0.75, 0.6, INK); E(cx + 0.4, hy + 0.9, 0.75, 0.6, INK);
        E(cx - 0.4, hy + 0.9, 0.6, 0.47, "#2e1c0d"); E(cx + 0.4, hy + 0.9, 0.6, 0.47, "#2e1c0d");
        // lodge body between the trunks: plank courses, grain, corner posts
        R(hx + 1.85, hy + 2.6, 3.3, 2.9, INK);
        R(hx + 1.95, hy + 2.7, 3.1, 2.7, "#7a5230");
        for (let i = 0; i < 6; i++) R(hx + 1.95, hy + 3.1 + i * 0.42, 3.1, 0.07, "rgba(0,0,0,0.32)");
        for (let i = 0; i < 10; i++) {
          const gx = hx + 2.1 + H2(i * 7 + h.seed) * 2.8, gy = hy + 2.9 + H2(i * 13) * 2.3;
          R(gx, gy, 0.3 + H2(i) * 0.3, 0.06, "rgba(0,0,0,0.25)");
        }
        R(hx + 1.95, hy + 2.7, 3.1, 0.16, "#c9a06a");
        R(hx + 1.85, hy + 2.6, 0.28, 2.9, "#4a2f1a"); R(hx + 4.87, hy + 2.6, 0.28, 2.9, "#4a2f1a");
        R(hx + 1.85, hy + 5.2, 3.3, 0.3, "#3a2412");
        R(hx + 2.2, hy + 5.5, 0.7, 0.35, "#6e6e72"); R(hx + 4.1, hy + 5.5, 0.7, 0.35, "#6e6e72");
        R(hx + 2.2, hy + 5.5, 0.7, 0.1, "#9a9aa0");
        // layered shingle roof with mossy eaves + ridge cap
        R(hx + 1.55, hy + 2.0, 3.9, 0.7, INK);
        for (let i = 0; i < 4; i++) {
          const ww = 3.9 - i * 0.7;
          R(cx - ww / 2, hy + 2.05 + i * 0.15, ww, 0.17, i % 2 ? "#8e3327" : "#a8402f");
        }
        R(hx + 1.55, hy + 2.0, 3.9, 0.35, INK);
        R(hx + 1.65, hy + 2.32, 3.7, 0.12, "#5a2a20");
        E(hx + 2.3, hy + 2.1, 0.4, 0.22, LEAFL); E(hx + 4.6, hy + 2.15, 0.5, 0.26, LEAF);
        R(cx - 0.45, hy + 1.85, 0.9, 0.2, INK); R(cx - 0.35, hy + 1.88, 0.7, 0.12, "#d96a55");
        leafEmblem(cx - 0.25, hy + 2.12, 0.9);
        // windows with shutters + flower boxes
        const winA = (x, y) => {
          R(x - 0.12, y - 0.12, 0.94, 1.0, INK);
          R(x, y, 0.7, 0.76, "#3a2412");
          R(x + 0.06, y + 0.06, 0.58, 0.64, "#ffd93d");
          R(x + 0.06, y + 0.06, 0.58, 0.2, "#fff2b0");
          R(x + 0.3, y + 0.06, 0.1, 0.64, "#4a2f1a");
          R(x + 0.06, y + 0.32, 0.58, 0.1, "#4a2f1a");
          R(x - 0.34, y - 0.05, 0.24, 0.86, "#5a3a22"); R(x + 0.8, y - 0.05, 0.24, 0.86, "#5a3a22");
          for (let q = 0; q < 3; q++) { R(x - 0.34, y + 0.1 + q * 0.25, 0.24, 0.06, "rgba(0,0,0,0.4)"); R(x + 0.8, y + 0.1 + q * 0.25, 0.24, 0.06, "rgba(0,0,0,0.4)"); }
          R(x - 0.05, y + 0.82, 0.8, 0.22, "#4a2f1a");
          R(x - 0.05, y + 0.82, 0.8, 0.08, "#6b4423");
          const fl = ["#e86a9a", "#ffd93d", "#ffffff"];
          for (let f = 0; f < 3; f++) R(x + 0.05 + f * 0.24, y + 0.68, 0.14, 0.14, fl[(h.seed + f) % 3]);
        };
        winA(hx + 2.35, hy + 3.3); winA(hx + 3.95, hy + 3.3);
        // door hollow with steps + flanking lantern posts
        R(h.dx - 0.45, hy + 4.35, 0.9, 1.65, INK);
        R(h.dx - 0.35, hy + 4.45, 0.7, 1.45, "#0a0805");
        R(h.dx - 0.35, hy + 4.45, 0.7, 1.45, "#3d2716");
        for (let i = 0; i < 3; i++) R(h.dx - 0.35, hy + 4.8 + i * 0.4, 0.7, 0.06, "rgba(0,0,0,0.4)");
        R(h.dx - 0.5, hy + 5.9, 1.0, 0.18, "#6e6e72");
        for (const q of [-1, 1]) {
          const lx = h.dx + 0.5 + q * 1.15;
          R(lx - 0.08, hy + 4.9, 0.16, 1.1, INK);
          R(lx - 0.05, hy + 4.9, 0.1, 1.1, "#4a2f1a");
          E(lx, hy + 4.75, 0.22, 0.24, "#ffe9a8");
          E(lx, hy + 4.75, 0.4, 0.42, "rgba(255,200,80,0.25)");
        }
        // climbing vine up the left trunk
        for (let i = 0; i < 6; i++) {
          const vy = hy + 1.2 + i * 0.7, vx = hx + 2.15 + Math.sin(h.seed + i * 1.7) * 0.35;
          R(vx - 0.06, vy, 0.12, 0.5, "#2e7d3a");
          E(vx + 0.15, vy + 0.2, 0.14, 0.1, LEAFL);
        }
        // base roots + scattered blooms
        E(hx + 2.0, hy + 6.0, 0.5, 0.3, BARKD); E(hx + 5.0, hy + 6.0, 0.5, 0.3, BARKD);
        for (let i = 0; i < 5; i++) {
          const fx = hx + 1.6 + H2(40 + i * 3 + h.seed) * 3.8, fy = hy + 5.9 + H2(40 + i * 7) * 0.5;
          R(fx, fy, 0.13, 0.13, ["#e86a9a", "#ffd93d", "#ffffff", "#7ddf6b"][i % 4]);
        }
        shrinkOff();
        arch();
      } else if (h.kind === "hutB") {
        // seedpod nest: a smaller bark-plated pod HELD by the tree — hung
        // from a limb above, propped on splayed root-legs below.
        const hx = h.hx, hy = h.hy;
        shrinkOn();
        crown([[cx - 1.4, h.y0 + 1.1, 1.5, 1.0, 1], [cx + 0.2, h.y0 + 0.9, 1.7, 1.1, 1], [cx + 1.6, h.y0 + 1.2, 1.3, 0.9, 0]]);
        moss(cx - 2.2, h.y0 + 1.5, 0.9); moss(cx + 2.3, h.y0 + 1.5, 1.0);
        // suspender limb + hanging root-ropes from crown to pod
        limb(cx - 2.0, hy + 0.9, cx - 0.4, hy + 1.8, 1.0);
        for (const rx of [cx - 0.9, cx - 0.1, cx + 0.7]) {
          for (let i = 0; i < 3; i++) R(rx + Math.sin(h.seed + rx + i) * 0.1, hy + 1.7 + i * 0.35, 0.12, 0.4, "#3d2716");
        }
        // splayed root-legs: tapered, bark-skinned, flared feet (not table legs)
        const leg = (tx, bx) => {
          for (let i = 0; i < 6; i++) {
            const f = i / 5, xx = tx + (bx - tx) * f, yy = hy + 4.6 + f * 1.7;
            const w = 0.55 - f * 0.22;
            R(xx - w / 2 - 0.08, yy - 0.15, w + 0.16, 0.5, INK);
            R(xx - w / 2, yy - 0.15, w, 0.5, "#5a3a22");
            R(xx - w / 2, yy - 0.15, w * 0.35, 0.5, "#8a5f36");
          }
          E(bx, hy + 6.45, 0.55, 0.3, INK); E(bx, hy + 6.45, 0.42, 0.2, BARK);
        };
        leg(cx - 1.2, hx + 1.7); leg(cx + 1.2, hx + 5.3); leg(cx, hx + 3.5);
        // the pod: bark plates over a dark heart, moss in the grooves
        E(cx, hy + 3.3, 2.0, 1.9, INK);
        E(cx, hy + 3.3, 1.85, 1.75, "#4a2c16");
        for (let i = 0; i < 5; i++) {
          const px = cx - 1.5 + i * 0.72;
          R(px - 0.16, hy + 1.9, 0.32, 2.8, "#5f3d1f");
          R(px - 0.16, hy + 1.9, 0.1, 2.8, "#8a5f36");
          R(px + 0.14, hy + 1.9, 0.08, 2.8, "rgba(0,0,0,0.45)");
        }
        // growth-ring arcs across the belly + wrapping tendril bands
        for (const [ry, rw] of [[3.0, 1.5], [3.6, 1.7], [4.2, 1.5]]) {
          E(cx, hy + ry, rw, 0.28, "rgba(0,0,0,0.3)");
        }
        R(cx - 1.9, hy + 2.45, 3.8, 0.3, INK);
        R(cx - 1.9, hy + 2.5, 3.8, 0.2, "#2e1c0d");
        R(cx - 1.9, hy + 2.5, 3.8, 0.07, "#b07a3a");
        R(cx - 1.7, hy + 4.15, 3.4, 0.28, INK);
        R(cx - 1.7, hy + 4.2, 3.4, 0.18, "#2e1c0d");
        for (let i = 0; i < 8; i++) {
          const fx = cx - 1.6 + H2(i * 5 + h.seed) * 3.2, fy = hy + 2.2 + H2(i * 11) * 2.0;
          R(fx, fy, 0.16, 0.16, H2(i * 3) < 0.6 ? "#3f8a46" : "#5cab5c");
        }
        E(cx - 1.75, hy + 3.3, 0.4, 0.22, "#c9b98a"); E(cx - 1.7, hy + 3.25, 0.28, 0.14, "#e8dcc0");
        E(cx + 1.72, hy + 3.9, 0.34, 0.18, "#c9b98a");
        // knothole door with a glowing hollow + wooden step
        E(cx, hy + 4.55, 0.66, 0.78, INK);
        E(cx, hy + 4.55, 0.54, 0.66, "#241207");
        E(cx, hy + 4.75, 0.4, 0.5, "#0a0805");
        E(cx, hy + 4.9, 0.3, 0.34, "#ffca55");
        E(cx, hy + 4.9, 0.3, 0.12, "#fff2b0");
        R(cx - 0.7, hy + 5.15, 1.4, 0.14, "#241207");
        // round bark-rimmed windows with crossbars
        const port = (x, y) => {
          E(x, y, 0.4, 0.42, INK);
          E(x, y, 0.33, 0.35, "#6e4a26");
          E(x, y, 0.24, 0.26, "#ffd93d");
          E(x, y + 0.08, 0.24, 0.12, "#fff2b0");
          R(x - 0.24, y - 0.04, 0.48, 0.08, "#4a2f1a");
          R(x - 0.04, y - 0.26, 0.08, 0.52, "#4a2f1a");
        };
        port(cx - 1.0, hy + 3.35); port(cx + 1.0, hy + 3.35);
        // leaf tufts + hanging moss under the pod
        E(cx - 1.2, hy + 2.0, 0.45, 0.3, LEAFL); E(cx + 1.1, hy + 1.95, 0.4, 0.26, LEAF);
        moss(cx - 0.6, hy + 4.9, 0.7); moss(cx + 0.8, hy + 5.0, 0.6);
        shrinkOff();
        arch();
      } else if (h.kind === "hutC") {
        // sky-platform: living stilt-trunks, woven rails, thick thatch —
        // the grandfather trunk shelters it all.
        const hx = h.hx, hy = h.hy;
        shrinkOn();
        bole(hx + 0.4, hy + 0.1, hy + 6, 1.6);
        E(hx + 1.2, hy + 6.0, 0.9, 0.45, INK); E(hx + 1.2, hy + 6.0, 0.75, 0.32, BARK);
        crown([[cx - 1.8, h.y0 + 1.85, 1.5, 1.1, 1], [cx + 0.3, h.y0 + 1.6, 1.7, 1.15, 1], [cx + 2.1, h.y0 + 1.85, 1.3, 0.95, 0], [cx - 0.5, h.y0 + 2.5, 1.2, 0.75, 0], [cx + 1.4, h.y0 + 2.45, 1.0, 0.65, 1]]);
        moss(cx - 3.0, h.y0 + 2.1, 1.0); moss(cx + 1.8, h.y0 + 2.3, 0.8); moss(cx + 2.9, h.y0 + 2.0, 0.9);
        limb(hx + 1.0, hy + 1.3, cx + 0.5, hy + 1.7, 0.9);
        // living stilt-trunks with rope lashings + root flares
        for (const px of [hx + 0.5, hx + 5.5]) {
          R(px - 0.2, hy + 0.8, 0.6, 6.0, INK);
          R(px - 0.05, hy + 0.8, 0.4, 6.0, BARK);
          R(px - 0.05, hy + 0.8, 0.14, 6.0, BARKL);
          R(px - 0.05, hy + 1.2, 0.4, 0.22, "#c9a86a"); R(px - 0.05, hy + 3.2, 0.4, 0.22, "#c9a86a"); R(px - 0.05, hy + 5.4, 0.4, 0.22, "#c9a86a");
          E(px + 0.15, hy + 6.7, 0.55, 0.3, INK); E(px + 0.15, hy + 6.7, 0.42, 0.2, BARK);
        }
        // woven deck: planks + interlaced withe rails
        R(hx, hy + 2.9, 7, 1.3, INK);
        R(hx, hy + 3, 7, 1.1, "#8a5a33");
        for (let i = 0; i < 7; i++) R(hx + i, hy + 3, 0.09, 1.1, "rgba(0,0,0,0.3)");
        for (let i = 0; i < 6; i++) R(hx + 0.2 + i * 1.1, hy + 3.05 + H2(i + h.seed) * 0.5, 0.35, 0.07, "rgba(0,0,0,0.22)");
        R(hx, hy + 3, 7, 0.18, "#c9a06a");
        R(hx, hy + 3.9, 7, 0.3, "#4a2f1a");
        for (let i = 0; i <= 6; i++) { R(hx + i - 0.06, hy + 2.1, 0.26, 1.0, INK); R(hx + i, hy + 2.1, 0.16, 1.0, "#5a3a22"); }
        for (let i = 0; i < 6; i++) {
          R(hx + i + 0.1, hy + 2.25 + i * 0.02, 0.9, 0.1, "#7a5230");
          R(hx + i + 0.1, hy + 2.85 - i * 0.02, 0.9, 0.1, "#7a5230");
        }
        R(hx, hy + 2.0, 7, 0.2, INK);
        R(hx, hy + 2.05, 7, 0.12, "#8a5f36");
        // thick leaf-thatch with scalloped fringe
        R(hx + 1.1, hy + 0.6, 4.8, 1.6, INK);
        R(hx + 1.2, hy + 0.7, 4.6, 1.4, "#2a5f33");
        for (let i = 0; i < 12; i++) R(hx + 1.2 + i * 0.4, hy + 0.7 + H2(i * 3 + h.seed) * 0.9, 0.16, 0.5, i % 2 ? "#2f6b3a" : "#418641");
        for (let i = 0; i < 7; i++) E(hx + 1.4 + i * 0.65, hy + 2.15, 0.3, 0.22, i % 2 ? LEAF : LEAFL);
        R(hx + 0.9, hy + 0.45, 5.2, 0.35, INK);
        R(hx + 1.0, hy + 0.5, 5.0, 0.2, "#55a055");
        // rope ladder with knots + spare coil
        R(h.dx + 0.1, hy + 4.1, 0.14, 2.6, "#c9a86a");
        R(h.dx + 0.76, hy + 4.1, 0.14, 2.6, "#c9a86a");
        for (let i = 0; i < 4; i++) {
          R(h.dx + 0.1, hy + 4.5 + i * 0.55, 0.8, 0.14, "#8a6c46");
          R(h.dx + 0.1, hy + 4.5 + i * 0.55, 0.8, 0.05, "#5e4a30");
        }
        E(h.dx + 0.9, hy + 6.6, 0.35, 0.2, "#8a6c46"); E(h.dx + 0.9, hy + 6.6, 0.22, 0.12, "#5e4a30");
        // hanging lantern under the deck
        R(cx + 1.6, hy + 4.15, 0.08, 0.5, "#4a2f1a");
        E(cx + 1.64, hy + 4.85, 0.2, 0.24, INK);
        E(cx + 1.64, hy + 4.85, 0.14, 0.18, "#ffe9a8");
        E(cx + 1.64, hy + 4.85, 0.34, 0.38, "rgba(255,200,80,0.22)");
        leafEmblem(hx + 3.25, hy + 1.0, 1);
        shrinkOff();
        arch();
      } else {
        // hall: colonnade longhouse of living columns under a mossy roof
        const ex = h.hx, ey = h.hy;
        shrinkOn();
        const hcx = (h.x0 + h.x1 + 1) / 2;
        crown([[hcx - 3.4, h.y0 + 1.7, 1.8, 1.1, 1], [hcx - 1.1, h.y0 + 1.4, 2.0, 1.2, 1], [hcx + 1.4, h.y0 + 1.4, 2.0, 1.2, 1], [hcx + 3.6, h.y0 + 1.7, 1.8, 1.1, 0]]);
        moss(hcx - 4.3, h.y0 + 1.9, 1.1); moss(hcx + 4.2, h.y0 + 1.9, 1.1); moss(hcx, h.y0 + 1.75, 0.8);
        for (const tx of [ex + 1.2, ex + 4.7, ex + 8.2]) bole(tx - 0.8, ey + 0.1, ey + 7, 1.6);
        // vines spiraling the living columns
        for (const tx of [ex + 1.2, ex + 4.7, ex + 8.2]) {
          for (let i = 0; i < 5; i++) {
            const vy = ey + 0.8 + i * 1.1, vx = tx - 0.8 + Math.sin(h.seed + tx + i * 2.1) * 0.8;
            E(vx, vy, 0.16, 0.11, LEAFL);
          }
        }
        R(ex + 0.9, ey + 1.9, 9.2, 4.6, INK);
        R(ex + 1, ey + 2, 9, 4.4, "#7a5230");
        for (let i = 0; i < 6; i++) R(ex + 1, ey + 2.7 + i * 0.7, 9, 0.09, "rgba(0,0,0,0.3)");
        for (let i = 0; i < 14; i++) R(ex + 1.2 + H2(i * 7 + h.seed) * 8.6, ey + 2.2 + H2(i * 13) * 3.8, 0.3, 0.06, "rgba(0,0,0,0.22)");
        R(ex + 1, ey + 2, 9, 0.22, "#c9a06a");
        R(ex + 1, ey + 6.1, 9, 0.3, "#4a2f1a");
        for (const px of [ex + 1, ex + 9.2]) { R(px - 0.15, ey + 2, 0.3, 4.4, "#4a2f1a"); }
        R(ex + 0.6, ey + 0.9, 9.8, 1.3, INK);
        for (let i = 0; i < 7; i++) {
          const ww = 9.8 - i * 1.1;
          R(hcx - ww / 2, ey + 0.95 + i * 0.15, ww, 0.17, i % 2 ? "#8e3327" : "#a8402f");
        }
        E(hcx - 3.2, ey + 1.05, 0.7, 0.3, LEAF); E(hcx + 2.8, ey + 1.1, 0.9, 0.35, LEAFL); E(hcx + 0.4, ey + 0.95, 0.6, 0.24, "#55a055");
        R(hcx - 0.7, ey + 0.7, 1.4, 0.22, "#d96a55");
        // glowing crown-sigil + window row
        E(hcx, ey + 1.35, 0.55, 0.4, INK);
        E(hcx, ey + 1.35, 0.42, 0.28, "#ffd93d");
        E(hcx, ey + 1.42, 0.42, 0.12, "#fff2b0");
        for (const wx of [ex + 1.8, ex + 3.4, ex + 6.6, ex + 8.2]) win(wx, ey + 3.2);
        // grand double root door + flanking braziers
        R(h.dx - 0.6, ey + 4.4, 2.2, 2.3, INK);
        R(h.dx - 0.45, ey + 4.55, 1.9, 2.0, "#0a0805");
        R(h.dx - 0.45, ey + 4.55, 0.85, 2.0, "#5a3a20");
        R(h.dx + 0.6, ey + 4.55, 0.85, 2.0, "#5a3a20");
        for (let i = 0; i < 4; i++) { R(h.dx - 0.45, ey + 4.9 + i * 0.45, 1.9, 0.07, "rgba(0,0,0,0.4)"); }
        R(h.dx - 0.45, ey + 4.55, 1.9, 0.25, "#241207");
        R(h.dx - 0.6, ey + 4.1, 2.2, 0.4, INK);
        R(h.dx - 0.5, ey + 4.15, 2.0, 0.26, "#6e4a26");
        E(h.dx - 0.4, ey + 3.9, 0.4, 0.28, LEAF); E(h.dx + 1.1, ey + 3.9, 0.4, 0.28, LEAFL);
        for (const q of [-1, 1]) {
          const bx = h.dx + 0.5 + q * 1.7;
          R(bx - 0.15, ey + 5.6, 0.4, 1.0, INK);
          R(bx - 0.1, ey + 5.6, 0.3, 1.0, "#3a3a3e");
          E(bx + 0.05, ey + 5.35, 0.28, 0.3, "#ff9a3d");
          E(bx + 0.05, ey + 5.3, 0.16, 0.18, "#ffe9a8");
          E(bx + 0.05, ey + 5.4, 0.55, 0.6, "rgba(255,140,50,0.20)");
        }
        shrinkOff();
        arch();
      }
      // fenced plot, like every other building: hedge ring + gate posts
      // with a gap at the real door, drawn over the shrunk mass.
      try { hedge(); } catch (eH) {}
    } catch (e) {}
    try { ctx.restore(); } catch (e) {}
  }

  // ---------- villagers: wose + kinnatma spirit folk ----------
  // Thirty villagers — one per treehouse plus sixteen green wanderers —
  // ONLY wose + kinnatma, alternating so both kindreds read everywhere.
  const FOLK = [
    { role: "villager", race: "wose" },
    { role: "herbalist", race: "kinnatma" },
    { role: "hunter", race: "wose" },
    { role: "scholar", race: "kinnatma" },
    { role: "villager", race: "kinnatma" },
    { role: "fisher", race: "wose" },
    { role: "villager", race: "kinnatma" },
    { role: "herbalist", race: "wose" },
    { role: "hunter", race: "kinnatma" },
    { role: "scholar", race: "wose" },
    { role: "villager", race: "wose" },
    { role: "fisher", race: "kinnatma" },
    { role: "villager", race: "kinnatma" },
    { role: "herbalist", race: "wose" },
    { role: "hunter", race: "wose" },
    { role: "scholar", race: "kinnatma" },
    { role: "villager", race: "wose" },
    { role: "fisher", race: "kinnatma" },
    { role: "villager", race: "kinnatma" },
    { role: "herbalist", race: "wose" },
    { role: "hunter", race: "wose" },
    { role: "scholar", race: "kinnatma" },
    { role: "villager", race: "wose" },
    { role: "fisher", race: "kinnatma" },
  ];
  // A council of three wose elders keeps the Hollow's memory — Rootwhisper
  // before the hall altar with Thornchant and Mossveil beside her. Every
  // elder trades Hell Fragment fire for Dawn Embers.
  const ELDER_GREET = "The roots remember you, little spark. I am the Hollow's memory — ask, and I will answer. (I also trade: a Hell Fragment's fire for Dawn Embers.)";
  function onEnterFloor() {
    try {
      const g = G(), p = P();
      if (!g || !g.dungeon || !p) return false;
      if (!isGroveDelve()) return false;
      const d = g.dungeon;
      const base = groveBaseOf(d.baseId || d.id);
      const spots = (d.grove && d.grove.spots) || [];
      const elderSpot = (d.grove && d.grove.elder) || { x: d.entryPos.x + 2.5, y: d.entryPos.y + 2.5 };
      let lvBase = 6;
      try { lvBase = Math.max(4, Math.min(30, (window.Game.overworldLevelFor(d.grove ? d.grove.treeGx : 200, d.grove ? d.grove.treeGy : 200) | 0) || 6)); } catch (e) {}
      const defs = FOLK.map((f, i) => ({
        id: `npc_grove_${base.replace(/[^a-zA-Z0-9]/g, "")}_${i}`,
        role: f.role, race: f.race, lv: lvBase,
        spot: spots[i] || { x: d.entryPos.x + 2 + i, y: d.entryPos.y + 3 },
        greeting: i % 2 ? "New bark walks the Hollow. Welcome, root-friend." : "The canopy parts for you, traveler. Stay a while.",
        elder: false, recruit: true,
      }));
      defs.push({
        id: `npc_grove_${base.replace(/[^a-zA-Z0-9]/g, "")}_elder`,
        role: "grove_elder", race: "wose", lv: Math.min(40, lvBase + 8),
        spot: elderSpot, greeting: ELDER_GREET, elder: true, recruit: false,
        name: "Elder Rootwhisper",
      });
      try {
        const councilSpots = (d.grove && d.grove.elders && d.grove.elders.length === 3) ? d.grove.elders.slice(1) : null;
        const vx = (d.grove && d.grove.village && d.grove.village.x) || (d.entryPos.x - 3);
        const vy = (d.grove && d.grove.village && d.grove.village.y) || (d.entryPos.y - 20);
        const fallback = [{ x: vx - 5 + 2.5, y: vy - 28 + 5.5 }, { x: vx - 5 + 8.5, y: vy - 28 + 5.5 }];
        const councilNames = ["Elder Thornchant", "Elder Mossveil"];
        const councilGreets = [
          "The deep roots hold, little spark. Sit — the Hollow provides. (I trade too: a Hell Fragment's fire for Dawn Embers.)",
          "New moss on old bark! Welcome, welcome. Ask, and the crown will answer. (Bring me a Hell Fragment and I will breathe it into dawn-coals.)",
        ];
        for (let ci = 0; ci < 2; ci++) {
          defs.push({
            id: `npc_grove_${base.replace(/[^a-zA-Z0-9]/g, "")}_elder${ci + 2}`,
            role: "grove_elder", race: "wose", lv: Math.min(40, lvBase + 5),
            spot: (councilSpots && councilSpots[ci]) || fallback[ci],
            greeting: councilGreets[ci], elder: true, recruit: false,
            name: councilNames[ci],
          });
        }
      } catch (eC) {}
      let made = 0;
      for (const df of defs) {
        try {
          const has = (g.npcs || []).find(n => n && n.id === df.id && !n.isTame);
          if (has) {
            // old bakes grew elsewhere (or under a new hut wall): walk
            // long-settled villagers into the regrown Hollow once, and pull
            // anyone embedded in fresh timber back to their door-front, so
            // nobody wakes in the wilds — or inside a wall.
            try {
              const dx = (has.x - df.spot.x), dy = (has.y - df.spot.y);
              let bad = (dx * dx + dy * dy > 144);
              try {
                if (!bad && window.Game && window.Game.walkable && !window.Game.walkable(has.x, has.y)) bad = true;
              } catch (eW) {}
              if (bad) {
                has.x = df.spot.x; has.y = df.spot.y;
                has.gx = df.spot.x; has.gy = df.spot.y;
                has.homeGx = df.spot.x; has.homeGy = df.spot.y;
                has.dungeonId = d.id;
                try { window.World.saveNpc(has); } catch (eS) {}
              }
            } catch (eM) {}
            continue;
          }
          let nm = null, ln = null;
          try {
            if (df.name) nm = df.name;
            else if (window.Names && window.Names.npc) {
              let s = 0;
              for (const c of df.id) s = (Math.imul(s, 31) + c.charCodeAt(0)) | 0;
              const pr = window.Names.npc(null, s >>> 0);
              if (pr) { nm = pr[0]; ln = pr[1]; }
            }
          } catch (e) {}
          const npc = window.AIDirector.makeNpcObject({
            id: df.id, name: nm || undefined, role: df.role, race: df.race,
            gx: df.spot.x, gy: df.spot.y, chunkKey: null,
            placeName: "Root Hollow", dist: 120, fallback: true,
            greeting: df.greeting,
          });
          if (!npc) continue;
          if (ln && !npc.name) { try { npc.name = nm + " " + ln; } catch (e) {} }
          try {
            const st = window.Entities.makeNpcStatBlock(df.lv, df.role, 120, { abilities: npc.abilities });
            npc.lv = df.lv; npc.maxHp = st.maxHp; npc.maxMp = st.maxMp;
            npc.atk = st.atk; npc.matk = st.matk; npc.def = st.def;
            npc.hp = npc.maxHp; npc.mp = npc.maxMp;
            if (st.maxStamina) { npc.maxStamina = st.maxStamina; npc.stamina = st.stamina; }
            // base stays in sync with the pinned body (else the first
            // refresh recalc shrinks them back to the low birth base).
            try {
              npc.baseMaxHp = Math.max(1, st.maxHp | 0); npc.baseMaxMp = Math.max(0, st.maxMp | 0);
              npc.baseAtk = Math.max(1, st.atk | 0); npc.baseMatk = Math.max(1, st.matk | 0);
              npc.baseDef = Math.max(0, st.def | 0); npc.baseSdef = Math.max(0, st.sdef | 0);
              npc.baseSpd = (typeof st.spd === "number" ? st.spd : 3);
              if (st.maxStamina) npc.baseMaxStamina = Math.max(20, st.maxStamina | 0);
              if (window.Entities && window.Entities.invalidateNpcRace) window.Entities.invalidateNpcRace(npc);
              if (window.Entities && window.Entities.syncNpcRace) window.Entities.syncNpcRace(npc);
              if (window.Items && window.Items.recalcNpc) window.Items.recalcNpc(npc);
              npc.hp = npc.maxHp; npc.mp = npc.maxMp;
              if (npc.maxStamina != null) npc.stamina = npc.maxStamina;
            } catch (eB) {}
          } catch (e) {}
          npc.dungeonId = d.id;
          npc.x = df.spot.x; npc.y = df.spot.y;
          npc.gx = df.spot.x; npc.gy = df.spot.y;
          npc.homeGx = df.spot.x; npc.homeGy = df.spot.y;
          npc.groveVillager = true;
          if (df.elder) npc.groveElder = true;
          try { npc.recruitable = !!df.recruit; } catch (e) {}
          try { if (window.AIDirector && window.AIDirector.maybeMarkDoppelganger) window.AIDirector.maybeMarkDoppelganger(npc); } catch (e) {}
          try { g.npcs.push(npc); } catch (e) {}
          try { window.World.saveNpc(npc); } catch (e) {}
          made++;
        } catch (e) {}
      }
      try { if (window.Game && window.Game.refreshNpcCache) window.Game.refreshNpcCache(); } catch (e) {}
      return made > 0;
    } catch (e) { return false; }
  }

  // ---------- elder exchange: Hell Fragment -> Dawn Embers ----------
  function fragmentBids(p) {
    try {
      p = p || P();
      if (!p || !p.hellFragments) return [];
      return Object.keys(p.hellFragments).filter(k => k && p.hellFragments[k]).sort();
    } catch (e) { return []; }
  }
  function countItem(p, id) {
    try {
      let n = 0;
      const inv = p.inventory || p.pack || [];
      for (const s of inv) if (s && s.id === id) n += (s.n | 0) || 0;
      return n;
    } catch (e) { return 0; }
  }
  function exchangeOnce() {
    try {
      const p = P();
      if (!p) return { ok: false, error: "no hero" };
      const bids = fragmentBids(p);
      if (!bids.length) return { ok: false, error: "The elder shakes her crown: you carry no Hell Fragment's fire." };
      if (countItem(p, "hell_fragment") < 1) return { ok: false, error: "The shard's claim is yours, but the shard itself is elsewhere (banked?). Bring the physical fragment." };
      const bid = bids[0];
      try { delete p.hellFragments[bid]; } catch (e) {}
      try { delete (p.hellClaimTs || {})[bid]; } catch (e) {}
      // keep p.hellEarned intact: the dark remembers you earned it, and the
      // sphere path survives — re-clear that delve to earn the shard back.
      try { if (window.Items && window.Items.removeItem) window.Items.removeItem(p, "hell_fragment", 1); } catch (e) {}
      try { if (window.Items && window.Items.addItem) window.Items.addItem(p, "dawn_ember", 2); } catch (e) {}
      try { if (window.Game && window.Game.saveGame) window.Game.saveGame(true); } catch (e) {}
      try { if (window.UI && window.UI.updateHUD) window.UI.updateHUD(); } catch (e) {}
      try { window.UI.toast("🌅 The elder breathes the shard's fire into dawn-coals: +2 Dawn Embers. Its delve will burn again — re-clear it to earn the shard back.", 6000); } catch (e) {}
      return { ok: true, bid };
    } catch (e) { return { ok: false, error: "The roots tremble and let go." }; }
  }
  function openExchange(npc) {
    try {
      closeExchange();
      const p = P();
      const bids = fragmentBids(p);
      const embers = countItem(p, "dawn_ember");
      const ov = document.createElement("div");
      ov.id = "groveExchangeOv";
      ov.style.cssText = "position:fixed;inset:0;z-index:99990;display:flex;align-items:center;justify-content:center;background:rgba(4,10,6,0.72);";
      const box = document.createElement("div");
      box.style.cssText = "max-width:440px;width:calc(100vw - 48px);background:#12241a;border:2px solid #3f8a3f;border-radius:12px;padding:18px 18px 14px;color:#e8f4e4;font-family:inherit;box-shadow:0 8px 40px #000;";
      const rate = "1 🩸 Hell Fragment → 2 🌅 Dawn Embers";
      box.innerHTML =
        `<div style="font-size:17px;margin-bottom:6px;">🌳 <b>${String((npc && npc.name) || "Elder Rootwhisper").replace(/</g, "&lt;")}</b> <span style="opacity:0.7;font-size:12px;">· wose elder of Root Hollow</span></div>` +
        `<div style="font-size:13px;line-height:1.5;opacity:0.92;margin-bottom:8px;">"The dark below pays you in fire, little spark. Bring me a Hell Fragment and I will breathe it into dawn-coals. <b>${rate}</b>, as often as you like. The shard's delve will burn again — re-clear it to earn the shard back. (Your earned tale stays told; only the shard changes hands.)"</div>` +
        `<div id="groveExCounts" style="font-size:13px;margin-bottom:10px;">🩸 Fragments: <b>${bids.length}</b> &nbsp;·&nbsp; 🌅 Embers: <b>${embers}</b></div>` +
        `<div style="display:flex;gap:8px;flex-wrap:wrap;">` +
        `<button id="groveExGo" style="flex:1;padding:9px;background:#2f7a3f;color:#fff;border:0;border-radius:8px;font-size:14px;${bids.length ? "cursor:pointer;" : "opacity:0.45;"}">Trade 1 fragment</button>` +
        `<button id="groveExTalk" style="flex:1;padding:9px;background:#234d2e;color:#fff;border:0;border-radius:8px;font-size:14px;cursor:pointer;">Talk</button>` +
        `<button id="groveExLeave" style="flex:1;padding:9px;background:#1a2a20;color:#cfe8cf;border:1px solid #3f8a3f;border-radius:8px;font-size:14px;cursor:pointer;">Leave</button>` +
        `</div>`;
      ov.appendChild(box);
      document.body.appendChild(ov);
      try {
        const g = G();
        for (const k of Object.keys((g && g.keys) || {})) g.keys[k] = false;
        if (g) g.mouse.down = false;
      } catch (e) {}
      const refresh = () => {
        try {
          const el = document.getElementById("groveExCounts");
          if (el) el.innerHTML = `🩸 Fragments: <b>${fragmentBids(P()).length}</b> &nbsp;·&nbsp; 🌅 Embers: <b>${countItem(P(), "dawn_ember")}</b>`;
          const go = document.getElementById("groveExGo");
          if (go) go.style.opacity = fragmentBids(P()).length ? "1" : "0.45";
        } catch (e) {}
      };
      document.getElementById("groveExGo").onclick = () => { try { const r = exchangeOnce(); if (!r.ok) { try { window.UI.toast(r.error, 4000); } catch (e) {} } refresh(); } catch (e) {} };
      document.getElementById("groveExTalk").onclick = () => { try { closeExchange(); if (window.UI && window.UI.openChat) window.UI.openChat(npc); } catch (e) {} };
      document.getElementById("groveExLeave").onclick = () => { try { closeExchange(); } catch (e) {} };
      ov.onclick = (e) => { try { if (e.target === ov) closeExchange(); } catch (err) {} };
    } catch (e) {}
  }
  function closeExchange() { try { const o = document.getElementById("groveExchangeOv"); if (o) o.remove(); } catch (e) {} }

  return {
    isGroveBase, isGroveDelve, groveBaseOf, grovePoiFor, clearGroveBase, draw, rootBlocksAt, nudgeOutOfRoots, enterGrove,
    shapeFloor, onEnterFloor, openExchange, closeExchange, exchangeOnce, fragmentBids,
    hutAt, drawHutExteriors, drawHutExterior, groveMotes, drawGroveMotes,
  };
})();
