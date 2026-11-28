const { EmbedBuilder, PermissionsBitField, ChannelType } = require("discord.js");
const { getUserProfile, SHOP_ITEMS, HIDDEN_TITLES } = require("../../economy/db");
const { getTrainer, getPartner, getPokeRankTitle } = require("../../pokemon/db");
const { getSpecies } = require("../../pokemon/data");

const KEY_PERMISSIONS = [
  { flag: PermissionsBitField.Flags.Administrator, label: "Administrator" },
  { flag: PermissionsBitField.Flags.ManageGuild, label: "Quản lý Server" },
  { flag: PermissionsBitField.Flags.BanMembers, label: "Ban Thành Viên" },
  { flag: PermissionsBitField.Flags.KickMembers, label: "Kick Thành Viên" },
  { flag: PermissionsBitField.Flags.ModerateMembers, label: "Timeout Thành Viên" },
  { flag: PermissionsBitField.Flags.ManageChannels, label: "Quản lý Kênh" },
  { flag: PermissionsBitField.Flags.ManageRoles, label: "Quản lý Vai Trò" },
  { flag: PermissionsBitField.Flags.ManageMessages, label: "Quản lý Tin Nhắn" },
  { flag: PermissionsBitField.Flags.MentionEveryone, label: "Tag @everyone" },
];

function toDiscordTimestamp(date) {
  if (!date) return "Không rõ";
  const unix = Math.floor(date.getTime() / 1000);
  return `<t:${unix}:F> (<t:${unix}:R>)`;
}

