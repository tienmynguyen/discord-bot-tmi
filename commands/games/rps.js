const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getBalance, addBalance } = require("../../economy/db");

const CHOICES = {
  rock: { label: "Búa", emoji: "✊", beats: "scissors" },
  scissors: { label: "Kéo", emoji: "✌️", beats: "paper" },
  paper: { label: "Bao", emoji: "✋", beats: "rock" },
};

const activeGames = new Set();

function buildRow(disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("rps_rock").setLabel("Búa").setEmoji("✊").setStyle(ButtonStyle.Secondary).setDisabled(disabled),
    new ButtonBuilder().setCustomId("rps_scissors").setLabel("Kéo").setEmoji("✌️").setStyle(ButtonStyle.Secondary).setDisabled(disabled),
    new ButtonBuilder().setCustomId("rps_paper").setLabel("Bao").setEmoji("✋").setStyle(ButtonStyle.Secondary).setDisabled(disabled)
  );
}

module.exports = {
  name: "kbb",
  aliases: ["rps", "oantuti"],
  category: "games",
  run: async (client, message, args) => {
    if (activeGames.has(message.channel.id)) {
      return message.reply("⚠️ Kênh này đang có ván Oẳn Tù Tì diễn ra!");
    }

    const opponent = message.mentions.users.first();
    if (!opponent || opponent.bot || opponent.id === message.author.id) {
      return message.reply("❌ Hãy tag một người chơi hợp lệ! VD: `mikbb @user [tiền cược]`");
    }

    let bet = 0;
    if (args[1] !== undefined) {
      bet = parseInt(args[1], 10);
      if (isNaN(bet) || bet < 0) {
        return message.reply("❌ Số xu cược không hợp lệ!");
      }
    }

    if (bet > 0) {
      const bal1 = await getBalance(message.author.id);
      const bal2 = await getBalance(opponent.id);
      if (bal1 < bet) return message.reply(`❌ Bạn chỉ có **${bal1} xu**, không đủ cược **${bet} xu**!`);
      if (bal2 < bet) return message.reply(`❌ **${opponent.username}** chỉ có **${bal2} xu**, không đủ cược **${bet} xu**!`);
    }

    activeGames.add(message.channel.id);

    const picks = new Map();
    const betText = bet > 0 ? ` | 💰 Cược: **${bet} xu**` : "";
    const msg = await message.channel.send({
      content: `✊✌️✋ **OẲN TÙ TÌ**: <@${message.author.id}> vs <@${opponent.id}>${betText}\nCả hai hãy chọn bí mật trong **30 giây**!`,
      components: [buildRow(false)],
    });

    const collector = msg.createMessageComponentCollector({ time: 30000 });

    collector.on("collect", async (interaction) => {
      const uid = interaction.user.id;
      if (uid !== message.author.id && uid !== opponent.id) {
        return interaction.reply({ content: "❌ Bạn không tham gia ván này!", ephemeral: true });
      }
      if (picks.has(uid)) {
        return interaction.reply({ content: "✅ Bạn đã chọn rồi, đang chờ đối thủ!", ephemeral: true });
      }

      const choice = interaction.customId.replace("rps_", "");
      picks.set(uid, choice);
      await interaction.reply({ content: `🔒 Bạn đã chọn ${CHOICES[choice].emoji} **${CHOICES[choice].label}**!`, ephemeral: true });

      if (picks.size === 2) {
        collector.stop("done");
      }
    });

    collector.on("end", async (_, reason) => {
      activeGames.delete(message.channel.id);

      if (reason !== "done") {
        return msg.edit({
          content: "⏰ Hết thời gian! Ván Oẳn Tù Tì bị hủy.",
          components: [buildRow(true)],
        }).catch(() => {});
      }

      const p1Choice = picks.get(message.author.id);
      const p2Choice = picks.get(opponent.id);
      const c1 = CHOICES[p1Choice];
      const c2 = CHOICES[p2Choice];

      let resultLine = "";
      if (p1Choice === p2Choice) {
        resultLine = `🤝 **HÒA!** Cả hai cùng ra ${c1.emoji} **${c1.label}**!`;
      } else {
        const p1Wins = c1.beats === p2Choice;
        const winner = p1Wins ? message.author : opponent;
        const loser = p1Wins ? opponent : message.author;
        let rewardText = "";
        if (bet > 0) {
          const newWin = await addBalance(winner.id, bet);
          const newLose = await addBalance(loser.id, -bet);
          rewardText = `\n💰 <@${winner.id}> **+${bet} xu** (Tổng: **${newWin} xu**) | <@${loser.id}> **-${bet} xu** (Còn: **${newLose} xu**)`;
        }
        resultLine = `🏆 <@${winner.id}> chiến thắng!${rewardText}`;
      }

      await msg.edit({
        content:
          `✊✌️✋ **KẾT QUẢ OẲN TÙ TÌ**\n` +
          `<@${message.author.id}>: ${c1.emoji} **${c1.label}**  vs  <@${opponent.id}>: ${c2.emoji} **${c2.label}**\n\n${resultLine}`,
        components: [buildRow(true)],
      }).catch(() => {});
    });
  },
};

