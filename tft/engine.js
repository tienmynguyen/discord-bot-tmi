const {
  TRAITS,
  CHAMPIONS,
  ITEMS,
  SHOP_ODDS,
  LEVEL_XP,
  STAR_MULTIPLIER,
} = require("./data");
const { renderTftArenaPNG } = require("./renderer");

let uidSeq = 1;
function nextUid() {
  return `u${uidSeq++}`;
}

function getChamp(champId) {
  return CHAMPIONS.find((c) => c.id === champId) || null;
}

function getItem(itemId) {
  return ITEMS[itemId] || null;
}

function randomItemId() {
  const keys = Object.keys(ITEMS);
  return keys[Math.floor(Math.random() * keys.length)];
}

function getMaxBoardSize(level) {
  return Math.min(Math.max(level, 3), 9);
}

function rollShop(level) {
  const lv = Math.min(Math.max(level, 3), 9);
  const odds = SHOP_ODDS[lv] || SHOP_ODDS[3];
  const shop = [];
  for (let i = 0; i < 5; i++) {
    const r = Math.random() * 100;
    let acc = 0;
    let cost = 1;
    for (let c = 0; c < odds.length; c++) {
      acc += odds[c];
      if (r <= acc) {
        cost = c + 1;
        break;
      }
    }
    const pool = CHAMPIONS.filter((ch) => ch.cost === cost);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || CHAMPIONS[0];
    shop.push(chosen ? chosen.id : null);
  }
  return shop;
}

function computeSynergies(boardUnits) {
  const uniqueIds = new Set(boardUnits.map((u) => u.champId));
  const counts = {};
  for (const cid of uniqueIds) {
    const ch = getChamp(cid);
    if (!ch) continue;
    for (const tr of ch.traits) {
      counts[tr] = (counts[tr] || 0) + 1;
    }
  }

  const active = [];
  for (const [traitId, count] of Object.entries(counts)) {
    const def = TRAITS[traitId];
    if (!def) continue;
    let tier = 0;
    for (const req of def.thresholds) {
      if (count >= req) tier++;
    }
    const nextAt = def.thresholds.find((t) => t > count) || null;
    active.push({
      id: traitId,
      name: def.name,
      count,
      tier,
      thresholds: def.thresholds,
      nextAt,
      desc: def.desc,
    });
  }
  active.sort((a, b) => (b.tier - a.tier) || (b.count - a.count));
  return { counts, active };
}

