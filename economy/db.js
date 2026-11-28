const fs = require("fs");
const path = require("path");
const { getDB, connectMongo } = require("../database/mongo");
const { HIDDEN_TITLES } = require("./hiddenTitles");

const dbPath = path.join(__dirname, "..", "data", "economy.json");
const DEFAULT_BALANCE = 500;

const SHOP_ITEMS = [
  { id: "tanthu", name: "🌱 Tân Thủ", price: 300 },
  { id: "daigia", name: "💎 Đại Gia", price: 2000 },
  { id: "chienthan", name: "⚔️ Chiến Thần", price: 3500 },
  { id: "trumbaucua", name: "🎲 Trùm Bầu Cua", price: 5000 },
  { id: "huyenthoai", name: "👑 Huyền Thoại", price: 10000 },
];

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
      streak: 0,
      titles: [],
      activeTitle: null,
      cpElo: 800,
      stats: {},
    };
  }
  if (typeof db[userId].balance !== "number") db[userId].balance = DEFAULT_BALANCE;
  if (typeof db[userId].streak !== "number") db[userId].streak = 0;
  if (!Array.isArray(db[userId].titles)) db[userId].titles = [];
  if (db[userId].activeTitle === undefined) db[userId].activeTitle = null;
  if (typeof db[userId].cpElo !== "number") db[userId].cpElo = 800;
  if (!db[userId].stats || typeof db[userId].stats !== "object") db[userId].stats = {};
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
    {
      $setOnInsert: {
        balance: DEFAULT_BALANCE,
        lastDaily: null,
        streak: 0,
        titles: [],
        activeTitle: null,
        cpElo: 800,
        stats: {},
      },
    },
    { upsert: true }
  );
}

async function getUserProfile(userId) {
  const col = await getUsersCollection();
  if (col) {
    await ensureMongoUser(col, userId);
    const doc = await col.findOne({ _id: userId });
    return {
      balance: doc.balance ?? DEFAULT_BALANCE,
      lastDaily: doc.lastDaily ?? null,
      streak: doc.streak ?? 0,
      titles: Array.isArray(doc.titles) ? doc.titles : [],
      activeTitle: doc.activeTitle ?? null,
      cpElo: doc.cpElo ?? 800,
      stats: doc.stats || {},
    };
  }

  const db = loadLocalDB();
  const existed = Boolean(db[userId]);
  const user = ensureLocalUser(db, userId);
  if (!existed) saveLocalDB(db);
  return { ...user };
}

async function checkAndUnlockAchievements(userId) {
  const profile = await getUserProfile(userId);
  const ownedSet = new Set(profile.titles || []);
  const unlocked = [];

  for (const h of HIDDEN_TITLES) {
    if (!ownedSet.has(h.name)) {
      try {
        if (h.check(profile)) {
          ownedSet.add(h.name);
          profile.titles.push(h.name);
          unlocked.push(h);
        }
      } catch {}
    }
  }

  if (unlocked.length === 0) return [];

  const col = await getUsersCollection();
  if (col) {
    await col.updateOne(
      { _id: userId },
      { $addToSet: { titles: { $each: unlocked.map((u) => u.name) } } }
    );
  } else {
    const db = loadLocalDB();
    const user = ensureLocalUser(db, userId);
    for (const u of unlocked) {
      if (!user.titles.includes(u.name)) user.titles.push(u.name);
    }
    saveLocalDB(db);
  }

  return unlocked;
}

async function trackStat(userId, key, value = 1, mode = "inc") {
  const col = await getUsersCollection();
  if (col) {
    await ensureMongoUser(col, userId);
    if (mode === "max") {
      await col.updateOne({ _id: userId }, { $max: { [`stats.${key}`]: value } });
    } else if (mode === "set") {
      await col.updateOne({ _id: userId }, { $set: { [`stats.${key}`]: value } });
    } else {
      await col.updateOne({ _id: userId }, { $inc: { [`stats.${key}`]: value } });
    }
  } else {
    const db = loadLocalDB();
    const user = ensureLocalUser(db, userId);
    if (mode === "max") {
      user.stats[key] = Math.max(user.stats[key] || 0, value);
    } else if (mode === "set") {
      user.stats[key] = value;
    } else {
      user.stats[key] = (user.stats[key] || 0) + value;
    }
    saveLocalDB(db);
  }

  return await checkAndUnlockAchievements(userId);
}

async function addCpElo(userId, delta) {
  const col = await getUsersCollection();
  let nextElo;
  if (col) {
    await ensureMongoUser(col, userId);
    const current = await col.findOne({ _id: userId });
    const baseElo = typeof current?.cpElo === "number" ? current.cpElo : 800;
    nextElo = Math.max(0, baseElo + delta);
    await col.updateOne({ _id: userId }, { $set: { cpElo: nextElo } });
  } else {
    const db = loadLocalDB();
    const user = ensureLocalUser(db, userId);
    nextElo = Math.max(0, (user.cpElo ?? 800) + delta);
    user.cpElo = nextElo;
    saveLocalDB(db);
  }
  await checkAndUnlockAchievements(userId);
  return nextElo;
}

async function getBalance(userId) {
  const profile = await getUserProfile(userId);
  return profile.balance;
}

async function addBalance(userId, amount) {
  const col = await getUsersCollection();
  let newBal;
  if (col) {
    await ensureMongoUser(col, userId);
    const updated = await col.findOneAndUpdate(
      { _id: userId },
      { $inc: { balance: amount } },
      { returnDocument: "after" }
    );
    if (updated.balance < 0) {
      await col.updateOne({ _id: userId }, { $set: { balance: 0 } });
      newBal = 0;
    } else {
      newBal = updated.balance;
    }
  } else {
    const db = loadLocalDB();
    const user = ensureLocalUser(db, userId);
    user.balance = Math.max(0, user.balance + amount);
    saveLocalDB(db);
    newBal = user.balance;
  }
  await checkAndUnlockAchievements(userId);
  return newBal;
}

