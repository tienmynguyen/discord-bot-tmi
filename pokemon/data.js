const TYPE_EMOJI = {
  Normal: "⚪",
  Fire: "🔥",
  Water: "💧",
  Grass: "🌿",
  Electric: "⚡",
  Ice: "❄️",
  Fighting: "🥊",
  Poison: "☠️",
  Ground: "🏜️",
  Flying: "🕊️",
  Psychic: "🔮",
  Ghost: "👻",
  Dragon: "🐉",
  Dark: "🌑",
  Steel: "⚙️",
  Fairy: "✨",
  Rock: "🪨",
};

const TYPE_CHART = {
  Normal: { Rock: 0.5, Steel: 0.5, Ghost: 0 },
  Fire: { Grass: 2, Ice: 2, Steel: 2, Fire: 0.5, Water: 0.5, Rock: 0.5, Dragon: 0.5 },
  Water: { Fire: 2, Ground: 2, Rock: 2, Water: 0.5, Grass: 0.5, Dragon: 0.5 },
  Grass: { Water: 2, Ground: 2, Rock: 2, Fire: 0.5, Grass: 0.5, Poison: 0.5, Flying: 0.5, Dragon: 0.5, Steel: 0.5 },
  Electric: { Water: 2, Flying: 2, Grass: 0.5, Electric: 0.5, Dragon: 0.5, Ground: 0 },
  Ice: { Grass: 2, Ground: 2, Flying: 2, Dragon: 2, Fire: 0.5, Water: 0.5, Ice: 0.5, Steel: 0.5 },
  Fighting: { Normal: 2, Ice: 2, Rock: 2, Dark: 2, Steel: 2, Poison: 0.5, Flying: 0.5, Psychic: 0.5, Fairy: 0.5, Ghost: 0 },
  Poison: { Grass: 2, Fairy: 2, Poison: 0.5, Ground: 0.5, Rock: 0.5, Ghost: 0.5, Steel: 0 },
  Ground: { Fire: 2, Electric: 2, Poison: 2, Rock: 2, Steel: 2, Grass: 0.5, Flying: 0 },
  Flying: { Grass: 2, Fighting: 2, Electric: 0.5, Rock: 0.5, Steel: 0.5 },
  Psychic: { Fighting: 2, Poison: 2, Psychic: 0.5, Steel: 0.5, Dark: 0 },
  Ghost: { Psychic: 2, Ghost: 2, Dark: 0.5, Normal: 0 },
  Dragon: { Dragon: 2, Steel: 0.5, Fairy: 0 },
  Dark: { Psychic: 2, Ghost: 2, Fighting: 0.5, Dark: 0.5, Fairy: 0.5 },
  Steel: { Ice: 2, Rock: 2, Fairy: 2, Fire: 0.5, Water: 0.5, Electric: 0.5, Steel: 0.5 },
  Fairy: { Fighting: 2, Dragon: 2, Dark: 2, Fire: 0.5, Poison: 0.5, Steel: 0.5 },
  Rock: { Fire: 2, Ice: 2, Flying: 2, Fighting: 0.5, Ground: 0.5, Steel: 0.5 },
};

