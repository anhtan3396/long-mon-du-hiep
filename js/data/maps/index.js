// Every map, by id. A new map is a file like desert_road.js (open ground) or wind_cave.js (a cave or a tomb) and a line here;
// exits name the map they lead to.
import desert_road from './desert_road.js?v=4';
import wind_cave from './wind_cave.js?v=1';
import old_tomb from './old_tomb.js?v=1';
import longmen_pass from './longmen_pass.js?v=1';
import bone_cave from './bone_cave.js?v=1';
export const MAPS = { desert_road, wind_cave, old_tomb, longmen_pass, bone_cave };
export const FIRST_MAP = 'desert_road';
