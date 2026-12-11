/* Shops: markets, smithies, tea houses, libraries, dojos, black markets, arcane circles.
   window.Shops — v12 shop/menu + base-placement system.

   - Settlement shops are building furniture nexuses (counter/table/rack/mat etc).
     E on the nexus opens a two-pane trade menu (shop stock left, player pack
     right) with per-kind tabs and price/name sorting. Markets sell cheaper
     than NPCs and buy fairer, with unlimited supply; smithies sell low-tier
     arms/armor and buy high-tier gear; tea houses add food/drink stock;
     libraries sell low-mid spell tomes.
   - Dojo refunds stat points (1000g each). Black market sells drugs (temp
     buffs for HP/MP/stamina), low-level tamable beasts (priced by stats/level,
     sellable, counts as tamed) and low-level slave NPCs (no loyalty, party friend slots never beast slots, breedable
     in hatcheries, never counts for taming skills). Arcane shop enchants any
     non-enchanted weapon (price by tier x enchant strength).
   - Base crafting: brick walls / doors / windows / home portals are crafted
     (Inventory) then Used to target a walkable tile. They bake into chunk
     tiles + wallHP/POI stores, so solidity, rendering, smash damage and saves
     all work through the existing tile machinery. Only destruction removes them.
   - Permissions: the capital King sells market/smith/dojo/arcane/stable charters
     as placeable items; placed stalls are consumed, 1-tile HOUSEWALL shops with
     a shopStalls record, breakable by players and mobs like any wall.
*/
window.Shops = (() => {
  const T = () => window.CFG.T;
  // building class -> shop kind
  const CLASS_SHOP = {
    market: "market", grand_bazaar: "market", souk_stall: "market", fish_market: "market", sunlit_market: "market",
    turquoise_shop: "market", shop: "market", counting_house: "market",
    forge: "smith", forge_works: "smith", great_forge: "smith", smithy_shed: "smith", dawn_smithy: "smith", dawn_forge: "smith",
    tea_house: "tea", caravanserai: "tea", tavern_hall: "tea",
    library: "library", bookstore: "library", dawn_library: "library",
    dojo: "dojo",
    black_market: "blackmarket",
    arcane_shop: "arcane",
    grand_castle: "court", castle_keep: "court", palace: "court",
    city_citadel: "court", town_keep: "court", village_keep: "court",
    tide_keep: "court", sakura_castle: "court", sun_keep: "court",
    gilt_keep: "court", harbor_keep: "court", steppe_keep: "court",
    mesa_keep: "court",
    great_hall: "court", ice_hall: "court", courthouse: "court",
    // Bronze forges keep their upgrade bench but no longer trade: they stay
    // listed here as smiths so E still finds the bench, while TRADE_DISABLED
    // hides the buy/sell lists (see renderShopTabs/renderShopLists).
    bronze_forge: "smith",
  };
  // Smith classes with no trading (buy/sell lists hidden, upgrade bench kept).
  const TRADE_DISABLED = { bronze_forge: 1 };
  function tradeDisabledFor(classKey) {
    try { return !!(classKey && TRADE_DISABLED[classKey]); } catch (e) { return false; }
  }
  // player-placed stall tile -> shop kind
  const STALL_SHOP = {
    permit_market: "market", permit_blacksmith: "smith", permit_dojo: "dojo",
    permit_arcane: "arcane", permit_stable: "stable",
  };
  const SHOP_TITLE = {
    market: "🏪 Market", smith: "⚒️ Blacksmith", tea: "🍵 Tea House",
    library: "📚 Library", dojo: "🥋 Dojo", blackmarket: "🌑 Black Market",
    arcane: "✨ Arcane Shop", stable: "🐴 Stable Pen", court: "👑 Royal Court",
  };
  function shopKindForBuilding(b) {
    try {
      if (!b) return null;
      if (b.classKey && CLASS_SHOP[b.classKey]) return CLASS_SHOP[b.classKey];
      if (b.stallKind && STALL_SHOP[b.stallKind]) return STALL_SHOP[b.stallKind];
    } catch (e) {}
    return null;
  }
  // ---- pricing: shops undercut NPCs and pay fairer ----
  function basePrice(id) { try { return window.Trade.basePrice(id); } catch (e) { return 10; } }
  function sellMult(kind) {
    if (kind === "market") return 0.85;
    if (kind === "smith") return 0.9;
    if (kind === "tea") return 0.9;
    if (kind === "library") return 0.9;
    if (kind === "blackmarket") return 1.1;
    if (kind === "arcane") return 1.0;
    if (kind === "temple") return 1.0;
    if (kind === "lodge") return 0.9;
    return 0.9;
  }
  function buyMult(kind) {
    if (kind === "market") return 0.7;
    if (kind === "smith") return 0.65;
    if (kind === "tea") return 0.6;
    if (kind === "library") return 0.6;
    if (kind === "blackmarket") return 0.6;
    return 0.6;
  }
  function askPrice(kind, id) { return Math.max(1, Math.round(basePrice(id) * sellMult(kind) * tradeDisc())); }
  function bidPrice(kind, id) { return Math.max(1, Math.round(basePrice(id) * buyMult(kind) / tradeDisc())); }
  // Soul Broker / Tithe of Light: a merchant-heritage party member bends
  // every price (10% off buys, ~11% fatter sells). No broker, no discount.
  function tradeDisc() { try { return (window.Races && window.Races.partyTradeDiscount) ? window.Races.partyTradeDiscount() : 1; } catch (e) { return 1; } }

  // ---- shop stocks (unlimited supply: buys never decrement) ----
  const MARKET_STOCK = ["potion", "mana_potion", "antidote", "burn_salve", "warm_brew", "focus_tea", "clear_drops", "panacea_brew",
    "wood", "stone", "herb", "sage_herb", "cinder_herb", "calm_herb", "bright_herb",
    "iron_ore", "clay", "brick", "plank_bundle", "glass_pane", "quartz_crystal", "torch", "bomb", "smoke_bomb", "mercy_ring"];
  const SMITH_STOCK = ["rusted_sword", "rusted_dagger", "rusted_axe", "rusted_hammer", "rusted_spear",
    "iron_sword", "iron_dagger", "iron_axe", "iron_hammer", "iron_spear",
    "wooden_buckler", "iron_shield", "leather_armor", "wayfarer_garb",
    "iron_ore"];
  // stable tack list (no shop counter — sold through the stable modal's
  // 🏹 Tack tab): the two lowest whips (rusted, iron) and the two low-tier
  // bows (oak, yew), all at 0.9x like the old smith prices — higher tiers
  // stay loot/forge-only.
  const LODGE_STOCK = ["rusted_whip", "iron_whip", "oak_bow", "yew_bow"];
  const TEA_STOCK = ["focus_tea", "warm_brew", "clear_drops", "mana_potion", "potion", "herb", "sage_herb", "bright_herb", "panacea_brew"];
  // dojos vend the two lowest striker wraps (patched, ironthread) the way
  // smithies vend mundane armor — higher kasaya tiers stay loot/forge-only.
  const DOJO_STOCK = ["patched_kasaya", "ironthread_kasaya"];
  // temple vestry list (no shop counter — sold through the altar modal, so E
  // on altars still blesses/upgrades and shelves still read): the two lowest
  // choir tunics (novice, canon). Churches, cathedrals, tide temples and
  // shrines all carry altars, so habitus stays a holy-building buy.
  const TEMPLE_STOCK = ["novice_habit", "canon_habit"];
  // arcane circles vend the two lowest wand/staff tiers (quartz, ruby) and
  // the two lowest robes (cloth, mage) alongside their enchanting service —
  // see the ✨ Enchant tab (renderShopExtra) for the enchant UI.
  const ARCANE_STOCK = ["wand_quartz", "wand_ruby", "staff_quartz", "staff_ruby", "cloth_robe", "mage_robe"];
 const LIBRARY_STOCK = ["tome_fireball", "tome_heal", "tome_whirlwind", "tome_frostbite", "tome_shieldwall", "tome_water_jet",
   "tome_lightning", "tome_venom", "tome_immolate", "tome_glacier", "tome_thunder_hex",
   "tome_dazzle", "tome_smite", "tome_tideburst", "tome_cleanse", "tome_panacea", "tome_revive",
    "tome_dazzle", "tome_smite", "tome_tideburst", "tome_cleanse", "tome_panacea", "tome_revive",
    "tome_shadowstep", "tome_grapple", "tome_warcry", "tome_ember_weapon", "tome_blessed_weapon",
    "tome_wind_cutter", "tome_whirlpool", "tome_line_of_fire", "tome_icicle_line", "tome_toxic_stab", "tome_tamisra", "tome_life_drain"];
  function stockFor(kind) {
    if (kind === "market") return MARKET_STOCK.slice();
    if (kind === "smith") return SMITH_STOCK.slice();
    if (kind === "tea") return TEA_STOCK.slice();
    if (kind === "dojo") return DOJO_STOCK.slice();
    if (kind === "temple") return TEMPLE_STOCK.slice();
    if (kind === "lodge") return LODGE_STOCK.slice();
    if (kind === "library") return LIBRARY_STOCK.slice();
    if (kind === "blackmarket") return ["crimson_rage", "ironmind_draught", "swiftshade"];
    if (kind === "arcane") return ARCANE_STOCK.slice();
    return [];
  }
  function shopSells(kind, id) {
    // Sealed cataclysm lore is never sold anywhere (depth 5+ chests and
    // deep boss hoards only) — even if it somehow lands in a stock list.
    try { if (window.Items && window.Items.isCataTome && window.Items.isCataTome(id)) return false; } catch (e) {}
    try { if (window.Trade && window.Trade.isCataSale && window.Trade.isCataSale(id)) return false; } catch (e) {}
    const s = stockFor(kind);
    if (s.includes(id)) return true;
    if (kind === "smith") {
      // smiths also vend any low-tier gear id in stock list; buying side accepts all equipment
      return false;
    }
    return false;
  }
  function shopBuys(kind, id) {
    try {
      const it = window.Items.ITEMS[id];
      if (!it) return false;
      if (it.quest || it.type === "quest") return false;
      if (kind === "market") return it.slot !== "weapon" && !(it.slot === "armor" || it.slot === "shield" || it.slot === "trinket") && it.type !== "spellbook" && it.type !== "equipment";
      if (kind === "smith") return true;
      if (kind === "tea") return it.type === "consumable" || it.type === "material";
      if (kind === "library") return it.type === "spellbook";
      if (kind === "blackmarket") return it.type === "consumable" || it.type === "material";
      if (kind === "arcane") return it.type === "spellbook" || it.type === "consumable" || it.type === "material";
      if (kind === "temple") return it.type === "spellbook" || it.type === "consumable" || it.type === "material";
      if (kind === "lodge") return it.type === "consumable" || it.type === "material";
    } catch (e) {}
    return false;
  }

  // ---- drugs ----
  function takeDrug(p, itemId) {
    try {
      p.buffs = p.buffs || {};
      const now = (window.Time ? window.Time.nowMs() : performance.now());
      if (itemId === "crimson_rage") {
        const hpCost = Math.round(p.maxHp * 0.25), stCost = Math.round((p.maxStamina || 100) * 0.2);
        if (p.hp <= hpCost + 1) return { ok: false, msg: "Too weak to take Crimson Rage." };
        p.hp -= hpCost;
        try { if (window.Game.spendStamina) window.Game.spendStamina(stCost); else p.stamina = Math.max(0, (p.stamina || 0) - stCost); } catch (e) { p.stamina = Math.max(0, (p.stamina || 0) - stCost); }
        p.buffs.drugRageUntil = now + 120000;
        try { window.Game.addFloatText(p.x, p.y, "+RAGE", "#ff5b5b"); } catch (e) {}
        try { window.UI.updateHUD(); } catch (e) {}
        return { ok: true, msg: "💊 Crimson Rage surges — +60% melee for 2 min (−25% HP, −20% stamina)." };
      }
      if (itemId === "ironmind_draught") {
        const mpCost = Math.round(p.maxMp * 0.3), hpCost = Math.round(p.maxHp * 0.1);
        if (p.mp < mpCost || p.hp <= hpCost + 1) return { ok: false, msg: "Too drained for Ironmind." };
        p.mp -= mpCost; p.hp -= hpCost;
        p.buffs.drugMindUntil = now + 120000;
        try { window.Game.addFloatText(p.x, p.y, "+MIND", "#7fc4ff"); } catch (e) {}
        try { window.UI.updateHUD(); } catch (e) {}
        return { ok: true, msg: "💊 Ironmind sharpens — +60% spell power for 2 min (−30% MP, −10% HP)." };
      }
      if (itemId === "swiftshade") {
        const stCost = Math.round((p.maxStamina || 100) * 0.3), mpCost = Math.round(p.maxMp * 0.15);
        if ((p.stamina || 0) < stCost || p.mp < mpCost) return { ok: false, msg: "Too exhausted for Swiftshade." };
        try { if (window.Game.spendStamina) window.Game.spendStamina(stCost); else p.stamina -= stCost; } catch (e) { p.stamina = Math.max(0, (p.stamina || 0) - stCost); }
        p.mp -= mpCost;
        p.buffs.drugShadeUntil = now + 90000;
        try { window.Game.addFloatText(p.x, p.y, "+SHADE", "#c9a7ff"); } catch (e) {}
        try { window.UI.updateHUD(); } catch (e) {}
        return { ok: true, msg: "💊 Swiftshade veils you — +35% speed, +25% dodge for 90s (−30% stamina, −15% MP)." };
      }
    } catch (e) { return { ok: false, msg: "Fizzle..." }; }
    return { ok: false, msg: "Nothing happens." };
  }

  // ---- black-market beasts ----
  // All entries MUST exist in CFG.MOB_TEMPLATES — makeMob falls back to the
  // slime template for stats but keeps the requested kind, so an invalid
  // kind here used to mint "Slime"-named beasts that render as humanoid
  // NPCs (no template body). Valid low-tier equivalents only.
  const BM_BEAST_POOL = ["wolf", "fenrir_pup", "tanuki", "anubite", "kitsune_trickster", "gorgon_spawn", "naga", "burrow_mole", "goblin", "slime", "bat", "mushroom", "velociraptor", "gnoll", "lindworm"];
  // Hell black markets sell fiends, not surface beasts. Dim comes from the
  // shop's own chunk (falls back to your dim — you are standing in it).
  const HELL_BEAST_POOL = ["cinder_imp", "ash_hound", "gore_hound", "ossuary_hound", "soot_bat", "crimson_bat", "slag_serpent", "artery_serpent", "blackglass_serpent", "ember_crawler", "sinew_stalker", "glasswing", "marrow_eater"];
  function beastShopDim(building) {
    try { const ch = chunkOfBuilding(building); if (ch && ch.dim) return ch.dim; } catch (e) {}
    try { const d = window.Game.G.player.dim; if (d) return d; } catch (e) {}
    return "surf";
  }
  function beastPoolFor(dim) {
    if (dim === "hell") {
      try {
        const T = (window.CFG && window.CFG.MOB_TEMPLATES) || {};
        const hell = HELL_BEAST_POOL.filter(k => !!T[k]);
        if (hell.length >= 3) return hell;
      } catch (e) {}
    }
    return BM_BEAST_POOL;
  }
  function beastShopKey(building) {
    try { return (building && building.id) || "bm_default"; } catch (e) { return "bm_default"; }
  }
  function chunkOfBuilding(building) {
    try {
      const G = window.Game.G;
      for (const ch of G.chunks.values()) {
        if (!ch) continue;
        const bs = (window.Buildings.buildingsInView ? null : null);
        void bs;
        // match by footprint containment of the nexus
        const nx = building._nx != null ? building._nx : (building.x0 + (building.w >> 1));
        const ny = building._ny != null ? building._ny : (building.y0 + (building.h >> 1));
        if (nx >= ch.cx * 16 && nx < ch.cx * 16 + 16 && ny >= ch.cy * 16 && ny < ch.cy * 16 + 16) return ch;
      }
      const p = window.Game.G.player;
      const ch = window.Game.chunkAt(Math.floor(p.x), Math.floor(p.y));
      return ch;
    } catch (e) { return null; }
  }
  function hashStr(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function beastPrice(t) {
    try {
      const lv = t.lv || 1;
      const stats = (t.atk || 0) + (t.def || 0) + (t.maxHp || 0) / 10 + (t.abilities || []).length * 25;
      return Math.max(200, Math.round((150 + lv * 90 + stats * 1.2) / 5) * 5);
    } catch (e) { return 500; }
  }
  function ensureBeastStock(building) {
    try {
      const ch = chunkOfBuilding(building);
      const key = beastShopKey(building);
      const dim = beastShopDim(building);
      const pool = beastPoolFor(dim);
      // Hell pens stock fiends (surface rows heal out in the filter below).
      ch.shopBM = ch.shopBM || {};
      const isValidKind = (k) => { try { return !!(window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[k]); } catch (e) { return false; } };
      // Repair old saves: pre-fix stock holds invalid kinds (dire_wolf, jackal,
      // fox, cobra, python, giant_rat, raptor, warg, serpent) all named "Slime"
      // that render as humanoid NPCs. Drop the broken rows so they restock.
      if (Array.isArray(ch.shopBM[key])) {
        try {
          const before = ch.shopBM[key].length;
          ch.shopBM[key] = ch.shopBM[key].filter(s => s && isValidKind(s.kind) && (dim !== "hell" || pool.indexOf(s.kind) >= 0));
          if (ch.shopBM[key].length !== before) { try { window.World.saveChunk(ch); } catch (e2) {} }
        } catch (e) {}
        if (ch.shopBM[key].length) return ch.shopBM[key];
        try { delete ch.shopBM[key]; } catch (e) {}
      }
      if (!Array.isArray(ch.shopBM[key])) {
        const R = (() => { let a = hashStr("bm:" + key); return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
        const arr = [];
        for (let i = 0; i < 4; i++) {
          const kind = pool[(R() * pool.length) | 0];
          if (!isValidKind(kind)) continue;
          const lv = 1 + ((R() * 8) | 0);
          let mob = null;
          try { mob = window.Entities.makeMob(kind, lv, 10, 0); } catch (e) { continue; }
          if (!mob || !isValidKind(mob.kind)) continue;
          mob.hp = mob.maxHp; mob.mp = mob.maxMp;
          arr.push({ kind: mob.kind, name: mob.name || kind, lv: mob.lv, maxHp: mob.maxHp, maxMp: mob.maxMp, atk: mob.atk, def: mob.def, matk: mob.matk, sdef: mob.sdef, spd: mob.spd, abilities: (mob.abilities || []).slice(0, 4), tint: mob.tint, gender: mob.gender });
        }
        ch.shopBM[key] = arr;
        try { window.World.saveChunk(ch); } catch (e) {}
      }
      return ch.shopBM[key] || [];
    } catch (e) { return []; }
  }
  function buyBeast(building, idx) {
    try {
      const p = window.Game.G.player;
      const stock = ensureBeastStock(building);
      const s = stock[idx];
      if (!s) return { ok: false, msg: "Gone." };
      // Defensive: refuse stale broken rows (pre-fix invalid kinds) instead of
      // minting another humanoid-looking "Slime".
      try {
        if (!(window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[s.kind])) {
          try { stock.splice(idx, 1); const ch0 = chunkOfBuilding(building); try { window.World.saveChunk(ch0); } catch (e2) {} } catch (e2) {}
          return { ok: false, msg: "That pen is empty (stale listing cleared) — pick another beast." };
        }
      } catch (e) {}
      const price = beastPrice(s);
      if ((p.gold | 0) < price) return { ok: false, msg: `Need ${price}g.` };
      // alongside share full + no open pen = no sale (gold stays put).
      // Otherwise the beast walks with you, or lodges in the open pen.
      let toStable = false;
      try {
        const counts = window.Game.partyAndTameCount ? window.Game.partyAndTameCount() : null;
        let cap = 1, loose = 0;
        try { cap = window.Entities.tameSlots ? window.Entities.tameSlots(p) : 1; } catch (e) { }
        try { loose = ((window.Entities.activeTames(p) || []).filter(t => t && !t.riderId) || []).length; } catch (e) { }
        const tTotal = counts ? (counts.tames | 0) : ((p.tames || []).filter(t => t && !t.stabled).length);
        const mmax = (counts && counts.mountMax) || (window.CFG && window.CFG.MOUNT_MAX) || 5;
        if (tTotal >= mmax || loose >= cap) {
          const open = window.Game.stableHasOpenPen ? window.Game.stableHasOpenPen(p) : true;
          if (!open) return { ok: false, msg: `No room — beasts alongside you are full (${cap}) and no stable pen is open. Unlock a pen slot or raise a box (🐴 Stable) first.` };
          toStable = true;
        }
      } catch (e) {}
      p.gold -= price;
      let tame = null;
      try {
        // old shop stock predates MATK/SDEF: backfill once (the old fallback
        // values) so the bought beast matches its listed body.
        try { if (s.matk == null && s.atk != null) s.matk = s.atk; } catch (e) {}
        try { if (s.sdef == null && s.def != null) s.sdef = s.def; } catch (e) {}
        const fake = { kind: s.kind, lv: s.lv, maxHp: s.maxHp, maxMp: s.maxMp, atk: s.atk, def: s.def, matk: s.matk, sdef: s.sdef, spd: s.spd, abilities: s.abilities, tint: s.tint, name: s.name, hp: s.maxHp, mp: s.maxMp };
        tame = window.Entities.makeTameFromMob(fake);
      } catch (e) { return { ok: false, msg: "The beast slips away." }; }
      if (!tame) return { ok: false, msg: "The beast slips away." };
      p.tames = p.tames || [];
      if (toStable) { tame.stabled = true; tame.inParty = false; tame.x = p.x; tame.y = p.y; }
      else {
        tame.stabled = false; tame.inParty = true;
        tame.x = (p.x != null ? p.x + 1 : 0); tame.y = (p.y != null ? p.y : 0);
        if (!p.activeMountId) { p.activeMountId = tame.id; p.mounted = false; }
      }
      p.tames.push(tame);
      try { if (toStable && window.Game.stableBoxPlace) window.Game.stableBoxPlace(p, tame.id); } catch (e) {}
      try { if (window.Game.noteTameAcquired) window.Game.noteTameAcquired(p, tame.kind); } catch (e) {}
      // remove from stock, persist
      try {
        stock.splice(idx, 1);
        const ch = chunkOfBuilding(building);
        try { window.World.saveChunk(ch); } catch (e2) {}
      } catch (e) {}
      try { window.Game.saveGame(true); window.UI.updateHUD(); } catch (e) {}
      return { ok: true, msg: toStable ? `💛 ${tame.name} trusts you! Beasts alongside you are full — rested at the Stable (fetch any via 🐴 Stable). (counts as tamed)` : `💛 ${tame.name} joins you! (counts as tamed)` };
    } catch (e) { return { ok: false, msg: "Trade failed." }; }
  }
  function sellBeast(tameId) {
    try {
      const p = window.Game.G.player;
      const t = (p.tames || []).find(x => x && x.id === tameId);
      if (!t) return { ok: false, msg: "No such beast." };
      if (t.breeding) return { ok: false, msg: "That beast is lodged for breeding." };
      const price = Math.max(100, Math.round(beastPrice(t) * 0.6 / 5) * 5);
      // remove (stable boxes sync)
      try {
        p.tames = (p.tames || []).filter(x => x && x.id !== tameId);
        if (window.Game.stableBoxClear) window.Game.stableBoxClear(p, tameId);
      } catch (e) { p.tames = (p.tames || []).filter(x => x && x.id !== tameId); }
      if (t.riderId) { try { if (window.Game.unassignMountFromMember) window.Game.unassignMountFromMember(t.riderId, true); } catch (e) {} }
      p.gold = Math.max(0, Math.trunc(Number(p.gold)||0) + Math.max(0, Math.trunc(Number(price)||0)));
      try { window.Game.saveGame(true); window.UI.updateHUD(); } catch (e) {}
      return { ok: true, msg: `Sold ${t.name} for ${price}g.` };
    } catch (e) { return { ok: false, msg: "Sale failed." }; }
  }
  // ---- slaves ----
  const SLAVE_NAMES = ["Ash", "Bram", "Cessa", "Dorn", "Essa", "Fenn", "Greta", "Hob", "Ilsa", "Joren", "Kessa", "Lorn"];
  // Slave pens deal in every folk, not just humans: each restock rolls three
  // DISTINCT races (seeded shuffle of the full roster), so a batch never comes
  // up all-human and every race cycles through the pens over time. Hell pens
  // deal in demonfolk, never surf races (shin keeps a stall — demonkin
  // belong in hell too).
  function slaveBatchRaces(R, dim) {
    try {
      const A = window.Appearance || {};
      if (dim === "hell") {
        const pool = (A.DEMON_RACES ? A.DEMON_RACES.slice() : ["succubus", "infernal", "hellbeast", "doom"]).concat(["shin"]);
        for (let k = pool.length - 1; k > 0; k--) {
          const j = (R() * (k + 1)) | 0;
          const t = pool[k]; pool[k] = pool[j]; pool[j] = t;
        }
        return pool.slice(0, 3);
      }
      const pool = (A.RACES) ? A.RACES.slice() : ["human", "werewolf", "grenouille", "kinnatma", "quansalbar", "usaghito"];
      for (let k = pool.length - 1; k > 0; k--) {
        const j = (R() * (k + 1)) | 0;
        const t = pool[k]; pool[k] = pool[j]; pool[j] = t;
      }
      return pool.slice(0, 3);
    } catch (e) { return dim === "hell" ? ["succubus", "infernal", "hellbeast"] : ["human", "werewolf", "grenouille"]; }
  }
  function ensureSlaveStock(building) {
    try {
      const ch = chunkOfBuilding(building);
      const key = "sl_" + beastShopKey(building);
      ch.shopBM = ch.shopBM || {};
      const penDim = (ch && ch.dim) || "surf";
      if (!Array.isArray(ch.shopBM[key])) {
        let a = hashStr("sl:" + key);
        const R = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
        const races = slaveBatchRaces(R, penDim);
        const arr = [];
        for (let i = 0; i < 3; i++) {
          const lv = 1 + ((R() * 6) | 0);
          const sname = SLAVE_NAMES[(R() * SLAVE_NAMES.length) | 0];
          let sgender = "";
          try { sgender = (window.AIDirector && window.AIDirector.guessGenderFromName) ? window.AIDirector.guessGenderFromName(sname) : ""; } catch (e) { }
          if (!sgender) sgender = (R() < 0.5 ? "male" : "female");
          arr.push({ id: "sl_" + key + "_" + i, name: sname + " (slave)", lv, role: "slave", race: races[i] || "human", price: 800 + lv * 250 + ((R() * 200) | 0), gender: sgender });
        }
        ch.shopBM[key] = arr;
        try { window.World.saveChunk(ch); } catch (e) {}
      } else {
        // backfill: pens stocked before races were pinned (all-human batches)
        // get distinct races dealt out now, so old listings diversify too.
        try {
          let touched = false;
          const have = {};
          for (const s of ch.shopBM[key]) if (s && typeof s.race === "string" && s.race) have[s.race] = true;
          if (ch.shopBM[key].some(s => s && !s.race)) {
            let a2 = hashStr("slrace:" + key + ":" + ch.shopBM[key].length);
            const R2 = () => { a2 |= 0; a2 = (a2 + 0x6D2B79F5) | 0; let t = Math.imul(a2 ^ (a2 >>> 15), 1 | a2); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
            const pool = slaveBatchRaces(R2, penDim).filter(r => !have[r]);
            for (const s of ch.shopBM[key]) {
              if (s && !s.race) {
                const fb = penDim === "hell" ? ["succubus", "infernal", "hellbeast", "doom", "shin"] : ["werewolf", "grenouille", "kinnatma", "quansalbar", "usaghito", "shin", "wose"];
                s.race = pool.length ? pool.pop() : (fb[(R2() * fb.length) | 0] || "human");
                have[s.race] = true; touched = true;
              }
            }
            if (touched) { try { window.World.saveChunk(ch); } catch (e2) {} }
          }
        } catch (e) {}
      }
      return ch.shopBM[key] || [];
    } catch (e) { return []; }
  }
  function buySlave(building, idx) {
    try {
      const p = window.Game.G.player;
      const stock = ensureSlaveStock(building);
      const s = stock[idx];
      if (!s) return { ok: false, msg: "Gone." };
      p.party = p.party || [];
      const max = (window.Game && window.Game.effectivePartyMax) ? window.Game.effectivePartyMax() : ((window.CFG && window.CFG.PARTY_MAX) || 4);
      // party full: the slave can still room at an inn — but only with a
      // vacant paid room. No room, no sale (the gold stays in your pocket).
      let toInn = false;
      if (p.party.length >= max) {
        let open = -1;
        try { open = window.Game.innOpenSlot ? window.Game.innOpenSlot(p) : -1; } catch (e) { }
        if (!(open >= 0)) {
          let fee = 0;
          try { fee = window.Game.innRoomPrice ? window.Game.innRoomPrice(p) : 0; } catch (e) { }
          return { ok: false, msg: `Your party is full (${max}/${max}) and no inn room is open${fee ? ` — buy room ${((p.innUnlock | 0) || 0) + 1} for ${fee}g first` : ""}, or dismiss someone (P). Slaves take a friend slot, never a beast slot.` };
        }
        toInn = true;
      }
      if ((p.gold | 0) < s.price) return { ok: false, msg: `Need ${s.price}g.` };
      p.gold -= s.price;
      let npc = null;
      try {
        // Full birth record (id/pos/chunk/place): id-less saves used to land
        // under storage key "j:undefined" and surface as a nameless "Villager".
        let _ck = null, _pn = "Wilds", _dim = "surf";
        try {
          const _cx = Math.floor((p.x + 1) / 16), _cy = Math.floor(p.y / 16);
          if (window.World && window.World.chunkKey) _ck = window.World.chunkKey(_cx, _cy);
          try {
            const _ch = (window.Game && window.Game.G && window.Game.G.chunks && window.Game.G.chunks.get(_cx + "," + _cy))
              || (window.World && window.World._mem && window.World._mem.chunks && window.World._mem.chunks.get(_ck));
            if (_ch && _ch.placeName) _pn = String(_ch.placeName).slice(0, 32);
          } catch (e2) {}
          if (window.World && window.World.getDim) _dim = window.World.getDim();
        } catch (e2) {}
        npc = window.AIDirector.makeNpcObject({
          id: "npc_sl_" + Math.random().toString(36).slice(2, 9),
          name: s.name, role: "slave", lv: s.lv,
          gx: p.x + 1, gy: p.y, chunkKey: _ck, placeName: _pn,
          dist: Math.hypot(p.x + 1, p.y), dim: _dim, gender: s.gender,
          // the pen's listed race rides along — the bought slave keeps the
          // race the shop showed (makeNpcObject pins o.race at birth)
          race: (s && typeof s.race === "string") ? s.race : undefined,
        });
        // identity: rooming (inns), breeding and party tabs all key on npc.id
        if (!npc.id || npc.id === "undefined") npc.id = "npc_sl_" + Math.random().toString(36).slice(2, 9);
        npc.role = "slave"; npc.noLoyalty = true; npc.loyalty = 0;
        npc.slave = true;
        try { window.World.saveNpc(npc); } catch (e) {}
        if (toInn) {
          // party full: straight into the vacant paid room (already bought —
          // no extra gold), retrievable from any inn
          let filed = null;
          try {
            // findInnNpc only sees cached NPCs (saveNpc lands async), so
            // publish the newborn into the live list first
            const GN = window.Game.G;
            if (GN && Array.isArray(GN.npcs) && !GN.npcs.includes(npc)) GN.npcs.push(npc);
          } catch (e) { }
          try { filed = window.Game.innFileGuest ? window.Game.innFileGuest(npc.id) : null; } catch (e) { }
          if (!filed || !filed.ok) {
            try { p.gold += s.price; } catch (e2) { }
            return { ok: false, msg: "⚠️ " + ((filed && filed.msg) || "No open inn room.") };
          }
        } else {
          // recruit directly into a party friend slot
          p.party.push(npc.id); npc.inParty = true; try { window.World.saveNpc(npc); } catch (e2) {}
        }
        try { if (window.Game.refreshNpcCache) awaitRefresh(); } catch (e) {}
      } catch (e) { return { ok: false, msg: "The deal falls through." }; }
      try {
        stock.splice(idx, 1);
        const ch = chunkOfBuilding(building);
        try { window.World.saveChunk(ch); } catch (e2) {}
      } catch (e) {}
      try { window.Game.saveGame(true); window.UI.updateHUD(); } catch (e) {}
      let rtag2 = "";
      try { const A2 = window.Appearance; if (A2 && A2.RACE_LABEL) rtag2 = `${A2.RACE_ICON[s.race] || ""} ${A2.RACE_LABEL[s.race] || s.race || "human"}`.trim() + " "; } catch (e) {}
      return { ok: true, msg: toInn ? `⛓️ ${rtag2}${s.name} joins you — party full, resting in inn room (retrieve at any inn). Breedable in hatcheries.` : `⛓️ ${rtag2}${s.name} joins you — no loyalty bar, breedable in hatcheries.` };
    } catch (e) { return { ok: false, msg: "Trade failed." }; }
  }
  function awaitRefresh() { try { return window.Game.refreshNpcCache(); } catch (e) {} }

  // ---- arcane enchanting ----
  const ENCHANTS = [
    { id: "fire", name: "Ember", element: "fire", statusHit: { type: "burn", chance: 0.5, dps: 6, potency: 1.2, procCd: 8 }, mult: 1.0, desc: "Ignites (burn)." },
    { id: "ice", name: "Frost", element: "ice", statusHit: { type: "freeze", chance: 0.4, duration: 2, potency: 1.2, procCd: 10 }, mult: 1.2, desc: "Freezes." },
    { id: "electric", name: "Storm", element: "electric", statusHit: { type: "paralyze", chance: 0.4, potency: 1.2, procCd: 10 }, mult: 1.3, desc: "Paralyzes." },
    { id: "water", name: "Tide", element: "water", statusHit: { type: "poison", chance: 0.45, pct: 0.03, potency: 1.1, procCd: 8 }, mult: 1.1, desc: "Brine-poisons." },
    { id: "holy", name: "Dawn", element: "holy", statusHit: { type: "blind", chance: 0.5, potency: 1.2, procCd: 8 }, mult: 1.6, desc: "Blinds, bites undead.", smite: true },
    { id: "venom", name: "Venom", element: "water", statusHit: { type: "poison", chance: 0.5, pct: 0.03, potency: 1.2, procCd: 8 }, mult: 1.1, desc: "Envenoms." },
  ];
  function weaponTierOf(it) {
    try {
      const m = Math.max(it.tierMult || 1, it.undeadMult || 1);
      if (m >= 4) return { tier: 6, base: 30000, label: "oblivion" };
      if (m >= 3) return { tier: 5, base: 12000, label: "dragon" };
      if (m >= 2) return { tier: 3, base: 5000, label: "mythril" };
      if ((it.mat === "silver") || m > 1.2) return { tier: 2, base: 2000, label: "steel/silver" };
      if (m > 1) return { tier: 1, base: 600, label: "iron" };
      return { tier: 0, base: 200, label: "rusty" };
    } catch (e) { return { tier: 0, base: 200, label: "rusty" }; }
  }
  function enchantPrice(it, ench, strength) {
    const t = weaponTierOf(it);
    const sm = strength === "greater" ? 2.2 : 1.0;
    return Math.max(100, Math.round(t.base * ench.mult * sm / 10) * 10);
  }
  // Circle law: one bite per edge, never undone, never re-bitten.
  // - Plain steel (incl. plain whips, whose stun is a family trait) takes one
  //   circle bite and is then done.
  // - Storied steel (hybrids, legendaries, elemental edges, holy staves…)
  //   already carries its own innate bite. That innate bite is part of the
  //   weapon's class — it NEVER counts as the circle bite. Storied steel may
  //   take exactly one circle bite ON TOP, never the same bite twice.
  // Identity is by item id (and the circle marker below), never by display
  // name — renaming/nicking a blade changes nothing about what it can take.
  function isCircleProduct(itOrId) {
    try {
      const it = (itOrId && typeof itOrId === "object") ? itOrId : (window.Items.ITEMS[itOrId] || null);
      const id = (it && it.id) || String(itOrId || "");
      if (it && it.circle) return true;
      return String(id).indexOf("__") >= 0;
    } catch (e) { return false; }
  }
  function isWhipStingOnly(it) {
    try {
      return !!(it && it.wtype === "whip" && it.statusHit && it.statusHit.type === "stun"
        && !it.statusHit2 && !it.statusHit3 && !it.element && !it.smite);
    } catch (e) { return false; }
  }
  function isStoried(it) {
    try {
      if (!it || isCircleProduct(it)) return false;
      if (isWhipStingOnly(it)) return false;
      if (it.legendary) return true;
      if (window.Items.HYBRIDS && window.Items.HYBRIDS.includes(it.id)) return true;
      if (it.element || it.smite || it.statusHit || it.statusHit2 || it.statusHit3) return true;
      return false;
    } catch (e) { return false; }
  }
  function isEnchanted(it) {
    try {
      if (!it) return false;
      if (isCircleProduct(it)) return true;
      if (isWhipStingOnly(it)) return false;
      if (window.Items.HYBRIDS && window.Items.HYBRIDS.includes(it.id)) return true;
      if (it.element) return true;
      if (it.statusHit && it.statusHit.type !== "stun") return true;
      if (it.statusHit && it.wtype !== "whip") return true;
      if (it.statusHit2 || it.statusHit3) return true;
      if (it.smite) return true;
      return false;
    } catch (e) { return false; }
  }
  function circleProcs(it) {
    try {
      const out = [];
      for (const h of [it && it.statusHit, it && it.statusHit2, it && it.statusHit3]) {
        if (h && h.type) out.push(String(h.type));
      }
      return out;
    } catch (e) { return []; }
  }
  function sameBite(it, ench) {
    try {
      if (!it || !ench || !ench.statusHit) return false;
      return circleProcs(it).indexOf(ench.statusHit.type) >= 0;
    } catch (e) { return false; }
  }
  // Deterministic circle-product builder: the SAME def every time for a
  // given (base, bite, strength) — nid shape `${base}__${ench}_m|g` (no base
  // id ever contains "__"). Pure construction, NO policy gates: doEnchant
  // applies the circle law (one bite, never the same bite twice) before
  // calling, while restoreCircleProducts must rebuild products that were
  // legal when forged even if the base has since gained a same-type proc.
  function circleProductDef(itemId, enchId, strength) {
    try {
      const it = window.Items && window.Items.ITEMS[itemId];
      const ench = ENCHANTS.find(e => e.id === enchId);
      if (!it || !ench || it.type !== "equipment" || (it.slot !== "weapon" && it.slot !== "focus")) return null;
      const nid = `${itemId}__${enchId}_${strength === "greater" ? "g" : "m"}`;
      const price = enchantPrice(it, ench, strength);
      const storied = isStoried(it);
      const st = strength === "greater"
        ? { type: ench.statusHit.type, chance: Math.min(0.75, ench.statusHit.chance + 0.15), potency: (ench.statusHit.potency || 1.2) + 0.2, procCd: ench.statusHit.procCd, ...(ench.statusHit.dps ? { dps: ench.statusHit.dps + 2 } : {}), ...(ench.statusHit.duration ? { duration: ench.statusHit.duration + 0.5 } : {}), ...(ench.statusHit.pct ? { pct: ench.statusHit.pct + 0.01 } : {}) }
        : { ...ench.statusHit };
      // Stack, never replace: the innate edge (element, procs, smite) stays
      // exactly as forged. The circle bite takes the first free proc slot
      // (whips: sting sits in statusHit, so the bite lands in statusHit2).
      // Element: a plain edge takes the circle's; storied steel keeps its
      // own — the bite still lands, the steel's element still rules damage.
      const keepsElement = !!(it.element && it.element !== ench.element);
      // Frostwood Bow + Frost would read "Frost Frostwood…" — the base
      // already opens with that word, so skip the extra prefix.
      let newName = `${ench.name} ${it.name}`;
      try { if (String(it.name || "").toLowerCase().startsWith(String(ench.name || "").toLowerCase())) newName = String(it.name); } catch (e) {}
      if (strength === "greater") newName += " (Greater)";
      const next = {
        ...it, id: nid, name: newName,
        circle: { ench: ench.id, strength: strength === "greater" ? "greater" : "minor", over: storied ? "storied" : "plain" },
        ...(it.element ? {} : { element: ench.element }),
        ...((it.smite || ench.smite) ? { smite: true } : {}),
        price: Math.round((it.price || 300) + price * 0.8),
      };
      if (!next.statusHit) next.statusHit = { ...st };
      else if (!next.statusHit2) next.statusHit2 = { ...st };
      else if (!next.statusHit3) next.statusHit3 = { ...st };
      else return null;
      let tail = ` ${ench.name} bite joins the edge (${ench.desc}${strength === "greater" ? " Greater" : ""}).`;
      if (storied) tail += " Storied steel keeps its own bite too.";
      if (keepsElement) tail += ` Keeps its ${it.element} element.`;
      if (it.wtype === "whip") tail += " Keeps its whip sting.";
      tail += " Circle work is one and done.";
      next.desc = `${it.desc}${tail}`;
      return next;
    } catch (e) { return null; }
  }
  // Rebuild circle-product defs an entity references but ITEMS lacks.
  // Runtime ITEMS defs are never saved, so every reload evaporates them:
  // the forged stack survives in the save but the browser hides it (unknown
  // id) and the attack sync unwields it (unknown bind) — the blade "keeps
  // disappearing". The nid carries everything needed to rebuild bit-for-bit
  // (deterministic builder over the CURRENT base def, so rebalanced bases
  // flow through). Scans inventory, worn gear and hotbar binds. Returns the
  // restored count. Never touches the entity otherwise.
  function restoreCircleProducts(p) {
    try {
      if (!p || !window.Items || !window.Items.ITEMS) return 0;
      let n = 0;
      const seen = {};
      const consider = (id) => {
        try {
          if (!id || typeof id !== "string" || seen[id]) return;
          seen[id] = 1;
          if (window.Items.ITEMS[id]) return;
          if (id.indexOf("__") < 0) return;
          const m = /^(.+)__([A-Za-z]+)_([mg])$/.exec(id);
          if (!m) return;
          const def = circleProductDef(m[1], m[2], m[3] === "g" ? "greater" : "minor");
          if (def && def.id === id) { window.Items.ITEMS[id] = def; n++; }
        } catch (e) { }
      };
      try { for (const s of (p.inventory || [])) if (s && s.id) consider(s.id); } catch (e) { }
      try {
        if (p.equipment) for (const slot of ["weapon", "armor", "trinket", "shield", "focus"]) {
          if (p.equipment[slot]) consider(p.equipment[slot]);
        }
      } catch (e) { }
      try { for (const s of (p.hotbar || [])) if (s && s.kind === "item" && s.id) consider(s.id); } catch (e) { }
      return n;
    } catch (e) { return 0; }
  }
  function doEnchant(itemId, enchId, strength, variant) {
    try {
      const p = window.Game.G.player;
      const it = window.Items.ITEMS[itemId];
      if (!it || it.type !== "equipment" || (it.slot !== "weapon" && it.slot !== "focus")) return { ok: false, msg: "Not a weapon." };
      if (isCircleProduct(it)) return { ok: false, msg: "Circle work is one and done — that edge already carries the circle's bite." };
      const ench = ENCHANTS.find(e => e.id === enchId);
      if (!ench) return { ok: false, msg: "No such enchantment." };
      // Never the same bite twice — covers Dawnbreaker + Dawn, Cinderbrand +
      // Ember, Tidebrand + Venom (same poison bite), and plain re-picks.
      if (sameBite(it, ench)) return { ok: false, msg: `Already carries that bite — pick another (never the same bite twice).` };
      const nid = `${itemId}__${enchId}_${strength === "greater" ? "g" : "m"}`;
      const src = window.Items.findStack(p, itemId, variant);
      if (!src) return { ok: false, msg: "Not in your pack." };
      const price = enchantPrice(it, ench, strength);
      if ((p.gold | 0) < price) return { ok: false, msg: `Need ${price}g.` };
      if (!window.Items.ITEMS[nid]) {
        const next = circleProductDef(itemId, enchId, strength);
        if (!next || next.id !== nid) return { ok: false, msg: "Enchanting failed." };
        window.Items.ITEMS[nid] = next;
      }
      p.gold -= price;
      // one copy goes under the circle; its bench-work, sin and name survive
      const srcUp = window.Items.stackUp ? window.Items.stackUp(src) : 0;
      const srcNick = window.Items.stackNick ? window.Items.stackNick(src) : "";
      const srcSin = window.Items.stackSin ? window.Items.stackSin(src) : 0;
      window.Items.removeItem(p, itemId, 1, src);
      window.Items.addItem(p, nid, 1, { up: srcUp, nick: srcNick, sin: srcSin });
      // a worn blade follows its own edge into the circle
      try {
        let followed = false;
        if (p.equipment && p.equipment.weapon === itemId && window.Items.wornVariantOf) {
          const wv = window.Items.wornVariantOf(p, "weapon");
          if (wv.up === srcUp && wv.nick === srcNick && (wv.sin == null || wv.sin === srcSin)) {
            p.equipment.weapon = nid;
            if (window.Items.setWornVariant) window.Items.setWornVariant(p, "weapon", { up: srcUp, nick: srcNick, sin: srcSin });
            followed = true;
          }
        }
        const moved = followed || (window.Items.noStackLeft && window.Items.noStackLeft(p, itemId, { up: srcUp, nick: srcNick, sin: srcSin }));
        // binds naming the old edge follow it: the worn blade moved, or the
        // last copy of that identity just went under the circle
        if (window.Items.relinkBinds && moved) {
          window.Items.relinkBinds(p, itemId, { up: srcUp, nick: srcNick, sin: srcSin }, nid, { up: srcUp, nick: srcNick, sin: srcSin });
        }
        // bare (id-only) binds name the old edge too — but relinkBinds leaves
        // those alone (they follow the worn copy, whose id never changes on
        // the upgrade path). Here the identity itself moved, so a stale bare
        // bind would point at an id the hero no longer owns and the attack
        // sync would unwield the new blade on its next pass. Point them at
        // the product as well.
        if (moved && Array.isArray(p.hotbar)) {
          for (let i = 0; i < p.hotbar.length; i++) {
            const s = p.hotbar[i];
            if (s && s.kind === "item" && s.id === itemId && !(s.up > 0) && !s.nick) s.id = nid;
          }
        }
      } catch (e) {}
      try { window.Game.saveGame(true); window.UI.updateHUD(); window.UI.updateHotbar(); } catch (e) {}
      return { ok: true, msg: `✨ ${window.Items.ITEMS[nid].name} — ${price}g.` };
    } catch (e) { return { ok: false, msg: "Enchanting failed." }; }
  }

  // ---- buy/sell against unlimited shop stock ----
  function buyFromShop(kind, id, n) {
    try {
      // Sealed cataclysm lore is never sold (found only in deep delves).
      if (window.Items && window.Items.isCataTome && window.Items.isCataTome(id)) {
        return { ok: false, msg: "🔒 Sealed deep-delve lore — never sold, only found (depth 5+ chests, deep boss hoards)." };
      }
    } catch (e) { }
    try {
      const p = window.Game.G.player;
      n = Math.max(1, Math.min(99, n | 0 || 1));
      if (!shopSells(kind, id) && kind !== "blackmarket") {
        // smith/library/etc only sell listed stock
        const s = stockFor(kind);
        if (!s.includes(id)) return { ok: false, msg: "The shop doesn't stock that." };
      }
      const price = askPrice(kind, id) * n;
      if ((p.gold | 0) < price) return { ok: false, msg: `Need ${price}g.` };
      p.gold -= price;
      window.Items.addItem(p, id, n);
      try { window.Game.saveGame(true); window.UI.updateHUD(); window.UI.updateHotbar(); } catch (e) {}
      return { ok: true, msg: `Bought ${n}× ${window.Items.ITEMS[id].name} for ${price}g.` };
    } catch (e) { return { ok: false, msg: "Trade failed." }; }
  }
  function sellToShop(kind, id, n, variant) {
    try {
      const p = window.Game.G.player;
      n = Math.max(1, Math.min(99, n | 0 || 1));
      if (!shopBuys(kind, id)) return { ok: false, msg: "The shop doesn't want that." };
      if (window.Items.countItem(p, id) < n) return { ok: false, msg: "You don't have that many." };
      if (variant && window.Items.countVariant && window.Items.countVariant(p, id, variant) < n) {
        return { ok: false, msg: "Not that many of that copy." };
      }
      // smiths pay full fair price for high-tier gear, markets never take weapons/armor
      const price = bidPrice(kind, id) * n;
      window.Items.removeItem(p, id, n, variant);
      p.gold = (p.gold | 0) + price;
      try { window.Game.saveGame(true); window.UI.updateHUD(); window.UI.updateHotbar(); } catch (e) {}
      let dn = window.Items.ITEMS[id].name;
      try { if (variant && window.Items.variantName) dn = window.Items.variantName({ id, up: variant.up, nick: variant.nick }); } catch (e) {}
      return { ok: true, msg: `Sold ${n}× ${dn} for ${price}g.` };
    } catch (e) { return { ok: false, msg: "Sale failed." }; }
  }

  // ---- dojo ----
  function dojoRefund(stat) {
    try {
      const p = window.Game.G.player;
      if (!window.CFG.STATS[stat]) return { ok: false, msg: "No such stat." };
      // No 32-bit truncation: billion-point stats and gold keep counting.
      const _sv = Math.floor(Number(p.stats[stat]));
      if (!(Number.isFinite(_sv) ? _sv : 5) > 5) return { ok: false, msg: "That stat is already at base." };
      if (!(Math.floor(Number(p.gold)) >= 1000)) return { ok: false, msg: "Need 1000g per refunded point." };
      p.gold -= 1000;
      p.stats[stat] = (Number.isFinite(_sv) ? _sv : 6) - 1;
      p.statPoints = (Number.isFinite(Math.floor(Number(p.statPoints))) ? Math.floor(Number(p.statPoints)) : 0) + 1;
      try { window.Entities.recalcDerived(p, true); } catch (e) {}
      try { window.Game.saveGame(true); window.UI.updateHUD(); } catch (e) {}
      return { ok: true, msg: `🥋 Refunded 1 ${stat} (−1 ${stat}, +1 point, −1000g).` };
    } catch (e) { return { ok: false, msg: "Dojo failed." }; }
  }

  // ---- king permits ----
  const PERMITS = [
    { id: "permit_market", label: "🏪 Market charter", price: 5000, blurb: "Found a player market stall anywhere." },
    { id: "permit_blacksmith", label: "⚒️ Smithy charter", price: 5000, blurb: "Found a player smithy stall anywhere." },
    { id: "permit_dojo", label: "🥋 Dojo charter", price: 4000, blurb: "Found a player dojo mat anywhere." },
    { id: "permit_arcane", label: "✨ Arcane charter", price: 6000, blurb: "Found a player arcane circle anywhere." },
    { id: "permit_stable", label: "🐴 Stable charter", price: 3500, blurb: "Found a player stable pen anywhere." },
  ];
  function buyPermit(id) {
    try {
      const p = window.Game.G.player;
      const rec = PERMITS.find(r => r.id === id);
      if (!rec) return { ok: false, msg: "No such charter." };
      if ((p.gold | 0) < rec.price) return { ok: false, msg: `Need ${rec.price}g.` };
      p.gold -= rec.price;
      window.Items.addItem(p, id, 1);
      try { window.Game.saveGame(true); window.UI.updateHUD(); } catch (e) {}
      return { ok: true, msg: `📜 ${rec.label} — Use it on walkable ground to found the stall (consumed).` };
    } catch (e) { return { ok: false, msg: "The King waves you off." }; }
  }

  // ---- placement (base kits + charters + home portal) ----
  let placingId = null;
  function startPlacement(itemId) {
    placingId = itemId;
    try {
      const G = window.Game.G;
      G.torchTargeting = false;
      G.placeTargeting = itemId;
    } catch (e) {}
    try { window.UI.toast(`Click walkable ground nearby to place (Esc cancels).`, 3500); } catch (e) {}
  }
  function cancelPlacement() {
    placingId = null;
    try { window.Game.G.placeTargeting = null; } catch (e) {}
  }
  function isPlacing() { try { return placingId || window.Game.G.placeTargeting; } catch (e) { return placingId; } }
  function placeAtScreen(cx, cy) {
    const itemId = isPlacing();
    if (!itemId) return false;
    const it = window.Items.ITEMS[itemId];
    if (!it || it.type !== "placeable") { cancelPlacement(); return false; }
    const p = window.Game.G.player;
    const canvas = window.GameCanvas;
    if (!p || !canvas) return false;
    const rect = canvas.getBoundingClientRect();
    const zoom = (() => { try { return window.Game.viewZoom ? window.Game.viewZoom() : 1; } catch (e) { return 1; } })();
    const ts = 32 * zoom;
    const cam = window.Game.G.cam;
    const gx = (cx - rect.left - rect.width / 2 + cam.x) / ts;
    const gy = (cy - rect.top - rect.height / 2 + cam.y) / ts;
    const tx = Math.floor(gx), ty = Math.floor(gy);
    const toast = (m) => { try { window.UI.toast(m, 2600); } catch (e) {} };
    if (p.inDungeon) { toast("Can't build down here."); return true; }
    if (Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y) > 4) { toast("Too far — click a spot near your feet."); return true; }
    // must be walkable tile, no building footprint, no POI
    try {
      if (!window.Game.walkable(tx + 0.5, ty + 0.5)) { toast("Can't build there — blocked."); return true; }
      if (window.Buildings && window.Buildings.buildingsAt && window.Buildings.buildingsAt(tx, ty)) { toast("Can't build inside a building."); return true; }
      const ch = window.Game.chunkAt(tx, ty);
      if (!ch) { toast("Ground not loaded yet."); return true; }
      if (Array.isArray(ch.pois) && ch.pois.some(q => q && q.gx === tx && q.gy === ty)) { toast("Something already stands there."); return true; }
      if (ch.shopStalls && ch.shopStalls[tx + "," + ty]) { toast("A stall already stands there."); return true; }
      try {
        if (window.Buildings && window.Buildings.furnitureAt && window.Buildings.furnitureAt(tx, ty)) { toast("Furniture already stands there."); return true; }
      } catch (e) {}
    } catch (e) { toast("Can't build there."); return true; }
    if (window.Items.countItem(p, itemId) < 1) { toast("None left."); cancelPlacement(); return true; }
    const ok = commitPlacement(tx, ty, itemId);
    if (ok) {
      window.Items.removeItem(p, itemId, 1);
      cancelPlacement();
      try { window.Game.saveGame(true); window.UI.updateHUD(); window.UI.updateHotbar(); } catch (e) {}
      // repaint inventory if open
      try { const m = document.querySelector("#invModal"); if (m && !m.hidden && window.UI.renderInv) window.UI.renderInv(); } catch (e) {}
    }
    return true;
  }
  function commitPlacement(tx, ty, itemId) {
    const toast = (m) => { try { window.UI.toast(m, 3500); } catch (e) {} };
    try {
      const ch = window.Game.chunkAt(tx, ty);
      if (!ch) return false;
      const T = window.CFG.T;
      const lx = tx - ch.cx * 16, ly = ty - ch.cy * 16;
      const setTile = (id) => {
        try {
          const W = window.World;
          if (W && W.setTile) W.setTile(ch, lx, ly, id);
          else ch.tiles[ly * 16 + lx] = id;
        } catch (e) { ch.tiles[ly * 16 + lx] = id; }
      };
      const it = window.Items.ITEMS[itemId];
      const kind = (it && it.place) || itemId;
      if (kind === "brick_wall") {
        setTile(T.HOUSEWALL);
        ch.wallHP = ch.wallHP || {}; ch.wallHP[lx + "," + ly] = 450;
        try { window.World.saveChunk(ch); } catch (e) {}
        // shared ground: peers render the same wall (destruction already syncs)
        try { if (window.MP && window.MP.publishTiles) window.MP.publishTiles([{ cx: ch.cx, cy: ch.cy, lx, ly, t: T.HOUSEWALL }]); } catch (e) {}
        toast("🧱 Brick wall raised (attack it to destroy).");
        return true;
      }
      if (kind === "wooden_door") {
        setTile(T.DOOR);
        ch.wallHP = ch.wallHP || {}; ch.wallHP[lx + "," + ly] = 450;
        try { window.World.saveChunk(ch); } catch (e) {}
        try { if (window.MP && window.MP.publishTiles) window.MP.publishTiles([{ cx: ch.cx, cy: ch.cy, lx, ly, t: T.DOOR }]); } catch (e) {}
        toast("🚪 Wooden door set (attack it to destroy).");
        return true;
      }
      if (kind === "glass_window") {
        setTile(T.WINDOW);
        ch.wallHP = ch.wallHP || {}; ch.wallHP[lx + "," + ly] = 25;
        try { window.World.saveChunk(ch); } catch (e) {}
        try { if (window.MP && window.MP.publishTiles) window.MP.publishTiles([{ cx: ch.cx, cy: ch.cy, lx, ly, t: T.WINDOW }]); } catch (e) {}
        toast("🪟 Glass window set (fragile — attack to destroy).");
        return true;
      }
      if (kind === "home_portal") {
        setTile(T.TOWNSTONE);
        ch.pois = ch.pois || [];
        ch.pois.push({ type: "portal", gx: tx, gy: ty, home: true, text: "Home Portal" });
        try { window.World.saveChunk(ch); } catch (e) {}
        // ground travels the tile channel; the portal overlay rides pos (see placeOut)
        try { if (window.MP && window.MP.publishTiles) window.MP.publishTiles([{ cx: ch.cx, cy: ch.cy, lx, ly, t: T.TOWNSTONE }]); } catch (e) {}
        toast("🌀 Home portal raised — E to travel or bind it as respawn.");
        return true;
      }
      if (STALL_SHOP[kind]) {
        setTile(T.HOUSEWALL);
        ch.wallHP = ch.wallHP || {}; ch.wallHP[lx + "," + ly] = 450;
        ch.shopStalls = ch.shopStalls || {};
        ch.shopStalls[tx + "," + ty] = { kind: STALL_SHOP[kind], charter: kind };
        try { window.World.saveChunk(ch); } catch (e) {}
        // ground travels the tile channel; the stall record rides pos (see placeOut)
        try { if (window.MP && window.MP.publishTiles) window.MP.publishTiles([{ cx: ch.cx, cy: ch.cy, lx, ly, t: T.HOUSEWALL }]); } catch (e) {}
        toast(`📜 ${SHOP_TITLE[STALL_SHOP[kind]]} stall founded — E to use, attack to destroy.`);
        return true;
      }
      // player-made furniture: baked into the chunk record, destroy-only
      if (typeof kind === "string" && kind.indexOf("furn_") === 0) {
        const fk = kind.slice(5);
        try {
          if (window.Buildings && window.Buildings.placeFurniture && window.Buildings.placeFurniture(tx, ty, fk)) {
            const label = (window.Items.ITEMS[itemId] || {}).name || "Furniture";
            toast(`🪑 ${label} placed — E to use it, attack to destroy.`);
            return true;
          }
        } catch (e) {}
        toast("Can't place that here.");
        return false;
      }
      toast("Can't place that here.");
      return false;
    } catch (e) { toast("Can't place that here."); return false; }
  }
  // break player tiles + stalls when walls are smashed (mobs included)
  function onWallBreach(gx, gy, ch) {
    try {
      if (ch && ch.shopStalls && ch.shopStalls[gx + "," + gy]) {
        delete ch.shopStalls[gx + "," + gy];
        try { window.World.saveChunk(ch); } catch (e) {}
        try { window.UI.toast("💥 A player stall crumbles.", 3000); } catch (e) {}
      }
      // home portals die with their tile
      if (ch && Array.isArray(ch.pois)) {
        const i = ch.pois.findIndex(q => q && q.gx === gx && q.gy === gy && q.home);
        if (i >= 0) {
          ch.pois.splice(i, 1);
          try { window.World.saveChunk(ch); } catch (e) {}
          try { window.UI.toast("💥 Your home portal collapses.", 3000); } catch (e) {}
        }
      }
    } catch (e) {}
  }
  function stallAt(gx, gy) {
    try {
      const ch = window.Game.chunkAt(gx, gy);
      if (ch && ch.shopStalls && ch.shopStalls[gx + "," + gy]) return { stall: ch.shopStalls[gx + "," + gy], chunk: ch };
    } catch (e) {}
    return null;
  }
  function homePortalPoi(poi) { return !!(poi && poi.type === "portal" && poi.home); }
  function openHomePortal(poi) {
    try {
      const p = window.Game.G.player;
      const name = "Home";
      const x = poi.gx + 0.5, y = poi.gy + 0.5;
      // E menu: travel is via map; binding is instant here (E sets respawn)
      if (window.Game.setRespawnHearth) window.Game.setRespawnHearth(name, x, y);
      try { window.Game.saveGame(true); } catch (e) {}
      try { window.UI.toast(`🌀 Home portal bound — you will wake here (${Math.round(x)}, ${Math.round(y)}). E again + map to travel.`, 4000); } catch (e) {}
      // also open normal travel so they can leave immediately
      try { if (window.UI.openHearthTravel) window.UI.openHearthTravel(); } catch (e) {}
    } catch (e) {}
  }

  // ---- shop nexus furniture ----
  // Counters/tables/racks/mats inside shop-class buildings anchor the menu.
  // Courts anchor on the throne only (not longtable/counter): castles hold
  // feast tables beside the throne, so E at the throne buys charters while
  // E at the feast table just eats.
  const SHOP_NEXUS = {
    market: ["counter", "shelf", "crate"],
    smith: ["anvil", "furnace", "rack"],
    tea: ["lowtable", "kettle"],
    library: ["shelf"],
    dojo: ["mat", "drum", "rack"],
    blackmarket: ["counter", "crate", "rug"],
    arcane: ["runecircle", "altar", "shelf"],
    stable: ["nexus"],
    court: ["throne"],
  };
  function nearestShop(px, py, maxD) {
    try {
      if (window.Game.G.player.inDungeon) return null;
      const out = [];
      // settlement buildings: find shop-class buildings whose nexus is near
      const near = window.Buildings.buildingsInView
        ? window.Buildings.buildingsInView(Math.floor(px) - 3, Math.floor(px) + 3, Math.floor(py) - 3, Math.floor(py) + 3)
        : [];
      const list = Array.isArray(near) && near.length ? near : allNearBuildings(px, py);
      for (const b of (list || [])) {
        const kind = shopKindForBuilding(b);
        if (!kind) continue;
        const wants = SHOP_NEXUS[kind] || ["counter"];
        let found = false;
        for (const f of (b.furniture || [])) {
          if (!f || wants.indexOf(f.kind) < 0) continue;
          try { if (window.Buildings && window.Buildings.isFurnGone && window.Buildings.isFurnGone(f.x, f.y)) continue; } catch (e) {}
          found = true;
          const d = Math.hypot(f.x + 0.5 - px, f.y + 0.5 - py);
          if (d <= (maxD || 1.8)) out.push({ building: b, kind, nexus: f, d });
        }
        // every nexus piece smashed: the counter is gone but the shop keeps
        // trading from the bare floor (building center stands in)
        if (!found && !b.stallKind) {
          try {
            if (window.Buildings && window.Buildings.buildingCollapsed && window.Buildings.buildingCollapsed(b)) continue;
            const cx = b.x0 + b.w / 2, cy = b.y0 + b.h / 2;
            const d = Math.hypot(cx - px, cy - py);
            if (d <= (maxD || 1.8) + 2) out.push({ building: b, kind, nexus: { x: Math.floor(cx), y: Math.floor(cy), kind: "counter" }, d });
          } catch (e) {}
        }
        // stable-charter pens + permit stalls: any tile of the stall works
        if (b.stallKind) {
          const d = Math.hypot(b.x0 + 0.5 - px, b.y0 + 0.5 - py);
          if (d <= (maxD || 1.8) + 2) out.push({ building: b, kind, nexus: { x: b.x0, y: b.y0, kind: "counter" }, d });
        }
      }
      // player-placed 1-tile stalls (chunk.shopStalls)
      try {
        const G = window.Game.G;
        for (const ch of G.chunks.values()) {
          if (!ch || !ch.shopStalls) continue;
          for (const k of Object.keys(ch.shopStalls)) {
            const rec = ch.shopStalls[k];
            if (!rec) continue;
            const [sx, sy] = k.split(",").map(Number);
            const d = Math.hypot(sx + 0.5 - px, sy + 0.5 - py);
            if (d <= (maxD || 1.8)) {
              out.push({ building: { x0: sx, y0: sy, x1: sx, y1: sy, w: 1, h: 1, title: SHOP_TITLE[rec.kind] || "Stall", classKey: rec.charter, stallKind: rec.charter }, kind: rec.kind, nexus: { x: sx, y: sy, kind: "counter" }, d, stallKey: k, chunk: ch });
            }
          }
        }
      } catch (e) {}
      // fellow travelers' charter stalls (pos-channel overlays): visible +
      // usable while they're near. Stock/prices are programmatic (or your own
      // herd for stable pens), so sharing a counter is safe. Render + E-use
      // merge; smashing still resolves through the tile channel.
      try {
        if (window.MP && window.MP.getRemotes && window.Game && window.Game.G && window.Game.G.player && !window.Game.G.player.inDungeon) {
          const ST = (window.MP.PL_STALL || ["market", "smith", "dojo", "arcane", "stable"]);
          const CH = { market: "permit_market", smith: "permit_blacksmith", dojo: "permit_dojo", arcane: "permit_arcane", stable: "permit_stable" };
          let myDim = "surf";
          try { const _pp = window.Game.G.player; myDim = (_pp && _pp.dim === "hell") ? "hell" : "surf"; } catch (e2) {}
          const rems = window.MP.getRemotes() || [];
          for (const r of rems) {
            if (!r || !Array.isArray(r.pl) || !r.pl.length) continue;
            for (const q of r.pl) {
              if (!q || !isFinite(+q[0]) || !isFinite(+q[1])) continue;
              const code = (+q[2]) | 0;
              if (code < 16 || code >= 16 + ST.length) continue;
              if (((+q[3] === 1) ? "hell" : "surf") !== myDim) continue;
              const skind = ST[code - 16];
              const sx = Math.floor(+q[0]), sy = Math.floor(+q[1]);
              const d = Math.hypot(sx + 0.5 - px, sy + 0.5 - py);
              if (d <= (maxD || 1.8)) {
                const charter = CH[skind] || ("permit_" + skind);
                out.push({ building: { x0: sx, y0: sy, x1: sx, y1: sy, w: 1, h: 1, title: (SHOP_TITLE[skind] || "Stall") + " (ally)", classKey: charter, stallKind: charter }, kind: skind, nexus: { x: sx, y: sy, kind: "counter" }, d, stallKey: "remote:" + sx + "," + sy, chunk: null, remote: true });
              }
            }
          }
        }
      } catch (e) {}
      if (!out.length) return null;
      out.sort((a, b) => a.d - b.d);
      return out[0];
    } catch (e) { return null; }
  }
  function allNearBuildings(px, py) {
    try {
      const s = window.World.settlementAt ? window.World.settlementAt(Math.floor(px), Math.floor(py)) : null;
      const arr = [];
      if (s && window.Buildings.settlementBuildings) for (const b of window.Buildings.settlementBuildings(s)) arr.push(b);
      // surface-only: hell's 0,0 is void and heaven's 0,0 is the pantheon — never the origin town.
      else if (window.Buildings.originBuildings && (window.World && window.World.getDim && window.World.getDim() === "surf")) for (const b of window.Buildings.originBuildings()) arr.push(b);
      return arr.filter(b => b && Math.abs((b.x0 + b.w / 2) - px) < 30 && Math.abs((b.y0 + b.h / 2) - py) < 30);
    } catch (e) { return []; }
  }

  // ---- modal UI ----
  let cur = null; // {kind, building}
  let shopTab = "all", shopSort = "name", shopQuery = "";
  // category sub-filter under the 💰 Trade section (smith/arcane/dojo):
  // section tabs pick the service, this picks the item class — never mixed.
  let tradeCat = "all";
  function ensureModal() {
    let m = document.getElementById("shopModal");
    if (m) return m;
    m = document.createElement("div");
    m.className = "modal";
    m.id = "shopModal";
    m.hidden = true;
    m.innerHTML = `<div class="card" style="max-width:980px"><h2 id="shopTitle">🏪 Shop</h2>
      <p id="shopDesc" style="font-size:12px;opacity:0.8"></p>
      <div class="menu-eyebrow tabs">🗂️ Sections — pick a service (categories filter the 💰 Trade list)</div>
      <div id="shopTabs" class="itabs" style="margin:6px 0" role="tablist" aria-label="Shop categories"></div>
      <div style="display:flex;gap:8px;margin:6px 0;flex-wrap:wrap;align-items:center">
        <label style="font-size:11px;font-weight:900;letter-spacing:1px;opacity:0.8">SORT + SEARCH</label>
        <select id="shopSort" title="Sort shop and pack lists" aria-label="Sort shop and pack lists"><option value="name">Sort: Name</option><option value="priceAsc">Sort: Price ↑</option><option value="priceDesc">Sort: Price ↓</option></select>
        <input id="shopSearch" type="text" placeholder="🔍 Search shop + your pack…" aria-label="Search shop and pack" style="flex:1;min-width:140px;padding:8px;border-radius:8px;border:1px solid #3a4a5a;background:#0d141b;color:#fff">
        <span id="shopGold" style="font-weight:900"></span>
      </div>
      <div class="invwrap" style="display:flex;gap:10px"><div id="shopList" style="flex:1"></div><div id="shopPack" class="invside" style="flex:1"></div></div>
      <div id="shopExtra"></div>
      <div style="margin-top:8px"><button id="shopCloseBtn" class="ghost">Close (Esc)</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector("#shopCloseBtn").onclick = closeShop;
    m.querySelector("#shopSort").onchange = (e) => { shopSort = e.target.value; renderShop(); };
    m.querySelector("#shopSearch").oninput = (e) => { shopQuery = e.target.value; renderShopLists(); };
    return m;
  }
  function openShop(kind, building) {
    cur = { kind, building: building || null };
    shopTab = "all"; shopQuery = ""; tradeCat = "all";
    try { window.Entities.ensureProgression(window.Game.G.player); } catch (e) {}
    const m = ensureModal();
    m.hidden = false;
    renderShop();
  }
  function closeShop() { try { document.getElementById("shopModal").hidden = true; } catch (e) {} cur = null; }
  function isOpen() { try { return !document.getElementById("shopModal").hidden; } catch (e) { return false; } }
  function itemTypeLabel(id) {
    try {
      const it = window.Items.ITEMS[id];
      if (!it) return "misc";
      if (it.type === "spellbook") return "tomes";
      if (it.type === "ammo") return "ammo";
      if (it.type === "consumable") return "consumables";
      if (it.type === "material") return "materials";
      if (it.type === "placeable") return "kits";
      if (it.type === "equipment") {
        if (it.slot === "weapon") return it.bow ? "bows" : "weapons";
        if (it.slot === "focus") return "foci";
        if (it.slot === "armor") return "armor";
        if (it.slot === "shield") return "shields";
        return "trinkets";
      }
      return it.type || "misc";
    } catch (e) { return "misc"; }
  }
  function renderShop() {
    if (!cur) return;
    const m = ensureModal();
    const { kind, building } = cur;
    m.querySelector("#shopTitle").textContent = SHOP_TITLE[kind] || "🏪 Shop";
    const descs = {
      market: "Fair prices, unlimited supply: medicines, ores, wood and base materials. No weapons or armor — see the smithy.",
      smith: "Low-tier melee weapons, shields and armor at fair prices (unlimited). Bows + whips moved to the 🐴 stable 🏹 Tack; kasayas to dojos, habitus to altar vestries. Sells nothing high-tier, but BUYS your high-tier gear for a fair price. The ⬆️ Upgrade bench still hones melee weapons, bows, armor and shields (+50% flat stats/level per copy, 5 max) and names them free with ✏️.",
      tea: "Teas, brews and trail goods — served like a market.",
      library: "Low to mid spell tomes for the studious. Cataclysm lore never shelved here.",
      dojo: "🥋 Sells low-tier striker wraps (patched + ironthread kasaya). Separate 🥋 Refund (1000g/stat) and ⬆️ Upgrade tabs: the workbench boosts striker wraps (+50% flat stats/level per copy, 5 max) and names them free with ✏️.",
      blackmarket: "🌑 No questions. Drugs, off-book beasts and bound labor.",
      arcane: "✨ Trades quartz/ruby wands, staves and robes plus tomes and reagents — enchanting lives on the ✨ Enchant tab, upgrades on the ⬆️ Upgrade tab (robes, staves, wands). Enchant price = weapon tier × enchantment strength.",
      stable: "Player stable pen — store and retrieve tames here.",
      court: "👑 The King sells placement charters — found your own stalls anywhere.",
    };
    let descTxt = descs[kind] || "";
    try {
      if (building && building.classKey && tradeDisabledFor(building.classKey) && kind === "smith") {
        descTxt = "⬆️ Upgrade bench only — no trading here. Hone melee weapons, bows, armor and shields (+50% flat stats/level per copy, 5 max) and name them free with ✏️.";
      }
    } catch (e) {}
    m.querySelector("#shopDesc").textContent = descTxt;
    if (m.querySelector("#shopSort")) m.querySelector("#shopSort").value = shopSort;
    renderShopTabs();
    renderShopLists();
    // black-market Beasts/Slaves live in the left column (lifted there by
    // renderShopLists) — re-rendering Extra would duplicate them below.
    if (!(kind === "blackmarket" && (shopTab === "beasts" || shopTab === "slaves"))) renderShopExtra();
  }
  function renderShopTabs() {
    const m = ensureModal();
    const box = m.querySelector("#shopTabs");
    box.innerHTML = "";
    const { kind, building } = cur;
    if (kind === "stable" || kind === "court") return;
    const tabBtn = (label, active, title, fn) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.title = (title || label) + " — tab (switches the section below)";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", active ? "true" : "false");
      if (active) b.className = "active";
      b.onclick = fn;
      box.appendChild(b);
      return b;
    };
    // category sub-row: lives UNDER the 💰 Trade section (never beside
    // the service tabs) — picks the item class within the trade lists only.
    const catSubRow = (ids, cats) => {
      if (cats.length < 2) return;
      const sub = document.createElement("div");
      sub.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 6px 0;flex-basis:100%;width:100%";
      sub.setAttribute("role", "tablist");
      sub.setAttribute("aria-label", "Trade categories");
      for (const c of cats) {
        const b = document.createElement("button");
        b.textContent = c === "all" ? `All ×${ids.length}` : c;
        b.title = (c === "all" ? "all" : c) + " — filter (trade list only)";
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", tradeCat === c ? "true" : "false");
        b.className = tradeCat === c ? "active" : "ghost";
        b.onclick = ((cc) => () => { tradeCat = cc; renderShop(); })(c);
        sub.appendChild(b);
      }
      box.appendChild(sub);
    };
    // fold a legacy category value (pre-section state) into the sub-row.
    const foldCat = (cats) => {
      if (cats.includes(shopTab)) { tradeCat = shopTab; shopTab = "trade"; }
      if (!cats.includes(tradeCat)) tradeCat = "all";
    };
    let ids = [];
    if (kind === "blackmarket") {
      // Tabs stay readable (Drugs/Beasts/Slaves) but the piles below stay messy on purpose.
      for (const t of ["goods", "beasts", "slaves"]) {
        tabBtn(t === "goods" ? "💊 Drugs" : t === "beasts" ? "🐾 Beasts" : "⛓️ Slaves",
          shopTab === t || (shopTab === "all" && t === "goods"), t,
          () => { shopTab = t; renderShopTabs(); renderShopLists(); if (shopTab !== "beasts" && shopTab !== "slaves") renderShopExtra(); });
      }
      if (shopTab !== "goods" && shopTab !== "beasts" && shopTab !== "slaves") shopTab = "goods";
      return;
    }
    if (kind === "arcane") {
      // sections on top, categories as a sub-row under 💰 Trade (their
      // UIs live in renderShopExtra and show only on that tab).
      ids = stockFor(kind);
      const cats = ["all", ...new Set(ids.map(itemTypeLabel))];
      foldCat(cats);
      if (shopTab !== "trade" && shopTab !== "enchant" && shopTab !== "upgrade") shopTab = "trade";
      tabBtn("💰 Trade", shopTab === "trade", "Trade quartz/ruby wands, staves and robes",
        () => { shopTab = "trade"; renderShop(); });
      tabBtn("✨ Enchant", shopTab === "enchant", "Enchant weapons (separate workbench)",
        () => { shopTab = "enchant"; renderShop(); });
      tabBtn("⬆️ Upgrade", shopTab === "upgrade", "Upgrade robes, staves, wands (+50% flat stats/level, 5 max)",
        () => { shopTab = "upgrade"; renderShop(); });
      if (shopTab === "trade") catSubRow(ids, cats);
      return;
    }
    if (kind === "smith") {
      // sections on top, categories as a sub-row under 💰 Trade — the
      // workbench UI lives in renderShopExtra on the ⬆️ Upgrade tab.
      // Bronze forges keep the bench but never trade: upgrade tab only.
      try {
        if (building && building.classKey && tradeDisabledFor(building.classKey)) {
          if (shopTab !== "upgrade") shopTab = "upgrade";
          tabBtn("⬆️ Upgrade", true, "Upgrade melee, bows, armor, shields (+50% flat stats/level, 5 max)",
            () => { shopTab = "upgrade"; renderShop(); });
          return;
        }
      } catch (e) {}
      ids = stockFor(kind);
      const cats = ["all", ...new Set(ids.map(itemTypeLabel))];
      foldCat(cats);
      if (shopTab !== "trade" && shopTab !== "upgrade") shopTab = "trade";
      tabBtn("💰 Trade", shopTab === "trade", "Buy low-tier melee, armor, shields",
        () => { shopTab = "trade"; renderShop(); });
      tabBtn("⬆️ Upgrade", shopTab === "upgrade", "Upgrade melee, bows, armor, shields (+50% flat stats/level, 5 max)",
        () => { shopTab = "upgrade"; renderShop(); });
      if (shopTab === "trade") catSubRow(ids, cats);
      return;
    }
    if (kind === "dojo") {
      // sections on top, categories as a sub-row under 💰 Trade — 🥋 Refund
      // and ⬆️ Upgrade are separate tabs instead of one stacked scroll.
      ids = stockFor(kind);
      const cats = ["all", ...new Set(ids.map(itemTypeLabel))];
      foldCat(cats);
      if (shopTab !== "trade" && shopTab !== "refund" && shopTab !== "upgrade") shopTab = "trade";
      tabBtn("💰 Trade", shopTab === "trade", "Buy low-tier kasayas",
        () => { shopTab = "trade"; renderShop(); });
      tabBtn("🥋 Refund", shopTab === "refund", "Refund assigned stat points (1000g each)",
        () => { shopTab = "refund"; renderShop(); });
      tabBtn("⬆️ Upgrade", shopTab === "upgrade", "Upgrade kasayas (+50% flat stats/level, 5 max)",
        () => { shopTab = "upgrade"; renderShop(); });
      if (shopTab === "trade") catSubRow(ids, cats);
      return;
    }
    // trade-only shops (market/tea/library): no service sections, so the
    // categories stay a single row — nothing to confuse them with.
    ids = stockFor(kind);
    const cats = ["all", ...new Set(ids.map(itemTypeLabel))];
    for (const c of cats) {
      tabBtn(c === "all" ? `All ×${ids.length}` : c,
        shopTab === c || !cats.includes(shopTab), c,
        () => { shopTab = c; renderShop(); });
    }
    if (!cats.includes(shopTab)) shopTab = "all";
  }
  function sortIds(ids, kind, dir) {
    const pri = (id) => dir === "sell" ? askPrice(kind, id) : bidPrice(kind, id);
    const q = (shopQuery || "").trim().toLowerCase();
    let arr = ids.slice();
    if (q) arr = arr.filter(id => { try { return (window.Items.ITEMS[id].name || id).toLowerCase().includes(q); } catch (e) { return true; } });
    arr.sort((a, b) => {
      if (shopSort === "priceAsc") return pri(a) - pri(b);
      if (shopSort === "priceDesc") return pri(b) - pri(a);
      try { return (window.Items.ITEMS[a].name || a).localeCompare(window.Items.ITEMS[b].name || b); } catch (e) { return 0; }
    });
    return arr;
  }
  function renderShopLists() {
    if (!cur) return;
    const m = ensureModal();
    const { kind, building } = cur;
    const list = m.querySelector("#shopList"), pack = m.querySelector("#shopPack");
    list.innerHTML = ""; pack.innerHTML = "";
    try { m.querySelector("#shopGold").textContent = `🪙 ${(window.Game.G.player.gold | 0)}g`; } catch (e) {}
    if (kind === "stable" || kind === "court") { renderShopExtra(); return; }
    if (kind === "blackmarket" && (shopTab === "beasts" || shopTab === "slaves")) {
      renderShopExtra();
      renderPackPane(pack, kind);
      // Beasts/Slaves own the LEFT column like Drugs does: lift the section
      // out of the below-the-fold Extra strip into the cleared left list,
      // so every tab reads the same (items left, pack right, nothing below).
      try {
        const extra = ensureModal().querySelector("#shopExtra");
        if (extra) while (extra.firstChild) list.appendChild(extra.firstChild);
      } catch (e) {}
      return;
    }
    // arcane enchanting + upgrades live on their own tabs — no buy/sell
    // lists there (their UIs render via renderShopExtra below). Same for
    // the smithy upgrade bench and the dojo refund + upgrade tabs.
    if (kind === "arcane" && shopTab !== "trade") return;
    if (kind === "smith" && shopTab !== "trade") return;
    if (kind === "dojo" && shopTab !== "trade") return;
    // left: shop stock
    let ids = stockFor(kind === "blackmarket" ? "blackmarket" : kind);
    if (kind === "dojo" || kind === "smith" || kind === "arcane") {
      // section shops filter by the Trade sub-row, never the section tabs.
      if (tradeCat !== "all") ids = ids.filter(id => itemTypeLabel(id) === tradeCat);
    }
    else if (shopTab !== "all" && shopTab !== "goods") ids = ids.filter(id => itemTypeLabel(id) === shopTab);
    if (kind === "blackmarket") ids = ["crimson_rage", "ironmind_draught", "swiftshade"];
    ids = sortIds(ids, kind, "sell");
    const h = document.createElement("div");
    if (kind === "blackmarket") {
      // INTENTIONALLY MESSY: black markets are disorganized by theme — keep
      // the cramped handwritten vibe (user asked to leave it). Only the tab
      // row above got labels; the goods pile below stays chaotic.
      h.className = "psec-sub";
      h.textContent = `💊 Drugs (unlimited) — ${ids.length} to pick through`;
    } else {
      h.className = "shop-col-head shop";
      const t = document.createElement("span");
      t.textContent = `🛒 Shop stock · ${ids.length} items — tap Buy`;
      const s = document.createElement("span");
      s.className = "sub";
      s.textContent = `sells at ${Math.round(sellMult(kind) * tradeDisc() * 100)}% · unlimited`;
      h.appendChild(t); h.appendChild(s);
    }
    list.appendChild(h);
    for (const id of ids) {
      const it = window.Items.ITEMS[id];
      if (!it) continue;
      const row = document.createElement("div");
      row.className = "trow shoprow";
      const nm = document.createElement("span");
      nm.className = "tn";
      nm.innerHTML = `${window.Icons ? window.Icons.img("item", id, 20) : ""} ${it.name} — ${askPrice(kind, id)}g`;
      nm.title = it.desc || "";
      row.appendChild(nm);
      const b = document.createElement("button");
      b.textContent = "Buy";
      b.onclick = () => { const r = buyFromShop(kind, id, 1); toast(r.msg); renderShopLists(); };
      row.appendChild(b);
      list.appendChild(row);
    }
    renderPackPane(pack, kind);
  }
  function renderPackPane(pack, kind) {
    pack.innerHTML = "";
    const h = document.createElement("div");
    if (kind === "blackmarket") {
      // Black-market pack stays as-is (messy on purpose — see above).
      h.className = "psec-sub";
      h.textContent = `🎒 Your pack — sells at ${Math.round(buyMult(kind) / tradeDisc() * 100)}% of base`;
    } else {
      h.className = "shop-col-head pack";
      const t = document.createElement("span");
      t.textContent = "🎒 Your pack — tap Sell";
      const s = document.createElement("span");
      s.className = "sub";
      s.textContent = `buys at ${Math.round(buyMult(kind) / tradeDisc() * 100)}%`;
      h.appendChild(t); h.appendChild(s);
    }
    pack.appendChild(h);
    let inv = [];
    try { inv = (window.Game.G.player.inventory || []).filter(s => s && s.id && (s.n | 0) > 0); } catch (e) {}
    let sellable = inv.filter(s => shopBuys(kind, s.id));
    // smith buys everything equipment (esp high-tier gear)
    if (kind === "smith") {
      sellable = inv.filter(s => { try { const it = window.Items.ITEMS[s.id]; return it && (it.type === "equipment" || it.type === "material"); } catch (e) { return false; } });
    }
    const q = (shopQuery || "").trim().toLowerCase();
    if (q) sellable = sellable.filter(s => { try { return (window.Items.ITEMS[s.id].name || s.id).toLowerCase().includes(q); } catch (e) { return true; } });
    sellable.sort((a, b) => {
      if (shopSort === "priceAsc") return bidPrice(kind, a.id) - bidPrice(kind, b.id);
      if (shopSort === "priceDesc") return bidPrice(kind, b.id) - bidPrice(kind, a.id);
      try { return (window.Items.ITEMS[a.id].name || a.id).localeCompare(window.Items.ITEMS[b.id].name || b.id); } catch (e) { return 0; }
    });
    if (!sellable.length) {
      const d = document.createElement("div");
      d.style.cssText = "font-size:12px;opacity:0.7";
      d.textContent = kind === "market" ? "Markets don't buy weapons or armor — try the smithy." : "Nothing they want.";
      pack.appendChild(d);
      return;
    }
    for (const s of sellable.slice(0, 80)) {
      const it = window.Items.ITEMS[s.id];
      if (!it) continue;
      const row = document.createElement("div");
      row.className = "trow shoprow";
      const nm = document.createElement("span");
      nm.className = "tn";
      let lbl = it.name;
      try {
        lbl = window.Items.variantName(s);
        const up = window.Items.stackUp(s);
        if (up > 0) lbl += ` +${up * (window.Items.GEAR_UP_PCT || 50)}%`;
      } catch (e) {}
      nm.innerHTML = `${window.Icons ? window.Icons.img("item", s.id, 20) : ""} `;
      nm.appendChild(document.createTextNode(`${s.n > 1 ? s.n + "x " : ""}${lbl} — ${bidPrice(kind, s.id)}g`));
      nm.title = it.desc || "";
      row.appendChild(nm);
      const b = document.createElement("button");
      b.textContent = (s.n | 0) > 1 ? "Sell 1" : "Sell";
      b.className = "ghost";
      b.onclick = () => { const r = sellToShop(kind, s.id, 1, s); toast(r.msg); renderShopLists(); };
      row.appendChild(b);
      pack.appendChild(row);
    }
  }
  // ---- gear upgrades: the per-venue workbench (shared by smith, arcane,
  // dojo and holy-altar UIs) ----
  // Each venue upgrades only its own gear (see Items.gearUpgradeVenue):
  // forge = melee/bows/mundane armor/shields, arcane = robes/staves/wands,
  // holy = habitus, dojo = kasaya. Work is per COPY: every stack lists its
  // own row with its own levels (+50% of base flat stats each, 5 max); cost
  // doubles per level from half price. ✏️ names one copy (free) — named and
  // worked pieces always list separately, even from identical kin.
  const UPGRADE_VENUE_NAME = { forge: "forge", arcane: "arcane circle", holy: "altar", dojo: "dojo" };
  const UPGRADE_STAT_LABEL = { atk: "ATK", matk: "MATK", def: "DEF", sdef: "SDEF", maxHp: "HP", maxMp: "MP", maxStamina: "ST", spd: "SPD", mpRegen: "MP/s", stRegen: "ST/s" };
  function upgradeStatLine(id, lvl, sin) {
    try {
      const it = window.Items.ITEMS[id];
      if (!it || !it.bonus) return "";
      const keys = window.Items.gearUpgradeStats(id);
      if (!keys.length) return "";
      const sSin = Math.max(0, Math.min(5, (sin | 0) || 0));
      const step = (window.Items.GEAR_UP_STEP == null ? 0.5 : window.Items.GEAR_UP_STEP);
      const fmt = (l, sn) => keys.map(k => {
        const base = it.bonus[k];
        const v = base * (1 + l * step) * (1 + sn);
        const r = Math.abs(v) < 10 ? Math.round(v * 10) / 10 : Math.round(v);
        return `+${r} ${UPGRADE_STAT_LABEL[k] || k}`;
      }).join(", ");
      const max = (window.Items.GEAR_UP_MAX == null ? 5 : window.Items.GEAR_UP_MAX);
      const smax = (window.Items.SIN_MAX == null ? 5 : window.Items.SIN_MAX);
      if (lvl <= 0 && sSin <= 0) return fmt(0, 0) + ` → +${(window.Items.GEAR_UP_PCT == null ? 50 : window.Items.GEAR_UP_PCT)}% (lvl 1)`;
      if (lvl >= max && sSin >= smax) return fmt(lvl, sSin) + " (MAX)";
      return fmt(lvl, sSin) + " → " + fmt(Math.min(lvl + 1, max), sSin) + (sSin < smax ? " · 😈 next sin ×" + (sSin + 2) : "");
    } catch (e) { return ""; }
  }
  function renderUpgradeSection(box, venue, onDone) {
    try {
      const p = window.Game.G.player;
      const I = window.Items;
      const h = document.createElement("div");
      h.className = "psec-sub";
      const vnm = UPGRADE_VENUE_NAME[venue] || venue;
      const sinHere = (() => { try { return I.hellBenchActive && I.hellBenchActive(); } catch (e) { return false; } })();
      h.textContent = `⬆️ Upgrade at the ${vnm} — +${(window.Items.GEAR_UP_PCT == null ? 50 : window.Items.GEAR_UP_PCT)}% of base flat stats per level per piece (max +${(window.Items.GEAR_UP_MAX || 5) * (window.Items.GEAR_UP_PCT == null ? 50 : window.Items.GEAR_UP_PCT)}%). First level costs half price, then full price, doubling each level. ✏️ names one copy free — named and worked pieces list on their own rows.` + (sinHere ? ` 😈 Hell workbench burns here: sin levels multiply flat stats again (×2, ×3, ×4, ×5, ×6) — one 😈 Sin Fragment per level.` : ``);
      box.appendChild(h);
      let owned = [];
      try {
        owned = (p.inventory || []).filter(s => s && s.id && (s.n | 0) > 0 && I.gearUpgradeVenue(s.id) === venue);
      } catch (e) { }
      const dname = (s) => { try { return I.variantName(s); } catch (e) { return (I.ITEMS[s.id] || {}).name || s.id; } };
      const dup = (s) => { try { return I.stackUp(s); } catch (e) { return 0; } };
      const dsin = (s) => { try { return I.stackSin ? I.stackSin(s) : 0; } catch (e) { return 0; } };
      owned.sort((a, b) => {
        try { return dname(a).localeCompare(dname(b)) || dup(a) - dup(b) || dsin(a) - dsin(b); } catch (e) { return 0; }
      });
      if (!owned.length) {
        const d = document.createElement("div");
        d.style.cssText = "font-size:12px;opacity:0.7";
        d.textContent = venue === "holy" ? "No habitus in your pack — the altar blesses only worn tunics of the devoted."
          : venue === "dojo" ? "No kasaya in your pack — the dojo hones only striker wraps."
          : venue === "arcane" ? "No robes, staves or wands in your pack."
          : "No melee weapons, bows, armor or shields in your pack.";
        box.appendChild(d);
        return;
      }
      const max = (I.GEAR_UP_MAX == null ? 5 : I.GEAR_UP_MAX);
      const smax = (I.SIN_MAX == null ? 5 : I.SIN_MAX);
      let sinHave = 0;
      try { sinHave = I.countItem ? I.countItem(p, "sin_fragment") : 0; } catch (e) { sinHave = 0; }
      for (const s of owned) {
        const id = s.id;
        const it = I.ITEMS[id];
        if (!it) continue;
        const lvl = dup(s);
        const sin = dsin(s);
        const nick = (() => { try { return I.stackNick(s); } catch (e) { return ""; } })();
        const info = I.gearUpgradeCostFor(id, lvl);
        const row = document.createElement("div");
        row.className = "trow shoprow";
        const nm = document.createElement("span");
        nm.className = "tn";
        let worn = "";
        try {
          const eq = p.equipment || {};
          const slot = it.slot;
          if (eq[slot] === id && I.wornVariantOf) {
            const wv = I.wornVariantOf(p, slot);
            if (wv.up === lvl && wv.nick === nick && (wv.sin == null || wv.sin === sin)) worn = " (worn)";
          }
        } catch (e) { }
        const pips = "●".repeat(lvl) + "○".repeat(Math.max(0, max - lvl));
        const sinPips = sinHere ? (" 😈" + "◆".repeat(sin) + "◇".repeat(Math.max(0, smax - sin))) : "";
        const cnt = (s.n | 0) > 1 ? (" ×" + (s.n | 0)) : "";
        nm.innerHTML = "";
        try { const _im = document.createElement("span"); _im.innerHTML = window.Icons ? window.Icons.img("item", id, 20) : ""; nm.appendChild(_im); } catch (e) { }
        nm.appendChild(document.createTextNode(` ${dname(s)}${nick ? ` (${it.name})` : ""}${cnt}${worn} — ${pips} ${lvl ? "+" + (lvl * (I.GEAR_UP_PCT || 50)) + "%" : "unboosted"}${sinHere ? (sin ? ` · 😈×${sin + 1}` : ` · 😈—`) : ""}${sinPips}`));
        nm.title = upgradeStatLine(id, lvl, sin) + ` — base price ${I.gearBasePrice(id)}g`;
        row.appendChild(nm);
        // rename one copy (free): splits a xN stack, follows the worn blade
        const rwrap = document.createElement("span");
        rwrap.style.cssText = "display:inline-flex;gap:4px;margin-left:6px;align-items:center";
        const rin = document.createElement("input");
        rin.type = "text"; rin.maxLength = 24; rin.size = 10;
        rin.placeholder = "Name this piece…"; rin.value = nick || "";
        rin.title = "Give this copy a name (free). Empty + Rename clears the name.";
        rin.onclick = (e) => { try { e.stopPropagation(); } catch (e2) { } };
        const rbtn = document.createElement("button");
        rbtn.textContent = nick ? "✏️ Rename" : "✏️ Name";
        rbtn.className = "ghost";
        rbtn.title = nick ? "Rename this copy (free)" : "Name this copy (free)";
        rbtn.onclick = ((stk, inp) => () => {
          const r = I.renameGear(stk.id, stk, inp.value);
          toast(r.msg);
          try {
            if (typeof onDone === "function") onDone();
            else if (cur && isOpen()) renderShop();
          } catch (e) { }
        })(s, rin);
        rwrap.appendChild(rin); rwrap.appendChild(rbtn);
        row.appendChild(rwrap);
        const b = document.createElement("button");
        if (lvl >= max) {
          b.textContent = "MAX";
          b.disabled = true;
        } else {
          b.textContent = `+${I.GEAR_UP_PCT || 50}% — ${info.cost}g`;
          b.disabled = (p.gold | 0) < info.cost;
          b.title = upgradeStatLine(id, lvl, sin) + ` — upgrades ONE copy (${info.cost}g)`;
          b.onclick = ((stk) => () => {
            const r = I.doGearUpgrade(stk.id, stk);
            toast(r.msg);
            // shop benches re-render the shop; the altar modal passes its
            // own refresher (it is not a shop).
            try {
              if (typeof onDone === "function") onDone();
              else if (cur && isOpen()) renderShop();
            } catch (e) { }
          })(s);
        }
        row.appendChild(b);
        // sacred dawnstone takes no sin, ever: a disabled seal, not a button
        if (sinHere && it.slot !== "trinket" && I.isDawnstone && I.isDawnstone(id)) {
          const db = document.createElement("button");
          db.textContent = "🌟 sacred — no sin";
          db.disabled = true;
          db.title = "Dawnstone is sacred and takes no sin, ever — that is why a fully-worked oblivion edge out-hits it.";
          row.appendChild(db);
        } else if (sinHere && it.slot !== "trinket" && I.doSinUpgrade) {
          const sb = document.createElement("button");
          if (sin >= smax) {
            sb.textContent = "😈MAX";
            sb.disabled = true;
            sb.title = "Sin is complete — ×6 flat stats.";
          } else {
            sb.textContent = `😈 Sin ${sin + 1} → ×${sin + 2} — 1 😈`;
            sb.disabled = sinHave < 1;
            sb.title = upgradeStatLine(id, lvl, sin) + ` — burns ONE 😈 Sin Fragment (+ one distinct sin mark) onto ONE copy (have ${sinHave}). Sin multiplies flat stats ×${sin + 2}, stacking with bench work.`;
            sb.onclick = ((stk) => () => {
              const r = I.doSinUpgrade(stk.id, stk);
              toast(r.msg);
              try {
                if (typeof onDone === "function") onDone();
                else if (cur && isOpen()) renderShop();
              } catch (e) { }
            })(s);
          }
          row.appendChild(sb);
        }
        box.appendChild(row);
      }
    } catch (e) { }
  }
  function renderShopExtra() {
    const m = ensureModal();
    const box = m.querySelector("#shopExtra");
    box.innerHTML = "";
    if (!cur) return;
    const { kind, building } = cur;
    // gear-upgrade benches live on the ⬆️ Upgrade tab (smith + arcane).
    if ((kind === "smith" || kind === "arcane") && shopTab === "upgrade") {
      renderUpgradeSection(box, kind === "smith" ? "forge" : "arcane", () => renderShop());
      return;
    }
    if (kind === "dojo") {
      // refund + kasaya workbench live on their own tabs now (the 💰 Trade
      // tab shows only the stock/pack lists above, nothing below).
      if (shopTab === "upgrade") {
        const uh = document.createElement("div");
        uh.className = "psec-sub";
        uh.textContent = "🥋 Kasaya workbench";
        box.appendChild(uh);
        renderUpgradeSection(box, "dojo", () => renderShop());
        return;
      }
      if (shopTab !== "refund") return;
      const p = window.Game.G.player;
      const h = document.createElement("div");
      h.className = "psec-sub";
      h.textContent = `🥋 Refund stat points — 1000g each (unspent: ${Math.floor(Number(p.statPoints))})`;
      box.appendChild(h);
      for (const k of Object.keys(window.CFG.STATS || {})) {
        const row = document.createElement("div");
        row.className = "trow";
        const nm = document.createElement("span");
        nm.className = "tn";
        nm.textContent = `${k}: ${Math.floor(Number(p.stats[k]))}`;
        row.appendChild(nm);
        const b = document.createElement("button");
        b.textContent = "Refund 1000g";
        b.disabled = !(Math.floor(Number(p.stats[k])) > 5) || !(Math.floor(Number(p.gold)) >= 1000);
        b.onclick = () => { const r = dojoRefund(k); toast(r.msg); renderShop(); };
        row.appendChild(b);
        box.appendChild(row);
      }
      return;
    }
    if (kind === "arcane" && shopTab === "enchant") {
      const h = document.createElement("div");
      h.className = "psec-sub";
      h.textContent = "✨ One bite per edge — circle work can't be undone or re-bitten. Plain steel takes one bite; ◆ storied steel (hybrids, legendaries, elemental edges) carries its own bite and may take one circle bite on top, never the same bite twice. Whips keep their sting.";
      box.appendChild(h);
      let weapons = [];
      try {
        const inv = window.Game.G.player.inventory || [];
        inv.forEach((s, i) => {
          const it = window.Items.ITEMS[s.id];
          if (it && it.type === "equipment" && (it.slot === "weapon" || it.slot === "focus") && !isCircleProduct(it) && (s.n | 0) > 0) weapons.push({ s, i });
        });
      } catch (e) {}
      if (!weapons.length) {
        const d = document.createElement("div");
        d.style.cssText = "font-size:12px;opacity:0.7";
        d.textContent = "Nothing the circle can take — plain edges already bitten and storied edges already crowned stay out.";
        box.appendChild(d);
        return;
      }
      const wsel = document.createElement("select");
      for (const { s, i } of weapons) {
        const it = window.Items.ITEMS[s.id];
        const o = document.createElement("option");
        o.value = String(i);
        let lbl = (isStoried(it) ? "◆ " : "") + it.name;
        try {
          lbl = ((isStoried(window.Items.ITEMS[s.id]) ? "◆ " : "") + window.Items.variantName(s));
          const up = window.Items.stackUp(s);
          if (up > 0) lbl += ` (+${up * (window.Items.GEAR_UP_PCT || 50)}%)`;
          if ((s.n | 0) > 1) lbl += ` ×${s.n | 0}`;
        } catch (e) {}
        o.textContent = `${lbl} (${weaponTierOf(it).label})`;
        try { if (isStoried(it)) o.textContent += " · storied"; } catch (e) {}
        wsel.appendChild(o);
      }
      const esel = document.createElement("select");
      for (const e of ENCHANTS) {
        const o = document.createElement("option");
        o.value = e.id;
        o.textContent = `${e.name} — ${e.desc}`;
        esel.appendChild(o);
      }
      const ssel = document.createElement("select");
      ssel.innerHTML = `<option value="minor">Minor</option><option value="greater">Greater (2.2×)</option>`;
      const go = document.createElement("button");
      go.textContent = "Enchant";
      const priceEl = document.createElement("span");
      priceEl.style.marginLeft = "8px";
      const upd = () => {
        try {
          const s = (window.Game.G.player.inventory || [])[Number(wsel.value)];
          const it = s && window.Items.ITEMS[s.id];
          const en = ENCHANTS.find(e => e.id === esel.value);
          priceEl.textContent = it && en ? `${enchantPrice(it, en, ssel.value)}g` : "";
        } catch (e) {}
      };
      wsel.onchange = upd; esel.onchange = upd; ssel.onchange = upd; upd();
      go.onclick = () => {
        const s = (window.Game.G.player.inventory || [])[Number(wsel.value)];
        if (!s) return;
        const r = doEnchant(s.id, esel.value, ssel.value, s);
        toast(r.msg); renderShop();
      };
      box.appendChild(wsel); box.appendChild(esel); box.appendChild(ssel); box.appendChild(go); box.appendChild(priceEl);
      return;
    }
    if (kind === "stable") {
      const d = document.createElement("div");
      d.style.cssText = "font-size:12px;opacity:0.8";
      d.textContent = "Player stable pen — use the settlement Stable for boxes and horse market; this pen anchors your base herd.";
      box.appendChild(d);
      const b = document.createElement("button");
      b.textContent = "🐴 Open Stable";
      b.onclick = () => { try { closeShop(); window.UI.openStable(building); } catch (e) {} };
      box.appendChild(b);
      return;
    }
    if (kind === "court") {
      const d = document.createElement("div");
      d.style.cssText = "font-size:12px;opacity:0.8;margin-bottom:6px";
      d.textContent = "The King grants charters to founders. Each is consumed on placement; stalls smash like walls.";
      box.appendChild(d);
      kingPermitsUI(box);
      return;
    }
    // Black-market tabs are strict: Drugs shows only drugs, Beasts only
    // beasts (+ selling your own), Slaves only slaves. (The old code showed
    // beasts+slaves inside Drugs and never entered this block on the Slaves
    // tab, so that tab rendered empty.)
    if (kind === "blackmarket" && (shopTab === "beasts" || shopTab === "slaves")) {
      if (shopTab === "beasts") {
        const list = ensureBeastStock(building);
        const h = document.createElement("div");
        h.className = "psec-sub";
        h.textContent = `🐾 Off-book beasts (low level, non-horse) — price by stats/level`;
        box.appendChild(h);
        if (!list.length) {
          const d = document.createElement("div");
          d.style.cssText = "font-size:12px;opacity:0.7";
          d.textContent = "Sold out — check back later.";
          box.appendChild(d);
        }
        list.forEach((s, i) => {
          let gi = "";
          try { gi = window.Entities && window.Entities.genderIcon ? window.Entities.genderIcon(s.gender) + " " : ""; } catch (e) { }
          const ab = (s.abilities || []).join(", ");
          const card = window.UI.beastCard({ kind: s.kind, tint: s.tint, id: s.kind, name: s.name, lv: s.lv }, {
            title: `🐾 ${gi}${s.name} — lv ${s.lv} · ${beastPrice(s)}g`,
            titleAttr: ab,
            sub: `ATK ${s.atk} · DEF ${s.def} · HP ${s.maxHp}${ab ? " · ✨ " + ab : ""}`,
            buttons: [["Buy", () => { const r = buyBeast(building, i); toast(r.msg); renderShop(); }, false, "Buy this beast (walks with you, or lodges if the saddle is full)"]],
          });
          box.appendChild(card);
        });
        // sell your beasts
        const h2 = document.createElement("div");
        h2.className = "psec-sub";
        h2.textContent = "💰 Sell your beasts";
        box.appendChild(h2);
        const tames = (() => { try { return window.Game.G.player.tames || []; } catch (e) { return []; } })();
        if (!tames.length) {
          const d = document.createElement("div");
          d.style.cssText = "font-size:12px;opacity:0.7";
          d.textContent = "No tames to sell.";
          box.appendChild(d);
        } else {
          for (const t of tames.slice(0, 20)) {
            let gi = "";
            try { gi = window.Entities && window.Entities.genderIcon ? window.Entities.genderIcon(window.Entities.ensureGender ? window.Entities.ensureGender(t) : t.gender) + " " : ""; } catch (e) { }
            const price = Math.max(100, Math.round(beastPrice(t) * 0.6 / 5) * 5);
            const card = window.UI.beastCard(t, {
              title: `💛 ${gi}${t.name} — lv ${t.lv} · ${price}g`,
              sub: `${t.kind}${t.stabled ? " · stabled" : " · with you"}${t.riderId ? " · lent out" : ""}`,
              buttons: [["Sell", () => { const r = sellBeast(t.id); toast(r.msg); renderShop(); }, true, `Sell ${t.name} (still counts as tamed)`]],
            });
            box.appendChild(card);
          }
        }
      }
      if (shopTab === "slaves") {
        const list = ensureSlaveStock(building);
        const h = document.createElement("div");
        h.className = "psec-sub";
        h.textContent = "⛓️ Bound labor — takes one of your party friend slots (never a beast slot). No loyalty bar, breedable in hatcheries (needs one ♂ male + one ♀ female), never counts for taming. Slaves room at inns (E at any inn counter), never in stables.";
        box.appendChild(h);
        if (!list.length) {
          const d = document.createElement("div");
          d.style.cssText = "font-size:12px;opacity:0.7";
          d.textContent = "No bound labor today — check back later.";
          box.appendChild(d);
        }
        list.forEach((s, i) => {
          // every listing shows its race (icon + label) — pens deal in all folk
          let rtag = "";
          try { rtag = (window.Appearance && window.Appearance.raceTag) ? window.Appearance.raceTag(s) : (s.race || "human"); } catch (e) { rtag = (s && s.race) || "human"; }
          let gi = "";
          try { gi = window.Entities && window.Entities.genderIcon ? window.Entities.genderIcon(s.gender) + " " : ""; } catch (e) { }
          let tip = "";
          try {
            const d = (window.Appearance && window.Appearance.RACE_DESC && (s.race || "human")) ? window.Appearance.RACE_DESC[s.race || "human"] : "";
            if (d) {
              tip = `${rtag}: ${d}`;
              try { const abt = window.Appearance.raceAbilityText ? window.Appearance.raceAbilityText(s.race || "human") : ""; if (abt) tip += " " + abt; } catch (e2) { }
            }
          } catch (e) { }
          const card = window.UI.npcCard(s, {
            emojiFace: true, emoji: "⛓️",
            title: `⛓️ ${gi}${s.name} — lv ${s.lv} · ${rtag} · ${s.price}g`,
            titleAttr: tip,
            sub: "Bound labor — takes one of your party friend slots, never a beast slot. No loyalty bar.",
            buttons: [["Buy", () => { const r = buySlave(building, i); toast(r.msg); renderShop(); }, false, `Buy ${s.name} (takes a friend slot)`]],
          });
          box.appendChild(card);
        });
      }
    }
  }
  function toast(m) { try { window.UI.toast(m, 3000); } catch (e) {} }

  // ---- capital King (placement charter vendor, seated on the throne) ----
  // Guaranteed once per refresh: finds the capital's single center castle
  // near the viewer, ensures a lv80 monarch "King" sits at its throne.
  let _kingAt = 0;
  let _towerMageAt = 0;
  // Hell-tower shin mages (v416): one mage per tower on BOTH sides — the 8
  // surface towers (surf dim) + their 8 hell twins (hell dim). Lv 50-70
  // (deterministic per tower), role mage + shin race, towerMage bulk
  // (Entities.applyTowerMageBulk — far hotter than normal NPCs, MATK most of
  // all), signature cataclysm tomes on the shelf (Trade.ensure tops them up).
  // Otherwise fully normal NPCs: schedule, chat, trade, haggle, recruit and
  // combat all run the standard paths. Runs inside refreshNpcCacheInner like
  // ensureKing (same no-refresh rule: publish into the live list directly).
  async function ensureTowerMages() {
    try {
      const now = Date.now();
      if (now - _towerMageAt < 30000) return null;
      const G = window.Game && window.Game.G;
      const p = G && G.player;
      if (!p || p.inDungeon) return null;
      const W = window.World;
      const H = window.Hell;
      if (!W || !H) return null;
      // multiplayer thin client: joiners never populate — host snapshots
      // carry every NPC they see.
      try { if (window.MP && window.MP.M && window.MP.M.active && window.MP.isHost && !window.MP.isHost()) return null; } catch (e) { }
      _towerMageAt = now;
      const pairs = [];
      try {
        for (const tw of (H.SURFACE_TOWERS || [])) pairs.push({ tw, dim: "surf" });
        for (const tw of (H.HELL_TOWERS || [])) pairs.push({ tw, dim: "hell" });
      } catch (e) { }
      if (!pairs.length) return null;
      const have = new Set();
      try {
        const all = await W.allNpcs();
        for (const n of (all || [])) if (n && n.towerMage && n.id) have.add(n.id);
      } catch (e) { }
      try {
        for (const n of ((window.Game && window.Game.G && window.Game.G.npcs) || [])) {
          if (n && n.towerMage && n.id) have.add(n.id);
        }
      } catch (e) { }
      // ring offsets around the heart: interior tower tiles bake walkable
      // (PATH/TOWNSTONE), and the heart itself stays free for E-travel.
      const OFFS = [[2, 1], [-2, 1], [1, 2], [-1, 2], [2, -1], [-2, -1], [1, -2], [-1, -2]];
      let made = 0;
      for (const pr of pairs) {
        const tw = pr.tw, dim = pr.dim;
        if (!tw) continue;
        const id = `tower_mage_${tw.id}_${dim}`;
        if (have.has(id)) continue;
        let uh = 2166136261;
        for (let i = 0; i < id.length; i++) { uh ^= id.charCodeAt(i); uh = Math.imul(uh, 16777619); }
        uh >>>= 0;
        const lv = 50 + (uh % 21);
        const off = OFFS[uh % OFFS.length];
        const gx = tw.x + off[0], gy = tw.y + off[1];
        let npc = null;
        try {
          npc = window.AIDirector.makeNpcObject({
            id, role: "mage", race: "shin", lv,
            gx, gy, placeName: "Hell Tower",
            dist: Math.hypot(gx, gy), dim,
          });
        } catch (e) { continue; }
        if (!npc) continue;
        npc.towerMage = true;
        try { npc.x = gx; npc.y = gy; } catch (eX) { }
        try { if (window.Entities && window.Entities.applyTowerMageBulk) window.Entities.applyTowerMageBulk(npc, true); } catch (eB) { }
        // oblivion dress (v417: void mantle + oblivion staff/wand, never
        // steel) — bulk's loadout already enforces it; explicit for intent.
        try { if (window.Items && window.Items.ensureTowerMageGear) window.Items.ensureTowerMageGear(npc); } catch (eG) { }
        try { if (window.Trade && window.Trade.ensure) window.Trade.ensure(npc); } catch (eT) { }
        try { await W.saveNpc(npc); } catch (eS) { }
        try {
          const GN = window.Game && window.Game.G;
          if (GN && Array.isArray(GN.npcs) && !GN.npcs.some(n => n && n.id === id)) GN.npcs.push(npc);
        } catch (e) { }
        have.add(id); made++;
      }
      return made;
    } catch (e) { return null; }
  }
  async function ensureKing() {
    try {
      const now = Date.now();
      if (now - _kingAt < 30000) return null;
      _kingAt = now;
      const G = window.Game.G;
      const p = G.player;
      if (!p || p.inDungeon) return null;
      // find capital building in nearby chunks (player bubble covers capitals)
      let best = null, bd = 1e9;
      try {
        const W = window.World, B = window.Buildings;
        if (!W || !B) return null;
        const candSets = [];
        try {
          const s0 = W.settlementAt ? W.settlementAt(Math.floor(p.x), Math.floor(p.y)) : null;
          if (s0 && s0.type === "capital" && B.settlementBuildings) candSets.push(B.settlementBuildings(s0));
        } catch (e) {}
        try {
          // surface-only: hell's 0,0 is void and heaven's 0,0 is the pantheon, never the origin town.
          if (B.originBuildings && (window.World && window.World.getDim && window.World.getDim() === "surf")) {
            const os = B.originSettlement ? B.originSettlement() : null;
            if (os && os.type === "capital") candSets.push(B.originBuildings());
          }
        } catch (e) {}
        // wide ring scan for a capital (capitals are far-off finds)
        if (!candSets.length) {
          for (let dy = -160; dy <= 160 && !candSets.length; dy += 32) for (let dx = -160; dx <= 160; dx += 32) {
            let s2 = null;
            try { s2 = W.settlementAt(Math.floor(p.x) + dx, Math.floor(p.y) + dy); } catch (e) {}
            if (s2 && s2.type === "capital") {
              try { candSets.push(B.settlementBuildings(s2)); } catch (e2) {}
              break;
            }
          }
        }
        for (const list of candSets) for (const b of (list || [])) {
          if (!b) continue;
          try {
            const set = (window.Buildings && window.Buildings.CAPITAL_CENTER_SET) || { grand_castle: 1, castle_keep: 1 };
            if (!set[b.classKey]) continue;
          } catch (e) { if (b.classKey !== "grand_castle" && b.classKey !== "castle_keep") continue; }
          if (B.buildingCollapsed && B.buildingCollapsed(b)) continue;
          const d = Math.hypot((b.x0 + b.w / 2) - p.x, (b.y0 + b.h / 2) - p.y);
          if (d < bd) { bd = d; best = b; }
        }
      } catch (e) {}
      if (!best || bd > 60) return null;
      // throne seat
      let tx = best.x0 + (best.w >> 1), ty = best.y0 + 1;
      try {
        const th = (best.furniture || []).find(f => f && f.kind === "throne");
        if (th) { tx = th.x + 0.5; ty = th.y + 0.5; }
        else { tx = best.x0 + best.w / 2; ty = best.y0 + best.h / 2; }
      } catch (e) {}
      // already have a living king nearby?
      try {
        for (const n of (window.Game.G.npcs || [])) {
          if (n && n.role === "monarch" && /king/i.test(n.name || "") && n.hp > 0) {
            if (Math.hypot((n.x ?? n.gx) - tx, (n.y ?? n.gy) - ty) < 24) return n;
          }
        }
      } catch (e) {}
      // search persisted NPCs too (avoid duplicates across refreshes)
      try {
        const all = await window.World.allNpcs();
        for (const n of (all || [])) {
          if (n && n.role === "monarch" && /king/i.test(n.name || "") && (n.hp | 0) > 0) {
            const d = Math.hypot((n.gx ?? 0) - tx, (n.gy ?? 0) - ty);
            if (d < 30) return n;
          }
        }
      } catch (e) {}
      let npc = null;
      try {
        // Full birth record: the old x/y/home-only shape minted id-less
        // records under storage key "j:undefined" (nameless "Villager" glitch).
        let _kck = null, _kpn = "Capital", _kdim = "surf", _kdist = 0;
        try {
          const _kcx = Math.floor(tx / 16), _kcy = Math.floor(ty / 16);
          if (window.World && window.World.chunkKey) _kck = window.World.chunkKey(_kcx, _kcy);
          try {
            const _kch = (window.Game && window.Game.G && window.Game.G.chunks && window.Game.G.chunks.get(_kcx + "," + _kcy))
              || (window.World && window.World._mem && window.World._mem.chunks && window.World._mem.chunks.get(_kck));
            if (_kch && _kch.placeName) _kpn = String(_kch.placeName).slice(0, 32);
          } catch (e2) {}
          if (window.World && window.World.getDim) _kdim = window.World.getDim();
          _kdist = Math.hypot(tx, ty);
        } catch (e2) {}
        npc = window.AIDirector.makeNpcObject({
          id: "king_" + Math.floor(tx) + "_" + Math.floor(ty),
          name: "King", role: "monarch", lv: 80,
          gx: tx, gy: ty, chunkKey: _kck, placeName: _kpn,
          dist: _kdist, dim: _kdim,
        });
        npc.lv = 80; npc.hp = npc.maxHp; npc.mp = npc.maxMp;
        npc.noRecruit = true; npc.kingVendor = true;
        try { npc.x = npc.gx; npc.y = npc.gy; } catch (eX) {}
        try { window.World.saveNpc(npc); } catch (e) {}
        // NOTE: no refreshNpcCache() here. ensureKing runs INSIDE
        // refreshNpcCacheInner (capital King guarantee), so awaiting a refresh
        // would re-enter refreshNpcCache and deadlock on npcCacheInFlight
        // (the outer run waits for us while we wait for it — capitals hung
        // with no King ever appearing). Publish directly into the live list;
        // the next scheduled refresh picks the saved record up anyway.
        try {
          const GN = window.Game && window.Game.G;
          if (GN && Array.isArray(GN.npcs) && !GN.npcs.some(n => n && n.id === npc.id)) GN.npcs.push(npc);
        } catch (e) {}
      } catch (e) { return null; }
      return npc;
    } catch (e) { return null; }
  }
  function kingPermitsUI(container) {
    try {
      const h = document.createElement("div");
      h.className = "psec-sub";
      h.textContent = "👑 Royal charters — placeable stalls (consumed on set, breakable)";
      container.appendChild(h);
      for (const rec of PERMITS) {
        const row = document.createElement("div");
        row.className = "trow shoprow";
        const nm = document.createElement("span");
        nm.className = "tn";
        nm.textContent = `${rec.label} — ${rec.price}g`;
        nm.title = rec.blurb;
        row.appendChild(nm);
        const b = document.createElement("button");
        b.textContent = "Buy";
        b.onclick = () => { const r = buyPermit(rec.id); toast(r.msg); try { renderShop(); } catch (e) {} };
        row.appendChild(b);
        container.appendChild(row);
      }
    } catch (e) {}
  }
  // ---- slave breeding (NPC x NPC in hatcheries, never counts for taming) ----
  function slaveJobsEnsure(p) {
    try {
      p.slaveJobs = p.slaveJobs || [];
      return p.slaveJobs;
    } catch (e) { return []; }
  }
  function breedSlaveDeposit(aId, bId, building) {
    try {
      const p = window.Game.G.player;
      if (!p) return { ok: false, msg: "No hero." };
      const all = window.Game.G.npcs || [];
      const a = all.find(n => n && n.id === aId) || (p.party || []).map(id => null) && null;
      const aa = (window.World && window.World._mem) ? null : null;
      void aa;
      // resolve from cache + party ids + persisted
      const findNpc = (id) => {
        try {
          for (const n of (window.Game.G.npcs || [])) if (n && n.id === id) return n;
          // party ids may not be in cache slice; search persisted via World cache is async — use in-memory party objects if present
          if (p.partyObjs) for (const n of p.partyObjs) if (n && n.id === id) return n;
        } catch (e) {}
        return null;
      };
      const A = findNpc(aId), B = findNpc(bId);
      void a;
      if (!A || !B) return { ok: false, msg: "Bound pair gone." };
      if (A.role !== "slave" || B.role !== "slave") return { ok: false, msg: "Only bound slaves breed together." };
      if (A.id === B.id) return { ok: false, msg: "Pick two different souls." };
      if (!(A.hp > 0) || !(B.hp > 0)) return { ok: false, msg: "Only the living can breed." };
      // different genders only: same-sex pairs and genderless slaves refuse
      try {
        const sc = window.Entities.breedSexCompatible ? window.Entities.breedSexCompatible(A, B) : { ok: A.gender !== B.gender };
        if (!sc.ok) return { ok: false, msg: `⛓️ ${sc.msg || "Need a male and a female."}` };
      } catch (e) { }
      const cost = 400 + ((A.lv | 0) + (B.lv | 0)) * 60;
      if ((p.gold | 0) < cost) return { ok: false, msg: `Need ${cost}g.` };
      p.gold -= cost;
      const key = (() => { try { return window.Game.breedKeyFor(building); } catch (e) { return "beast_lodge"; } })();
      const nm = (() => { try { return window.Game.breedNameFor(building); } catch (e) { return "Hatchery"; } })();
      const job = { id: "s_" + Math.random().toString(36).slice(2, 9), aId: A.id, bId: B.id, slave: true, bestiaryKey: key, bestiaryName: nm, startAt: Date.now(), readyAt: Date.now() + 180000, cost };
      slaveJobsEnsure(p).push(job);
      try { window.Game.saveGame(true); window.UI.updateHUD(); } catch (e) {}
      return { ok: true, job, cost };
    } catch (e) { return { ok: false, msg: "Bond failed." }; }
  }
  function breedSlaveCollect(jobId) {
    try {
      const p = window.Game.G.player;
      const arr = slaveJobsEnsure(p);
      const ji = arr.findIndex(j => j && j.id === jobId);
      if (ji < 0) return { ok: false, msg: "Pairing gone." };
      const job = arr[ji];
      if (Date.now() < (job.readyAt | 0)) return { ok: false, msg: "Not ready yet." };
      p.party = p.party || [];
      const max = (window.Game && window.Game.effectivePartyMax) ? window.Game.effectivePartyMax() : ((window.CFG && window.CFG.PARTY_MAX) || 4);
      // party full: the newborn can still room at an inn with a vacant paid
      // room — otherwise the pairing waits at the lodge (not consumed)
      let toInn = false;
      if (p.party.length >= max) {
        let open = -1;
        try { open = window.Game.innOpenSlot ? window.Game.innOpenSlot(p) : -1; } catch (e) { }
        if (!(open >= 0)) {
          let fee = 0;
          try { fee = window.Game.innRoomPrice ? window.Game.innRoomPrice(p) : 0; } catch (e2) { }
          return { ok: false, msg: `Your party is full (${max}/${max}) and no inn room is open${fee ? ` — buy room ${((p.innUnlock | 0) || 0) + 1} for ${fee}g first` : ""}, then collect. The pairing waits.` };
        }
        toInn = true;
      }
      arr.splice(ji, 1);
      const nm = "Ash";
      let npc = null;
      try {
      const names = ["Ash", "Bram", "Cessa", "Dorn", "Essa", "Fenn"];
        const n2 = names[(Math.random() * names.length) | 0];
        // the child takes after its parents: one parent's race (their looks
        // are the only template), falling back to the village mix
        let childRace = null;
        try {
          const findP = (id) => {
            try { for (const n of (window.Game.G.npcs || [])) if (n && n.id === id) return n; } catch (e) {}
            try { const po = window.Game.G.player && window.Game.G.player.partyObjs; if (po) for (const n of po) if (n && n.id === id) return n; } catch (e) {}
            return null;
          };
          const pa = findP(job.aId), pb = findP(job.bId);
          const ra = pa ? ((pa.appearance && pa.appearance.race) || pa.race) : null;
          const rb = pb ? ((pb.appearance && pb.appearance.race) || pb.race) : null;
          const pool = [ra, rb].filter(r => typeof r === "string" && r);
          if (pool.length) childRace = pool[(Math.random() * pool.length) | 0];
          if (!(window.Appearance && (window.Appearance.ALL_RACES || window.Appearance.RACES) && (window.Appearance.ALL_RACES || window.Appearance.RACES).includes(childRace))) childRace = null;
        } catch (e) { childRace = null; }
        // Full birth record (id/pos/chunk/place): id-less saves used to land
        // under storage key "j:undefined" and surface as a nameless "Villager".
        let _bk = null, _bpn = "Wilds", _bdim = "surf";
        try {
          const _bcx = Math.floor((p.x + 1) / 16), _bcy = Math.floor(p.y / 16);
          if (window.World && window.World.chunkKey) _bk = window.World.chunkKey(_bcx, _bcy);
          try {
            const _bch = (window.Game && window.Game.G && window.Game.G.chunks && window.Game.G.chunks.get(_bcx + "," + _bcy))
              || (window.World && window.World._mem && window.World._mem.chunks && window.World._mem.chunks.get(_bk));
            if (_bch && _bch.placeName) _bpn = String(_bch.placeName).slice(0, 32);
          } catch (e2) {}
          if (window.World && window.World.getDim) _bdim = window.World.getDim();
        } catch (e2) {}
        npc = window.AIDirector.makeNpcObject({
          id: "npc_sl_" + Math.random().toString(36).slice(2, 9),
          name: n2 + " (slave)", role: "slave", lv: 1,
          gx: p.x + 1, gy: p.y, chunkKey: _bk, placeName: _bpn,
          dist: Math.hypot(p.x + 1, p.y), dim: _bdim,
          race: childRace || undefined,
        });
        if (!npc.id || npc.id === "undefined") npc.id = "npc_sl_" + Math.random().toString(36).slice(2, 9);
        npc.role = "slave"; npc.noLoyalty = true; npc.loyalty = 0; npc.slave = true;
        try { window.World.saveNpc(npc); } catch (e) {}
        if (toInn) {
          // party full: straight into the vacant paid inn room (already bought),
          // retrievable from any inn
          let filed = null;
          try {
            // findInnNpc only sees cached NPCs (saveNpc lands async), so
            // publish the newborn into the live list first
            const GN = window.Game.G;
            if (GN && Array.isArray(GN.npcs) && !GN.npcs.includes(npc)) GN.npcs.push(npc);
          } catch (e2) { }
          try { filed = window.Game.innFileGuest ? window.Game.innFileGuest(npc.id) : null; } catch (e2) { }
          if (!filed || !filed.ok) {
            // pairing was already spliced — re-queue it so nothing is lost
            try { arr.push(job); } catch (e3) { }
            return { ok: false, msg: "⚠️ " + ((filed && filed.msg) || "No open inn room. The pairing waits.") };
          }
        } else {
          // room already checked above: the newborn takes a party friend slot
          p.party.push(npc.id); npc.inParty = true; try { window.World.saveNpc(npc); } catch (e2) {}
        }
        try { window.Game.refreshNpcCache(); } catch (e) {}
      } catch (e) { return { ok: false, msg: "Birth failed." }; }
      try { window.Game.saveGame(true); window.UI.updateHUD(); } catch (e) {}
      void nm;
      return { ok: true, child: npc };
    } catch (e) { return { ok: false, msg: "Birth failed." }; }
  }

  // codex data: building specialities + exterior variant rendering
  const BUILDING_USE = {
    court: "👑 Royal court — the King sells placement charters (market/smith/dojo/arcane/stable).",
    market: "🏪 Fair-price goods: medicines, ores, wood and base materials (unlimited) plus the 🕊️ Ring of Mercy. No weapons or armor.",
    forge: "⚒️ Low-tier melee weapons, shields and armor at fair prices (unlimited); buys high-tier gear fairly. Bows + whips at the 🐴 stable 🏹 Tack, kasayas at dojos, habitus at altar vestries. ⬆️ Upgrade bench: melee weapons, bows, armor, shields (+50% flat stats/level, 5 max).",
    forge_works: "⚒️ Low-tier melee weapons, shields and armor at fair prices (unlimited); buys high-tier gear fairly. Bows + whips at the 🐴 stable 🏹 Tack, kasayas at dojos, habitus at altar vestries. ⬆️ Upgrade bench: melee weapons, bows, armor, shields (+50% flat stats/level, 5 max).",
    great_forge: "⚒️ Low-tier melee weapons, shields and armor at fair prices (unlimited); buys high-tier gear fairly. Bows + whips at the 🐴 stable 🏹 Tack, kasayas at dojos, habitus at altar vestries. ⬆️ Upgrade bench: melee weapons, bows, armor, shields (+50% flat stats/level, 5 max).",
    smithy_shed: "⚒️ Low-tier melee weapons, shields and armor at fair prices (unlimited); buys high-tier gear fairly. Bows + whips at the 🐴 stable 🏹 Tack, kasayas at dojos, habitus at altar vestries. ⬆️ Upgrade bench: melee weapons, bows, armor, shields (+50% flat stats/level, 5 max).",
    bronze_forge: "⚒️ Bronze forge — no trading here. ⬆️ Upgrade bench only: melee weapons, bows, armor, shields (+50% flat stats/level, 5 max).",
    tea_house: "🍵 Teas, brews and trail goods in a market-style menu.",
    caravanserai: "🍵 Teas, brews and trail goods in a market-style menu.",
    tavern_hall: "🍵 Teas, brews and trail goods in a market-style menu.",
    library: "📚 Low to mid spell tomes (market-style menu).",
    bookstore: "📚 Low to mid spell tomes (market-style menu).",
    counting_house: "📚 Low to mid spell tomes (market-style menu).",
    dojo: "🥋 Separate 💰 Trade (low-tier kasayas), 🥋 Refund (1000g per stat point) and ⬆️ Upgrade tabs. Kasaya workbench: +50% flat stats/level (5 max) for striker wraps.",
    black_market: "🌑 Drugs (temp buffs for HP/MP/stamina), off-book beasts and bound labor. Beasts count as tamed; slaves never do — they take party friend slots.",
    arcane_shop: "✨ One circle bite per weapon, never undone or re-bitten (price = tier × enchant strength). ◆ Storied steel (hybrids, legendaries, elemental edges) may take one circle bite on top of its own, never the same bite twice. Whips keep their sting. ⬆️ Upgrade bench: robes, staves, wands (+50% flat stats/level, 5 max).",
    castle_keep: "👑 Castle keep — the single center castle of royal crown capitals. The King's throne room. Buy placement charters here. No blessing, vestry or workbench — castles are not churches.",
    grand_castle: "👑 Grand castle — the single 20×20 center castle of imperial crown capitals, partitioned throne rooms inside a 24×24 walled garden. The King sells placement charters. No blessing, vestry or workbench — castles are not churches.",
    palace: "👑 Palace audience suite; the single center castle of palatial crown capitals — buy placement charters here. No blessing, vestry or workbench.",
    city_citadel: "👑 City citadel — the single center castle of city-culture capitals. Buy placement charters here. No blessing, vestry or workbench.",
    town_keep: "👑 Town keep — the single center castle of town-culture capitals. Buy placement charters here. No blessing, vestry or workbench.",
    village_keep: "👑 Village keep — the single center castle of village-culture capitals. Buy placement charters here.",
    tide_keep: "👑 Tide keep — the single center castle of watergate-culture capitals. Buy placement charters here. No blessing, vestry or workbench.",
    sakura_castle: "👑 Sakura castle — the single center castle of sakura-culture capitals. Buy placement charters here. No blessing, vestry or workbench.",
    sun_keep: "👑 Sun keep — the single center castle of desert-culture capitals. Buy placement charters here. No blessing, vestry or workbench.",
    gilt_keep: "👑 Gilt keep — the single center castle of trade-culture capitals. Buy placement charters here. No blessing, vestry or workbench.",
    harbor_keep: "👑 Harbor keep — the single center castle of port-culture capitals. Buy placement charters here. No blessing, vestry or workbench.",
    steppe_keep: "👑 Steppe keep — felt-domed ordos fortress, the single center castle of steppe-culture capitals. Buy placement charters here. No blessing, vestry or workbench.",
    mesa_keep: "👑 Mesa keep — stepped terrace fortress, the single center castle of mesa-culture capitals. Buy placement charters here. No blessing, vestry or workbench.",
    courthouse: "👑 Courthouse (20×20, walled garden) — the single center castle of civic crown capitals. Buy placement charters here.",
    stable: "🐴 Stable pens, horse market and 🏹 Tack (low-tier whips + bows).",
    beast_lodge: "🧬 Hatchery: breed same-kin beasts, hatch low-level slimes/wolves/crabs, same 📦 Boxes as the stable.",
    inn: "🛏️ Retire party members and slaves into paid rooms; retrieve them from any inn. People only — beasts stay at stables.",
    guildhall: "🏛️ Guildhall — rotating Noticeboard (culls in real hunting grounds, house vermin/haunt clearings) plus a Counter, Commissions (player-posted, first finisher wins) and commission posting. Contracts raise your weapon-tier adventurer rank for richer payouts.",
    khan_hall: "🏛️ Guild hall of the steppe — Noticeboard postings and Counter turn-ins; raises your adventurer rank.",
    terrace_hall: "🏛️ Guild hall of the mesa — Noticeboard postings and Counter turn-ins; raises your adventurer rank.",
    ice_hall: "👑 Ice hall (20×20, walled garden) — frost seat of power and the single center castle of frost-culture capitals. Buy placement charters at its throne. No blessing, vestry or workbench — castles are not churches.",
    mead_hall: "🏛️ Guild mead hall — Noticeboard postings and Counter turn-ins; raises your adventurer rank.",
    great_hall: "👑 Great hall — fortress seat of power and the single center castle of fortress-culture capitals. Buy placement charters at its throne. No blessing, vestry or workbench — castles are not churches.",
    tavern_hall: "🏛️ Guild tavern hall — Noticeboard postings plus Counter turn-ins; raises your adventurer rank.",
  };
  return {
    CLASS_SHOP, STALL_SHOP, SHOP_TITLE, BUILDING_USE, TRADE_DISABLED, tradeDisabledFor,
    shopKindForBuilding, stockFor, askPrice, bidPrice, shopSells, shopBuys,
    buyFromShop, sellToShop, takeDrug, dojoRefund, doEnchant, isEnchanted, isCircleProduct, isStoried, sameBite, ENCHANTS, weaponTierOf, circleProductDef, restoreCircleProducts, renderUpgradeSection,
    buyBeast, sellBeast, ensureBeastStock, beastPrice, ensureSlaveStock, buySlave,
    PERMITS, buyPermit, kingPermitsUI, ensureKing, ensureTowerMages,
    breedSlaveDeposit, breedSlaveCollect, slaveJobsEnsure,
    startPlacement, cancelPlacement, isPlacing, placeAtScreen, commitPlacement, onWallBreach, stallAt, homePortalPoi, openHomePortal,
    nearestShop, openShop, closeShop, isOpen, renderShop,
  };
})();
