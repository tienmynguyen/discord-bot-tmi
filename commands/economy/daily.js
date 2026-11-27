const { claimDaily } = require("../../economy/db");

module.exports = {
  name: "diemdanh",
  aliases: ["daily", "dd"],
  category: "economy",
  run: async (client, message, args) => {
    const result = await claimDaily(message.author.id, 500);

    if (!result.ok) {
      return message.reply(
        `⏳ Bạn đã điểm danh hôm nay rồi! Chuỗi hiện tại: **${result.streak} ngày** | Số dư: **${result.balance} xu**.`
      );
    }

    const bonusText = result.bonus > 0 ? ` + **${result.bonus} xu** *(Thưởng mốc ${result.streak} ngày liên tiếp!)*` : "";
    return message.reply(
      `✅ Điểm danh thành công! Bạn nhận được **+${result.reward} xu**${bonusText}.\n` +
      `🔥 Chuỗi điểm danh: **${result.streak} ngày** | 💰 Số dư: **${result.balance} xu**.`
    );
  },
};