function getDateVN(offsetDays = 0) {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000 + offsetDays * 86400000);
  return now.toISOString().split("T")[0];
}

async function claimDaily(userId, reward = 500) {
  const today = getDateVN(0);
  const yesterday = getDateVN(-1);
  const col = await getUsersCollection();

  if (col) {
    await ensureMongoUser(col, userId);
    const current = await col.findOne({ _id: userId });
    if (current.lastDaily === today) {
      return { ok: false, balance: current.balance, streak: current.streak || 0 };
    }

    const nextStreak = current.lastDaily === yesterday ? (current.streak || 0) + 1 : 1;
    const bonus = nextStreak % 7 === 0 ? 300 : 0;
    const totalReward = reward + bonus;

    const updated = await col.findOneAndUpdate(
      { _id: userId, lastDaily: { $ne: today } },
      { $set: { lastDaily: today, streak: nextStreak }, $inc: { balance: totalReward } },
      { returnDocument: "after" }
    );

    if (updated) {
      await checkAndUnlockAchievements(userId);
      return {
        ok: true,
        balance: updated.balance,
        reward,
        bonus,
        streak: nextStreak,
      };
    }

    const refreshed = await col.findOne({ _id: userId });
    return { ok: false, balance: refreshed?.balance ?? DEFAULT_BALANCE, streak: refreshed?.streak || 0 };
  }

  const db = loadLocalDB();
  const user = ensureLocalUser(db, userId);
  if (user.lastDaily === today) {
    return { ok: false, balance: user.balance, streak: user.streak };
  }

  const nextStreak = user.lastDaily === yesterday ? user.streak + 1 : 1;
  const bonus = nextStreak % 7 === 0 ? 300 : 0;
  user.lastDaily = today;
  user.streak = nextStreak;
  user.balance += reward + bonus;
  saveLocalDB(db);
  return {
    ok: true,
    balance: user.balance,
    reward,
    bonus,
    streak: nextStreak,
  };
}

async function getTopBalances(limit = 10) {
  const col = await getUsersCollection();
  if (col) {
    const docs = await col
      .find({})
      .sort({ balance: -1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => ({
      userId: d._id,
      balance: d.balance ?? DEFAULT_BALANCE,
      activeTitle: d.activeTitle ?? null,
    }));
  }

  const db = loadLocalDB();
  return Object.entries(db)
    .map(([userId, data]) => ({
      userId,
      balance: data.balance ?? DEFAULT_BALANCE,
      activeTitle: data.activeTitle ?? null,
    }))
    .sort((a, b) => b.balance - a.balance)
    .slice(0, limit);
}

async function buyShopTitle(userId, itemId) {
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) return { ok: false, reason: "NOT_FOUND" };

  const col = await getUsersCollection();
  if (col) {
    await ensureMongoUser(col, userId);
    const current = await col.findOne({ _id: userId });
    const owned = Array.isArray(current.titles) ? current.titles : [];
    if (owned.includes(item.name)) {
      await col.updateOne({ _id: userId }, { $set: { activeTitle: item.name } });
      return { ok: true, equippedOnly: true, item, balance: current.balance };
    }
    if (current.balance < item.price) {
      return { ok: false, reason: "NO_MONEY", balance: current.balance, item };
    }
    const updated = await col.findOneAndUpdate(
      { _id: userId, balance: { $gte: item.price } },
      {
        $inc: { balance: -item.price },
        $addToSet: { titles: item.name },
        $set: { activeTitle: item.name },
      },
      { returnDocument: "after" }
    );
    if (!updated) {
      return { ok: false, reason: "NO_MONEY", balance: current.balance, item };
    }
    return { ok: true, equippedOnly: false, item, balance: updated.balance };
  }

  const db = loadLocalDB();
  const user = ensureLocalUser(db, userId);
  if (user.titles.includes(item.name)) {
    user.activeTitle = item.name;
    saveLocalDB(db);
    return { ok: true, equippedOnly: true, item, balance: user.balance };
  }
  if (user.balance < item.price) {
    return { ok: false, reason: "NO_MONEY", balance: user.balance, item };
  }
  user.balance -= item.price;
  user.titles.push(item.name);
  user.activeTitle = item.name;
  saveLocalDB(db);
  return { ok: true, equippedOnly: false, item, balance: user.balance };
}

async function equipTitle(userId, titleName) {
  const col = await getUsersCollection();
  if (col) {
    await ensureMongoUser(col, userId);
    const current = await col.findOne({ _id: userId });
    const owned = Array.isArray(current.titles) ? current.titles : [];
    if (!owned.includes(titleName)) return false;
    await col.updateOne({ _id: userId }, { $set: { activeTitle: titleName } });
    return true;
  }
  const db = loadLocalDB();
  const user = ensureLocalUser(db, userId);
  if (!user.titles.includes(titleName)) return false;
  user.activeTitle = titleName;
  saveLocalDB(db);
  return true;
}

module.exports = {
  DEFAULT_BALANCE,
  SHOP_ITEMS,
  HIDDEN_TITLES,
  getUserProfile,
  getBalance,
  addBalance,
  claimDaily,
  getTopBalances,
  buyShopTitle,
  equipTitle,
  addCpElo,
  trackStat,
  checkAndUnlockAchievements,
};
