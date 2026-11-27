const { PermissionsBitField } = require("discord.js");

module.exports = {
  name: "clear",
  aliases: ["purge", "cls"],
  category: "owner",
  run: async (client, message, args) => {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
      return message.reply("❌ Bạn không có quyền Quản lý tin nhắn.");
    }
    if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
      return message.reply("❌ Tao chưa có quyền xóa tin nhắn trong kênh này.");
    }

    const amount = parseInt(args[0], 10);
    if (isNaN(amount) || amount < 1 || amount > 100) {
      return message.reply("❗ Nhập số lượng tin nhắn muốn xóa từ **1 đến 100**. VD: `miclear 20`");
    }

    await message.delete().catch(() => {});
    const deleted = await message.channel.bulkDelete(amount, true);

    const notice = await message.channel.send(`🧹 Đã dọn **${deleted.size}** tin nhắn.`);
    setTimeout(() => notice.delete().catch(() => {}), 4000);
  },
};