const MOVES = {
  tackle: { id: "tackle", name: "Tackle", type: "Normal", power: 45, acc: 100 },
  quick_attack: { id: "quick_attack", name: "Quick Attack", type: "Normal", power: 50, acc: 100 },
  body_slam: { id: "body_slam", name: "Body Slam", type: "Normal", power: 85, acc: 100 },
  hyper_beam: { id: "hyper_beam", name: "Hyper Beam", type: "Normal", power: 130, acc: 90 },
  judgment: { id: "judgment", name: "Judgment", type: "Normal", power: 135, acc: 100 },
  vine_whip: { id: "vine_whip", name: "Vine Whip", type: "Grass", power: 50, acc: 100 },
  razor_leaf: { id: "razor_leaf", name: "Razor Leaf", type: "Grass", power: 65, acc: 95 },
  leaf_blade: { id: "leaf_blade", name: "Leaf Blade", type: "Grass", power: 95, acc: 100 },
  solar_beam: { id: "solar_beam", name: "Solar Beam", type: "Grass", power: 115, acc: 95 },
  ember: { id: "ember", name: "Ember", type: "Fire", power: 50, acc: 100 },
  flamethrower: { id: "flamethrower", name: "Flamethrower", type: "Fire", power: 90, acc: 100 },
  blaze_kick: { id: "blaze_kick", name: "Blaze Kick", type: "Fire", power: 95, acc: 95 },
  fire_blast: { id: "fire_blast", name: "Fire Blast", type: "Fire", power: 115, acc: 85 },
  water_gun: { id: "water_gun", name: "Water Gun", type: "Water", power: 50, acc: 100 },
  surf: { id: "surf", name: "Surf", type: "Water", power: 90, acc: 100 },
  water_shuriken: { id: "water_shuriken", name: "Water Shuriken", type: "Water", power: 95, acc: 100 },
  hydro_pump: { id: "hydro_pump", name: "Hydro Pump", type: "Water", power: 115, acc: 85 },
  thunder_shock: { id: "thunder_shock", name: "Thunder Shock", type: "Electric", power: 50, acc: 100 },
  thunderbolt: { id: "thunderbolt", name: "Thunderbolt", type: "Electric", power: 90, acc: 100 },
  thunder: { id: "thunder", name: "Thunder", type: "Electric", power: 115, acc: 80 },
  ice_beam: { id: "ice_beam", name: "Ice Beam", type: "Ice", power: 90, acc: 100 },
  blizzard: { id: "blizzard", name: "Blizzard", type: "Ice", power: 115, acc: 80 },
  karate_chop: { id: "karate_chop", name: "Karate Chop", type: "Fighting", power: 60, acc: 100 },
  aura_sphere: { id: "aura_sphere", name: "Aura Sphere", type: "Fighting", power: 90, acc: 100 },
  close_combat: { id: "close_combat", name: "Close Combat", type: "Fighting", power: 120, acc: 95 },
  sludge_bomb: { id: "sludge_bomb", name: "Sludge Bomb", type: "Poison", power: 90, acc: 100 },
  earthquake: { id: "earthquake", name: "Earthquake", type: "Ground", power: 100, acc: 100 },
  air_slash: { id: "air_slash", name: "Air Slash", type: "Flying", power: 80, acc: 95 },
  dragon_ascent: { id: "dragon_ascent", name: "Dragon Ascent", type: "Flying", power: 125, acc: 95 },
  confusion: { id: "confusion", name: "Confusion", type: "Psychic", power: 55, acc: 100 },
  psychic: { id: "psychic", name: "Psychic", type: "Psychic", power: 95, acc: 100 },
  psystrike: { id: "psystrike", name: "Psystrike", type: "Psychic", power: 120, acc: 100 },
  shadow_ball: { id: "shadow_ball", name: "Shadow Ball", type: "Ghost", power: 85, acc: 100 },
  shadow_force: { id: "shadow_force", name: "Shadow Force", type: "Ghost", power: 120, acc: 95 },
  dragon_claw: { id: "dragon_claw", name: "Dragon Claw", type: "Dragon", power: 85, acc: 100 },
  roar_of_time: { id: "roar_of_time", name: "Roar of Time", type: "Dragon", power: 130, acc: 90 },
  outrage: { id: "outrage", name: "Outrage", type: "Dragon", power: 120, acc: 95 },
  crunch: { id: "crunch", name: "Crunch", type: "Dark", power: 85, acc: 100 },
  dark_pulse: { id: "dark_pulse", name: "Dark Pulse", type: "Dark", power: 95, acc: 100 },
  flash_cannon: { id: "flash_cannon", name: "Flash Cannon", type: "Steel", power: 85, acc: 100 },
  meteor_mash: { id: "meteor_mash", name: "Meteor Mash", type: "Steel", power: 105, acc: 95 },
  moonblast: { id: "moonblast", name: "Moonblast", type: "Fairy", power: 95, acc: 100 },
  rock_slide: { id: "rock_slide", name: "Rock Slide", type: "Rock", power: 80, acc: 95 },
};

const ITEM_SPRITE_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items";

const BALLS = {
  pokeball: { id: "pokeball", name: "🔴 Poké Ball", price: 50, mult: 1.0, img: `${ITEM_SPRITE_BASE}/poke-ball.png`, desc: "Tỉ lệ bắt cơ bản (x1.0)" },
  greatball: { id: "greatball", name: "🔵 Great Ball", price: 150, mult: 1.6, img: `${ITEM_SPRITE_BASE}/great-ball.png`, desc: "Tỉ lệ bắt khá cao (x1.6)" },
  ultraball: { id: "ultraball", name: "🟡 Ultra Ball", price: 350, mult: 2.5, img: `${ITEM_SPRITE_BASE}/ultra-ball.png`, desc: "Tỉ lệ bắt cực cao (x2.5)" },
  masterball: { id: "masterball", name: "🟣 Master Ball", price: 2500, mult: 999, img: `${ITEM_SPRITE_BASE}/master-ball.png`, desc: "Bắt chắc chắn 100% mọi Pokémon!" },
};

const ITEMS = {
  rare_candy: { id: "rare_candy", name: "🍬 Rare Candy", price: 180, img: `${ITEM_SPRITE_BASE}/rare-candy.png`, desc: "Tăng ngay +1 Level cho Pokémon (có thể kích hoạt tiến hóa!)" },
  hyper_potion: { id: "hyper_potion", name: "🧪 Hyper Potion", price: 90, img: `${ITEM_SPRITE_BASE}/hyper-potion.png`, desc: "Hồi 55% HP tối đa ngay trong trận đấu Gym" },
  mega_stone: { id: "mega_stone", name: "💎 Mega Stone", price: 1200, img: `${ITEM_SPRITE_BASE}/charizardite-x.png`, desc: "Tiến hóa Mega vĩnh viễn cho Pokémon đủ điều kiện!" },
};

