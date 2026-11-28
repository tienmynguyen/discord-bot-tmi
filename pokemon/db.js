const fs = require("fs");
const path = require("path");
const { getDB } = require("../database/mongo");
const { MEGA_MAP, getSpecies } = require("./data");

const DATA_DIR = path.join(__dirname, "..", "data");
const POKE_FILE = path.join(DATA_DIR, "pokemon_users.json");

function ensureLocal() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(POKE_FILE)) fs.writeFileSync(POKE_FILE, "{}", "utf8");
}

function readLocal() {
  ensureLocal();
  try {
    return JSON.parse(fs.readFileSync(POKE_FILE, "utf8")) || {};
  } catch {
    return {};
  }
}

function writeLocal(data) {
  ensureLocal();
  fs.writeFileSync(POKE_FILE, JSON.stringify(data, null, 2), "utf8");
}

function defaultTrainer(userId) {
  return {
    userId,
    starterPicked: false,
    partnerUid: null,
    balls: {
      pokeball: 8,
      greatball: 2,
      ultraball: 0,
      masterball: 0,
    },
    items: {
      rare_candy: 1,
      hyper_potion: 2,
      mega_stone: 0,
    },
    pokemon: [],
    teamUids: [],
    pokedex: [],
    wins: 0,
    losses: 0,
    elo: 1000,
    badges: 0,
    lastHunt: 0,
    lastDaily: 0,
  };
}

async function getTrainer(userId) {
  const db = getDB();
  let doc = null;
  if (db) {
    doc = await db.collection("pokemon_users").findOne({ userId });
  } else {
    const local = readLocal();
    doc = local[userId] || null;
  }
  const base = defaultTrainer(userId);
  if (!doc) return base;
  return {
    ...base,
    ...doc,
    balls: { ...base.balls, ...(doc.balls || {}) },
    items: { ...base.items, ...(doc.items || {}) },
  };
}

async function saveTrainer(trainer) {
  const base = defaultTrainer(trainer.userId);
  const clean = {
    userId: trainer.userId,
    starterPicked: Boolean(trainer.starterPicked),
    partnerUid: trainer.partnerUid || null,
    balls: { ...base.balls, ...(trainer.balls || {}) },
    items: { ...base.items, ...(trainer.items || {}) },
    pokemon: trainer.pokemon || [],
    teamUids: trainer.teamUids || [],
    pokedex: trainer.pokedex || [],
    wins: trainer.wins || 0,
    losses: trainer.losses || 0,
    elo: trainer.elo ?? 1000,
    badges: trainer.badges || 0,
    lastHunt: trainer.lastHunt || 0,
    lastDaily: trainer.lastDaily || 0,
  };
  const db = getDB();
  if (db) {
    await db.collection("pokemon_users").updateOne(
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

function createPokemonInstance(dexId, level = 5, shiny = false, iv = null) {
  const uid = `pkm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    uid,
    dexId: Number(dexId),
    level: Math.max(1, Math.min(100, level)),
    xp: 0,
    shiny: Boolean(shiny),
    iv: iv !== null ? iv : Math.floor(Math.random() * 32),
    caughtAt: Date.now(),
  };
}

function calcStats(species, level, iv = 15, shiny = false) {
  const bonus = shiny ? 1.06 : 1.0;
  const maxHp = Math.floor((((2 * species.base.hp + iv) * level) / 100 + level + 15) * bonus);
  const atk = Math.floor((((2 * species.base.atk + iv) * level) / 100 + 8) * bonus);
  const def = Math.floor((((2 * species.base.def + iv) * level) / 100 + 8) * bonus);
  const spd = Math.floor((((2 * species.base.spd + iv) * level) / 100 + 8) * bonus);
  return { maxHp, atk, def, spd };
}

function xpForNextLevel(level) {
  return Math.floor(25 + level * level * 1.4);
}

function addPokemonXp(trainer, pkm, amount) {
  if (!pkm) return { leveledUp: false, evolvedFrom: null, evolvedTo: null };
  pkm.xp += amount;
  let leveledUp = false;
  let evolvedFrom = null;
  let evolvedTo = null;

  while (pkm.level < 100) {
    const req = xpForNextLevel(pkm.level);
    if (pkm.xp < req) break;
    pkm.xp -= req;
    pkm.level += 1;
    leveledUp = true;

    const sp = getSpecies(pkm.dexId);
    if (sp && sp.evolveTo && pkm.level >= (sp.evolveLv || 999)) {
      const nextSp = getSpecies(sp.evolveTo);
      if (nextSp) {
        evolvedFrom = sp.name;
        evolvedTo = nextSp.name;
        pkm.dexId = nextSp.id;
        if (!trainer.pokedex.includes(nextSp.id)) {
          trainer.pokedex.push(nextSp.id);
        }
      }
    }
  }
  return { leveledUp, evolvedFrom, evolvedTo };
}

function canMegaEvolve(dexId) {
  return MEGA_MAP[Number(dexId)] || null;
}

function getPartner(trainer) {
  if (!trainer.pokemon.length) return null;
  return trainer.pokemon.find((p) => p.uid === trainer.partnerUid) || trainer.pokemon[0];
}

function getBattleTeam(trainer) {
  if (!trainer.pokemon.length) return [];
  const chosen = [];
  const seen = new Set();

  for (const uid of trainer.teamUids || []) {
    const found = trainer.pokemon.find((p) => p.uid === uid);
    if (found && !seen.has(found.uid)) {
      chosen.push(found);
      seen.add(found.uid);
    }
    if (chosen.length >= 3) break;
  }

  // Auto-fill with partner first, then strongest/remaining Pokemon up to 3
  const partner = getPartner(trainer);
  if (partner && !seen.has(partner.uid) && chosen.length < 3) {
    chosen.unshift(partner);
    seen.add(partner.uid);
  }
  for (const p of trainer.pokemon) {
    if (chosen.length >= 3) break;
    if (!seen.has(p.uid)) {
      chosen.push(p);
      seen.add(p.uid);
    }
  }
  return chosen.slice(0, 3);
}

function getPokeRankTitle(elo = 1000) {
  if (elo >= 1500) return "👑 Nhà Vô Địch";
  if (elo >= 1300) return "🏆 Tứ Đại Thiên Vương";
  if (elo >= 1150) return "⚡ Thủ Lĩnh Gym";
  if (elo >= 950) return "🧢 Nhà Huấn Luyện";
  return "🥚 Tập Sự";
}

async function getTopTrainers(limit = 10) {
  const db = getDB();
  if (db) {
    return db
      .collection("pokemon_users")
      .find({ starterPicked: true })
      .sort({ elo: -1, wins: -1 })
      .limit(limit)
      .toArray();
  }
  const local = readLocal();
  return Object.values(local)
    .filter((t) => t.starterPicked)
    .sort((a, b) => (b.elo - a.elo) || (b.wins - a.wins))
    .slice(0, limit);
}

module.exports = {
  getTrainer,
  saveTrainer,
  createPokemonInstance,
  calcStats,
  xpForNextLevel,
  addPokemonXp,
  canMegaEvolve,
  getPartner,
  getBattleTeam,
  getPokeRankTitle,
  getTopTrainers,
};