function tryMergeStars(state) {
  const mergedNames = [];
  let changed = true;

  while (changed) {
    changed = false;
    for (const starLevel of [1, 2]) {
      const all = [
        ...state.board.map((u) => ({ ref: u, loc: "board" })),
        ...state.bench.map((u) => ({ ref: u, loc: "bench" })),
      ].filter((x) => x.ref.stars === starLevel);

      const groups = new Map();
      for (const entry of all) {
        const key = entry.ref.champId;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(entry);
      }

      for (const [champId, list] of groups.entries()) {
        if (list.length >= 3) {
          // Prefer keeping a unit already on board, or with most items
          list.sort((a, b) => {
            if (a.loc !== b.loc) return a.loc === "board" ? -1 : 1;
            return (b.ref.items?.length || 0) - (a.ref.items?.length || 0);
          });
          const keeper = list[0].ref;
          const sac1 = list[1];
          const sac2 = list[2];

          const combinedItems = [
            ...(keeper.items || []),
            ...(sac1.ref.items || []),
            ...(sac2.ref.items || []),
          ];
          keeper.items = combinedItems.slice(0, 3);
          const overflow = combinedItems.slice(3);
          if (overflow.length) state.items.push(...overflow);

          keeper.stars = starLevel + 1;
          for (const sac of [sac1, sac2]) {
            if (sac.loc === "board") {
              const idx = state.board.indexOf(sac.ref);
              if (idx >= 0) state.board.splice(idx, 1);
            } else {
              const idx = state.bench.indexOf(sac.ref);
              if (idx >= 0) state.bench.splice(idx, 1);
            }
          }

          const ch = getChamp(champId);
          mergedNames.push(`${ch ? ch.name : champId} ${"★".repeat(keeper.stars)}`);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }
  return mergedNames;
}

function createPlayerState({ id, name, isBot = false }) {
  const starterPool = CHAMPIONS.filter((c) => c.cost === 1);
  const starter = starterPool[Math.floor(Math.random() * starterPool.length)] || CHAMPIONS[0];
  return {
    id,
    name,
    isBot,
    hp: 100,
    gold: 10,
    level: 3,
    xp: 0,
    streak: 0, // positive = win streak, negative = loss streak
    board: [
      {
        uid: nextUid(),
        champId: starter.id,
        stars: 1,
        row: starter.range > 1 ? 3 : 0,
        col: 3,
        items: [],
      },
    ],
    bench: [],
    items: [randomItemId()],
    shop: rollShop(3),
    ready: false,
    eliminated: false,
    placement: 0,
  };
}

function addXp(state, amount = 4) {
  if (state.level >= 9) return false;
  state.xp += amount;
  while (state.level < 9) {
    const needed = LEVEL_XP[state.level];
    if (!needed || state.xp < needed) break;
    state.xp -= needed;
    state.level += 1;
  }
  if (state.level >= 9) state.xp = 0;
  return true;
}

function sellValue(unit) {
  const ch = getChamp(unit.champId);
  const base = ch ? ch.cost : 1;
  if (unit.stars === 1) return base;
  if (unit.stars === 2) return Math.max(1, base * 3 - 1);
  return Math.max(1, base * 9 - 2);
}

function findFreeBoardSlot(board, preferredFront = true) {
  const occupied = new Set(board.map((u) => `${u.row},${u.col}`));
  const rows = preferredFront ? [0, 1, 2, 3] : [3, 2, 1, 0];
  const cols = [3, 2, 4, 1, 5, 0, 6];
  for (const r of rows) {
    for (const c of cols) {
      if (!occupied.has(`${r},${c}`)) return { row: r, col: c };
    }
  }
  return { row: 0, col: 0 };
}

function buyShopSlot(state, slotIdx) {
  const champId = state.shop[slotIdx];
  if (!champId) return { ok: false, msg: "Ô này đã mua hoặc trống." };
  const ch = getChamp(champId);
  if (!ch) return { ok: false, msg: "Tướng không hợp lệ." };
  if (state.gold < ch.cost) return { ok: false, msg: `Không đủ vàng (cần ${ch.cost}g).` };

  // Check if buying triggers an immediate 3-of-a-kind merge even if bench is full
  const oneStarCount = [...state.board, ...state.bench].filter(
    (u) => u.champId === champId && u.stars === 1
  ).length;
  const canAutoPlace = state.board.length < getMaxBoardSize(state.level);
  if (state.bench.length >= 8 && !canAutoPlace && oneStarCount < 2) {
    return { ok: false, msg: "Hàng chờ đã đầy (8/8). Hãy bán bớt tướng!" };
  }

  state.gold -= ch.cost;
  state.shop[slotIdx] = null;

  const newUnit = {
    uid: nextUid(),
    champId: ch.id,
    stars: 1,
    row: 0,
    col: 0,
    items: [],
  };

  if (canAutoPlace) {
    const pos = findFreeBoardSlot(state.board, ch.range <= 1);
    newUnit.row = pos.row;
    newUnit.col = pos.col;
    state.board.push(newUnit);
  } else {
    state.bench.push(newUnit);
  }

  const merged = tryMergeStars(state);
  return {
    ok: true,
    champ: ch,
    merged,
  };
}

function grantRoundIncome(state, wonCombat, isPve = false) {
  if (state.eliminated) return 0;
  let income = 5;
  const interest = Math.min(5, Math.floor(state.gold / 10));
  income += interest;

  if (!isPve) {
    if (wonCombat) {
      state.streak = state.streak >= 0 ? state.streak + 1 : 1;
    } else {
      state.streak = state.streak <= 0 ? state.streak - 1 : -1;
    }
    const absStreak = Math.abs(state.streak);
    if (absStreak >= 5) income += 3;
    else if (absStreak >= 4) income += 2;
    else if (absStreak >= 2) income += 1;
  }

  state.gold += income;
  addXp(state, 2);
  state.shop = rollShop(state.level);
  state.ready = false;
  return income;
}

function aiPlanTurn(bot, roundNum) {
  if (bot.eliminated) return;

  // Buy XP if rich
  if (bot.gold >= 24 && bot.level < Math.min(8, 3 + Math.floor(roundNum / 2))) {
    bot.gold -= 4;
    addXp(bot, 4);
  }

  // Buy matching or high cost champs
  const maxBoard = getMaxBoardSize(bot.level);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 5; i++) {
      const cid = bot.shop[i];
      if (!cid) continue;
      const ch = getChamp(cid);
      if (!ch || bot.gold < ch.cost) continue;
      const owned = [...bot.board, ...bot.bench].some((u) => u.champId === cid);
      if (owned || bot.board.length < maxBoard || (ch.cost >= 3 && bot.gold >= ch.cost + 10)) {
        buyShopSlot(bot, i);
      }
    }
    if (bot.gold >= 16 && (bot.hp < 35 || bot.board.length < maxBoard)) {
      bot.gold -= 2;
      bot.shop = rollShop(bot.level);
    } else {
      break;
    }
  }

  // Move strongest bench units to board if space available
  while (bot.board.length < maxBoard && bot.bench.length > 0) {
    bot.bench.sort((a, b) => {
      const ca = getChamp(a.champId)?.cost || 1;
      const cb = getChamp(b.champId)?.cost || 1;
      return (b.stars * 10 + cb) - (a.stars * 10 + ca);
    });
    const unit = bot.bench.shift();
    const ch = getChamp(unit.champId);
    const pos = findFreeBoardSlot(bot.board, (ch?.range || 1) <= 1);
    unit.row = pos.row;
    unit.col = pos.col;
    bot.board.push(unit);
  }

  // Equip loose items on strongest board unit
  while (bot.items.length > 0 && bot.board.length > 0) {
    const target = [...bot.board]
      .filter((u) => (u.items?.length || 0) < 3)
      .sort((a, b) => (b.stars * 10 + (getChamp(b.champId)?.cost || 1)) - (a.stars * 10 + (getChamp(a.champId)?.cost || 1)))[0];
    if (!target) break;
    target.items.push(bot.items.shift());
  }
  bot.ready = true;
}

function buildCombatants(state, isEnemy) {
  const { counts } = computeSynergies(state.board);
  const list = [];

  for (const u of state.board) {
    const ch = getChamp(u.champId);
    if (!ch) continue;
    const mul = STAR_MULTIPLIER[u.stars] || 1;

    let hp = Math.round(ch.hp * mul);
    let atk = Math.round(ch.atk * mul);
    let armor = 25;
    let as = 1.0;
    let mana = 0;
    const manaMax = ch.manaMax || 70;
    let critChance = 0.1;
    let spellPower = 1.0;
    let lifesteal = 0;
    let reflect = 0;

    // Trait bonuses
    if ((counts.guardian || 0) >= 2 && ch.traits.includes("guardian")) {
      const pct = counts.guardian >= 6 ? 0.8 : counts.guardian >= 4 ? 0.45 : 0.2;
      hp = Math.round(hp * (1 + pct));
    }
    if ((counts.warrior || 0) >= 2 && ch.traits.includes("warrior")) {
      atk += counts.warrior >= 6 ? 85 : counts.warrior >= 4 ? 45 : 20;
      lifesteal += counts.warrior >= 6 ? 0.2 : counts.warrior >= 4 ? 0.12 : 0.06;
    }
    if ((counts.ranger || 0) >= 2 && ch.traits.includes("ranger")) {
      as *= 1 + (counts.ranger >= 6 ? 1.0 : counts.ranger >= 4 ? 0.55 : 0.25);
    }
    if ((counts.mage || 0) >= 2 && ch.traits.includes("mage")) {
      spellPower += counts.mage >= 6 ? 1.1 : counts.mage >= 4 ? 0.6 : 0.25;
    }
    if ((counts.assassin || 0) >= 2 && ch.traits.includes("assassin")) {
      critChance += counts.assassin >= 6 ? 0.65 : counts.assassin >= 4 ? 0.4 : 0.2;
    }

    // Item bonuses
    for (const itemId of u.items || []) {
      const it = getItem(itemId);
      if (!it) continue;
      if (it.atk) atk += it.atk;
      if (it.hp) hp += it.hp;
      if (it.spd) as *= 1 + it.spd;
      if (it.crit) critChance += it.crit;
      if (it.ap) spellPower += it.ap;
      if (it.lifesteal) lifesteal += it.lifesteal;
      if (it.reflect) reflect += it.reflect;
    }

    // Global coordinates:
    // Ally row 0..3 -> global 4..7
    // Enemy row 0..3 -> global 3..0 (mirrored across divider)
    const gr = isEnemy ? 3 - u.row : u.row + 4;
    const gc = u.col;

    list.push({
      uid: u.uid,
      champId: ch.id,
      name: ch.name,
      short: ch.short,
      cost: ch.cost,
      stars: u.stars,
      sprite: ch.sprite,
      items: u.items || [],
      isEnemy,
      isAssassin: ch.traits.includes("assassin"),
      r: gr,
      c: gc,
      hp,
      maxHp: hp,
      atk,
      armor,
      as,
      range: ch.range,
      mana: Math.min(mana, manaMax),
      manaMax,
      critChance,
      spellPower,
      lifesteal,
      reflect,
      skill: ch.skill,
      atkCd: 0,
      shield: 0,
    });
  }

  // Assassins jump to opposite backline at start of combat
  for (const unit of list) {
    if (unit.isAssassin) {
      unit.r = isEnemy ? 7 : 0;
    }
  }
  return list;
}

function hexDist(a, b) {
  return Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c));
}

