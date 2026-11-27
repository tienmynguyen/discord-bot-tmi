const { EmbedBuilder, PermissionsBitField } = require("discord.js");

function parseDurationMs(str) {
  if (!str) return null;
  if (str === "0" || str.toLowerCase() === "off") return 0;
  const match = str.trim().toLowerCase().match(/^(\d+)(s|m|h|d)$/);
  if (!match) return null;
  const val = parseInt(match[1], 10);
  const unit = match[2];
  const mult = unit === "s" ? 1000 : unit === "m" ? 60000 : unit === "h" ? 3600000 : 86400000;
  return val * mult;
}

const MAX_TIMEOUT_MS = 28 * 24 * 60 * 60 * 1000;

module.exports = {
  name: "mute",
  aliases: ["timeout", "unmute"],
  category: "owner",
  run: async (client, message, args) => {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
      return message.reply("❌ Bạn không có quyền Timeout thành viên.");
    }
    if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
      return message.reply("❌ Tao chưa có quyền Timeout (Moderate Members) trong server này.");
    }

    const member =
      message.mentions.members.first() ||
      (args[0] ? await message.guild.members.fetch(args[0]).catch(() => null) : null);

    if (!member) {
      return message.reply("❗ Hãy tag thành viên! VD: `mimute @user 10m [lý do]` hoặc `mimute @user 0` để gỡ.");
    }
    if (member.id === message.author.id) {
      return message.reply("tự lấy băng dính dán miệng đi");
    }
    if (member.id === client.user.id || member.id === message.guild.ownerId) {
      return message.reply("❌ Không thể mute người này.");
    }
    if (!member.moderatable) {
      return message.reply("❌ Role của tao thấp hơn người này nên không timeout được.");
    }

    const durationArg = args[1] || "5m";
    const ms = parseDurationMs(durationArg);

    if (ms === null) {
      return message.reply("❗ Thời gian không hợp lệ! Dùng dạng `10s`, `5m`, `1h`, `1d` hoặc `0` để gỡ.");
    }

    if (ms === 0) {
      await member.timeout(null, `Unmuted by ${message.author.tag}`);
      return message.reply(`🔊 Đã gỡ timeout cho ${member.user}.`);
    }

    if (ms > MAX_TIMEOUT_MS) {
      return message.reply("❌ Thời gian timeout tối đa là **28 ngày** (`28d`).");
    }

    const reason = args.slice(2).join(" ").trim() || "Không có lý do";
    await member.timeout(ms, reason);

    const embed = new EmbedBuilder()
      .setColor("#ff5555")
      .setDescription(
        `🔇 ${member.user} đã bị khóa mõm trong **${durationArg}**.\n📋 Lý do: **${reason}**`
      );

    await message.channel.send({ embeds: [embed] });
  },
};
