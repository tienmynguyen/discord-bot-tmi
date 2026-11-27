const fs = require("fs");
const path = require("path");
const { getDB, connectMongo } = require("../database/mongo");

const localPath = path.join(__dirname, "..", "data", "welcome.json");

async function getCollection() {
  let db = getDB();
  if (!db && process.env.MONGODB_URI) {
    db = await connectMongo();
  }
  return db ? db.collection("guild_settings") : null;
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

async function setWelcomeChannel(guildId, channelId) {
  const col = await getCollection();
  if (col) {
    if (!channelId) {
      await col.updateOne({ _id: guildId }, { $unset: { welcomeChannelId: "" } });
    } else {
      await col.updateOne(
        { _id: guildId },
        { $set: { welcomeChannelId: channelId } },
        { upsert: true }
      );
    }
    return;
  }

  const data = loadLocal();
  if (!channelId) {
    delete data[guildId];
  } else {
    data[guildId] = channelId;
  }
  saveLocal(data);
}

async function getWelcomeChannel(guildId) {
  const col = await getCollection();
  if (col) {
    const doc = await col.findOne({ _id: guildId });
    return doc?.welcomeChannelId || null;
  }
  const data = loadLocal();
  return data[guildId] || null;
}

module.exports = {
  setWelcomeChannel,
  getWelcomeChannel,
};