function snapshotUnits(units) {
  const allyUnits = [];
  const enemyUnits = [];
  for (const u of units) {
    if (u.hp <= 0) continue;
    const obj = {
      row: u.r,
      globalRow: u.r,
      col: u.c,
      short: u.short,
      cost: u.cost,
      stars: u.stars,
      hp: Math.max(0, Math.round(u.hp)),
      maxHp: u.maxHp,
      mana: Math.round(u.mana),
      manaMax: u.manaMax,
      sprite: u.sprite,
      items: u.items,
    };
    if (u.isEnemy) enemyUnits.push(obj);
    else allyUnits.push(obj);
  }
  return { allyUnits, enemyUnits };
}

function simulateCombat(allyState, enemyState, roundLabel = "1-1") {
  const allies = buildCombatants(allyState, false);
  const enemies = buildCombatants(enemyState, true);
  const all = [...allies, ...enemies];

  const renderBench = allyState.bench.map((b) => {
    const ch = getChamp(b.champId);
    return { short: ch?.short || "?", cost: ch?.cost || 1, stars: b.stars };
  });

  const startSnap = snapshotUnits(all);
  let midPng = null;
  let midVfx = [];
  const logs = [];
  let totalTicks = 0;

  const MAX_TICKS = 60; // 30s simulated (0.5s/tick)
  for (let tick = 1; tick <= MAX_TICKS; tick++) {
    totalTicks = tick;
    const aliveAllies = all.filter((u) => !u.isEnemy && u.hp > 0);
    const aliveEnemies = all.filter((u) => u.isEnemy && u.hp > 0);
    if (aliveAllies.length === 0 || aliveEnemies.length === 0) break;

    const tickVfx = [];

    for (const u of all) {
      if (u.hp <= 0) continue;
      const foes = all.filter((f) => f.isEnemy !== u.isEnemy && f.hp > 0);
      if (foes.length === 0) break;

      foes.sort((a, b) => hexDist(u, a) - hexDist(u, b));
      const target = foes[0];
      const dist = hexDist(u, target);

      if (dist > u.range) {
        // Step 1 tile toward target
        const dr = Math.sign(target.r - u.r);
        const dc = Math.sign(target.c - u.c);
        const nr = Math.min(7, Math.max(0, u.r + dr));
        const nc = Math.min(6, Math.max(0, u.c + dc));
        const occupied = all.some((o) => o !== u && o.hp > 0 && o.r === nr && o.c === nc);
        if (!occupied) {
          u.r = nr;
          u.c = nc;
        } else {
          // Try lateral step
          const altC = Math.min(6, Math.max(0, u.c + (dc !== 0 ? dc : 1)));
          if (!all.some((o) => o !== u && o.hp > 0 && o.r === u.r && o.c === altC)) {
            u.c = altC;
          }
        }
        continue;
      }

      // Attack / Cast
      u.atkCd -= 0.5 * u.as;
      if (u.atkCd > 0) continue;
      u.atkCd = 1.0;

      if (u.mana >= u.manaMax) {
        u.mana = 0;
        const starMul = STAR_MULTIPLIER[u.stars] || 1;
        const power = Math.round(u.skill.power * starMul * u.spellPower);

        if (u.skill.type === "heal") {
          const team = all.filter((a) => a.isEnemy === u.isEnemy && a.hp > 0);
          team.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
          const patient = team[0] || u;
          patient.hp = Math.min(patient.maxHp, patient.hp + power);
          tickVfx.push({ from: { r: u.r, c: u.c }, to: { r: patient.r, c: patient.c }, type: "skill" });
          if (logs.length < 8) logs.push(`✨ **${u.name}** hồi **${power} HP** cho ${patient.name}`);
        } else if (u.skill.type === "shield") {
          u.shield += power;
          u.hp = Math.min(u.maxHp + u.shield, u.hp + Math.round(power * 0.5));
          tickVfx.push({ from: { r: u.r, c: u.c }, to: { r: target.r, c: target.c }, type: "skill" });
          if (logs.length < 8) logs.push(`🛡️ **${u.name}** tạo giáp **${power}**`);
        } else if (u.skill.type === "aoe") {
          const hitTargets = foes.slice(0, 3);
          for (const ht of hitTargets) {
            const dmg = Math.round(power * (100 / (100 + ht.armor * 0.5)));
            ht.hp -= dmg;
            tickVfx.push({ from: { r: u.r, c: u.c }, to: { r: ht.r, c: ht.c }, type: "skill" });
          }
          if (logs.length < 8) logs.push(`💥 **${u.name}** tung **${u.skill.name}** trúng ${hitTargets.length} mục tiêu!`);
        } else {
          const dmg = Math.round(power * (100 / (100 + target.armor * 0.6)));
          target.hp -= dmg;
          tickVfx.push({ from: { r: u.r, c: u.c }, to: { r: target.r, c: target.c }, type: "skill" });
          if (logs.length < 8) logs.push(`⚡ **${u.name}** tung **${u.skill.name}** gây **${dmg}** sát thương lên ${target.name}`);
        }
      } else {
        const isCrit = Math.random() < u.critChance;
        const raw = u.atk * (isCrit ? 1.55 : 1.0);
        const dmg = Math.max(8, Math.round(raw * (100 / (100 + target.armor))));
        target.hp -= dmg;
        u.mana = Math.min(u.manaMax, u.mana + 12);
        target.mana = Math.min(target.manaMax, target.mana + 8);
        tickVfx.push({ from: { r: u.r, c: u.c }, to: { r: target.r, c: target.c }, type: "atk" });
      }
    }

    if (!midPng && tick >= 6 && tickVfx.length > 0) {
      midVfx = tickVfx.slice(0, 6);
      const midSnap = snapshotUnits(all);
      midPng = renderTftArenaPNG({
        roundLabel,
        playerName: allyState.name,
        playerHp: allyState.hp,
        playerLevel: allyState.level,
        playerGold: allyState.gold,
        enemyName: enemyState.name,
        enemyHp: enemyState.hp,
        allyUnits: midSnap.allyUnits,
        enemyUnits: midSnap.enemyUnits,
        bench: renderBench,
        vfx: midVfx,
      });
    }
  }

  const survivorsAlly = all.filter((u) => !u.isEnemy && u.hp > 0);
  const survivorsEnemy = all.filter((u) => u.isEnemy && u.hp > 0);
  const allyWon = survivorsAlly.length >= survivorsEnemy.length && survivorsEnemy.length === 0
    ? true
    : survivorsAlly.length > survivorsEnemy.length;

  const diffUnits = Math.abs(survivorsAlly.length - survivorsEnemy.length);
  const hpDamage = diffUnits === 0 ? 4 : 3 + diffUnits * 3;

  const endSnap = snapshotUnits(all);
  const finalPng = renderTftArenaPNG({
    roundLabel,
    playerName: allyState.name,
    playerHp: allyWon ? allyState.hp : Math.max(0, allyState.hp - hpDamage),
    playerLevel: allyState.level,
    playerGold: allyState.gold,
    enemyName: enemyState.name,
    enemyHp: allyWon ? Math.max(0, enemyState.hp - hpDamage) : enemyState.hp,
    allyUnits: endSnap.allyUnits,
    enemyUnits: endSnap.enemyUnits,
    bench: renderBench,
    vfx: [],
  });

  if (!midPng) {
    midPng = renderTftArenaPNG({
      roundLabel,
      playerName: allyState.name,
      playerHp: allyState.hp,
      playerLevel: allyState.level,
      playerGold: allyState.gold,
      enemyName: enemyState.name,
      enemyHp: enemyState.hp,
      allyUnits: startSnap.allyUnits,
      enemyUnits: startSnap.enemyUnits,
      bench: renderBench,
      vfx: [],
    });
  }

  return {
    allyWon,
    hpDamage,
    survivorsAlly: survivorsAlly.length,
    survivorsEnemy: survivorsEnemy.length,
    durationSec: Math.round(totalTicks * 0.5),
    logs,
    midPng,
    finalPng,
  };
}

