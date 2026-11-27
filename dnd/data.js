const RACES = {
  human: {
    id: "human",
    name: "🧑 Nhân Loại",
    desc: "Cân bằng mọi chỉ số (+1 STR, +1 DEX, +1 INT, +1 CHA)",
    bonus: { maxHp: 5, str: 1, dex: 1, int: 1, cha: 1 },
  },
  elf: {
    id: "elf",
    name: "🧝 Tiên Tộc",
    desc: "Tinh anh & phép thuật (+2 DEX, +2 INT)",
    bonus: { maxHp: 0, str: 0, dex: 2, int: 2, cha: 1 },
  },
  dwarf: {
    id: "dwarf",
    name: "🧔 Người Lùn",
    desc: "Bền bỉ & cứng cáp (+2 STR, +15 Máu)",
    bonus: { maxHp: 15, str: 2, dex: 0, int: 0, cha: 0 },
  },
  orc: {
    id: "orc",
    name: "👹 Orc",
    desc: "Sức mạnh hoang dã (+3 STR, +10 Máu, -1 INT)",
    bonus: { maxHp: 10, str: 3, dex: 0, int: -1, cha: 0 },
  },
};

const CLASSES = {
  warrior: {
    id: "warrior",
    name: "⚔️ Chiến Binh",
    desc: "Máu cao, chuyên cận chiến và che chắn đồng đội",
    base: { maxHp: 120, maxMp: 30, str: 5, dex: 2, int: 1, cha: 2 },
  },
  mage: {
    id: "mage",
    name: "🔮 Pháp Sư",
    desc: "Phép thuật hủy diệt, giải mã cổ ngữ và trí tuệ cao",
    base: { maxHp: 85, maxMp: 70, str: 1, dex: 2, int: 6, cha: 2 },
  },
  rogue: {
    id: "rogue",
    name: "🗡️ Đạo Chích",
    desc: "Nhanh nhẹn, phá bẫy, mở khóa và đòn chí mạng",
    base: { maxHp: 95, maxMp: 40, str: 2, dex: 6, int: 2, cha: 3 },
  },
  cleric: {
    id: "cleric",
    name: "✨ Mục Sư",
    desc: "Chữa lành vết thương, trừ tà và ngoại giao tốt",
    base: { maxHp: 105, maxMp: 60, str: 2, dex: 1, int: 4, cha: 5 },
  },
  ranger: {
    id: "ranger",
    name: "🏹 Cung Thủ",
    desc: "Sinh tồn rừng rậm, bắn tỉa chuẩn xác",
    base: { maxHp: 100, maxMp: 40, str: 3, dex: 5, int: 2, cha: 2 },
  },
};

const ITEMS = {
  hp_small: {
    id: "hp_small",
    name: "🧪 Bình Máu Nhỏ",
    price: 40,
    type: "consumable",
    desc: "Hồi 35 HP",
    hpRestore: 35,
  },
  hp_large: {
    id: "hp_large",
    name: "❤️ Bình Máu Lớn",
    price: 90,
    type: "consumable",
    desc: "Hồi 80 HP",
    hpRestore: 80,
  },
  mp_potion: {
    id: "mp_potion",
    name: "💧 Bình Mana",
    price: 50,
    type: "consumable",
    desc: "Hồi 35 MP",
    mpRestore: 35,
  },
  iron_sword: {
    id: "iron_sword",
    name: "🗡️ Kiếm Sắt Rèn",
    price: 250,
    type: "weapon",
    desc: "Trang bị tăng +3 STR",
    statBonus: { str: 3 },
  },
  ancient_staff: {
    id: "ancient_staff",
    name: "🪄 Trượng Cổ Ngữ",
    price: 250,
    type: "weapon",
    desc: "Trang bị tăng +3 INT",
    statBonus: { int: 3 },
  },
  shadow_cloak: {
    id: "shadow_cloak",
    name: "🧥 Áo Choàng Bóng Đêm",
    price: 220,
    type: "armor",
    desc: "Trang bị tăng +2 DEX & +20 MaxHP",
    statBonus: { dex: 2, maxHp: 20 },
  },
};

const CAMPAIGN_PRESETS = [
  "Hầm Ngục Hỏa Long — Con rồng đỏ bị táo bón lâu năm đang gầm rú đòi kho báu, dân làng thuê bạn vào thông hầm.",
  "Rừng Nguyền Rủa — Màn sương đen bốc mùi mắm tôm, nơi lũ Goblin đa cấp dụ lữ khách ký hợp đồng bán thận.",
  "Thành Phố Hơi Nước — Hội đồng giả kim chế nhầm thuốc xổ thành vũ khí hủy diệt, cả thành phố náo loạn.",
  "Đảo Hải Tặc Bóng Ma — Thuyền trưởng ma bị vợ đuổi ra khỏi nhà, đang tìm đồng đội đi nhậu và cướp kho báu.",
];

module.exports = {
  RACES,
  CLASSES,
  ITEMS,
  CAMPAIGN_PRESETS,
};

