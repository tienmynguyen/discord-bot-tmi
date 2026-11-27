const { claimDaily } = require("../../economy/db");

module.exports = {
  name: "diemdanh",
  aliases: ["daily", "dd"],
  category: "economy",
  run: async (client, message, args) => {
    const result = await claimDaily(message.author.id, 500);

    if (!result.ok) {
      return message.reply(
        `⏳ Bạn đã điểm danh hôm nay rồi! Số dư hiện tại: **${result.balance} xu**. Hãy quay lại vào ngày mai.`
      );
    }

    return message.reply(
      `✅ Điểm danh thành công! Bạn nhận được **+${result.reward} xu**.\n💰 Số dư hiện tại: **${result.balance} xu**.`
    );
  },
};

