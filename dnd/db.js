const fs = require("fs");
const path = require("path");
const { getDB, connectMongo } = require("../database/mongo");
const { RACES, CLASSES, ITEMS } = require("./data");
const { addBalance } = require("../economy/db");

const charLocalPath = path.join(__dirname, "..", "data", "dnd_characters.json");
const campLocalPath = path.join(__dirname, "..", "data", "dnd_campaigns.json");

async function getCol(name) {
  let db = getDB();
  if (!db && process.env.MONGODB_URI) {
    db = await connectMongo();
  }
  return db ? db.collection(name) : null;
}

function loadJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    const raw = fs.readFileSync(filePath, "utf8").trim();
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function getExpNeeded(level) {
  return level * 100;
}

function createCharacterData(userId, name, raceId, classId) {
  const race = RACES[raceId] || RACES.human;
  const cls = CLASSES[classId] || CLASSES.warrior;

  const maxHp = cls.base.maxHp + (race.bonus.maxHp || 0);
  const maxMp = cls.base.maxMp;

  return {
    userId,
    name,
    raceId: race.id,
    classId: cls.id,
    level: 1,
    exp: 0,
    hp: maxHp,
    maxHp,
    mp: maxMp,
    maxMp,
    str: Math.max(1, cls.base.str + (race.bonus.str || 0)),
    dex: Math.max(1, cls.base.dex + (race.bonus.dex || 0)),
    int: Math.max(1, cls.base.int + (race.bonus.int || 0)),
    cha: Math.max(1, cls.base.cha + (race.bonus.cha || 0)),
    inventory: { hp_small: 2 },
    equipped: { weapon: null, armor: null },
    createdAt: Date.now(),
  };
}

async function getCharacter(userId) {
  const col = await getCol("dnd_characters");
  if (col) {
    return await col.findOne({ _id: userId });
  }
  const all = loadJson(charLocalPath, {});
  return all[userId] || null;
}

async function saveCharacter(char) {
  const col = await getCol("dnd_characters");
  if (col) {
    const { _id, ...rest } = char;
    await col.updateOne(
      { _id: char.userId },
      { $set: rest },
      { upsert: true }
    );
    return char;
  }
  const all = loadJson(charLocalPath, {});
  all[char.userId] = char;
  saveJson(charLocalPath, all);
  return char;
}

async function applyOutcome(userId, { hpDelta = 0, mpDelta = 0, expGain = 0, xuGain = 0, itemId = null }) {
  const char = await getCharacter(userId);
  if (!char) return null;

  char.hp = Math.max(0, Math.min(char.maxHp, char.hp + hpDelta));
  char.mp = Math.max(0, Math.min(char.maxMp, char.mp + mpDelta));

  let leveledUp = false;
  if (expGain > 0) {
    char.exp += expGain;
    while (char.exp >= getExpNeeded(char.level)) {
      char.exp -= getExpNeeded(char.level);
      char.level += 1;
      char.maxHp += 12;
      char.maxMp += 8;
      char.hp = char.maxHp;
      char.mp = char.maxMp;
      char.str += 1;
      char.dex += 1;
      char.int += 1;
      char.cha += 1;
      leveledUp = true;
    }
  }

  // Nếu HP về 0, tự hồi sinh về 30% HP tại trạm nghỉ gần nhất
  let knockedOut = false;
  if (char.hp === 0) {
    knockedOut = true;
    char.hp = Math.max(10, Math.floor(char.maxHp * 0.3));
  }

  if (itemId && ITEMS[itemId]) {
    char.inventory = char.inventory || {};
    char.inventory[itemId] = (char.inventory[itemId] || 0) + 1;
  }

  await saveCharacter(char);

  let newXu = null;
  if (xuGain !== 0) {
    newXu = await addBalance(userId, xuGain);
  }

  return { char, leveledUp, knockedOut, newXu };
}

async function getCampaign(channelId) {
  const col = await getCol("dnd_campaigns");
  if (col) {
    return await col.findOne({ _id: channelId });
  }
  const all = loadJson(campLocalPath, {});
  return all[channelId] || null;
}

async function saveCampaign(campaign) {
  const col = await getCol("dnd_campaigns");
  if (col) {
    const { _id, ...rest } = campaign;
    await col.updateOne(
      { _id: campaign.channelId },
      { $set: rest },
      { upsert: true }
    );
    return campaign;
  }
  const all = loadJson(campLocalPath, {});
  all[campaign.channelId] = campaign;
  saveJson(campLocalPath, all);
  return campaign;
}

async function deleteCampaign(channelId) {
  const col = await getCol("dnd_campaigns");
  if (col) {
    await col.deleteOne({ _id: channelId });
    return;
  }
  const all = loadJson(campLocalPath, {});
  delete all[channelId];
  saveJson(campLocalPath, all);
}

module.exports = {
  getExpNeeded,
  createCharacterData,
  getCharacter,
  saveCharacter,
  applyOutcome,
  getCampaign,
  saveCampaign,
  deleteCampaign,
};

