/* Appearance: hero/villager look customization. window.Appearance
   Pure data + validation, no dependencies. Sprites reads it optionally.
   Appearance shape (full keys, used on entities + saves):
     { skin, hairStyle, hairColor, eyeColor, outfit, accessory, race }
   - skin/hairColor/eyeColor: "#rrggbb" hex (skin = fur/scales/plumage for beasts)
   - hairStyle: short|long|bald|ponytail|mohawk|buns (mane/crest for beasts)
   - outfit: an NPC role id whose visuals the hero borrows, or "adventurer"
   - accessory: none|glasses|beard|scar|earring|circlet
    - race: human|werewolf|grenouille|kinnatma|quansalbar|usaghito|shin|wose
   Bodies render at one fixed slim-long baseline (12px wide, 16 tall);
   old saves carrying build/torso numbers have them stripped on sanitize.
   Over the wire we use short keys {sk,hs,hc,ec,of,ac,ra} to save bytes. */
window.Appearance = (() => {
  const SKINS = ["#f2c89b", "#d9a06b", "#a06b42", "#f7d7b0", "#8a5a3a", "#5a3a26"];
  const HAIR_COLORS = ["#2e2e2e", "#6b4226", "#d9c27f", "#a03a2e", "#4a4a5a", "#e8e4d8", "#7a2b8f", "#2f6b3a"];
  const EYE_COLORS = ["#111111", "#3a2a1a", "#2a4a6a", "#2f6b3a", "#6a3a6a", "#7a1f1f"];
  const HAIR_STYLES = ["short", "long", "bald", "ponytail", "mohawk", "buns"];
  const ACCESSORIES = ["none", "glasses", "beard", "scar", "earring", "circlet"];
  // Playable races. Bonuses use short stat keys (str/end/agi/int/cha/luk).
  const RACES = ["human", "werewolf", "grenouille", "kinnatma", "quansalbar", "usaghito", "shin", "wose"];
  // NPC-only demon races (hell births; never offered in the hero creator).
  // A civilized succubus IS a succubus — no more humans in hell (Dec 2026).
  const DEMON_RACES = ["succubus", "infernal", "hellbeast", "doom"];
  // NPC-only angel races (heaven births; never offered in the hero creator).
  // A dawn angel IS a dawn — no surf races in heaven either.
  const ANGEL_RACES = ["dawn", "choir", "seraph", "scroll"];
  const ALL_RACES = RACES.concat(DEMON_RACES, ANGEL_RACES);
  const RACE_LABEL = { human: "Human", werewolf: "Werewolf", grenouille: "Grenouille", kinnatma: "Kinnatma", quansalbar: "Quansalbar", usaghito: "Usaghito", shin: "Shin", wose: "Wose", succubus: "Succubus", infernal: "Infernal", hellbeast: "Hellbeast", doom: "Doom", dawn: "Dawn", choir: "Choir", seraph: "Seraph", scroll: "Scroll" };
  const RACE_ICON = { human: "🧑", werewolf: "🐺", grenouille: "🐸", kinnatma: "🦅", quansalbar: "🦐", usaghito: "🐰", shin: "😈", wose: "🌳", succubus: "💋", infernal: "🔥", hellbeast: "👹", doom: "💀", dawn: "🌅", choir: "🎵", seraph: "🕊️", scroll: "📜" };
  const RACE_ABILITY = {
    human: "Collective Immunity — every 5 seconds, a 33% chance to cleanse ALL status problems from you and your nearby allies and dump the whole bundle onto EVERY nearby enemy (only fires when someone nearby is actually afflicted). Your attacks — weapons and spells alike — deal +20% damage for every status on the victim, plus +20% more against enemies below half health. After a cleanse you take 20% less damage for 2 seconds.",
    werewolf: "Blood Fury — the lower your health, the stronger you get. At or below 85% / 65% / 40% / 20% / 5% health: +25% / +50% / +100% / +200% / +300% attack and movement speed, +2.5 / 5 / 10 / 15 / 35% of max stamina regen per second, and 3.5 / 5 / 7 / 9 / 14% physical lifesteal (stacks with other lifesteal). Blindness never makes you miss (sight still narrows). Every physical hit deals +5% of the enemy's missing health as bonus damage — brutal against the wounded, nothing against full-health foes (spells and status never trigger it).",
    grenouille: "Bog Hunter — +25% damage against slowed or frozen enemies (+50% if both), +10% crit rate against slowed or frozen enemies (never doubled); every hit on a slowed/frozen enemy also shreds 5% DEF/SDEF for 3s (stacks to 8, never below 60%). Hitting an already slowed or frozen enemy with any direct damage (steel or spell) makes you 25% faster for 3 seconds. Your hits bite deepest into healthy prey: +2% of the enemy's current health when slowed, +5% when frozen (+7% when both) — the mirror of the werewolf, you soften full-health targets up. Bog Swimmer — slow inverts into speed for you: while slowed you move 25% faster instead of slower.",
    kinnatma: "Spirit Mend — every second, each drained pool (health, stamina, mana) recovers 12% of its maximum. Burn cannot harm you — its tick damage and DEF loss are ignored, though the status still shows — and every second you stay burned stirs your spirit (+1 stack). When an enemy parries, dodges, reflects or fully ignores your move (quansalbar immunity) — or completely negates your spell — or when you hit a burned enemy, your spirit stirs: +10% movement speed, attack speed, attack and magic for 10 seconds, stacking up to 10 times (up to +100%), and each stack restores 10% of your max HP. Light and deep arts recharge twice as fast, and physical attacks crit +15% above everyone else's cap (up to 48%).",
    quansalbar: "Shellblitz — bare-fisted strikes (the Iron Palm art counts) hit twice as fast with no speed limit, and every landed hit has a 50% chance to heal 5% of max health and stamina (never mana). No single physical hit can take more than half your max health (crits included). A physical hit taking more than 25% of your max health grants 3 seconds of physical immunity: ordinary steel deals nothing while it holds (critical hits still punch through, capped at half max), but still hardens your shell. Taking physical hits hardens your shell: +1 layer per chip, up to +4 for heavy blows, +83% armor per layer for 5 seconds, 6 layers max (6x armor). Spells never harden shell.",
    usaghito: "Lucky Chorus — nearby allies add 10% of your Luck-above-5 on top of their own Luck (strongest singer only, never overwrites; a 5-Luck singer lends nothing). They also gain +1 attack, armor, magic armor and magic per point of your Charm (strongest voice only); you gain +5 per point of your own Charm instead. Whenever YOU cast a healing spell, you and every nearby ally each recover an extra 20% of max health.",
    shin: "Arcane of the Hated — only enemy spells feed your hatred: each spell that hits you grants +2 stacks (5 seconds each, up to 10). Physical blows grant none. Each stack makes your spells hit +20% harder (up to 3x) and enemy spells hurt 15% less — from 7 stacks their spells stop hurting and start mending you instead (down to −50% at 10). Each stack has its own timer, so holding the peak takes constant hits plus affliction; carrying any status adds +1 stack per second. Critical hits only count half your stacks, and blinded shin never miss (sight still narrows). Even with no hatred, enemy spells hurt you 10% less than anyone else.",
    wose: "Old Bark — only parries and critical hits taken grow your bark (up to 3 layers, 5 seconds each): armor and magic armor go 1.5x at one layer, 2.25x at two, 3x at three, and all damage taken drops 30% while barked. Every parry also heals 30% of max health at once and throws 20% of the blow back (no skills needed; skilled shield rebounds hit 20% harder). Standing still roots you: +20% max health every 3 seconds and 20% less damage taken while rooted (rooted + barked = half damage). Your stuns last twice as long.",
    succubus: "Allure — even half-asleep, everything slides off a succubus: +6% dodge (stacks with civilized allure training).",
    infernal: "Furnace Blood — the blood burns coming out: fire damage you deal burns +10% hotter.",
    hellbeast: "Beasthide — a pelt like war-iron: physical blows against you deal −5% damage (stacks with civilized beasthide).",
    doom: "Dread Execution — doom always collects: +10% damage against foes below half HP.",
    dawn: "Dawnfire Blood — the light burns coming out: holy damage you deal burns +10% hotter.",
    choir: "Evasive Grace — even mid-hymn, everything slides off a choir angel: +6% dodge (stacks with vigilant feathers).",
    seraph: "Seraphward — wings like dawn-forged shields: physical blows against you deal −5% damage (stacks with the aegis).",
    scroll: "Final Marginalia — the margins note where it ends: +10% damage against foes below half HP.",
  };
 // Structured racial abilities: one named bullet per sub-effect, kept in
  // ONE ability name per race; everything else is an anonymous bullet beneath
  // it (no sub-ability names anywhere — they would collide with future
  // mechanic names). Kept in lockstep with src/core/races.js (update both).
  // Rendered via raceAbilityHTML (creator, codex, profile) and
  // raceAbilityText (tooltips, plain-text panels) so every surface reads
  // the same.
  const RACE_ABILITY_NAME = {
    human: "Collective Immunity", werewolf: "Blood Fury", grenouille: "Bog Hunter",
    kinnatma: "Spirit Mend", quansalbar: "Shellblitz",
    usaghito: "Lucky Chorus",
    shin: "Arcane of the Hated", wose: "Old Bark",
    succubus: "Allure", infernal: "Furnace Blood", hellbeast: "Beasthide", doom: "Dread Execution",
    dawn: "Dawnfire Blood", choir: "Evasive Grace", seraph: "Seraphward", scroll: "Final Marginalia",
  };
  const RACE_ABILITY_BULLETS = {
    human: [
      "Every 5 seconds, a 33% chance: cleanse ALL statuses from you + nearby allies and dump them onto EVERY nearby enemy (only fires if someone is afflicted) — then take 20% less damage for 2s",
      "Your attacks, spells included, deal +20% damage per status on the victim (slow and bleed count)",
      "+20% more damage against enemies below half health",
    ],
    werewolf: [
      "The lower your health, the stronger you get: at/below 85 / 65 / 40 / 20 / 5% HP → +25 / +50 / +100 / +200 / +300% attack and move speed",
      "Same tiers boost stamina regen (+2.5 / 5 / 10 / 15 / 35% of max per second) and physical lifesteal (3.5 / 5 / 7 / 9 / 14%, stacks with other lifesteal)",
      "Blindness never makes you miss (sight still narrows)",
      "Every physical hit adds +5% of the enemy's missing health as bonus damage (spells and status never trigger it)",
    ],
    grenouille: [
      "+25% damage vs slowed or frozen enemies (+50% if both); every hit on slowed/frozen enemies shreds 5% DEF/SDEF for 3s (stacks to 8, never below 60%); +10% crit rate vs slowed or frozen enemies (never doubled)",
      "Hitting an already slowed/frozen enemy with any direct damage (steel or spell): +25% move speed for 3s",
      "Hits bite healthy prey hardest: +2% of current health if slowed, +5% if frozen (+7% both)",
      "Bog Swimmer: while YOU are slowed, you move 25% faster instead of slower",
    ],
    kinnatma: [
      "Every second, each drained pool (health, stamina, mana) recovers 12% of max — burn cannot harm you (no tick damage, no DEF loss, though the status still shows), and every second spent burned stirs +1 spirit stack",
      "Parried, dodged, reflected or immunity-ignored moves, fully negated spells, or hits on burned enemies stir your spirit: +10% speed, attack speed, attack and magic for 10s (up to 10 stacks, +100% max), each stack restores 10% max HP",
      "Light + deep arts recharge 2x as fast",
      "Physical attacks crit +15% above the 33% cap (up to 48%)",
    ],
    quansalbar: [
      "Bare-fisted hits (Iron Palm counts) strike 2x as fast with no speed limit; every landed hit can heal 5% max health + stamina (50% chance, never mana)",
      "No single physical hit can take more than half your max health (crits included)",
      "A physical hit taking more than 25% of max health grants 3s of physical immunity — ordinary steel deals nothing while it holds (crits punch through, still capped at half max), but still hardens your shell",
      "Physical hits taken harden shell: +1 layer per chip, up to +4 for heavy hits, +83% armor per layer for 5s, 6 max; spells never harden shell",
    ],
    usaghito: [
      "Nearby allies add 10% of your Luck-above-5 to their own (strongest singer only; 5 Luck lends nothing)",
      "Allies also gain +1 attack, armor, magic armor and magic per your Charm (strongest voice only); you gain +5 per your own Charm instead",
      "Your healing spells mend you + every nearby ally for an extra 20% max health",
    ],
    shin: [
      "Only enemy spells feed hatred: +2 stacks per spell hit (5s each, max 10) — physical hits grant none. Each stack: your spells +20% damage (max 3x), enemy spells hurt 15% less",
      "Carrying any status adds +1 stack per second; each stack has its own timer",
      "From 7 stacks enemy spells stop hurting and mend you instead (up to −50% at 10); crits count half your stacks",
      "Blinded shin never miss; even at 0 stacks, enemy spells hurt you 10% less",
    ],
    wose: [
      "Only parries and crits taken grow bark (3 layers max, 5s each): armor/magic armor 1.5x → 2.25x → 3x, and −30% all damage taken while barked",
      "Every parry heals 30% max health at once and reflects 20% of the blow (skilled rebounds +20% harder, no skills needed)",
      "Standing still roots you: +20% max health per 3s and −20% damage taken (rooted + barked = −50%)",
      "Your stuns last twice as long",
    ],
    succubus: [
      "+6% dodge, always on — blows just slide off (stacks with the civilized succubus allure training)",
    ],
    infernal: [
      "Fire damage YOU deal burns +10% hotter",
    ],
    hellbeast: [
      "Physical blows against you deal −5% damage (stacks with the civilized hellbeast hide)",
    ],
    doom: [
      "+10% damage against foes below half HP — doom always collects",
    ],
    dawn: [
      "Holy damage YOU deal burns +10% hotter",
    ],
    choir: [
      "+6% dodge, always on — blows just slide past the song (stacks with vigilant feathers)",
    ],
    seraph: [
      "Physical blows against you deal −5% damage (stacks with the seraph aegis)",
    ],
    scroll: [
      "+10% damage against foes below half HP — the margins note where it ends",
    ],
  };
  const _escHtml = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // Formatted ability block for HTML panels (creator, codex, profile).
  function raceAbilityHTML(race) {
    try {
      const bullets = RACE_ABILITY_BULLETS[race];
      const nm = RACE_ABILITY_NAME[race];
      if (!nm || !bullets || !bullets.length) return "✨ " + _escHtml((RACE_ABILITY && RACE_ABILITY[race]) || "");
      let h = '<div class="race-ab">✨ <b>' + _escHtml(nm || "Racial ability") + "</b>";
      for (const b of bullets) h += '<div class="race-ab-row">• ' + _escHtml(b) + "</div>";
      return h + "</div>";
    } catch (e) { return ""; }
  }
  // Plain-text ability line for tooltips and text-only panels.
  function raceAbilityText(race) {
    try {
      const bullets = RACE_ABILITY_BULLETS[race];
      const nm = RACE_ABILITY_NAME[race];
      if (!nm || !bullets || !bullets.length) return (RACE_ABILITY && RACE_ABILITY[race]) || "";
      return nm + ": " + bullets.join(" • ");
    } catch (e) { return ""; }
  }
  const RACE_DESC = {
    human: "+1 all stats. Versatile and ambitious. Collective Immunity — every 5s, 33% chance to cleanse ALL statuses from you and nearby allies (when anyone is afflicted) and pass them to EVERY nearby enemy. Your attacks, spells included, deal +20% per status on the victim, +20% more below half HP.",
    werewolf: "+4 Strength, +3 Agility. Nightdwellers with keen claws. Blood Fury — the bloodier the stronger: ≤85% HP +25% speed/ATK + 2.5%/s stamina + 3.5% lifesteal, ≤65% +50% + 5%/s + 5% leech, ≤40% +100% + 10%/s + 7% leech, ≤20% +200% + 15%/s + 9% leech, ≤5% +300% + 35%/s + 14% leech (lifesteal stacks with any other). Blinded werewolves never miss from blindness, and every physical hit deals +5% of the foe's missing HP as bonus damage (spells and status never trigger it).",
    grenouille: "+4 Intellect, +3 Agility. Half-frog spies — slippery and quick. Bog Hunter — +25% damage to slowed or frozen targets (+50% if both), +10% crit vs slowed/frozen (never doubled); every hit on slowed/frozen foes shreds 5% DEF/SDEF for 3s (stacks to 8, never below 60%); hits on slowed/frozen foes grant +25% speed for 3s; hits on slowed foes +2% of remaining HP and frozen +5% of remaining HP bonus (stacks to 7%). Bog Swimmer — while slowed, you move 25% faster instead of slower.",
    kinnatma: "+2 Strength, +2 Intellect, +2 Endurance, +2 Fortitude, −1 Charm. Half-spirit bird martial artists. Spirit Mend — every second, each drained pool (HP, stamina, mana) mends 12% of its maximum; burn cannot harm you (no tick damage, no DEF loss, though the status still shows) and every second spent burned stirs +1 stack; a parried, dodged, reflected or immunity-ignored move, a negated spell, or a hit on a burned enemy stirs the spirit (+10% movement speed, attack speed, ATK and MATK for 10s, stacks 10x up to +100%, each stack restores 10% max HP); shallow + deep arts recharge 2x as fast; physical attacks +15% crit above the 33% cap (up to 48%).",
    quansalbar: "+4 Strength, +3 Endurance. Mantis-shrimp shellpunchers — armored clubs, blunt and unhurried. Shellblitz — unarmed attacks hit 2x as fast, ignoring the speed floor; every landed bare-fisted hit (Iron Palm counts) rolls 50% to restore 5% max HP and stamina (no mana); no single physical hit can take more than half max HP (crits included); a physical hit taking more than 25% max HP grants 3s of physical immunity (ordinary steel deals nothing, crits punch through capped at half max, ignored blows still harden shell); physical blows taken harden the shell (+1 stack per chip, more for heavy blows, 6 max = 6x DEF).",
    usaghito: "+4 Charm, +3 Luck. Bunny folk — quick-footed, silver-tongued, hard to pin down. Lucky Chorus — nearby allies gain 10% of your Luck above 5 on top of their own and gain +1 ATK/DEF/SDEF/MATK per point of your Charm (best singer only, no stacking; you gain +5 per point instead); your healing spells mend you and every nearby ally for an extra 20% max HP.",
    shin: "+9 Intellect, −2 Luck (Luck 3 — below average, as the stories say). Beautiful demonkin with short ridged horns and black sclera — distrusted for the look, feared spellcasters. Arcane of the Hated — ONLY hostile spells kindle stacks (+2 per hit); physical blows grant none; each stack makes their spells hit harder and enemy spells hurt less, stacking to 10; past 7 stacks hostile magic mends them (see ability); carrying any status condition adds +1 stack per second; blinded shin ignore the blind accuracy miss.",
    wose: "+5 Fortitude, +5 Endurance, −3 Agility (Agility 2 — extremely slow). Ancient tree people, patient tanks. Old Bark — only parries and crits taken harden bark in stacks (max 3, 5s each): DEF/SDEF 1.5x at one stack, up to 3x at three, and all damage taken −30% while hardened; each successful parry mends 30% max HP at once and reflects 20% of the blow (no skills needed; skilled rebounds +20%); stuns you inflict last twice as long; standing still drinks from the soil (+20% max HP per 3s) and cuts damage taken 20% while still (both = −50%).",
    succubus: "+4 Charm, +2 Agility. Demon tempters of the hell courts — graceful, silver-tongued, and very hard to hit. Allure — +6% dodge, always on (stacks with civilized allure training).",
    infernal: "+4 Strength, +2 Endurance. Furnace-blooded hell brawlers. Furnace Blood — fire damage you deal burns +10% hotter.",
    hellbeast: "+4 Endurance, +2 Strength. Thick-hided hell shock troops. Beasthide — physical blows against you deal −5% damage (stacks with civilized beasthide).",
    doom: "+3 Strength, +3 Endurance. Juggernauts of the deep hell — slow, unstoppable, and patient. Dread Execution — +10% damage against foes below half HP.",
    dawn: "+4 Intellect, +2 Charm. Radiant angels of the dawn court — serene, golden, burning with morning light. Dawnfire Blood — holy damage you deal burns +10% hotter.",
    choir: "+4 Charm, +2 Agility. Angel choristers — silver-voiced, light-footed, and very hard to hit. Evasive Grace — +6% dodge, always on (stacks with vigilant feathers).",
    seraph: "+4 Endurance, +2 Strength. Dawn-forged seraph shock troops — wings like shields. Seraphward — physical blows against you deal −5% damage (stacks with the aegis).",
    scroll: "+3 Intellect, +3 Endurance. Patient archivists of the cloud libraries — slow, thorough, and final. Final Marginalia — +10% damage against foes below half HP.",
  };
  const RACE_BONUS = {
    human: { str: 1, end: 1, agi: 1, int: 1, cha: 1, luk: 1, for: 1 },
    werewolf: { str: 4, agi: 3 },
    grenouille: { int: 4, agi: 3 },
    kinnatma: { str: 2, int: 2, end: 2, for: 2, cha: -1 },
    quansalbar: { str: 4, end: 3 },
    usaghito: { cha: 4, luk: 3 },
    shin: { int: 9, luk: -2 },
    wose: { for: 5, end: 5, agi: -3 },
    succubus: { cha: 4, agi: 2 },
    infernal: { str: 4, end: 2 },
    hellbeast: { end: 4, str: 2 },
    doom: { end: 3, str: 3 },
    dawn: { int: 4, cha: 2 },
    choir: { cha: 4, agi: 2 },
    seraph: { end: 4, str: 2 },
    scroll: { int: 3, end: 3 },
  };
  // body-label for the creator ("Skin" vs "Fur" ...), and mane-label for hair
  const RACE_BODY_LABEL = { human: "Skin", werewolf: "Fur", grenouille: "Skin", kinnatma: "Plumage", quansalbar: "Shell", usaghito: "Fur", shin: "Skin", wose: "Bark", succubus: "Skin", infernal: "Hide", hellbeast: "Pelt", doom: "Hide", dawn: "Skin", choir: "Skin", seraph: "Hide", scroll: "Skin" };
  const RACE_HAIR_LABEL = { human: "Hair", werewolf: "Mane", grenouille: "Crest", kinnatma: "Crest", quansalbar: "Antennae", usaghito: "Ears", shin: "Hair", wose: "Canopy", succubus: "Hair", infernal: "Mane", hellbeast: "Mane", doom: "Crest", dawn: "Hair", choir: "Mane", seraph: "Crest", scroll: "Tresses" };
  const HAIR_LABEL = { short: "Short", long: "Long", bald: "Bald", ponytail: "Topknot", mohawk: "Ridge", buns: "Twin tufts" };
  // race-flavored color palettes (rolling + creator defaults)
  const RACE_SKINS = {
    human: SKINS,
    werewolf: ["#2a2a33", "#3a3a48", "#4a4a5a", "#1e1e26", "#5a5a6e", "#6e3a3a"],
    grenouille: ["#3a7a8c", "#2f6b5a", "#4a9a8c", "#5ab0a0", "#2a5a7a", "#6ac0a0"],
    kinnatma: ["#f2e7c9", "#e8d5b0", "#d9c9a8", "#c9b896", "#f7f0dd", "#e8c9a0"],
    quansalbar: ["#c93b3b", "#e06a2e", "#a03a2e", "#7a1f1f", "#d95a4a", "#8a2a2a"],
    usaghito: ["#f2e7e7", "#e8d5d5", "#d9c9c9", "#f7f0f0", "#c9a0a0", "#8a6a6a"],
    shin: ["#e8c9d8", "#d9a0c0", "#c98ab0", "#f2d8e8", "#b07a98", "#8a5a78"],
    wose: ["#5a3a22", "#6b4a2a", "#4a2f1a", "#7a5a33", "#3a5a2a", "#556b2f"],
    succubus: ["#8a4a6a", "#a05a7a", "#6b3a5a", "#c98aa8", "#7a2a4a", "#e8b8d0"],
    infernal: ["#8a3a2a", "#a04a2e", "#6b2a1e", "#c96b3a", "#5a2018", "#e08a4a"],
    hellbeast: ["#3a2a3a", "#4a3a2e", "#2a2a33", "#5a4a3a", "#6b3a3a", "#1e1e26"],
    doom: ["#2a2a3a", "#3a3a4a", "#1e1e26", "#4a4a5a", "#5a2a3a", "#3a2a4a"],
    dawn: ["#f2d8a8", "#e8c088", "#d9a868", "#f7e8c8", "#c99858", "#fff2d8"],
    choir: ["#f2c8d8", "#e8a8c0", "#d998b0", "#f7d8e4", "#c988a0", "#e8b8d0"],
    seraph: ["#e8d8b0", "#d9c090", "#c9a878", "#f2e8d0", "#a88858", "#e8c988"],
    scroll: ["#d8c8e8", "#c0a8d8", "#a890c8", "#e8d8f2", "#9880b8", "#b8a0d8"],
  };
  const RACE_MANES = {
    human: HAIR_COLORS,
    werewolf: ["#1a1a22", "#2e2e2e", "#4a4a5a", "#6b4226", "#8a8a92", "#a03a2e", "#c9c9d4"],
    grenouille: ["#2f6b5a", "#3a7a8c", "#7ac0a0", "#c9d96a", "#e8e4d8", "#2a5a7a"],
    kinnatma: ["#c93b3b", "#e06a2e", "#e8a93d", "#f2e7c9", "#a03a2e", "#7a1f1f", "#ffd93d"],
    quansalbar: ["#2fd4c0", "#7fd4ff", "#e8a93d", "#c93b3b", "#f2e7c9", "#111111"],
    usaghito: ["#2e2e2e", "#e8e4d8", "#d9a0b8", "#8a5a6a", "#f2c9d4", "#6b4226"],
    shin: ["#1a1a22", "#2e2e3a", "#4a1a3a", "#e8e4f0", "#8a2a5a", "#3a2a5a"],
    wose: ["#2f6b2a", "#3a7a3a", "#4a9a3a", "#6bc06a", "#8a6b3a", "#c9d96a"],
    succubus: ["#1a1a22", "#3a1a3a", "#8a2a5a", "#e8e4f0", "#c93bff", "#5a2a5a"],
    infernal: ["#1a1a1a", "#c93b1e", "#e06a2e", "#ffd93d", "#7a1f1f", "#e8a93d"],
    hellbeast: ["#1a1a22", "#3a2a2a", "#5a4a3a", "#8a2a2a", "#c9c9d4", "#6b3a3a"],
    doom: ["#111118", "#2a2a3a", "#4a1a3a", "#8a8a92", "#5a2a5a", "#3a2a4a"],
    dawn: ["#e8a93d", "#ffd93d", "#fff2b0", "#c9862e", "#8a5a1e", "#f2e7c9"],
    choir: ["#e8a8c0", "#c93b8f", "#f2d8e4", "#8a2a5a", "#ffd8e8", "#d95a9a"],
    seraph: ["#e8d5b0", "#c9a860", "#8a6a30", "#fff2d0", "#5a4a28", "#f2e7c9"],
    scroll: ["#3a2a5a", "#5a4a7a", "#2e2e3e", "#e8e4f0", "#7a6a9a", "#1a1a22"],
  };
  const RACE_EYES = {
    human: EYE_COLORS,
    werewolf: ["#c93b3b", "#ff6b3b", "#e8a93d", "#111111", "#7a1f1f", "#e8e4d8"],
    grenouille: ["#111111", "#3a2a1a", "#c9d96a", "#e8a93d", "#2a4a6a"],
    kinnatma: ["#2f6b3a", "#c93b3b", "#111111", "#e8a93d", "#2a4a6a", "#7a1f1f"],
    quansalbar: ["#e8a93d", "#ffd93d", "#c93b3b", "#111111", "#2a4a6a"],
    usaghito: ["#2a4a6a", "#6a9ae8", "#c93b3b", "#111111", "#7a1f1f", "#2f6b3a"],
    shin: ["#c93bff", "#ff3bd4", "#7a2bff", "#e8a93d", "#ff3b3b", "#9adcff"],
    wose: ["#7ac02a", "#c9d96a", "#e8a93d", "#2f6b2a", "#111111"],
    succubus: ["#ff3bd4", "#c93bff", "#ffd93d", "#ff3b3b", "#111111", "#e8e4f0"],
    infernal: ["#ff6b1e", "#ffd93d", "#ff3b1e", "#111111", "#e8a93d", "#7a1f1f"],
    hellbeast: ["#ffd93d", "#ff3b1e", "#111111", "#c93b3b", "#e8a93d"],
    doom: ["#c93bff", "#7a2bff", "#ff3b3b", "#111111", "#e8e4d8"],
    dawn: ["#e8a93d", "#ffd93d", "#c9862e", "#111111", "#fff2b0"],
    choir: ["#c93b8f", "#ff6ab0", "#7a2bff", "#111111", "#e8a93d"],
    seraph: ["#ffd93d", "#ff9a1e", "#111111", "#e8a93d", "#fff2d0"],
    scroll: ["#7a2bff", "#3a2a9a", "#111111", "#e8e4f0", "#c93bff"],
  };
  // Outfits are NPC role visuals the hero can borrow. "adventurer" = classic hero.
  const OUTFITS = [
    "adventurer", "villager", "guard", "warrior", "samurai", "hunter", "rogue",
    "ninja", "thief",
    "mage", "scholar", "healer", "cleric", "herbalist", "priest", "blacksmith",
    "runesmith", "tidewarden", "merchant", "innkeeper", "maid", "bard", "fisher",
    "farmer", "miner",
    "monarch", "noble", "knight", "chancellor", "highpriest", "marshal",
    "guildmaster", "magistrate", "harbormaster", "dockworker",
    "desert_nomad", "steppe_rider", "mesa_shaman", "frost_skald",
  ];
  const OUTFIT_LABEL = {
    adventurer: "Adventurer (classic)", villager: "Villager", guard: "Guard",
    warrior: "Warrior", samurai: "Samurai", hunter: "Hunter", rogue: "Rogue",
    ninja: "Ninja", thief: "Thief",
    mage: "Mage", scholar: "Scholar", healer: "Healer", cleric: "Cleric",
    herbalist: "Herbalist", priest: "Priest", blacksmith: "Blacksmith",
    runesmith: "Runesmith", tidewarden: "Tidewarden", merchant: "Merchant",
    innkeeper: "Innkeeper", maid: "Maid", bard: "Bard", fisher: "Fisher", farmer: "Farmer",
    miner: "Miner",
    monarch: "Monarch", noble: "Noble", knight: "Knight", chancellor: "Chancellor",
    highpriest: "High Priest", marshal: "Marshal", guildmaster: "Guildmaster",
    magistrate: "Magistrate", harbormaster: "Harbormaster", dockworker: "Dockworker",
    desert_nomad: "Desert Nomad", steppe_rider: "Steppe Rider",
    mesa_shaman: "Mesa Shaman", frost_skald: "Frost Skald",
    dawn_angel: "Dawn Angel", choir_angel: "Choir Angel",
    seraph_guard: "Seraph Guard", scroll_angel: "Scroll Angel",
    angel_guard: "Angel Guard", angel_merchant: "Angel Merchant",
    angel_priest: "Angel Priest", heavendweller: "Heavendweller",
  };
  // Fixed body baseline (was: creator Build/Torso sliders, since removed).
  // Bodies always render slim-long: 12px wide, 16 tall.
  function isHex(s) { return typeof s === "string" && /^#[0-9a-fA-F]{6}$/.test(s); }
  function pick(arr, fb) {
    if (!Array.isArray(arr) || !arr.length) return fb;
    return arr[(Math.random() * arr.length) | 0];
  }
  function defaultAppearance() {
    return { skin: SKINS[0], hairStyle: "short", hairColor: HAIR_COLORS[0], eyeColor: EYE_COLORS[0], outfit: "adventurer", accessory: "none", race: "human" };
  }
  // Which demon kind a civilized role IS (a civilized succubus is a
  // succubus in every dimension — role-kind mapping beats every roll).
  const DEMON_KIND_FOR_ROLE = {
    civilized_succubus: "succubus", civilized_infernal: "infernal",
    civilized_hellbeast: "hellbeast", civilized_doom: "doom",
    "mistress of pride": "succubus", "mistress of envy": "succubus",
    "mistress of greed": "succubus", "mistress of gluttony": "succubus",
    "mistress of lust": "succubus", "mistress of sloth": "succubus",
    "mistress of wrath": "succubus",
  };
  // Which angel kind a civilized role IS (a dawn angel is a dawn in every
  // dimension — same rule, dawn side).
  const ANGEL_KIND_FOR_ROLE = {
    dawn_angel: "dawn", choir_angel: "choir",
    seraph_guard: "seraph", scroll_angel: "scroll",
  };
  // Hell birth pool: the four kinds + a tenth of shin (demonkin belong in
  // hell too). Surf races never roll here.
  function rollHellRace(role) {
    try {
      const kind = (role && DEMON_KIND_FOR_ROLE[role]) || null;
      if (kind) return kind;
      const r = Math.random();
      if (r < 0.30) return "succubus";
      if (r < 0.55) return "infernal";
      if (r < 0.80) return "hellbeast";
      if (r < 0.90) return "doom";
      return "shin";
    } catch (e) { return "succubus"; }
  }
  // Heaven birth pool: the four kinds, nothing else. No surf race belongs
  // in heaven — every heaven birth is an angel (dawn brightest, scrolls rarest).
  function rollHeavenRace(role) {
    try {
      const kind = (role && ANGEL_KIND_FOR_ROLE[role]) || null;
      if (kind) return kind;
      const r = Math.random();
      if (r < 0.30) return "dawn";
      if (r < 0.55) return "choir";
      if (r < 0.80) return "seraph";
      return "scroll";
    } catch (e) { return "dawn"; }
  }
  function rollRace() {
    const r = Math.random();
    return r < 0.56 ? "human" : r < 0.63 ? "werewolf" : r < 0.70 ? "grenouille" : r < 0.77 ? "kinnatma" : r < 0.84 ? "quansalbar" : r < 0.90 ? "usaghito" : r < 0.95 ? "shin" : "wose";
  }
  // Base village mix behind rollRace (shares that sum to 100), kept here so
  // role affinities below multiply the same mix instead of drifting from it.
  const BASE_RACE_W = { human: 56, werewolf: 7, grenouille: 7, kinnatma: 7, quansalbar: 7, usaghito: 6, shin: 5, wose: 5 };
  // Role x race compatibility: which bodies suit which callings. Values are
  // multipliers on the base mix (soft biases — every race stays possible
  // everywhere, lore never hard-locks). Reasoning per group:
  // - holy (priest/cleric/healer/...): human versatility + usaghito Lucky
  //   Chorus (Charm aura + healing-spell warren mend) are the born menders;
  //   Blood Fury / Arcane of the Hated suit them poorly.
  // - hunter/wild (hunter/adventurer/riders): werewolf Blood Fury is the
  //   tracker/stalker engine; kinnatma Spirit Mend keeps roamers going.
  // - scholar/caster (scholar/tidewarden/frost_skald/runesmith/mage):
  //   shin +9 INT + Arcane of the Hated and grenouille +4 INT + Bog Hunter
  //   (slow/freeze synergy) are the born casters; tidewarden/frost_skald
  //   lean grenouille (water/cold), mesa_shaman leans kinnatma (spirit).
  // - guard (guard/knight/marshal/...): wose Old Bark + quansalbar Shellblitz
  //   are the born walls, werewolf fury the born shock troops.
  // - social (merchant/noble/bard/...): usaghito +4 Charm + Lucky Chorus
  //   voices are the born faces; humans the versatile remainder.
  // - water/labor (fisher/farmer/miner/...): grenouille for the wet work,
  //   wose patience + quansalbar strength for the heavy work.
  // - demon (civilized hell roles): shin demonkin fit the blood.
  // Roles without an entry (villager/slave/unemployed/heavendweller/...)
  // roll the plain base mix for background variety.
  const ROLE_RACE_AFFINITY = {
    healer: { human: 2.5, usaghito: 5, kinnatma: 1.3, grenouille: 0.8, wose: 0.8, quansalbar: 0.6, werewolf: 0.5, shin: 0.5 },
    priest: { human: 2.5, usaghito: 5, kinnatma: 1.3, grenouille: 0.8, wose: 0.8, quansalbar: 0.6, werewolf: 0.5, shin: 0.5 },
    cleric: { human: 2.5, usaghito: 5, kinnatma: 1.3, grenouille: 0.8, wose: 0.8, quansalbar: 0.6, werewolf: 0.5, shin: 0.5 },
    highpriest: { human: 2.5, usaghito: 5, kinnatma: 1.3, grenouille: 0.8, wose: 0.8, quansalbar: 0.6, werewolf: 0.5, shin: 0.5 },
    herbalist: { human: 2.5, usaghito: 5, kinnatma: 1.3, grenouille: 0.8, wose: 0.8, quansalbar: 0.6, werewolf: 0.5, shin: 0.5 },
    angel_priest: { human: 2.5, usaghito: 5, kinnatma: 1.3, grenouille: 0.8, wose: 0.8, quansalbar: 0.6, werewolf: 0.5, shin: 0.5 },
    hunter: { werewolf: 6, human: 0.7, grenouille: 1.6, kinnatma: 1.5, quansalbar: 0.7, wose: 0.8, usaghito: 0.8, shin: 0.4 },
    adventurer: { werewolf: 6, human: 0.8, kinnatma: 1.6, grenouille: 1, quansalbar: 1, wose: 0.9, usaghito: 0.8, shin: 0.5 },
    steppe_rider: { werewolf: 6, human: 0.8, kinnatma: 1.6, grenouille: 1, quansalbar: 1, wose: 0.9, usaghito: 0.8, shin: 0.5 },
    desert_nomad: { werewolf: 6, human: 0.8, kinnatma: 1.6, grenouille: 1, quansalbar: 1, wose: 0.9, usaghito: 0.8, shin: 0.5 },
    warrior: { werewolf: 3, human: 1, quansalbar: 1.8, kinnatma: 1.8, wose: 1, grenouille: 0.8, usaghito: 0.8, shin: 0.4 },
    thief: { werewolf: 3, human: 1, quansalbar: 1.8, kinnatma: 1.8, wose: 1, grenouille: 0.8, usaghito: 0.8, shin: 0.4 },
    ninja: { werewolf: 3, human: 1, quansalbar: 1.8, kinnatma: 1.8, wose: 1, grenouille: 0.8, usaghito: 0.8, shin: 0.4 },
    rogue: { werewolf: 3, human: 1, quansalbar: 1.8, kinnatma: 1.8, wose: 1, grenouille: 0.8, usaghito: 0.8, shin: 0.4 },
    samurai: { kinnatma: 3, human: 1.2, werewolf: 1.5, quansalbar: 1.5, wose: 1, grenouille: 0.8, usaghito: 0.8, shin: 0.5 },
    scholar: { shin: 5, grenouille: 5, human: 0.6, kinnatma: 1.3, usaghito: 0.7, werewolf: 0.4, quansalbar: 0.4, wose: 0.5 },
    mage: { shin: 5, grenouille: 5, human: 0.6, kinnatma: 1.3, usaghito: 0.7, werewolf: 0.4, quansalbar: 0.4, wose: 0.5 },
    tidewarden: { grenouille: 5, shin: 3, human: 0.6, kinnatma: 1.2, quansalbar: 0.8, wose: 0.8, usaghito: 0.8, werewolf: 0.5 },
    frost_skald: { grenouille: 4, shin: 3, human: 0.6, wose: 1.5, kinnatma: 1, werewolf: 0.8, quansalbar: 0.6, usaghito: 0.6 },
    mesa_shaman: { kinnatma: 3, human: 1.2, usaghito: 1.5, wose: 1.5, grenouille: 1, werewolf: 0.8, quansalbar: 0.8, shin: 0.6 },
    runesmith: { shin: 2.5, human: 1.2, wose: 1.8, quansalbar: 1.5, kinnatma: 1, grenouille: 1, werewolf: 0.6, usaghito: 0.6 },
    guard: { wose: 3, quansalbar: 3, human: 1, werewolf: 2, kinnatma: 1, grenouille: 0.7, usaghito: 0.7, shin: 0.4 },
    knight: { wose: 3, quansalbar: 3, human: 1, werewolf: 2, kinnatma: 1, grenouille: 0.7, usaghito: 0.7, shin: 0.4 },
    marshal: { wose: 3, quansalbar: 3, human: 1, werewolf: 2, kinnatma: 1, grenouille: 0.7, usaghito: 0.7, shin: 0.4 },
    hell_guard: { wose: 3, quansalbar: 3, human: 1, werewolf: 2, kinnatma: 1, grenouille: 0.7, usaghito: 0.7, shin: 0.4 },
    angel_guard: { wose: 3, quansalbar: 3, human: 1, werewolf: 2, kinnatma: 1, grenouille: 0.7, usaghito: 0.7, shin: 0.4 },
    merchant: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    innkeeper: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    noble: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    monarch: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    chancellor: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    magistrate: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    guildmaster: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    harbormaster: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    maid: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    hell_merchant: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    angel_merchant: { human: 2, usaghito: 2.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.8, werewolf: 0.7, shin: 0.7 },
    bard: { usaghito: 4, human: 1.5, kinnatma: 1.2, grenouille: 0.8, wose: 0.7, quansalbar: 0.7, werewolf: 0.7, shin: 0.6 },
    fisher: { grenouille: 2.5, human: 1.2, quansalbar: 1.5, wose: 1, kinnatma: 1, usaghito: 0.8, werewolf: 0.8, shin: 0.7 },
    dockworker: { grenouille: 2.5, human: 1.2, quansalbar: 1.5, wose: 1, kinnatma: 1, usaghito: 0.8, werewolf: 0.8, shin: 0.7 },
    farmer: { wose: 3, quansalbar: 2, human: 1.2, werewolf: 1.2, kinnatma: 1, grenouille: 0.8, usaghito: 0.8, shin: 0.5 },
    miner: { wose: 3, quansalbar: 2, human: 1.2, werewolf: 1.2, kinnatma: 1, grenouille: 0.8, usaghito: 0.8, shin: 0.5 },
    blacksmith: { wose: 3, quansalbar: 2, human: 1.2, werewolf: 1.2, kinnatma: 1, grenouille: 0.8, usaghito: 0.8, shin: 0.5 },
    // civilized demon + angel kinds need no affinity row — KIND_FOR_ROLE pins
    // them to their kind in every dimension before any roll happens.
    hell_priest: { shin: 3, human: 1.5, usaghito: 1.5, kinnatma: 1, grenouille: 0.8, wose: 0.8, quansalbar: 0.7, werewolf: 0.7 },
  };
  // Role-aware race roll: base mix x the role's affinity row, weighted pick.
  // Unknown roles (or a broken row) fall back to the plain base mix.
  function rollRaceForRole(role) {
    try {
      // civilized demons + angels are their kind everywhere, no rolling at all
      const kind = (role && DEMON_KIND_FOR_ROLE[role]) || (role && ANGEL_KIND_FOR_ROLE[role]) || null;
      if (kind) return kind;
      const aff = (role && ROLE_RACE_AFFINITY[role]) || null;
      if (!aff) return rollRace();
      let total = 0;
      const entries = [];
      for (const r of RACES) {
        let m = 1;
        try { if (aff[r] != null && isFinite(+aff[r]) && (+aff[r]) > 0) m = +aff[r]; } catch (e) { m = 1; }
        const w = (BASE_RACE_W[r] || 0) * m;
        if (w > 0) { entries.push([r, w]); total += w; }
      }
      if (!(total > 0) || !entries.length) return rollRace();
      let x = Math.random() * total;
      for (const [r, w] of entries) { x -= w; if (x <= 0) return r; }
      return entries[entries.length - 1][0];
    } catch (e) { return rollRace(); }
  }
  function sanitize(app, fallbackRole) {
    const d = defaultAppearance();
    try {
      if (!app || typeof app !== "object") {
        if (typeof app === "string" && OUTFITS.includes(app)) d.outfit = app;
        else if (fallbackRole && OUTFITS.includes(fallbackRole) && fallbackRole !== "adventurer") d.outfit = fallbackRole;
        return d;
      }
      // accept packed wire keys too; legacy build/torso (bd/tl, build/torso)
      // from old saves/clients are dropped, never stored or forwarded.
      const g = (k, pk) => (app[k] !== undefined ? app[k] : app[pk]);
      const skin = g("skin", "sk"), hs = g("hairStyle", "hs"), hc = g("hairColor", "hc"),
        ec = g("eyeColor", "ec"), of = g("outfit", "of"), ac = g("accessory", "ac"),
        rc = g("race", "ra");
      return {
        skin: isHex(skin) ? skin : d.skin,
        hairStyle: HAIR_STYLES.includes(hs) ? hs : d.hairStyle,
        hairColor: isHex(hc) ? hc : d.hairColor,
        eyeColor: isHex(ec) ? ec : d.eyeColor,
        outfit: OUTFITS.includes(of) ? of : (OUTFITS.includes(fallbackRole) ? fallbackRole : d.outfit),
        accessory: ACCESSORIES.includes(ac) ? ac : d.accessory,
        race: ALL_RACES.includes(rc) ? rc : d.race,
      };
    } catch (e) { return d; }
  }
  function randomAppearance(role, race, gender) {
    const d = defaultAppearance();
    const rc = ALL_RACES.includes(race) ? race : "human";
    d.race = rc;
    d.skin = pick(RACE_SKINS[rc] || SKINS, d.skin);
    const fem = String(gender || "").toLowerCase() === "female";
    const masc = String(gender || "").toLowerCase() === "male";
    // faces read the sex at a glance: females favor long hair and never
    // grow beards; males favor short cuts and may grow them
    if (fem) d.hairStyle = pick(["long", "long", "ponytail", "buns", "long", "ponytail", "short"], "long");
    else if (masc) d.hairStyle = pick(["short", "short", "mohawk", "bald", "ponytail", "short", "buns"], "short");
    else d.hairStyle = pick(HAIR_STYLES, "short");
    d.hairColor = pick(RACE_MANES[rc] || HAIR_COLORS, d.hairColor);
    d.eyeColor = pick(RACE_EYES[rc] || EYE_COLORS, d.eyeColor);
    if (fem) d.accessory = Math.random() < 0.55 ? "none" : pick(["glasses", "scar", "earring", "circlet", "earring"], "none");
    else d.accessory = Math.random() < 0.55 ? "none" : pick(ACCESSORIES.slice(1), "none");
    if (role && OUTFITS.includes(role)) d.outfit = role;
    return d;
  }
  // NPC variety: outfit stays the role (identity), everything else rolls.
  // Race usually rides along (o.race) so a village can host beastfolk; a bare
  // role call rolls the role-weighted mix (rollRaceForRole: base shares bent
  // by ROLE_RACE_AFFINITY) for compatible background variety. Hell births
  // (dim "hell") roll the demon pool instead — surf races never spawn there.
  // Heaven births (dim "heaven") roll the angel pool instead — surf races
  // never spawn there either.
  // gender (male/female/"") biases hair + accessories so sexes read apart.
  function randomForRole(role, race, gender, dim) {
    let rc = ALL_RACES.includes(race) ? race : null;
    if (!rc) {
      const kind = (role && DEMON_KIND_FOR_ROLE[role]) || (role && ANGEL_KIND_FOR_ROLE[role]) || null;
      if (kind) rc = kind;
      else if (dim === "hell") rc = rollHellRace(role);
      else if (dim === "heaven") rc = rollHeavenRace(role);
      else rc = rollRaceForRole(role);
    }
    return randomAppearance(OUTFITS.includes(role) ? role : "villager", rc, gender);
  }
  function ensure(ent) {
    try {
      if (!ent || typeof ent !== "object") return null;
      ent.appearance = sanitize(ent.appearance || ent.app, ent.role || ent.outfit);
      if (ent.app && !ent.appearance) ent.appearance = sanitize(ent.app);
      try { delete ent.app; } catch (e) {}
      return ent.appearance;
    } catch (e) { return null; }
  }
  // Which race is this entity? Appearance look wins; the stamped npc.race
  // (kept in sync by Entities.syncNpcRace) is the fallback for replicas.
  function raceOf(ent) {
    try {
      if (ent && ent.appearance && typeof ent.appearance === "object" && ALL_RACES.includes(ent.appearance.race)) return ent.appearance.race;
      if (ent && typeof ent.race === "string" && ALL_RACES.includes(ent.race)) return ent.race;
    } catch (e) {}
    return "human";
  }
  // Short display chip: "🐺 Werewolf". Used by party tabs, member panes, inn
  // rosters, chat headers, slave shops and breeding lists so every NPC, party
  // member and slave shows their race the same way.
  function raceTag(ent) {
    try {
      const r = raceOf(ent);
      return `${RACE_ICON[r] || ""} ${(RACE_LABEL[r] || r)}`.trim();
    } catch (e) { return "Human"; }
  }
  function key(app) {
    try {
      const a = sanitize(app);
      return [a.skin, a.hairStyle, a.hairColor, a.eyeColor, a.outfit, a.accessory, a.race].join("|");
    } catch (e) { return "default"; }
  }
  // compact wire form {sk,hs,hc,ec,of,ac,ra} — legacy bd/tl are never sent.
  function pack(app) {
    try {
      const a = sanitize(app);
      return { sk: a.skin, hs: a.hairStyle, hc: a.hairColor, ec: a.eyeColor, of: a.outfit, ac: a.accessory, ra: a.race };
    } catch (e) { return null; }
  }
  function unpack(v) {
    try {
      if (!v || typeof v !== "object") return null;
      return sanitize({ skin: v.sk, hairStyle: v.hs, hairColor: v.hc, eyeColor: v.ec, outfit: v.of, accessory: v.ac, race: v.ra });
    } catch (e) { return null; }
  }
  return {
    SKINS, HAIR_COLORS, EYE_COLORS, HAIR_STYLES, ACCESSORIES, OUTFITS, OUTFIT_LABEL,
    RACES, RACE_LABEL, RACE_ICON, RACE_DESC, RACE_ABILITY, RACE_BONUS,
    DEMON_RACES, ALL_RACES, DEMON_KIND_FOR_ROLE, ANGEL_RACES, ANGEL_KIND_FOR_ROLE,
    RACE_ABILITY_NAME, RACE_ABILITY_BULLETS, raceAbilityHTML, raceAbilityText,
    RACE_BODY_LABEL, RACE_HAIR_LABEL, HAIR_LABEL,
    RACE_SKINS, RACE_MANES, RACE_EYES,
    defaultAppearance, randomAppearance, randomForRole, rollRace, rollRaceForRole, rollHellRace, rollHeavenRace, ROLE_RACE_AFFINITY, raceOf, raceTag, sanitize, ensure, key, pack, unpack,
  };
})();