const RARITY_INFO = {
  common: { label: "Phổ thông", color: 0x94a3b8, weight: 49 },
  uncommon: { label: "Ít gặp", color: 0x22c55e, weight: 28 },
  rare: { label: "Hiếm", color: 0x3b82f6, weight: 14 },
  epic: { label: "Cực hiếm", color: 0xa855f7, weight: 7 },
  legendary: { label: "Huyền thoại", color: 0xf59e0b, weight: 2 },
  mega: { label: "Tiến hóa Mega", color: 0xec4899, weight: 0 },
};

const MEGA_MAP = {
  3: 10033,    // Venusaur -> Mega Venusaur
  6: 10034,    // Charizard -> Mega Charizard X
  9: 10036,    // Blastoise -> Mega Blastoise
  94: 10038,   // Gengar -> Mega Gengar
  130: 10041,  // Gyarados -> Mega Gyarados
  150: 10044,  // Mewtwo -> Mega Mewtwo Y
  282: 10051,  // Gardevoir -> Mega Gardevoir
  445: 10058,  // Garchomp -> Mega Garchomp
  448: 10059,  // Lucario -> Mega Lucario
  384: 10079,  // Rayquaza -> Mega Rayquaza
};

const POKEMON_LIST = [
  // Gen 1 Starters & Evolutions
  { id: 1, name: "Bulbasaur", types: ["Grass", "Poison"], rarity: "uncommon", base: { hp: 45, atk: 49, def: 49, spd: 45 }, catchRate: 0.45, evolveTo: 2, evolveLv: 16, moves: ["tackle", "vine_whip", "razor_leaf", "sludge_bomb"] },
  { id: 2, name: "Ivysaur", types: ["Grass", "Poison"], rarity: "rare", base: { hp: 60, atk: 62, def: 63, spd: 60 }, catchRate: 0.28, evolveTo: 3, evolveLv: 32, moves: ["vine_whip", "razor_leaf", "sludge_bomb", "solar_beam"] },
  { id: 3, name: "Venusaur", types: ["Grass", "Poison"], rarity: "epic", base: { hp: 80, atk: 82, def: 83, spd: 80 }, catchRate: 0.16, moves: ["razor_leaf", "sludge_bomb", "solar_beam", "earthquake"] },

  { id: 4, name: "Charmander", types: ["Fire"], rarity: "uncommon", base: { hp: 39, atk: 52, def: 43, spd: 65 }, catchRate: 0.45, evolveTo: 5, evolveLv: 16, moves: ["tackle", "ember", "quick_attack", "flamethrower"] },
  { id: 5, name: "Charmeleon", types: ["Fire"], rarity: "rare", base: { hp: 58, atk: 64, def: 58, spd: 80 }, catchRate: 0.28, evolveTo: 6, evolveLv: 36, moves: ["ember", "flamethrower", "dragon_claw", "fire_blast"] },
  { id: 6, name: "Charizard", types: ["Fire", "Flying"], rarity: "epic", base: { hp: 78, atk: 84, def: 78, spd: 100 }, catchRate: 0.16, moves: ["flamethrower", "air_slash", "dragon_claw", "fire_blast"] },

  { id: 7, name: "Squirtle", types: ["Water"], rarity: "uncommon", base: { hp: 44, atk: 48, def: 65, spd: 43 }, catchRate: 0.45, evolveTo: 8, evolveLv: 16, moves: ["tackle", "water_gun", "surf", "ice_beam"] },
  { id: 8, name: "Wartortle", types: ["Water"], rarity: "rare", base: { hp: 59, atk: 63, def: 80, spd: 58 }, catchRate: 0.28, evolveTo: 9, evolveLv: 36, moves: ["water_gun", "surf", "ice_beam", "hydro_pump"] },
  { id: 9, name: "Blastoise", types: ["Water"], rarity: "epic", base: { hp: 79, atk: 83, def: 100, spd: 78 }, catchRate: 0.16, moves: ["surf", "ice_beam", "flash_cannon", "hydro_pump"] },

  { id: 25, name: "Pikachu", types: ["Electric"], rarity: "uncommon", base: { hp: 35, atk: 55, def: 40, spd: 90 }, catchRate: 0.5, evolveTo: 26, evolveLv: 22, moves: ["quick_attack", "thunder_shock", "thunderbolt", "thunder"] },
  { id: 26, name: "Raichu", types: ["Electric"], rarity: "rare", base: { hp: 60, atk: 90, def: 55, spd: 110 }, catchRate: 0.25, moves: ["quick_attack", "thunderbolt", "aura_sphere", "thunder"] },

  // Gen 3 Hoenn Starters
  { id: 252, name: "Treecko", types: ["Grass"], rarity: "uncommon", base: { hp: 40, atk: 45, def: 35, spd: 70 }, catchRate: 0.45, evolveTo: 254, evolveLv: 24, moves: ["quick_attack", "vine_whip", "leaf_blade", "dragon_claw"] },
  { id: 254, name: "Sceptile", types: ["Grass"], rarity: "epic", base: { hp: 70, atk: 85, def: 65, spd: 120 }, catchRate: 0.16, moves: ["leaf_blade", "dragon_claw", "solar_beam", "earthquake"] },
  { id: 255, name: "Torchic", types: ["Fire"], rarity: "uncommon", base: { hp: 45, atk: 60, def: 40, spd: 45 }, catchRate: 0.45, evolveTo: 257, evolveLv: 24, moves: ["quick_attack", "ember", "blaze_kick", "flamethrower"] },
  { id: 257, name: "Blaziken", types: ["Fire", "Fighting"], rarity: "epic", base: { hp: 80, atk: 120, def: 70, spd: 80 }, catchRate: 0.16, moves: ["blaze_kick", "close_combat", "fire_blast", "aura_sphere"] },
  { id: 258, name: "Mudkip", types: ["Water"], rarity: "uncommon", base: { hp: 50, atk: 70, def: 50, spd: 40 }, catchRate: 0.45, evolveTo: 260, evolveLv: 24, moves: ["tackle", "water_gun", "surf", "earthquake"] },
  { id: 260, name: "Swampert", types: ["Water", "Ground"], rarity: "epic", base: { hp: 100, atk: 110, def: 90, spd: 60 }, catchRate: 0.16, moves: ["surf", "earthquake", "ice_beam", "hydro_pump"] },

  // Gen 6 Greninja
  { id: 656, name: "Froakie", types: ["Water"], rarity: "uncommon", base: { hp: 41, atk: 56, def: 40, spd: 71 }, catchRate: 0.45, evolveTo: 658, evolveLv: 26, moves: ["quick_attack", "water_gun", "water_shuriken", "dark_pulse"] },
  { id: 658, name: "Greninja", types: ["Water", "Dark"], rarity: "epic", base: { hp: 72, atk: 95, def: 67, spd: 122 }, catchRate: 0.15, moves: ["water_shuriken", "dark_pulse", "ice_beam", "hydro_pump"] },

  // Classic Evolutions
  { id: 39, name: "Jigglypuff", types: ["Normal", "Fairy"], rarity: "common", base: { hp: 115, atk: 45, def: 20, spd: 20 }, catchRate: 0.65, evolveTo: 40, evolveLv: 20, moves: ["tackle", "body_slam", "moonblast", "hyper_beam"] },
  { id: 40, name: "Wigglytuff", types: ["Normal", "Fairy"], rarity: "uncommon", base: { hp: 140, atk: 70, def: 45, spd: 45 }, catchRate: 0.35, moves: ["body_slam", "moonblast", "ice_beam", "hyper_beam"] },
  { id: 58, name: "Growlithe", types: ["Fire"], rarity: "common", base: { hp: 55, atk: 70, def: 45, spd: 60 }, catchRate: 0.6, evolveTo: 59, evolveLv: 24, moves: ["tackle", "ember", "crunch", "flamethrower"] },
  { id: 59, name: "Arcanine", types: ["Fire"], rarity: "rare", base: { hp: 90, atk: 110, def: 80, spd: 95 }, catchRate: 0.25, moves: ["quick_attack", "flamethrower", "crunch", "fire_blast"] },
  { id: 63, name: "Abra", types: ["Psychic"], rarity: "common", base: { hp: 25, atk: 20, def: 15, spd: 90 }, catchRate: 0.65, evolveTo: 64, evolveLv: 16, moves: ["confusion", "psychic", "shadow_ball", "tackle"] },
  { id: 64, name: "Kadabra", types: ["Psychic"], rarity: "uncommon", base: { hp: 40, atk: 35, def: 30, spd: 105 }, catchRate: 0.35, evolveTo: 65, evolveLv: 32, moves: ["confusion", "psychic", "shadow_ball", "aura_sphere"] },
  { id: 65, name: "Alakazam", types: ["Psychic"], rarity: "epic", base: { hp: 55, atk: 50, def: 45, spd: 120 }, catchRate: 0.18, moves: ["psychic", "shadow_ball", "aura_sphere", "hyper_beam"] },
  { id: 66, name: "Machop", types: ["Fighting"], rarity: "common", base: { hp: 70, atk: 80, def: 50, spd: 35 }, catchRate: 0.6, evolveTo: 67, evolveLv: 18, moves: ["tackle", "karate_chop", "rock_slide", "close_combat"] },
  { id: 67, name: "Machoke", types: ["Fighting"], rarity: "uncommon", base: { hp: 80, atk: 100, def: 70, spd: 45 }, catchRate: 0.35, evolveTo: 68, evolveLv: 34, moves: ["karate_chop", "rock_slide", "earthquake", "close_combat"] },
  { id: 68, name: "Machamp", types: ["Fighting"], rarity: "epic", base: { hp: 90, atk: 130, def: 80, spd: 55 }, catchRate: 0.18, moves: ["karate_chop", "rock_slide", "earthquake", "close_combat"] },
  { id: 92, name: "Gastly", types: ["Ghost", "Poison"], rarity: "common", base: { hp: 30, atk: 35, def: 30, spd: 80 }, catchRate: 0.6, evolveTo: 93, evolveLv: 18, moves: ["confusion", "shadow_ball", "sludge_bomb", "tackle"] },
  { id: 93, name: "Haunter", types: ["Ghost", "Poison"], rarity: "uncommon", base: { hp: 45, atk: 50, def: 45, spd: 95 }, catchRate: 0.35, evolveTo: 94, evolveLv: 32, moves: ["shadow_ball", "sludge_bomb", "psychic", "thunderbolt"] },
  { id: 94, name: "Gengar", types: ["Ghost", "Poison"], rarity: "epic", base: { hp: 60, atk: 65, def: 60, spd: 110 }, catchRate: 0.18, moves: ["shadow_ball", "sludge_bomb", "psychic", "thunderbolt"] },
  { id: 129, name: "Magikarp", types: ["Water"], rarity: "common", base: { hp: 20, atk: 10, def: 55, spd: 80 }, catchRate: 0.85, evolveTo: 130, evolveLv: 20, moves: ["tackle", "water_gun", "quick_attack", "tackle"] },
  { id: 130, name: "Gyarados", types: ["Water", "Flying"], rarity: "epic", base: { hp: 95, atk: 125, def: 79, spd: 81 }, catchRate: 0.18, moves: ["surf", "crunch", "ice_beam", "hydro_pump"] },

  // Eeveelutions
  { id: 133, name: "Eevee", types: ["Normal"], rarity: "uncommon", base: { hp: 55, atk: 55, def: 50, spd: 55 }, catchRate: 0.5, evolveTo: 700, evolveLv: 22, moves: ["tackle", "quick_attack", "body_slam", "shadow_ball"] },
  { id: 134, name: "Vaporeon", types: ["Water"], rarity: "rare", base: { hp: 130, atk: 65, def: 60, spd: 65 }, catchRate: 0.25, moves: ["water_gun", "surf", "ice_beam", "hydro_pump"] },
  { id: 135, name: "Jolteon", types: ["Electric"], rarity: "rare", base: { hp: 65, atk: 65, def: 60, spd: 130 }, catchRate: 0.25, moves: ["quick_attack", "thunder_shock", "thunderbolt", "thunder"] },
  { id: 136, name: "Flareon", types: ["Fire"], rarity: "rare", base: { hp: 65, atk: 130, def: 60, spd: 65 }, catchRate: 0.25, moves: ["quick_attack", "flamethrower", "crunch", "fire_blast"] },
  { id: 196, name: "Espeon", types: ["Psychic"], rarity: "rare", base: { hp: 65, atk: 65, def: 60, spd: 110 }, catchRate: 0.24, moves: ["confusion", "psychic", "shadow_ball", "moonblast"] },
  { id: 197, name: "Umbreon", types: ["Dark"], rarity: "rare", base: { hp: 95, atk: 65, def: 110, spd: 65 }, catchRate: 0.24, moves: ["quick_attack", "crunch", "dark_pulse", "shadow_ball"] },
  { id: 700, name: "Sylveon", types: ["Fairy"], rarity: "rare", base: { hp: 95, atk: 65, def: 65, spd: 60 }, catchRate: 0.24, moves: ["quick_attack", "moonblast", "shadow_ball", "psychic"] },

  // Pseudo-Legendaries & Fan Favorites
  { id: 131, name: "Lapras", types: ["Water", "Ice"], rarity: "rare", base: { hp: 130, atk: 85, def: 80, spd: 60 }, catchRate: 0.25, moves: ["surf", "ice_beam", "thunderbolt", "blizzard"] },
  { id: 143, name: "Snorlax", types: ["Normal"], rarity: "rare", base: { hp: 160, atk: 110, def: 65, spd: 30 }, catchRate: 0.22, moves: ["body_slam", "crunch", "earthquake", "hyper_beam"] },
  { id: 212, name: "Scizor", types: ["Steel"], rarity: "rare", base: { hp: 70, atk: 130, def: 100, spd: 65 }, catchRate: 0.24, moves: ["quick_attack", "flash_cannon", "air_slash", "close_combat"] },
  { id: 447, name: "Riolu", types: ["Fighting"], rarity: "uncommon", base: { hp: 40, atk: 70, def: 40, spd: 60 }, catchRate: 0.45, evolveTo: 448, evolveLv: 22, moves: ["quick_attack", "karate_chop", "aura_sphere", "crunch"] },
  { id: 448, name: "Lucario", types: ["Fighting", "Steel"], rarity: "epic", base: { hp: 70, atk: 110, def: 70, spd: 90 }, catchRate: 0.18, moves: ["aura_sphere", "flash_cannon", "dragon_claw", "close_combat"] },
  { id: 147, name: "Dratini", types: ["Dragon"], rarity: "rare", base: { hp: 41, atk: 64, def: 45, spd: 50 }, catchRate: 0.35, evolveTo: 148, evolveLv: 25, moves: ["tackle", "dragon_claw", "surf", "thunderbolt"] },
  { id: 148, name: "Dragonair", types: ["Dragon"], rarity: "epic", base: { hp: 61, atk: 84, def: 65, spd: 70 }, catchRate: 0.2, evolveTo: 149, evolveLv: 40, moves: ["dragon_claw", "ice_beam", "thunderbolt", "outrage"] },
  { id: 149, name: "Dragonite", types: ["Dragon", "Flying"], rarity: "epic", base: { hp: 91, atk: 134, def: 95, spd: 80 }, catchRate: 0.14, moves: ["dragon_claw", "air_slash", "earthquake", "outrage"] },
  { id: 280, name: "Ralts", types: ["Psychic", "Fairy"], rarity: "common", base: { hp: 28, atk: 25, def: 25, spd: 40 }, catchRate: 0.65, evolveTo: 282, evolveLv: 24, moves: ["confusion", "moonblast", "psychic", "thunderbolt"] },
  { id: 282, name: "Gardevoir", types: ["Psychic", "Fairy"], rarity: "epic", base: { hp: 68, atk: 65, def: 65, spd: 80 }, catchRate: 0.18, moves: ["psychic", "moonblast", "shadow_ball", "thunderbolt"] },
  { id: 373, name: "Salamence", types: ["Dragon", "Flying"], rarity: "epic", base: { hp: 95, atk: 135, def: 80, spd: 100 }, catchRate: 0.14, moves: ["dragon_claw", "air_slash", "flamethrower", "outrage"] },
  { id: 376, name: "Metagross", types: ["Steel", "Psychic"], rarity: "epic", base: { hp: 80, atk: 135, def: 130, spd: 70 }, catchRate: 0.14, moves: ["meteor_mash", "psychic", "earthquake", "flash_cannon"] },
  { id: 443, name: "Gible", types: ["Dragon", "Ground"], rarity: "rare", base: { hp: 58, atk: 70, def: 45, spd: 42 }, catchRate: 0.35, evolveTo: 445, evolveLv: 35, moves: ["tackle", "dragon_claw", "earthquake", "crunch"] },
  { id: 445, name: "Garchomp", types: ["Dragon", "Ground"], rarity: "epic", base: { hp: 108, atk: 130, def: 95, spd: 102 }, catchRate: 0.14, moves: ["dragon_claw", "earthquake", "crunch", "outrage"] },
  { id: 248, name: "Tyranitar", types: ["Rock", "Dark"], rarity: "epic", base: { hp: 100, atk: 134, def: 110, spd: 61 }, catchRate: 0.14, moves: ["rock_slide", "crunch", "earthquake", "hyper_beam"] },
  { id: 635, name: "Hydreigon", types: ["Dark", "Dragon"], rarity: "epic", base: { hp: 92, atk: 105, def: 90, spd: 98 }, catchRate: 0.14, moves: ["dark_pulse", "dragon_claw", "flamethrower", "outrage"] },

  // Legendaries & Mythicals
  { id: 144, name: "Articuno", types: ["Ice", "Flying"], rarity: "legendary", base: { hp: 90, atk: 85, def: 100, spd: 85 }, catchRate: 0.09, moves: ["ice_beam", "air_slash", "blizzard", "hyper_beam"] },
  { id: 145, name: "Zapdos", types: ["Electric", "Flying"], rarity: "legendary", base: { hp: 90, atk: 90, def: 85, spd: 100 }, catchRate: 0.09, moves: ["thunderbolt", "air_slash", "thunder", "hyper_beam"] },
  { id: 146, name: "Moltres", types: ["Fire", "Flying"], rarity: "legendary", base: { hp: 90, atk: 100, def: 90, spd: 90 }, catchRate: 0.09, moves: ["flamethrower", "air_slash", "fire_blast", "solar_beam"] },
  { id: 150, name: "Mewtwo", types: ["Psychic"], rarity: "legendary", base: { hp: 106, atk: 110, def: 90, spd: 130 }, catchRate: 0.07, moves: ["psychic", "aura_sphere", "shadow_ball", "psystrike"] },
  { id: 151, name: "Mew", types: ["Psychic"], rarity: "legendary", base: { hp: 100, atk: 100, def: 100, spd: 100 }, catchRate: 0.1, moves: ["psychic", "moonblast", "aura_sphere", "thunderbolt"] },
  { id: 249, name: "Lugia", types: ["Psychic", "Flying"], rarity: "legendary", base: { hp: 106, atk: 90, def: 130, spd: 110 }, catchRate: 0.07, moves: ["psychic", "air_slash", "hydro_pump", "ice_beam"] },
  { id: 384, name: "Rayquaza", types: ["Dragon", "Flying"], rarity: "legendary", base: { hp: 105, atk: 150, def: 90, spd: 95 }, catchRate: 0.06, moves: ["dragon_claw", "dragon_ascent", "outrage", "hyper_beam"] },
  { id: 483, name: "Dialga", types: ["Steel", "Dragon"], rarity: "legendary", base: { hp: 100, atk: 120, def: 120, spd: 90 }, catchRate: 0.06, moves: ["flash_cannon", "roar_of_time", "thunder", "aura_sphere"] },
  { id: 487, name: "Giratina", types: ["Ghost", "Dragon"], rarity: "legendary", base: { hp: 150, atk: 100, def: 120, spd: 90 }, catchRate: 0.06, moves: ["shadow_force", "dragon_claw", "aura_sphere", "outrage"] },
  { id: 491, name: "Darkrai", types: ["Dark"], rarity: "legendary", base: { hp: 70, atk: 90, def: 90, spd: 125 }, catchRate: 0.08, moves: ["dark_pulse", "shadow_ball", "ice_beam", "thunderbolt"] },
  { id: 493, name: "Arceus", types: ["Normal"], rarity: "legendary", base: { hp: 120, atk: 120, def: 120, spd: 120 }, catchRate: 0.05, moves: ["judgment", "earthquake", "ice_beam", "fire_blast"] },

  // Mega Evolutions (via Mega Stone)
  { id: 10033, slug: "venusaur-mega", name: "Mega Venusaur", types: ["Grass", "Poison"], rarity: "mega", base: { hp: 80, atk: 100, def: 123, spd: 80 }, catchRate: 0.05, moves: ["razor_leaf", "sludge_bomb", "solar_beam", "earthquake"] },
  { id: 10034, slug: "charizard-megax", name: "Mega Charizard X", types: ["Fire", "Dragon"], rarity: "mega", base: { hp: 78, atk: 130, def: 111, spd: 100 }, catchRate: 0.05, moves: ["flamethrower", "dragon_claw", "outrage", "fire_blast"] },
  { id: 10036, slug: "blastoise-mega", name: "Mega Blastoise", types: ["Water"], rarity: "mega", base: { hp: 79, atk: 103, def: 120, spd: 78 }, catchRate: 0.05, moves: ["surf", "aura_sphere", "ice_beam", "hydro_pump"] },
  { id: 10038, slug: "gengar-mega", name: "Mega Gengar", types: ["Ghost", "Poison"], rarity: "mega", base: { hp: 60, atk: 65, def: 80, spd: 130 }, catchRate: 0.05, moves: ["shadow_ball", "sludge_bomb", "psychic", "thunderbolt"] },
  { id: 10041, slug: "gyarados-mega", name: "Mega Gyarados", types: ["Water", "Dark"], rarity: "mega", base: { hp: 95, atk: 155, def: 109, spd: 81 }, catchRate: 0.05, moves: ["surf", "crunch", "dark_pulse", "hydro_pump"] },
  { id: 10044, slug: "mewtwo-megay", name: "Mega Mewtwo Y", types: ["Psychic"], rarity: "mega", base: { hp: 106, atk: 150, def: 70, spd: 140 }, catchRate: 0.04, moves: ["psystrike", "aura_sphere", "shadow_ball", "ice_beam"] },
  { id: 10051, slug: "gardevoir-mega", name: "Mega Gardevoir", types: ["Psychic", "Fairy"], rarity: "mega", base: { hp: 68, atk: 85, def: 65, spd: 100 }, catchRate: 0.05, moves: ["moonblast", "psychic", "shadow_ball", "thunderbolt"] },
  { id: 10058, slug: "garchomp-mega", name: "Mega Garchomp", types: ["Dragon", "Ground"], rarity: "mega", base: { hp: 108, atk: 170, def: 115, spd: 92 }, catchRate: 0.05, moves: ["dragon_claw", "earthquake", "crunch", "outrage"] },
  { id: 10059, slug: "lucario-mega", name: "Mega Lucario", types: ["Fighting", "Steel"], rarity: "mega", base: { hp: 70, atk: 145, def: 88, spd: 112 }, catchRate: 0.05, moves: ["aura_sphere", "meteor_mash", "close_combat", "dragon_claw"] },
  { id: 10079, slug: "rayquaza-mega", name: "Mega Rayquaza", types: ["Dragon", "Flying"], rarity: "mega", base: { hp: 105, atk: 180, def: 100, spd: 115 }, catchRate: 0.03, moves: ["dragon_ascent", "outrage", "earthquake", "hyper_beam"] },
];

