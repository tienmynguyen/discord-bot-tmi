const BACKGROUNDS = {
  lucia: {
    id: "lucia",
    name: "👩‍🎤 Lucia Caminos",
    desc: "Nữ quái bẻ khóa & đấu trí (+2 INT, +2 CHA)",
    hp: 100,
    armor: 40,
    str: 10,
    dex: 12,
    int: 14,
    cha: 14,
  },
  jason: {
    id: "jason",
    name: "🕶️ Jason Duval",
    desc: "Tay súng thiện xạ & quái xế (+2 STR, +2 DEX)",
    hp: 115,
    armor: 50,
    str: 14,
    dex: 14,
    int: 10,
    cha: 10,
  },
  hacker: {
    id: "hacker",
    name: "💻 Netrunner Vice",
    desc: "Hacker hệ thống an ninh & camera (+3 INT, +1 DEX)",
    hp: 95,
    armor: 35,
    str: 8,
    dex: 13,
    int: 16,
    cha: 11,
  },
  enforcer: {
    id: "enforcer",
    name: "💪 Gã Đao Phủ",
    desc: "Trùm bảo kê bến cảng, máu trâu (+3 STR, +1 CHA)",
    hp: 130,
    armor: 60,
    str: 16,
    dex: 10,
    int: 8,
    cha: 12,
  },
};

const ITEMS = {
  medkit: { id: "medkit", name: "🩹 Băng gạc cấp cứu", hp: 40, armor: 0 },
  armor_plate: { id: "armor_plate", name: "🛡️ Tấm Giáp Kevlar", hp: 0, armor: 40 },
  adrenaline: { id: "adrenaline", name: "⚡ Ống Adrenaline", hp: 25, armor: 25 },
};

const SCENARIO_PRESETS = [
  {
    id: "vice_beach",
    label: "🏖️ Đêm Neon Vice Beach",
    setting: "Đêm tiệc neon tại bãi biển Vice Beach: đua xe, cướp siêu xe và đụng độ băng đảng đường phố.",
    banner: "https://commons.wikimedia.org/wiki/Special:FilePath/Ocean_Drive_at_Night_(1).jpg?width=900",
  },
  {
    id: "bank_heist",
    label: "🏦 Cướp Ngân Hàng Leonida",
    setting: "Phi vụ cướp Ngân Hàng Trung Tâm Leonida: bẻ khóa két sắt, đấu súng với SWAT và thoát thân trực thăng.",
    banner: "https://commons.wikimedia.org/wiki/Special:FilePath/Miamiatnightpink.jpg?width=900",
  },
  {
    id: "port_gellhorn",
    label: "⚓ Bến Cảng Port Gellhorn",
    setting: "Bến cảng buôn lậu Port Gellhorn: giao dịch ngầm, đột kích kho hàng và thanh trừng phản đồ.",
    banner: "https://commons.wikimedia.org/wiki/Special:FilePath/Marina_and_city_skyline_at_night,_Miami_Beach,_Florida.jpg?width=900",
  },
  {
    id: "grassrivers",
    label: "🐊 Đầm Lầy Grassrivers",
    setting: "Truy nã 5 sao tại đầm lầy Grassrivers: vượt chốt chặn VCPD, cá sấu khổng lồ và sào huyệt ẩn.",
    banner: "https://commons.wikimedia.org/wiki/Special:FilePath/Everglades_Sunset_Reflected.jpg?width=900",
  },
];

module.exports = {
  BACKGROUNDS,
  ITEMS,
  SCENARIO_PRESETS,
};

