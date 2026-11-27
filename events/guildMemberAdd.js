const { EmbedBuilder } = require("discord.js");
const { getWelcomeChannel } = require("../utility/welcomeStore");

module.exports = async (client, member) => {
  const channelId = await getWelcomeChannel(member.guild.id);
  if (!channelId) return;

  const channel = await member.guild.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor("#00ccff")
    .setTitle(`👋 Chào mừng ${member.displayName} đến với ${member.guild.name}!`)
    .setDescription(
      `Xin chào ${member.user}! Server hiện có **${member.guild.memberCount}** thành viên.\n` +
      `Gõ \`mihelp\` để xem các lệnh và \`midiemdanh\` để nhận **500 xu** đầu tiên nhé!`
    )
    .setThumbnail(member.user.displayAvatarURL({ extension: "png", size: 512 }))
    .setTimestamp();

  await channel.send({ embeds: [embed] }).catch(() => {});
};

