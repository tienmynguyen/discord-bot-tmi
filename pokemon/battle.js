const { MOVES, TYPE_EMOJI, getAnimatedUrl, getSpecies, getSpriteUrl, getTypeEffectiveness } = require("./data");
const { calcStats } = require("./db");

function createFighter(instance, ownerName = "Trainer") {
  const sp = getSpecies(instance.dexId);
  if (!sp) return null;
  const stats = calcStats(sp, instance.level, instance.iv ?? 15, instance.shiny);
  const moves = (sp.moves || ["tackle"]).map((id) => MOVES[id] || MOVES.tackle);
  return {
    ownerName,
    uid: instance.uid,
    dexId: sp.id,
    name: `${instance.shiny ? "✨ " : ""}${sp.name}`,
    rawName: sp.name,
    types: sp.types,
    level: instance.level,
    shiny: Boolean(instance.shiny),
    stats,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    moves,
    sprite: getSpriteUrl(sp.id, instance.shiny),
    ani: getAnimatedUrl(sp, instance.shiny, false),
    aniBack: getAnimatedUrl(sp, instance.shiny, true),
  };
}

function executeAttack(attacker, defender, move) {
  const rollAcc = Math.random() * 100;
  if (rollAcc > (move.acc || 100)) {
    return {
      hit: false,
      damage: 0,
      eff: 1,
      crit: false,
      log: `💨 **${attacker.name}** dùng **${TYPE_EMOJI[move.type] || ""} ${move.name}** nhưng bị trượt!`,
    };
  }

  const eff = getTypeEffectiveness(move.type, defender.types);
  if (eff === 0) {
    return {
      hit: true,
      damage: 0,
      eff: 0,
      crit: false,
      log: `🛡️ **${attacker.name}** dùng **${move.name}** — *Không có tác dụng lên ${defender.name}!*`,
    };
  }

  const stab = attacker.types.includes(move.type) ? 1.5 : 1.0;
  const crit = Math.random() < 0.08;
  const critMult = crit ? 1.5 : 1.0;
  const rand = 0.88 + Math.random() * 0.14;

  const baseDmg =
    (((2 * attacker.level) / 5 + 2) *
      move.power *
      (attacker.stats.atk / Math.max(1, defender.stats.def))) /
      42 +
    2;

  const damage = Math.max(1, Math.round(baseDmg * stab * eff * critMult * rand));
  defender.hp = Math.max(0, defender.hp - damage);

  let effText = "";
  if (eff >= 2) effText = " 🔥 *Siêu hiệu quả!*";
  else if (eff <= 0.5) effText = " 🧊 *Không hiệu quả lắm...*";
  const critText = crit ? " 💥 **Chí mạng!**" : "";

  return {
    hit: true,
    damage,
    eff,
    crit,
    log: `${TYPE_EMOJI[move.type] || "⚔️"} **${attacker.name}** dùng **${move.name}** gây **${damage}** sát thương!${critText}${effText}`,
  };
}

function renderHpBar(hp, maxHp, size = 10) {
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  const filled = Math.round(ratio * size);
  const block = ratio > 0.5 ? "🟩" : ratio > 0.2 ? "🟨" : "🟥";
  return `${block.repeat(filled)}${"⬛".repeat(size - filled)} \`${hp}/${maxHp} HP\``;
}

module.exports = {
  createFighter,
  executeAttack,
  renderHpBar,
};

