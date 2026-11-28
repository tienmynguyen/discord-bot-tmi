const { rollDice } = require("../../dnd/dice");

module.exports = {
  name: "roll",
  aliases: ["dice", "xucxac"],
  category: "games",
  run: async (client, message, args) => {
    const formula = args[0] || "1d20";
    const res = rollDice(formula);

    if (!res) {
      return message.reply("❗ Cú pháp không hợp lệ! VD: `miroll 1d20`, `miroll 2d6+3`, `miroll 1d100`");
    }

    let badge = "";
    if (res.isCrit20) badge = " 🔥 **CRITICAL SUCCESS (20)!**";
    else if (res.isCritFail1) badge = " 💀 **CRITICAL FAIL (1)!**";

    const modStr = res.modifier > 0 ? ` + ${res.modifier}` : res.modifier < 0 ? ` - ${Math.abs(res.modifier)}` : "";
    return message.reply(
      `🎲 <@${message.author.id}> tung **${res.formula}**: [${res.rolls.join(", ")}]${modStr} = **${res.total}**${badge}`
    );
  },
};

