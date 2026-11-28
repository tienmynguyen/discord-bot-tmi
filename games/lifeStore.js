const fs = require("fs");
const path = require("path");
const { getDB, connectMongo } = require("../database/mongo");

const localPath = path.join(__dirname, "..", "data", "life_profiles.json");

const SEEDS = {
  lua: { id: "lua", name: "🌾 Lúa", cost: 20, sell: 45, growMs: 5 * 60 * 1000 },
  dau: { id: "dau", name: "🍓 Dâu Tây", cost: 60, sell: 145, growMs: 20 * 60 * 1000 },
  saurieng: { id: "saurieng", name: "🍈 Sầu Riêng", cost: 150, sell: 360, growMs: 60 * 60 * 1000 },
  vang: { id: "vang", name: "🌟 Cây Vàng", cost: 400, sell: 960, growMs: 3 * 60 * 60 * 1000 },
};

const RODS = [
  { level: 1, name: "🎋 Cần Tre", price: 0, luck: 0 },
  { level: 2, name: "🪝 Cần Sắt", price: 300, luck: 0.12 },
  { level: 3, name: "⚡ Cần Titan", price: 1200, luck: 0.25 },
  { level: 4, name: "🔱 Đinh Ba Thần Biển", price: 3500, luck: 0.42 },
];

const FISH_TIERS = [
  { rarity: "🗑️ Rác", weight: 15, items: [{ name: "Chiếc ủng rách", val: 5 }, { name: "Lon nước ngọt", val: 8 }] },
  { rarity: "🐟 Thường", weight: 50, items: [{ name: "Cá Rô", val: 25 }, { name: "Cá Chép", val: 38 }] },
  { rarity: "🐠 Hiếm", weight: 23, items: [{ name: "Cá Hồi", val: 85 }, { name: "Cá Ngừ Đại Dương", val: 125 }] },
  { rarity: "🦈 Sử Thi", weight: 9, items: [{ name: "Cá Mập Trắng", val: 260 }, { name: "Bạch Tuộc Khổng Lồ", val: 360 }] },
  { rarity: "🐉 Huyền Thoại", weight: 3, items: [{ name: "Cá Voi Vàng", val: 750 }, { name: "Rồng Biển Cổ Đại", val: 1200 }] },
];

async function getCol() {
  let db = getDB();
  if (!db && process.env.MONGODB_URI) {
    db = await connectMongo();
  }
  return db ? db.collection("life_profiles") : null;
}

function loadLocal() {
  if (!fs.existsSync(localPath)) return {};
  try {
    const raw = fs.readFileSync(localPath, "utf8").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocal(data) {
  fs.mkdirSync(path.dirname(localPath), { recursive: true });
  fs.writeFileSync(localPath, JSON.stringify(data, null, 2));
}

function defaultProfile(userId) {
  return {
    userId,
    plots: [null, null, null, null], // 4 ô đất ban đầu
    rodLevel: 1,
    fishBag: { count: 0, totalValue: 0 },
    bestFish: null,
    totalCaught: 0,
  };
}

async function getLifeProfile(userId) {
  const col = await getCol();
  if (col) {
    const doc = await col.findOne({ _id: userId });
    if (doc) return { ...defaultProfile(userId), ...doc };
    const created = defaultProfile(userId);
    await col.insertOne({ _id: userId, ...created });
    return created;
  }

  const all = loadLocal();
  if (!all[userId]) {
    all[userId] = defaultProfile(userId);
    saveLocal(all);
  }
  return { ...defaultProfile(userId), ...all[userId] };
}

async function saveLifeProfile(profile) {
  const col = await getCol();
  if (col) {
    const { _id, ...rest } = profile;
    await col.updateOne({ _id: profile.userId }, { $set: rest }, { upsert: true });
    return;
  }
  const all = loadLocal();
  all[profile.userId] = profile;
  saveLocal(all);
}

module.exports = {
  SEEDS,
  RODS,
  FISH_TIERS,
  getLifeProfile,
  saveLifeProfile,
};