module.exports = {
  name: "info",
  category: "info",
  aliases: ["userinfo", "whois", "svinfo"],
  run: async (client, message, args) => {
    const sub = args[0]?.toLowerCase();

    // Xem thông tin server: miinfo server | miinfo sv
    if (sub === "server" || sub === "sv") {
      const guild = await message.guild.fetch().catch(() => message.guild);
      const channels = guild.channels.cache;
      const textCount = channels.filter((c) => c.type === ChannelType.GuildText).size;
      const voiceCount = channels.filter((c) => c.type === ChannelType.GuildVoice).size;
      const categoryCount = channels.filter((c) => c.type === ChannelType.GuildCategory).size;

      const serverEmbed = new EmbedBuilder()
        .setColor("#00b0f4")
        .setTitle(`🏠 Thông tin Server: ${guild.name}`)
        .setThumbnail(guild.iconURL({ extension: "png", size: 1024 }) || null)
        .addFields(
          { name: "🆔 Server ID", value: `\`${guild.id}\``, inline: true },
          { name: "👑 Chủ sở hữu", value: `<@${guild.ownerId}>`, inline: true },
          { name: "👥 Thành viên", value: `${guild.memberCount}`, inline: true },
          { name: "📅 Ngày tạo", value: toDiscordTimestamp(guild.createdAt), inline: false },
          {
            name: "💬 Kênh",
            value: `Text: **${textCount}** | Voice: **${voiceCount}** | Danh mục: **${categoryCount}**`,
            inline: false,
          },
          {
            name: "🎭 Tài nguyên",
            value: `Roles: **${guild.roles.cache.size}** | Emojis: **${guild.emojis.cache.size}** | Stickers: **${guild.stickers.cache.size}**`,
            inline: false,
          },
          {
            name: "🚀 Boost",
            value: `Cấp **${guild.premiumTier}** (${guild.premiumSubscriptionCount || 0} boosts)`,
            inline: true,
          },
          {
            name: "🛡️ Xác minh",
            value: `Cấp độ ${guild.verificationLevel}`,
            inline: true,
          }
        )
        .setTimestamp();

      if (guild.bannerURL()) {
        serverEmbed.setImage(guild.bannerURL({ size: 1024 }));
      }

      return message.reply({ embeds: [serverEmbed] });
    }

    // Xem thông tin thành viên / user
    const targetId =
      message.mentions.users.first()?.id ||
      args[0]?.replace(/[<@!>]/g, "") ||
      message.author.id;

    let member = await message.guild.members.fetch(targetId).catch(() => null);
    let user = member?.user || (await client.users.fetch(targetId, { force: true }).catch(() => null));

    if (!user) {
      return message.reply("❌ Không tìm thấy người dùng này.");
    }

    // Fetch full user để lấy banner & accentColor thật từ API
    user = await user.fetch(true).catch(() => user);
    const ecoProfile = await getUserProfile(user.id);
    const pokeTrainer = await getTrainer(user.id);
    const pokePartner = getPartner(pokeTrainer);
    const pokePartnerSp = pokePartner ? getSpecies(pokePartner.dexId) : null;

    const avatarURL = (member || user).displayAvatarURL({
      extension: "png",
      size: 4096,
      forceStatic: false,
    });
    const bannerURL = user.bannerURL({ size: 1024 });
    const flags = user.flags?.toArray() || [];

    const embed = new EmbedBuilder()
      .setColor(member?.displayHexColor && member.displayHexColor !== "#000000" ? member.displayHexColor : (user.accentColor || "#00b0f4"))
      .setTitle(`👤 Thông tin của ${member ? member.displayName : user.username}`)
      .setThumbnail(avatarURL)
      .addFields(
        { name: "🏷️ Username", value: `\`${user.tag || user.username}\``, inline: true },
        { name: "🆔 User ID", value: `\`${user.id}\``, inline: true },
        { name: "🤖 Loại", value: user.bot ? "Bot" : "Người dùng", inline: true },
        { name: "💰 Số dư", value: `**${ecoProfile.balance} xu**`, inline: true },
        { name: "🎖️ Danh hiệu", value: `${ecoProfile.activeTitle || "Chưa có"} (${(ecoProfile.titles || []).length}/${SHOP_ITEMS.length + HIDDEN_TITLES.length})`, inline: true },
        { name: "♟️ Elo Thế Cờ", value: `**${ecoProfile.cpElo || 800} Elo**`, inline: true },
        {
          name: "🔴 Pokémon",
          value: pokePartnerSp
            ? `${getPokeRankTitle(pokeTrainer.elo)} • ${pokePartner.shiny ? "✨ " : ""}${pokePartnerSp.name} (Lv.${pokePartner.level})`
            : "Chưa bắt đầu (`/poke start`)",
          inline: true,
        },
        { name: "🔥 Chuỗi điểm danh", value: `${ecoProfile.streak || 0} ngày`, inline: true },
        { name: "📅 Tạo tài khoản", value: toDiscordTimestamp(user.createdAt), inline: false }
      );

    if (member) {
      const roles = member.roles.cache
        .filter((r) => r.id !== message.guild.id)
        .sort((a, b) => b.position - a.position)
        .map((r) => `<@&${r.id}>`);

      const roleText =
        roles.length > 0
          ? roles.slice(0, 15).join(", ") + (roles.length > 15 ? ` (+${roles.length - 15} khác)` : "")
          : "Không có role";

      const perms = KEY_PERMISSIONS.filter((p) => member.permissions.has(p.flag)).map((p) => p.label);

      embed.addFields(
        { name: "📥 Tham gia server", value: toDiscordTimestamp(member.joinedAt), inline: false },
        { name: "📝 Biệt danh", value: member.nickname || "Không có", inline: true },
        {
          name: "🚀 Boost server",
          value: member.premiumSince ? toDiscordTimestamp(member.premiumSince) : "Chưa boost",
          inline: true,
        },
        {
          name: "🔇 Timeout",
          value: member.isCommunicationDisabled() ? toDiscordTimestamp(member.communicationDisabledUntil) : "Không",
          inline: true,
        },
        { name: `🎭 Vai trò (${roles.length})`, value: roleText, inline: false },
        {
          name: "🔑 Quyền nổi bật",
          value: perms.length > 0 ? perms.join(", ") : "Thành viên thường",
          inline: false,
        }
      );
    } else {
      embed.addFields({
        name: "ℹ️ Ghi chú",
        value: "Người dùng này hiện không ở trong server.",
        inline: false,
      });
    }

    if (flags.length > 0) {
      embed.addFields({ name: "🏅 Huy hiệu", value: flags.join(", "), inline: false });
    }

    const links = [`[Avatar](${avatarURL})`];
    if (bannerURL) {
      links.push(`[Banner](${bannerURL})`);
      embed.setImage(bannerURL);
    }
    embed.addFields({ name: "🔗 Liên kết", value: links.join(" • "), inline: false });
    embed.setFooter({ text: "Mẹo: dùng `miinfo server` để xem thông tin server" }).setTimestamp();

    await message.reply({ embeds: [embed] });
  },
};
