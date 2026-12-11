/* dump_live_data.js — run INSIDE the live page via page_eval with {path} to
 * snapshot the numbers ArenaSim needs. Returns a JSON-clonable D object:
 *   {items, bonus, tunables, mobs, bulk, meta}
 * Save the result to src/tools/arena_sim/data/baseline_<ver>.json (via resultPath
 * or copy) to pin a fixture, or feed it straight into a page_eval tournament.
 *
 * Optional: set window.ARENA_EXTRA_KINDS = ['slime','goblin_king',...] with a
 * page_eval BEFORE running this path, and the dump includes those mob/boss
 * templates + live growth rates + tier/trim/bulwark rows for them.
 *
 * Reads (all live, so tunables/gear/templetes never go stale):
 *   window.Items.ITEMS  (bonus/resPhys/resMagic/weaponCd for kit ids)
 *   window.Appearance.RACE_BONUS
 *   window.Races.*       (all balance tunables)
 *   window.CFG.MOB_TEMPLATES / BOSS_MIN_EFF / BOSS_TIER_BULK / BOSS_HP_TRIM / BOSS_BULWARK
 *   window.Entities.mobGrowth(kind, template)  (per-kind growth rates)
 */

// Kit item ids the default 8-race BiS loadouts need (mirrors DEFAULT_KITS).
const ARENA_KIT_IDS = [
  'rusted_sword', 'steel_sword', 'dragonbone_sword', 'dawnstone_sword',
  'rusted_whip', 'steel_whip', 'dragonbone_whip', 'dawnstone_whip',
  'staff_quartz', 'staff_sapphire', 'staff_dragonhorn', 'staff_dawnstone',
  'wand_quartz', 'wand_sapphire', 'wand_dragonhorn', 'wand_dawnstone',
  'cloth_robe', 'archmage_robe', 'wyrmshroud_robe', 'dawnshroud_robe',
  'ranger_garb', 'eclipse_garb', 'dawnweave_garb',
  'steel_plate', 'dragonbone_plate', 'dawnstone_plate',
  'wooden_buckler', 'steel_shield', 'dragonbone_shield', 'dawnstone_aegis',
  'strength_ring', 'obsidian_ring'
];

const extraKinds = (typeof window !== 'undefined' && Array.isArray(window.ARENA_EXTRA_KINDS))
  ? window.ARENA_EXTRA_KINDS : [];

const items = {};
for (const id of ARENA_KIT_IDS) {
  const it = window.Items && window.Items.ITEMS && window.Items.ITEMS[id];
  if (!it) { items[id] = null; continue; }
  items[id] = {
    bonus: it.bonus || {},
    resPhys: it.resPhys || 0,
    resMagic: it.resMagic || 0,
    weaponCd: it.weaponCd != null ? it.weaponCd : null
  };
}

const R = window.Races;
const tunables = {
  critBaseCh: 0.05, critChPerPt: 0.02, critBaseMult: 1.8, critMultPerPt: 0.01,
  dodgePerPt: 0.005, dodgeCap: 0.95,
  SHIN_MAX: R.SHIN_MAX, SHIN_MS: R.SHIN_MS,
  SHIN_DEALT_STEP: R.SHIN_DEALT_STEP, SHIN_TAKEN_STEP: R.SHIN_TAKEN_STEP,
  SHIN_DEALT_MAX: R.SHIN_DEALT_MAX, SHIN_TAKEN_MIN: R.SHIN_TAKEN_MIN,
  WOLF_TIERS: R.WEREWOLF_TIERS,
  KINNA_INTERVAL_MS: R.KINNA_INTERVAL, KINNA_CHANCE: R.KINNA_CHANCE, KINNA_FRAC: R.KINNA_FRAC,
  USAG_PERIOD_S: 12, USAG_FRAC: 0.325,
  QUAN_MEND_CHANCE: R.QUAN_MEND_CHANCE, QUAN_MEND_FRAC: R.QUAN_MEND_FRAC,
  HUMAN_AFFLICTED_MULT: R.HUMAN_AFFLICTED_MULT,
  GRENOUILLE_SLOWED_MULT: R.GRENOUILLE_SLOWED_MULT, GRENOUILLE_HASTE_MULT: R.GRENOUILLE_HASTE_MULT,
  WOSE_TAKEN: R.WOSE_BOTH_TAKEN, WOSE_PARRY_HEAL: R.WOSE_PARRY_HEAL
};

const mobs = {};
for (const kind of extraKinds) {
  const tpl = window.CFG && window.CFG.MOB_TEMPLATES && window.CFG.MOB_TEMPLATES[kind];
  if (!tpl) { mobs[kind] = null; continue; }
  let growth = null;
  try { growth = window.Entities.mobGrowth(kind, tpl); } catch (e) { growth = { error: String(e) }; }
  const bossKinds = (window.CFG && window.CFG.BOSS_KINDS) || [];
  const isBoss = bossKinds.indexOf(kind) >= 0;
  mobs[kind] = {
    template: {
      name: tpl.name, hp: tpl.hp, mp: tpl.mp, atk: tpl.atk,
      matk: tpl.matk != null ? tpl.matk : null,
      def: tpl.def, sdef: tpl.sdef != null ? tpl.sdef : null,
      spd: tpl.spd, xp: tpl.xp, abilities: tpl.abilities || [], body: tpl.body || ''
    },
    growth: growth,
    isBoss: isBoss,
    tier: (window.CFG && window.CFG.BOSS_MIN_EFF && window.CFG.BOSS_MIN_EFF[kind]) || (isBoss ? 1 : 0),
    trim: (window.CFG && window.CFG.BOSS_HP_TRIM && window.CFG.BOSS_HP_TRIM[kind] != null)
      ? window.CFG.BOSS_HP_TRIM[kind] : 1,
    frail: (window.CFG && window.CFG.BOSS_BULWARK && window.CFG.BOSS_BULWARK[kind] && window.CFG.BOSS_BULWARK[kind].frail) || null
  };
}

let bulk = null;
try {
  const b = window.CFG && window.CFG.BOSS_TIER_BULK;
  if (b) bulk = { HP: b.HP || b.hp, ATK: b.ATK || b.atk, MATK: b.MATK || b.matk, DEF: b.DEF || b.def };
} catch (e) { bulk = { error: String(e) }; }

return {
  items: items,
  bonus: (window.Appearance && window.Appearance.RACE_BONUS) || null,
  tunables: tunables,
  mobs: mobs,
  bulk: bulk,
  meta: {
    engine: 'ArenaSim-dump',
    gameChangelog: (function () {
      try {
        const m = document.documentElement.innerHTML.match(/changelog-version["'\s:=]+(\d+)/);
        return m ? +m[1] : null;
      } catch (e) { return null; }
    })(),
    at: new Date().toISOString(),
    extraKinds: extraKinds
  }
};
