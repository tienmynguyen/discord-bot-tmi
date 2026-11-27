const { addBalance } = require("../../economy/db");

const activeGames = new Set();
const REWARD_AMOUNT = 100;

module.exports = {
  name: "doanso",
  aliases: ["guess"],
  category: "games",
  run: async (client, message, args) => {
    if (activeGames.has(message.channel.id)) {
      return message.reply("⚠️ Kênh này đang có ván đoán số diễn ra!");
    }

    let max = parseInt(args[0], 10);
    if (isNaN(max) || max < 10 || max > 10000) {
      max = 100;
    }

    const secret = Math.floor(Math.random() * max) + 1;
    let attempts = 0;
    const participants = new Set();

    activeGames.add(message.channel.id);

    await message.channel.send(
      `🔢 **ĐUA ĐOÁN SỐ (1 - ${max})!**\nMọi người hãy nhắn một số vào chat để đoán. (Gõ \`dừng\` để hủy, tự kết thúc sau 60s không ai đoán)`
    );

    const collector = message.channel.createMessageCollector({
      filter: (m) => !m.author.bot,
      idle: 60000,
    });

    collector.on("collect", async (m) => {
      const content = m.content.trim().toLowerCase();
      if (content === "dừng" || content === "stop") {
        collector.stop("manual");
        return;
      }

      if (!/^\d+$/.test(content)) return;
      const guess = parseInt(content, 10);
      if (guess < 1 || guess > max) return;

      attempts++;
      participants.add(m.author.id);

      if (guess === secret) {
        collector.stop(`win:${m.author.id}`);
      } else if (guess < secret) {
        await m.reply("🔼 Số cần tìm **LỚN hơn**!").catch(() => {});
      } else {
        await m.reply("🔽 Số cần tìm **NHỎ hơn**!").catch(() => {});
      }
    });

    collector.on("end", async (_, reason) => {
      activeGames.delete(message.channel.id);

      if (reason && reason.startsWith("win:")) {
        const winnerId = reason.split(":")[1];
        const newBal = await addBalance(winnerId, REWARD_AMOUNT);
        await message.channel.send(
          `🎉 Chúc mừng <@${winnerId}> đã đoán đúng số **${secret}** sau **${attempts}** lượt đoán (${participants.size} người tham gia)!\n💰 Thưởng **+${REWARD_AMOUNT} xu** (Số dư hiện tại: **${newBal} xu**)`
        ).catch(() => {});
      } else {
        await message.channel.send(
          `🏁 Trò chơi đoán số kết thúc! Đáp án đúng là **${secret}**.`
        ).catch(() => {});
      }
    });
  },
};

