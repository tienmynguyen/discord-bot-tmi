const fs = require("fs");
const path = require("path");
const { getDB, connectMongo } = require("../database/mongo");

const dbPath = path.join(__dirname, "..", "data", "economy.json");
const DEFAULT_BALANCE = 500;

function loadLocalDB() {
  if (!fs.existsSync(dbPath)) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.writeFileSync(dbPath, "{}");
    return {};
  }
  const raw = fs.readFileSync(dbPath, "utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

function saveLocalDB(db) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

function ensureLocalUser(db, userId) {
  if (!db[userId]) {
    db[userId] = {
      balance: DEFAULT_BALANCE,
      lastDaily: null,
    };
  }
  if (typeof db[userId].balance !== "number") {
    db[userId].balance = DEFAULT_BALANCE;
  }
  return db[userId];
}

async function getUsersCollection() {
  let db = getDB();
  if (!db && process.env.MONGODB_URI) {
    db = await connectMongo();
  }
  return db ? db.collection("users") : null;
}

async function ensureMongoUser(col, userId) {
  await col.updateOne(
    { _id: userId },
    { $setOnInsert: { balance: DEFAULT_BALANCE, lastDaily: null } },
    { upsert: true }
  );
}

async function getBalance(userId) {
  const col = await getUsersCollection();
  if (col) {
    const doc = await col.findOneAndUpdate(
      { _id: userId },
      { $setOnInsert: { balance: DEFAULT_BALANCE, lastDaily: null } },
      { upsert: true, returnDocument: "after" }
    );
    return doc.balance;
  }

  const db = loadLocalDB();
  const existed = Boolean(db[userId]);
  const user = ensureLocalUser(db, userId);
  if (!existed) saveLocalDB(db);
  return user.balance;
}

async function addBalance(userId, amount) {
  const col = await getUsersCollection();
  if (col) {
    await ensureMongoUser(col, userId);
    const updated = await col.findOneAndUpdate(
      { _id: userId },
      { $inc: { balance: amount } },
      { returnDocument: "after" }
    );
    if (updated.balance < 0) {
      await col.updateOne({ _id: userId }, { $set: { balance: 0 } });
      return 0;
    }
    return updated.balance;
  }

  const db = loadLocalDB();
  const user = ensureLocalUser(db, userId);
  user.balance = Math.max(0, user.balance + amount);
  saveLocalDB(db);
  return user.balance;
}

function getTodayVN() {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return now.toISOString().split("T")[0];
}

async function claimDaily(userId, reward = 500) {
  const today = getTodayVN();
  const col = await getUsersCollection();

  if (col) {
    await ensureMongoUser(col, userId);
    const updated = await col.findOneAndUpdate(
      { _id: userId, lastDaily: { $ne: today } },
      { $set: { lastDaily: today }, $inc: { balance: reward } },
      { returnDocument: "after" }
    );

    if (updated) {
      return { ok: true, balance: updated.balance, reward };
    }

    const current = await col.findOne({ _id: userId });
    return { ok: false, balance: current?.balance ?? DEFAULT_BALANCE };
  }

  const db = loadLocalDB();
  const user = ensureLocalUser(db, userId);
  if (user.lastDaily === today) {
    return { ok: false, balance: user.balance };
  }

  user.lastDaily = today;
  user.balance += reward;
  saveLocalDB(db);
  return { ok: true, balance: user.balance, reward };
}

module.exports = {
  DEFAULT_BALANCE,
  getBalance,
  addBalance,
  claimDaily,
};
