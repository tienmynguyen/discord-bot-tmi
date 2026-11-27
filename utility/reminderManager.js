const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");
const { getDB, connectMongo } = require("../database/mongo");

const localPath = path.join(__dirname, "..", "data", "reminders.json");
const MAX_TIMEOUT = 2147483647;

async function getCollection() {
  let db = getDB();
  if (!db && process.env.MONGODB_URI) {
    db = await connectMongo();
  }
  return db ? db.collection("reminders") : null;
}

function loadLocal() {
  if (!fs.existsSync(localPath)) return [];
  try {
    const raw = fs.readFileSync(localPath, "utf8").trim();
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocal(list) {
  fs.mkdirSync(path.dirname(localPath), { recursive: true });
  fs.writeFileSync(localPath, JSON.stringify(list, null, 2));
}

async function removeReminder(id) {
  const col = await getCollection();
  if (col) {
    await col.deleteOne({ _id: id }).catch(() => {});
    return;
  }
  const list = loadLocal().filter((r) => r.id !== id);
  saveLocal(list);
}

function scheduleReminder(client, reminder) {
  const delay = reminder.dueAt - Date.now();
  if (delay <= 0) {
    triggerReminder(client, reminder);
    return;
  }
  if (delay > MAX_TIMEOUT) {
    setTimeout(() => scheduleReminder(client, reminder), MAX_TIMEOUT);
    return;
  }
  setTimeout(() => triggerReminder(client, reminder), delay);
}

async function triggerReminder(client, reminder) {
  await removeReminder(reminder.id);
  const channel = await client.channels.fetch(reminder.channelId).catch(() => null);
  if (channel && channel.isTextBased()) {
    await channel
      .send(`⏰ <@${reminder.userId}> **Nhắc nhở:** ${reminder.text}`)
      .catch(() => {});
  }
}

async function createReminder(client, { userId, channelId, text, delayMs }) {
  const reminder = {
    id: randomUUID(),
    userId,
    channelId,
    text,
    dueAt: Date.now() + delayMs,
  };

  const col = await getCollection();
  if (col) {
    await col.insertOne({ _id: reminder.id, ...reminder });
  } else {
    const list = loadLocal();
    list.push(reminder);
    saveLocal(list);
  }

  scheduleReminder(client, reminder);
  return reminder;
}

async function resumeReminders(client) {
  const col = await getCollection();
  const list = col ? await col.find({}).toArray() : loadLocal();
  for (const r of list) {
    scheduleReminder(client, { ...r, id: r.id || r._id });
  }
}

module.exports = {
  createReminder,
  resumeReminders,
};

