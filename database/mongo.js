const { MongoClient } = require("mongodb");

let client = null;
let db = null;
let connectPromise = null;

async function connectMongo() {
  if (db) return db;
  if (connectPromise) return connectPromise;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn("⚠️ Chưa cấu hình MONGODB_URI trong .env — tạm thời lưu dữ liệu bằng file JSON.");
    return null;
  }

  const dbName = process.env.MONGODB_DB || "discord_bot_tmi";

  connectPromise = (async () => {
    try {
      client = new MongoClient(uri);
      await client.connect();
      db = client.db(dbName);
      console.log(`✅ Đã kết nối MongoDB Atlas (DB: ${dbName})!`);
      return db;
    } catch (error) {
      console.error("❌ Lỗi kết nối MongoDB Atlas:", error.message);
      client = null;
      db = null;
      return null;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

function getDB() {
  return db;
}

async function closeMongo() {
  if (client) {
    await client.close().catch(() => {});
    client = null;
    db = null;
  }
}

module.exports = {
  connectMongo,
  getDB,
  closeMongo,
};

