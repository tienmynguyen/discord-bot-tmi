const fs = require("fs");
const path = require("path");
const { getDB } = require("../database/mongo");

const DATA_DIR = path.join(__dirname, "..", "data");
const RANK_FILE = path.join(DATA_DIR, "tft_ranks.json");

const TIERS = [
  { name: "Sắt", icon: "🔩", hasDiv: true },
  { name: "Đồng", icon: "🥉", hasDiv: true },
  { name: "Bạc", icon: "🥈", hasDiv: true },
  { name: "Vàng", icon: "🥇", hasDiv: true },
  { name: "Bạch Kim", icon: "💠", hasDiv: true },
  { name: "Kim Cương", icon: "💎", hasDiv: true },
  { name: "Cao Thủ", icon: "🔮", hasDiv: false },
  { name: "Đại Cao Thủ", icon: "🔥", hasDiv: false },
  { name: "Thách Đấu", icon: "👑", hasDiv: false },
];

const DIVISIONS = ["IV", "III", "II", "I"];

function ensureLocalFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(RANK_FILE)) fs.writeFileSync(RANK_FILE, "{}", "utf8");
}

function readLocal() {
  ensureLocalFile();
  try {
    return JSON.parse(fs.readFileSync(RANK_FILE, "utf8")) || {};
  } catch {
    return {};
  }
}

function writeLocal(data) {
  ensureLocalFile();
  fs.writeFileSync(RANK_FILE, JSON.stringify(data, null, 2), "utf8");
}

function defaultRank(userId) {
  return {
    userId,
    tierIdx: 0,
    divIdx: 0,
    lp: 0,
    wins: 0,
    top4: 0,
    games: 0,
  };
}

async function getTftRank(userId) {
  const db = getDB();
  if (db) {
    const doc = await db.collection("tft_ranks").findOne({ userId });
    return doc ? { ...defaultRank(userId), ...doc } : defaultRank(userId);
  }
  const local = readLocal();
  return local[userId] ? { ...defaultRank(userId), ...local[userId] } : defaultRank(userId);
}

async function saveTftRank(doc) {
  const clean = {
    userId: doc.userId,
    tierIdx: doc.tierIdx,
    divIdx: doc.divIdx,
    lp: doc.lp,
    wins: doc.wins,
    top4: doc.top4,
    games: doc.games,
  };
  const db = getDB();
  if (db) {
    await db.collection("tft_ranks").updateOne(
      { userId: clean.userId },
      { $set: clean },
      { upsert: true }
    );
    return clean;
  }
  const local = readLocal();
  local[clean.userId] = clean;
  writeLocal(local);
  return clean;
}

function formatRank(doc) {
  const r = doc || defaultRank("unknown");
  const tier = TIERS[Math.min(Math.max(r.tierIdx || 0, 0), TIERS.length - 1)];
  if (tier.hasDiv) {
    const div = DIVISIONS[Math.min(Math.max(r.divIdx || 0, 0), 3)];
    return `${tier.icon} ${tier.name} ${div} (${r.lp || 0} LP)`;
  }
  return `${tier.icon} ${tier.name} (${r.lp || 0} LP)`;
}

function computeLpDelta(placement, totalPlayers, isSolo) {
  if (isSolo) {
    const soloTable = [38, 26, 16, 8, -8, -16, -24, -34];
    return soloTable[Math.min(Math.max(placement - 1, 0), soloTable.length - 1)];
  }
  if (totalPlayers <= 2) {
    return placement === 1 ? 30 : -25;
  }
  // Interpolate from +42 (1st) to -32 (last)
  const ratio = (placement - 1) / (totalPlayers - 1);
  return Math.round(42 - ratio * 74);
}

function syncMasterTier(doc) {
  if (doc.tierIdx >= 6) {
    if (doc.lp >= 500) doc.tierIdx = 8;
    else if (doc.lp >= 200) doc.tierIdx = 7;
    else doc.tierIdx = 6;
  }
}

async function applyMatchResult(userId, placement, isSolo = true, totalPlayers = 8) {
  const cur = await getTftRank(userId);
  const before = formatRank(cur);
  const delta = computeLpDelta(placement, totalPlayers, isSolo);

  cur.games += 1;
  if (placement === 1) cur.wins += 1;
  if (placement <= Math.max(1, Math.ceil(totalPlayers / 2))) cur.top4 += 1;

  let lp = cur.lp + delta;

  if (cur.tierIdx >= 6) {
    // Master+ uncapped LP
    if (lp < 0) {
      // Demote to Kim Cuong I 75 LP
      cur.tierIdx = 5;
      cur.divIdx = 3;
      cur.lp = 75;
    } else {
      cur.lp = lp;
      syncMasterTier(cur);
    }
  } else {
    while (lp >= 100) {
      if (isSolo && cur.tierIdx === 5 && cur.divIdx === 3) {
        // Solo mode capped at Kim Cuong I 99 LP
        lp = 99;
        break;
      }
      lp -= 100;
      if (cur.divIdx < 3) {
        cur.divIdx += 1;
      } else if (cur.tierIdx < 5) {
        cur.tierIdx += 1;
        cur.divIdx = 0;
      } else {
        // Promote to Cao Thu (tierIdx 6)
        cur.tierIdx = 6;
        cur.divIdx = 0;
        break;
      }
    }
    while (lp < 0) {
      if (cur.divIdx > 0) {
        cur.divIdx -= 1;
        lp += 100;
      } else if (cur.tierIdx > 0) {
        cur.tierIdx -= 1;
        cur.divIdx = 3;
        lp += 100;
      } else {
        lp = 0;
        break;
      }
    }
    cur.lp = lp;
    syncMasterTier(cur);
  }

  await saveTftRank(cur);
  return {
    before,
    after: formatRank(cur),
    lpDelta: delta,
    rank: cur,
  };
}

async function getTopTftRanks(limit = 10) {
  const db = getDB();
  let rows = [];
  if (db) {
    rows = await db
      .collection("tft_ranks")
      .find({})
      .sort({ tierIdx: -1, divIdx: -1, lp: -1, wins: -1 })
      .limit(limit)
      .toArray();
  } else {
    const local = readLocal();
    rows = Object.values(local)
      .sort((a, b) => (b.tierIdx - a.tierIdx) || (b.divIdx - a.divIdx) || (b.lp - a.lp) || (b.wins - a.wins))
      .slice(0, limit);
  }
  return rows;
}

module.exports = {
  TIERS,
  DIVISIONS,
  getTftRank,
  saveTftRank,
  formatRank,
  applyMatchResult,
  getTopTftRanks,
};

