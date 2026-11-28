const TRAITS = {
  guardian: {
    id: "guardian",
    name: "🛡️ Hộ Vệ",
    thresholds: [2, 4, 6],
    desc: "Tăng Máu tối đa & tạo Giáp đầu trận (+20% / +45% / +80%)",
  },
  warrior: {
    id: "warrior",
    name: "⚔️ Chiến Binh",
    thresholds: [2, 4, 6],
    desc: "Tăng Công & Hút máu (+20 / +45 / +85 ATK)",
  },
  mage: {
    id: "mage",
    name: "🔮 Pháp Sư",
    thresholds: [2, 4, 6],
    desc: "Tăng Sát thương Chiêu (+25% / +60% / +110%) & hồi Mana nhanh",
  },
  ranger: {
    id: "ranger",
    name: "🏹 Xạ Thủ",
    thresholds: [2, 4, 6],
    desc: "Tăng Tốc đánh (+25% / +55% / +100%)",
  },
  assassin: {
    id: "assassin",
    name: "🗡️ Sát Thủ",
    thresholds: [2, 4, 6],
    desc: "Nhảy ra hàng sau, tăng Chí mạng (+20% / +40% / +65%)",
  },
  celestial: {
    id: "celestial",
    name: "✨ Thần Tượng",
    thresholds: [2, 4, 6],
    desc: "Hồi Máu mỗi nhịp cho toàn đội (3% / 7% / 14%)",
  },
};

const CHAMPIONS = [
  // 1 Vàng (4 tướng)
  { id: "garen", name: "Garen", short: "GAR", cost: 1, traits: ["guardian", "warrior"], hp: 650, atk: 52, range: 1, manaMax: 70, sprite: "knight", skill: { name: "Công Lý Demacia", type: "dmg", power: 160 } },
  { id: "ashe", name: "Ashe", short: "ASH", cost: 1, traits: ["ranger", "celestial"], hp: 480, atk: 58, range: 3, manaMax: 60, sprite: "archer", skill: { name: "Đại Băng Tiễn", type: "dmg", power: 170 } },
  { id: "annie", name: "Annie", short: "ANN", cost: 1, traits: ["mage", "guardian"], hp: 520, atk: 45, range: 2, manaMax: 60, sprite: "mage", skill: { name: "Hỏa Cầu", type: "aoe", power: 130 } },
  { id: "khazix", name: "Kha'Zix", short: "KHA", cost: 1, traits: ["assassin", "warrior"], hp: 500, atk: 62, range: 1, manaMax: 50, sprite: "assassin", skill: { name: "Nếm Mùi Sợ Hãi", type: "dmg", power: 185 } },

  // 2 Vàng (4 tướng)
  { id: "braum", name: "Braum", short: "BRA", cost: 2, traits: ["guardian", "celestial"], hp: 820, atk: 50, range: 1, manaMax: 75, sprite: "knight", skill: { name: "Tối Kiên Cường", type: "shield", power: 320 } },
  { id: "zed", name: "Zed", short: "ZED", cost: 2, traits: ["assassin", "warrior"], hp: 620, atk: 74, range: 1, manaMax: 55, sprite: "assassin", skill: { name: "Dấu Ấn Tử Thần", type: "dmg", power: 230 } },
  { id: "lux", name: "Lux", short: "LUX", cost: 2, traits: ["mage", "celestial"], hp: 580, atk: 55, range: 3, manaMax: 70, sprite: "mage", skill: { name: "Cầu Vồng Tối Thượng", type: "aoe", power: 175 } },
  { id: "vayne", name: "Vayne", short: "VAY", cost: 2, traits: ["ranger", "warrior"], hp: 560, atk: 72, range: 3, manaMax: 50, sprite: "archer", skill: { name: "Mũi Tên Bạc", type: "dmg", power: 210 } },

  // 3 Vàng (4 tướng)
  { id: "darius", name: "Darius", short: "DAR", cost: 3, traits: ["warrior", "guardian"], hp: 960, atk: 82, range: 1, manaMax: 70, sprite: "knight", skill: { name: "Máy Chém Noxus", type: "dmg", power: 300 } },
  { id: "katarina", name: "Katarina", short: "KAT", cost: 3, traits: ["assassin", "mage"], hp: 720, atk: 78, range: 1, manaMax: 65, sprite: "assassin", skill: { name: "Bông Sen Tử Thần", type: "aoe", power: 220 } },
  { id: "jinx", name: "Jinx", short: "JNX", cost: 3, traits: ["ranger", "warrior"], hp: 680, atk: 88, range: 3, manaMax: 65, sprite: "archer", skill: { name: "Tên Lửa Đạn Đạo", type: "aoe", power: 215 } },
  { id: "soraka", name: "Soraka", short: "SOR", cost: 3, traits: ["celestial", "mage"], hp: 740, atk: 54, range: 3, manaMax: 70, sprite: "healer", skill: { name: "Tinh Tú Cầu Nguyện", type: "heal", power: 280 } },

  // 4 Vàng (4 tướng)
  { id: "leona", name: "Leona", short: "LEO", cost: 4, traits: ["guardian", "celestial"], hp: 1250, atk: 76, range: 1, manaMax: 80, sprite: "knight", skill: { name: "Thái Dương Hạ San", type: "shield", power: 500 } },
  { id: "ahri", name: "Ahri", short: "AHR", cost: 4, traits: ["mage", "celestial"], hp: 820, atk: 75, range: 3, manaMax: 75, sprite: "mage", skill: { name: "Quả Cầu Ma Thuật", type: "aoe", power: 290 } },
  { id: "jhin", name: "Jhin", short: "JHN", cost: 4, traits: ["ranger", "assassin"], hp: 790, atk: 108, range: 3, manaMax: 60, sprite: "archer", skill: { name: "Sân Khấu Tử Thần", type: "dmg", power: 380 } },
  { id: "akali", name: "Akali", short: "AKA", cost: 4, traits: ["assassin", "warrior"], hp: 840, atk: 102, range: 1, manaMax: 55, sprite: "assassin", skill: { name: "Sát Chiêu Hoàn Hảo", type: "dmg", power: 360 } },

  // 5 Vàng (4 tướng)
  { id: "aurelion", name: "Aurelion", short: "AUR", cost: 5, traits: ["mage", "celestial"], hp: 1050, atk: 95, range: 3, manaMax: 85, sprite: "dragon", skill: { name: "Thiên Thạch Hủy Diệt", type: "aoe", power: 420 } },
  { id: "sett", name: "Sett", short: "SET", cost: 5, traits: ["warrior", "guardian"], hp: 1550, atk: 115, range: 1, manaMax: 80, sprite: "knight", skill: { name: "Hủy Diệt Đấu Trường", type: "aoe", power: 390 } },
  { id: "kaisa", name: "Kai'Sa", short: "KAI", cost: 5, traits: ["ranger", "assassin"], hp: 960, atk: 122, range: 3, manaMax: 65, sprite: "archer", skill: { name: "Cơn Mưa Icathia", type: "aoe", power: 370 } },
  { id: "kayle", name: "Kayle", short: "KAY", cost: 5, traits: ["celestial", "warrior"], hp: 1120, atk: 110, range: 2, manaMax: 70, sprite: "healer", skill: { name: "Thần Linh Định Đoạt", type: "heal", power: 450 } },
];