const GYM_LEADERS = [
  {
    name: "Brock (Gym Đá)",
    badge: "🪨 Huy hiệu Đá",
    rewardXu: 90,
    rewardXp: 100,
    team: [
      { dexId: 66, level: 9 },
      { dexId: 443, level: 11 },
      { dexId: 248, level: 13 },
    ],
  },
  {
    name: "Misty (Gym Nước)",
    badge: "💧 Huy hiệu Nước",
    rewardXu: 120,
    rewardXp: 140,
    team: [
      { dexId: 8, level: 15 },
      { dexId: 134, level: 17 },
      { dexId: 131, level: 19 },
    ],
  },
  {
    name: "Lt. Surge (Gym Điện)",
    badge: "⚡ Huy hiệu Sấm",
    rewardXu: 150,
    rewardXp: 180,
    team: [
      { dexId: 25, level: 21 },
      { dexId: 135, level: 23 },
      { dexId: 26, level: 25 },
    ],
  },
  {
    name: "Erika (Gym Cỏ)",
    badge: "🌿 Huy hiệu Cầu Vồng",
    rewardXu: 180,
    rewardXp: 220,
    team: [
      { dexId: 2, level: 27 },
      { dexId: 254, level: 29 },
      { dexId: 3, level: 31 },
    ],
  },
  {
    name: "Sabrina (Gym Tâm Linh)",
    badge: "🔮 Huy hiệu Đầm Lầy",
    rewardXu: 220,
    rewardXp: 270,
    team: [
      { dexId: 196, level: 33 },
      { dexId: 282, level: 35 },
      { dexId: 65, level: 37 },
    ],
  },
  {
    name: "Lance (Tứ Đại Thiên Vương)",
    badge: "🐉 Huy hiệu Rồng",
    rewardXu: 290,
    rewardXp: 350,
    team: [
      { dexId: 130, level: 41 },
      { dexId: 373, level: 43 },
      { dexId: 149, level: 45 },
    ],
  },
  {
    name: "Cynthia (Quán Quân Sinnoh)",
    badge: "🖤 Huy hiệu Sinnoh",
    rewardXu: 400,
    rewardXp: 460,
    team: [
      { dexId: 448, level: 49 },
      { dexId: 131, level: 51 },
      { dexId: 10058, level: 53 },
    ],
  },
  {
    name: "Red (Huyền Thoại Đỉnh Núi Bạc)",
    badge: "👑 Huy hiệu Vô Địch",
    rewardXu: 600,
    rewardXp: 650,
    team: [
      { dexId: 10034, level: 58 },
      { dexId: 143, level: 60 },
      { dexId: 10044, level: 63 },
    ],
  },
];

