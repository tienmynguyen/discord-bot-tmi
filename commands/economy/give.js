const { getBalance, addBalance, trackStat } = require("../../economy/db");

module.exports = {
  name: "give",
  aliases: ["transfer", "chuyenxu"],
  category: "economy",
  run: async (client, message, args) => {
    const target = message.mentions.users.first();
    if (!target || target.bot || target.id === message.author.id) {
      return message.reply("❌ Hãy tag người nhận hợp lệ! VD: `migive @user 100`");
    }

    const amount = parseInt(args[1], 10);
    if (isNaN(amount) || amount <= 0) {
      return message.reply("❌ Số xu chuyển phải lớn hơn 0!");
    }

    const senderBal = await getBalance(message.author.id);
    if (senderBal < amount) {
      return message.reply(`❌ Bạn chỉ có **${senderBal} xu**, không đủ để chuyển **${amount} xu**!`);
    }

    const newSenderBal = await addBalance(message.author.id, -amount);
    const newReceiverBal = await addBalance(target.id, amount);
    await trackStat(message.author.id, "giveCount", 1);

    return message.reply(
      `💸 <@${message.author.id}> đã chuyển **${amount} xu** cho <@${target.id}>!\n` +
      `💰 Số dư của bạn: **${newSenderBal} xu** | ${target.username}: **${newReceiverBal} xu**.`
    );
  },
};