const ITEMS = {
  ie: { id: "ie", name: "🗡️ Kiếm Vô Cực", short: "IE", atk: 30, crit: 0.25 },
  guinsoo: { id: "guinsoo", name: "⚡ Cuồng Đao", short: "GR", spd: 0.35 },
  thornmail: { id: "thornmail", name: "🛡️ Giáp Gai", short: "TM", hp: 350, reflect: 0.2 },
  rabadon: { id: "rabadon", name: "🔮 Mũ Phù Thủy", short: "DC", ap: 0.45 },
  bt: { id: "bt", name: "🩸 Huyết Kiếm", short: "BT", atk: 20, lifesteal: 0.25 },
  warmog: { id: "warmog", name: "💚 Giáp Máu", short: "WM", hp: 600 },
};

// Tỉ lệ ra tướng bậc [1, 2, 3, 4, 5] theo cấp độ người chơi (Lv 3 -> 9)
const SHOP_ODDS = {
  3: [75, 25, 0, 0, 0],
  4: [55, 30, 15, 0, 0],
  5: [45, 33, 20, 2, 0],
  6: [30, 40, 25, 5, 0],
  7: [19, 35, 35, 10, 1],
  8: [18, 27, 32, 18, 5],
  9: [10, 20, 30, 28, 12],
};

const LEVEL_XP = {
  3: 6,
  4: 10,
  5: 20,
  6: 36,
  7: 56,
  8: 80,
  9: 999,
};

const STAR_MULTIPLIER = {
  1: 1,
  2: 1.8,
  3: 3.2,
};

module.exports = {
  TRAITS,
  CHAMPIONS,
  ITEMS,
  SHOP_ODDS,
  LEVEL_XP,
  STAR_MULTIPLIER,
};

