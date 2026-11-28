const fs = require("fs");
const path = require("path");
const { getDB, connectMongo } = require("../database/mongo");

const localPath = path.join(__dirname, "..", "data", "solo_games.json");

async function getCol() {
  let db = getDB();
  if (!db && process.env.MONGODB_URI) {
    db = await connectMongo();
  }
  return db ? db.collection("solo_games") : null;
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

async function getSoloState(userId, gameKey) {
  const docId = `${userId}:${gameKey}`;
  const col = await getCol();
  if (col) {
    return await col.findOne({ _id: docId });
  }
  const all = loadLocal();
  return all[docId] || null;
}

async function saveSoloState(userId, gameKey, state) {
  const docId = `${userId}:${gameKey}`;
  const col = await getCol();
  if (col) {
    const { _id, ...rest } = state;
    await col.updateOne({ _id: docId }, { $set: rest }, { upsert: true });
    return;
  }
  const all = loadLocal();
  all[docId] = state;
  saveLocal(all);
}

module.exports = {
  getSoloState,
  saveSoloState,
};