function getSpecies(dexId) {
  return POKEMON_LIST.find((p) => p.id === Number(dexId)) || null;
}

function findSpeciesByQuery(q) {
  const clean = String(q || "").trim().toLowerCase();
  if (!clean) return null;
  if (/^\d+$/.test(clean)) return getSpecies(Number(clean));
  return POKEMON_LIST.find((p) => p.name.toLowerCase().includes(clean)) || null;
}

function getSpriteUrl(dexId, shiny = false) {
  if (shiny) {
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${dexId}.png`;
  }
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexId}.png`;
}

function getAnimatedUrl(speciesOrId, shiny = false, back = false) {
  const sp = typeof speciesOrId === "object" ? speciesOrId : getSpecies(speciesOrId);
  if (!sp) return getSpriteUrl(Number(speciesOrId) || 25, shiny);
  const slug = sp.slug || sp.name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const folder = back
    ? shiny
      ? "ani-back-shiny"
      : "ani-back"
    : shiny
    ? "ani-shiny"
    : "ani";
  return `https://play.pokemonshowdown.com/sprites/${folder}/${slug}.gif`;
}

function getTypeEffectiveness(moveType, defenderTypes) {
  const row = TYPE_CHART[moveType] || {};
  let mult = 1;
  for (const dt of defenderTypes) {
    if (row[dt] !== undefined) mult *= row[dt];
  }
  return mult;
}

function rollWildSpecies() {
  const r = Math.random() * 100;
  let acc = 0;
  let chosenRarity = "common";
  for (const [rar, info] of Object.entries(RARITY_INFO)) {
    if (info.weight <= 0) continue;
    acc += info.weight;
    if (r <= acc) {
      chosenRarity = rar;
      break;
    }
  }
  const pool = POKEMON_LIST.filter((p) => p.rarity === chosenRarity);
  return pool[Math.floor(Math.random() * pool.length)] || POKEMON_LIST[0];
}

module.exports = {
  TYPE_EMOJI,
  TYPE_CHART,
  MOVES,
  BALLS,
  ITEMS,
  RARITY_INFO,
  MEGA_MAP,
  POKEMON_LIST,
  GYM_LEADERS,
  getSpecies,
  findSpeciesByQuery,
  getSpriteUrl,
  getAnimatedUrl,
  getTypeEffectiveness,
  rollWildSpecies,
};
