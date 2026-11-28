# 龍門武林 Longmen Wulin

An action RPG in the manner of Diablo II, set in the wuxia world of 龍門, playable in the browser (three.js).

- Pick a class:
  - **劍客**: sword-qi, whirlwind blade, lightfoot dash.
  - **槍俠**: thrust, sweeping arc, charge.
  - **暗器**: a fan of darts, poison darts, smoke escape.
- Fight through 黃沙古道:
  - bandit camps (sabres, spears, dart-throwers);
  - packs of 山魈;
  - hopping 殭屍 in an old battlefield's graves;
  - fox spirits that cast from afar;
  - at the end, the 牛魔王 (charges and stomps).
  - Champions roll affixes (強壯、迅捷、狂暴、冰寒、烈焰、石膚).
- Loot drops white, blue, yellow and gold (unique), with random affixes. Whatever you wear shows on your body: the
  armour's garment and dye, the weapon in hand.
- Also: a 60-slot pack and a 120-slot storehouse (the chest beside the inn), a potion belt, a town shop and smith, the 回城符 (town portal), levels with stat and skill
  points, an automap, and saving in the browser.
- **自動練功 / 自動撿寶** (Z to switch on, O for settings): the hero fights the nearest enemies in range, using skills by
  the situation (area skills on crowds, ranged ones at a distance, poison on the unpoisoned). It drinks potions below
  the set thresholds and picks up the rarities you choose. When the pack is full or the red potions run out, it uses a
  回城符, sells white and blue gear, puts yellow and gold gear in the storehouse, restocks potions and charms, and walks back through the portal. When an area is
  clear it pushes on to the next camp. A click on the ground takes back control.

**Controls:**

| Action | Keys |
|---|---|
| Move, attack, pick up, talk | Left click (hold to keep walking) |
| Skills (aimed at the cursor) | Q W E, or right click for the selected one |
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

The first map's exit already leads to `longmen_pass`.

Adding the other content works the same way:

- **New enemies:** add a line in `enemies.js`. A monster can reuse a preset in `js/rig/monsters.js`, or be a person
  with random clothes.
- **New skills:** add a line in `classes.js`, choosing one of the skill types (proj, aoe, cone, line, dash, blink).
- **New items:** add lines in `items.js`.

## Licences

The 3D characters and animations are Quaternius's Universal Base Characters, Modular Character Outfits – Fantasy and
Universal Animation Library 1 & 2 (CC0). Everything else (code, weapons, props, buildings, effects) is original. The
code is MIT licensed.