function renderPlanningBoard(playerState, roundLabel, enemyName = "BOT", enemyHp = 100) {
  const allyUnits = playerState.board.map((u) => {
    const ch = getChamp(u.champId);
    const mul = STAR_MULTIPLIER[u.stars] || 1;
    const maxHp = Math.round((ch?.hp || 600) * mul);
    return {
      row: u.row,
      col: u.col,
      short: ch?.short || "?",
      cost: ch?.cost || 1,
      stars: u.stars,
      hp: maxHp,
      maxHp,
      mana: 0,
      manaMax: ch?.manaMax || 70,
      sprite: ch?.sprite || "knight",
      items: u.items || [],
    };
  });

  const bench = playerState.bench.map((b) => {
    const ch = getChamp(b.champId);
    return { short: ch?.short || "?", cost: ch?.cost || 1, stars: b.stars };
  });

  return renderTftArenaPNG({
    roundLabel,
    playerName: playerState.name,
    playerHp: playerState.hp,
    playerLevel: playerState.level,
    playerGold: playerState.gold,
    enemyName,
    enemyHp,
    allyUnits,
    enemyUnits: [],
    bench,
    vfx: [],
  });
}

module.exports = {
  getChamp,
  getItem,
  getMaxBoardSize,
  rollShop,
  computeSynergies,
  tryMergeStars,
  createPlayerState,
  addXp,
  sellValue,
  findFreeBoardSlot,
  buyShopSlot,
  grantRoundIncome,
  aiPlanTurn,
  simulateCombat,
  renderPlanningBoard,
};
