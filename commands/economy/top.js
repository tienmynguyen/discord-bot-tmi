const { EmbedBuilder } = require("discord.js");
const { getTopBalances } = require("../../economy/db");

module.exports = {
  name: "top",
  aliases: ["lb", "rich"],
  category: "economy",
  run: async (client, message, args) => {
    const topList = await getTopBalances(10);

    if (topList.length === 0) {
      return message.reply("📭 Chưa có dữ liệu người chơi nào.");
    }

    const medals = ["🥇", "🥈", "🥉"];
    const lines = topList.map((entry, idx) => {
      const prefix = medals[idx] || `**${idx + 1}.**`;
      const titleTag = entry.activeTitle ? ` • *${entry.activeTitle}*` : "";
      return `${prefix} <@${entry.userId}> — **${entry.balance} xu**${titleTag}`;
    });

    const embed = new EmbedBuilder()
      .setColor("#ffd700")
      .setTitle("🏆 BẢNG XẾP HẠNG ĐẠI GIA XU")
      .setDescription(lines.join("\n"))
      .setTimestamp();

    await message.reply({ embeds: [embed] });
  },
};

