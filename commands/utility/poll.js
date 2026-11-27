const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

const NUMBER_EMOJIS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"];

module.exports = {
  name: "poll",
  aliases: ["binhchon", "vote"],
  category: "utility",
  run: async (client, message, args) => {
    const raw = args.join(" ").trim();
    const parts = raw.split("|").map((p) => p.trim()).filter(Boolean);

    if (parts.length < 3 || parts.length > 6) {
      return message.reply(
        "❗ Cú pháp: `mipoll <Câu hỏi> | <Lựa chọn 1> | <Lựa chọn 2> ...` (2 đến 5 lựa chọn)"
      );
    }

    const question = parts[0];
    const options = parts.slice(1);
    const votes = new Map(); // userId -> optionIndex

    const buildEmbed = () => {
      const total = votes.size;
      const counts = Array(options.length).fill(0);
      for (const idx of votes.values()) counts[idx]++;

      const desc = options
        .map((opt, idx) => {
          const count = counts[idx];
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          const barLen = Math.round(pct / 10);
          const bar = "█".repeat(barLen) + "░".repeat(10 - barLen);
          return `${NUMBER_EMOJIS[idx]} **${opt}**\n\`${bar}\` **${count}** phiếu (${pct}%)`;
        })
        .join("\n\n");

      return new EmbedBuilder()
        .setColor("#5865F2")
        .setTitle(`📊 ${question}`)
        .setDescription(desc)
        .setFooter({ text: `Tổng số phiếu: ${total} • Tạo bởi ${message.member?.displayName || message.author.username}` })
        .setTimestamp();
    };

    const row = new ActionRowBuilder().addComponents(
      options.map((opt, idx) =>
        new ButtonBuilder()
          .setCustomId(`poll_${idx}`)
          .setLabel(opt.slice(0, 40))
          .setEmoji(NUMBER_EMOJIS[idx])
          .setStyle(ButtonStyle.Secondary)
      )
    );

    const msg = await message.channel.send({ embeds: [buildEmbed()], components: [row] });

    const collector = msg.createMessageComponentCollector({ time: 24 * 60 * 60 * 1000 });
    collector.on("collect", async (interaction) => {
      const idx = parseInt(interaction.customId.replace("poll_", ""), 10);
      votes.set(interaction.user.id, idx);
      await interaction.update({ embeds: [buildEmbed()], components: [row] });
    });

    collector.on("end", () => {
      const disabledRow = new ActionRowBuilder().addComponents(
        row.components.map((b) => ButtonBuilder.from(b).setDisabled(true))
      );
      msg.edit({ components: [disabledRow] }).catch(() => {});
    });
  },
};

