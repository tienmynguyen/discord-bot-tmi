const fs = require("fs");
const path = require("path");
const { getDB } = require("../database/mongo");
const { BACKGROUNDS } = require("./data");
const { addBalance } = require("../economy/db");

const DATA_DIR = path.join(__dirname, "..", "data");
const CHAR_FILE = path.join(DATA_DIR, "gta_characters.json");
const CAMP_FILE = path.join(DATA_DIR, "gta_campaigns.json");

function ensureFile(file) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, "{}", "utf8");
}

function readJson(file) {
  ensureFile(file);
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) || {};
  } catch {
    return {};
  }
}

function writeJson(file, data) {
  ensureFile(file);
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

function getExpNeeded(level) {
  return level * 100;
}

function createCharacterData(userId, name, bgId) {
  const bg = BACKGROUNDS[bgId] || BACKGROUNDS.lucia;
  return {
    userId,
    name,
    bgId: bg.id,
    bgName: bg.name,
    level: 1,
    exp: 0,
    hp: bg.hp,
    maxHp: bg.hp,
    armor: bg.armor,
    maxArmor: bg.armor,
    wanted: 0,
    cash: 500,
    str: bg.str,
    dex: bg.dex,
    int: bg.int,
    cha: bg.cha,
    inventory: ["medkit", "armor_plate"],
  };
}

async function getCharacter(userId) {
  const db = getDB();
  if (db) {
    return db.collection("gta_characters").findOne({ userId });
  }
  const all = readJson(CHAR_FILE);
  return all[userId] || null;
}

async function saveCharacter(char) {
  const db = getDB();
  if (db) {
    await db.collection("gta_characters").updateOne(
      { userId: char.userId },
      { $set: char },
      { upsert: true }
    );
    return char;
  }
  const all = readJson(CHAR_FILE);
  all[char.userId] = char;
  writeJson(CHAR_FILE, all);
  return char;
}

async function applyOutcome(userId, effects = {}) {
  const char = await getCharacter(userId);
  if (!char) return null;

  char.hp = Math.max(0, Math.min(char.maxHp, (char.hp || 0) + (effects.hpDelta || 0)));
  char.armor = Math.max(0, Math.min(char.maxArmor, (char.armor || 0) + (effects.armorDelta || 0)));
  char.wanted = Math.max(0, Math.min(5, (char.wanted || 0) + (effects.wantedDelta || 0)));
  char.cash = Math.max(0, (char.cash || 0) + (effects.cashDelta || 0));

  let knockedOut = false;
  if (char.hp <= 0) {
    knockedOut = true;
    char.hp = Math.round(char.maxHp * 0.45);
    char.wanted = Math.max(0, char.wanted - 1);
  }

  let leveledUp = false;
  char.exp = (char.exp || 0) + (effects.expGain || 0);
  while (char.exp >= getExpNeeded(char.level)) {
    char.exp -= getExpNeeded(char.level);
    char.level += 1;
    char.maxHp += 12;
    char.maxArmor += 8;
    char.hp = char.maxHp;
    char.armor = char.maxArmor;
    leveledUp = true;
  }

  if (effects.itemId) {
    char.inventory = char.inventory || [];
    char.inventory.push(effects.itemId);
  }

  if (effects.xuGain > 0) {
    await addBalance(userId, effects.xuGain);
  }

  await saveCharacter(char);
  return { char, leveledUp, knockedOut };
}

async function getCampaign(channelId) {
  const db = getDB();
  if (db) {
    return db.collection("gta_campaigns").findOne({ channelId });
  }
  const all = readJson(CAMP_FILE);
  return all[channelId] || null;
}

async function saveCampaign(campaign) {
  const db = getDB();
  if (db) {
    await db.collection("gta_campaigns").updateOne(
      { channelId: campaign.channelId },
      { $set: campaign },
      { upsert: true }
    );
    return campaign;
  }
  const all = readJson(CAMP_FILE);
  all[campaign.channelId] = campaign;
  writeJson(CAMP_FILE, all);
  return campaign;
}

async function deleteCampaign(channelId) {
  const db = getDB();
  if (db) {
    await db.collection("gta_campaigns").deleteOne({ channelId });
    return;
  }
  const all = readJson(CAMP_FILE);
  delete all[channelId];
  writeJson(CAMP_FILE, all);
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

