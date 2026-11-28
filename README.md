# 龍門武林 Longmen Wulin

An action RPG in the manner of Diablo II, set in the wuxia world of 龍門, playable in the browser (three.js).

- Join one of six schools (流派) of the Longmen wulin, after the sects of 龍門江湖志. Each has a skill tree of three
  branches of four skills (levels and prerequisites, up to ten ranks each):

  | School | Leader | Weapon | Branches |
  |---|---|---|---|
  | 寒江閣 | 柳寒煙 | sword | 寒江劍法 (sword-qi, sword rain, ten thousand swords), 冰心訣 (frost and freezing), 踏雪身法 (dash, whirlwind, crit) |
  | 暴龍崖 | 冷笑天 | spear | 暴龍槍法 (thrust, sweep, the fire-dragon charge), 龍炎 (fire and burning), 霸體 (charge, war-cry, damage cut) |
  | 幽冥教 | 屠千秋 | darts and poison | 暗器 (fans of darts, piercing nails, 暴雨梨花, 閻王帖), 毒功 (poison), 鬼影 (smoke, dodging, shadow clones) |
  | 龍門刀莊 | 奕叡 | sabre | 龍門刀法 (cleave, blade waves, 龍門斬), 刀盾 (shield bash, rattan shield, thorns), 刀莊心法 (fury, lifesteal) |
  | 千佛寺 | 苦禪 | fists | 羅漢拳 (fists, golden palm, 如來神掌), 金鐘罩 (shields, toughness), 禪心 (lion's roar, healing, finger strikes) |
  | 馭妖宗 | 墨無涯 | fan | 召妖 (summons 山魈, fox spirits, jiangshi, a bull demon), 妖術 (fox-fire, gusts, ghosts), 御妖 (stronger summons) |

  Skill types: projectiles (fans, rings, piercing), area, cone, thrust, dash, blink, blows falling on a spot after a
  warning, timed buffs and shields, healing, summons, passives; frost slows, freezing stops, fire burns, poison eats.
- Fight through 黃沙古道:
  - bandit camps (sabres, spears, dart-throwers);
  - packs of 山魈;
  - hopping 殭屍 in an old battlefield's graves;
  - fox spirits that cast from afar;
  - at the end, the 牛魔王 (charges and stomps).
  - Champions roll affixes (強壯、迅捷、狂暴、冰寒、烈焰、石膚).
- Five maps, linked by exits:
  - 黃沙古道 (240×170 m), with side roads down to two dungeons: 風蝕洞窟 (bats, wolves, the 蝠王) and 古戰場墓穴
    (a tomb of halls and passages; 屍王 calls up 殭屍).
  - 龍門關 beyond the 牛魔王, levels 6–10, with its own town (龍門驛): the 黑風寨 camps, 山魅 that stomp, 血刀門,
    and the 黑風寨主. In the cliffs above it is 白骨洞, where 白骨夫人 throws rings of bone and summons skeletons.
  - Caves and tombs are generated (cellular caverns, or rooms joined by passages), dark and torchlit. The boss waits
    at the far end, and monsters get stronger the further in you go.
- Treasure chests in every area, and a boss chest beside each boss.
- Loot drops white, blue, yellow and gold (unique), with random affixes. Whatever you wear shows on your body: the
  armour's garment and dye, the weapon in hand.
- Also: a 60-slot pack and a 120-slot storehouse (the chest beside the inn), a potion belt, a town shop and smith, the 回城符 (town portal), levels with stat and skill
  points, an automap, and saving in the browser.
- **自動練功 / 自動撿寶** (Z to switch on, O for settings): the hero fights the nearest enemies in range, using skills by
  the situation (area skills on crowds, ranged ones at a distance, poison on the unpoisoned). It drinks potions below
  the set thresholds and picks up the rarities you choose. When the pack is full or the red potions run out, it uses a
  回城符, sells white and blue gear, puts yellow and gold gear in the storehouse, restocks potions and charms, and walks back through the portal. When an area is
  clear it pushes on to the next camp and opens the chests. When the whole map is clear it walks to a place it has not
  been to yet (a cave, a tomb, the next map), no more than a set number of levels above its own, and carries on there.
  A click on the ground takes back control.

**Controls:**

| Action | Keys |
|---|---|
| Move, attack, pick up, talk | Left click (hold to keep walking) |
| Skills (aimed at the cursor) | Q W E R, or right click for the selected one |
| Skill tree | K |
| Potions | 1–4 |
| Inventory / character / automap | I / C / Tab |
| Town portal | T |
| Auto-play on/off, settings | Z, O |
| Close panels | Esc |
| Zoom | Mouse wheel |

## Files

- `js/main.js`: the game: scene, camera, input, loading maps, projectiles, drops, the shop, saving.
- `js/world.js`: builds a map from its data:
  - the ground, road and cliffs;
  - scattered rocks, trees, ruins, tents and graves;
  - the town and its inn, and the boss's lair;
  - exits;
  - the walking grid and A* paths, and the automap.
- `js/actors.js`: the player, enemies (melee, ranged, hopper, boss AI) and townsfolk, and what each kind of skill does.
- `js/items.js`: making items and rolling drops.
- `js/ui.js`: the interface.
- `js/fx.js`: effects.
- `js/auto.js`: 自動練功 and 自動撿寶.
- `js/data/`: everything that is content:
  - `classes.js`: classes and skills;
  - `enemies.js`: enemies and champion affixes;
  - `items.js`: bases, affixes and uniques;
  - `maps/`: the maps.
- `js/rig/`: the character system (one skeleton, modular clothing, weapons, monsters). See the `rig3d` example in
  longmen-quest-2.

## Adding a map

1. Copy `js/data/maps/desert_road.js` to a new file and change it. You can set:
   - id, name, level and seed;
   - size and ground colours, sky and light;
   - the road's points;
   - prop densities;
   - the town and its people;
   - zones (where, how many packs, which enemies);
   - the boss;
   - exits.
2. Import it in `js/data/maps/index.js`.
3. Point an exit of another map at its id.

A dungeon is simpler: copy `wind_cave.js`. `style: 'cave'` or `'tomb'` picks the generator, `bands` place packs by how
far in they are (0 = the entrance, 1 = the far end), and `home` is the map whose town the 回城符 takes you to.
An exit can have `kind: 'cave'` or `'tomb'` (how its entrance looks), a `level` (auto-play won't go more than a set
number of levels above its own), and `back` (where you stand when you come out of it).

Adding the other content works the same way:

- **New enemies:** add a line in `enemies.js`. A monster can reuse a preset in `js/rig/monsters.js`, or be a person
  with random clothes.
- **New skills or schools:** add them to a tree in `classes.js`, choosing one of the skill types (proj, aoe, cone, line,
  dash, blink, rain, buff, heal, summon, passive).
- **New items:** add lines in `items.js`.

## Licences

The 3D characters and animations are Quaternius's Universal Base Characters, Modular Character Outfits – Fantasy and
Universal Animation Library 1 & 2 (CC0). Everything else (code, weapons, props, buildings, effects) is original. The
code is MIT licensed.
