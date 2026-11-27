const { getBalance } = require("../../economy/db");

module.exports = {
  name: "xu",
  aliases: ["bal", "balance", "money"],
  category: "economy",
  run: async (client, message, args) => {
    const target = message.mentions.users.first() || message.author;
    const balance = await getBalance(target.id);

    if (target.id === message.author.id) {
      return message.reply(`💰 Bạn hiện đang có **${balance} xu**.`);
    }
    return message.reply(`💰 **${target.username}** hiện đang có **${balance} xu**.`);
  },
};

