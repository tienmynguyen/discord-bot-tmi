const { PermissionsBitField } = require("discord.js");
const { setWelcomeChannel } = require("../../utility/welcomeStore");

module.exports = {
  name: "welcome",
  aliases: ["chaomung"],
  category: "owner",
  run: async (client, message, args) => {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
      return message.reply("❌ Bạn cần quyền Quản lý Server để cài đặt kênh chào mừng.");
    }

    const sub = args[0]?.toLowerCase();
    if (sub === "off" || sub === "tat") {
      await setWelcomeChannel(message.guild.id, null);
      return message.reply("🔕 Đã tắt tin nhắn chào mừng thành viên mới.");
    }

    const channel = message.mentions.channels.first() || message.channel;
    await setWelcomeChannel(message.guild.id, channel.id);
    return message.reply(`👋 Đã bật chào mừng thành viên mới tại ${channel}! (Dùng \`miwelcome off\` để tắt)`);
  },
};

