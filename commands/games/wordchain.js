const { EmbedBuilder } = require("discord.js");

const STARTER_WORDS = [
  "con mèo",
  "bầu trời",
  "mùa hè",
  "ánh nắng",
  "dòng sông",
  "cây xanh",
  "ngọn núi",
  "bạn thân",
  "học sinh",
  "thành phố",
];

const activeGames = new Set();
const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

function normalizePhrase(text) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

module.exports = {
  name: "noitu",
  aliases: ["noichu", "wordchain"],
  category: "games",
  run: async (client, message, args) => {
    if (activeGames.has(message.channel.id)) {
      return message.reply("⚠️ Kênh này đang có ván nối từ diễn ra!");
    }

    let currentPhrase = args.length >= 2
      ? normalizePhrase(args.join(" "))
      : STARTER_WORDS[Math.floor(Math.random() * STARTER_WORDS.length)];

    let parts = currentPhrase.split(" ");
    if (parts.length !== 2) {
      currentPhrase = STARTER_WORDS[Math.floor(Math.random() * STARTER_WORDS.length)];
      parts = currentPhrase.split(" ");
    }

    const usedWords = new Set([currentPhrase]);
    const scores = new Map();
    let lastPlayerId = null;

    activeGames.add(message.channel.id);

    await message.channel.send(
      `🔤 **BẮT ĐẦU NỐI TỪ!**\n` +
      `Từ mở đầu: **${currentPhrase}**\n` +
      `👉 Mọi người hãy nhắn cụm **2 tiếng** bắt đầu bằng chữ **"${parts[1]}"**!\n` +
      `⏳ Nếu sau **2 ngày** không ai nối tiếp được, người ra từ cuối cùng sẽ thắng! (Gõ \`dừng\` để kết thúc)`
    );

    const collector = message.channel.createMessageCollector({
      filter: (m) => !m.author.bot && !m.content.toLowerCase().startsWith(client.prefix || "mi"),
      idle: TWO_DAYS_MS,
    });

    collector.on("collect", async (m) => {
      const text = normalizePhrase(m.content);
      if (text === "dừng" || text === "stop") {
        collector.stop("manual");
        return;
      }

      const words = text.split(" ");
      if (words.length !== 2) return;

      const requiredStart = currentPhrase.split(" ")[1];
      if (words[0] !== requiredStart) return;

      if (m.author.id === lastPlayerId) {
        await m.react("⏳").catch(() => {});
        return;
      }

      if (usedWords.has(text)) {
        await m.reply(`❌ Cụm **"${text}"** đã được dùng rồi!`);
        return;
      }

      usedWords.add(text);
      currentPhrase = text;
      lastPlayerId = m.author.id;
      scores.set(m.author.id, (scores.get(m.author.id) || 0) + 1);

      await m.react("✅").catch(() => {});
    });

    collector.on("end", async (_, reason) => {
      activeGames.delete(message.channel.id);

      const ranking = [...scores.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([id, pts], idx) => `${idx + 1}. <@${id}> — **${pts}** điểm`)
        .join("\n");

      let statusLine = "Trò chơi đã được dừng.";
      if (reason === "idle") {
        statusLine = lastPlayerId
          ? `🏆 **<@${lastPlayerId}> đã chiến thắng!** (Sau **2 ngày** không ai nối tiếp được từ **"${currentPhrase}"**)`
          : "⏰ Đã hết **2 ngày** nhưng chưa có ai tham gia nối từ!";
      }

      const embed = new EmbedBuilder()
        .setColor("#00ccff")
        .setTitle("🏁 Kết thúc trò chơi Nối Từ!")
        .setDescription(
          `${statusLine}\nTổng số từ đã nối: **${usedWords.size}**\n\n**🏆 Bảng xếp hạng:**\n${ranking || "Chưa có ai ghi điểm."}`
        );

      await message.channel.send({ embeds: [embed] }).catch(() => {});
    });
  },
};

