const { EmbedBuilder, PermissionsBitField } = require("discord.js");

module.exports = {
    name: "ban",
    category: "owner",
    run: async (client, message, args) => {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return message.reply("bình tĩnh nào, đừng nóng (bạn không có quyền Ban).");
        }

        if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return message.reply("Tao chưa có quyền Ban Members trong server này.");
        }

        const member =
            message.mentions.members.first() ||
            (args[0] ? await message.guild.members.fetch(args[0]).catch(() => null) : null);

        if (!member) return message.reply("ban ai?");
        if (member.id === message.author.id) {
            return message.reply("tính tự huỷ à đồ đần");
        }
        if (member.id === client.user.id) {
            return message.reply("tính ban cả tao à?");
        }
        if (member.id === message.guild.ownerId) {
            return message.reply("không thể ban chủ server!");
        }
        if (message.member.roles.highest.position <= member.roles.highest.position && message.author.id !== message.guild.ownerId) {
            return message.reply("mạnh quá chơi không lại");
        }
        if (!member.bannable) {
            return message.reply("Role của tao thấp hơn người này nên không ban được.");
        }

        const reason = args.slice(1).join(" ").trim();
        try {
            await member.ban({ reason: reason || "Không có lý do" });
            const banmessage = new EmbedBuilder()
                .setColor("#00aaaa")
                .setDescription(
                    `${member.user} đã bị bay màu, 1 phút mặc niệm bắt đầu: **${
                        reason || "-"
                    }**`
                );
            await message.channel.send({ embeds: [banmessage] });
        } catch (e) {
            console.error("Ban error:", e);
            await message.reply("Không thể ban thành viên này.");
        }
    },
};