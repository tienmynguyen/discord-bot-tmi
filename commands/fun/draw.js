const {
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const { isConfigured, generateImage } = require("../../ai/provider");
const { getBalance, addBalance, trackStat } = require("../../economy/db");

const COOLDOWN_MS = 15000;
const DRAW_COST = 30;
const cooldowns = new Map();

function buildRegenRow(disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("draw_regen")
      .setLabel("Vẽ lại")
      .setEmoji("🔄")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled)
  );
}

async function renderImagePayload(prompt, authorName) {
  const result = await generateImage(prompt);
  const embed = new EmbedBuilder()
    .setColor("Blue")
    .setTitle(`🎨 ${prompt.slice(0, 200)}`)
    .setFooter({ text: `Gemini 3.1 Flash Image • Yêu cầu bởi ${authorName}` })
    .setTimestamp();

  const files = [];
  if (result.buffer) {
    const filename = result.filename || "draw.png";
    files.push(new AttachmentBuilder(result.buffer, { name: filename }));
    embed.setImage(`attachment://${filename}`);
  } else if (result.url) {
    embed.setImage(result.url);
  }

  return { embeds: [embed], files };
}

module.exports = {
  name: "draw",
  category: "fun",
  aliases: ["ve"],
  run: async (client, message, args) => {
    if (!isConfigured()) {
      return message.reply("❌ Chưa cấu hình `API_KEY` trong `.env`.");
    }

    const prompt = args.join(" ").trim();
    if (!prompt) {
      return message.reply("❗ Hãy nhập mô tả bức ảnh bạn muốn vẽ. VD: `midraw con mèo mặc giáp`");
    }

    const now = Date.now();
    const lastUsed = cooldowns.get(message.author.id) || 0;
    if (now - lastUsed < COOLDOWN_MS) {
      const waitSec = Math.ceil((COOLDOWN_MS - (now - lastUsed)) / 1000);
      return message.reply(`⏳ Vui lòng đợi **${waitSec}s** trước khi vẽ tiếp.`);
    }

    const bal = await getBalance(message.author.id);
    if (bal < DRAW_COST) {
      return message.reply(`❌ Bạn cần **${DRAW_COST} xu** để vẽ ảnh (Hiện có: **${bal} xu**). Dùng \`midiemdanh\` để kiếm xu!`);
    }

    cooldowns.set(message.author.id, now);
    await addBalance(message.author.id, -DRAW_COST);
    await trackStat(message.author.id, "drawCount", 1);

    try {
      await message.channel.sendTyping();
      const authorName = message.member?.displayName || message.author.username;
      const payload = await renderImagePayload(prompt, authorName);

      const sent = await message.reply({
        content: `💸 Đã trừ **${DRAW_COST} xu** (Còn: **${bal - DRAW_COST} xu**)`,
        ...payload,
        components: [buildRegenRow(false)],
      });

      const collector = sent.createMessageComponentCollector({ time: 120000 });

      collector.on("collect", async (interaction) => {
        if (interaction.user.id !== message.author.id) {
          return interaction.reply({
            content: "❌ Chỉ người gọi lệnh mới có thể bấm Vẽ lại!",
            ephemeral: true,
          });
        }

        const currentBal = await getBalance(interaction.user.id);
        if (currentBal < DRAW_COST) {
          return interaction.reply({
            content: `❌ Bạn chỉ còn **${currentBal} xu**, cần **${DRAW_COST} xu** để vẽ lại!`,
            ephemeral: true,
          });
        }

        await interaction.deferUpdate();
        await addBalance(interaction.user.id, -DRAW_COST);
        try {
          const newPayload = await renderImagePayload(prompt, authorName);
          await sent.edit({
            content: `💸 Đã trừ **${DRAW_COST} xu** để vẽ lại (Còn: **${currentBal - DRAW_COST} xu**)`,
            ...newPayload,
            components: [buildRegenRow(false)],
          });
        } catch (err) {
          console.error("❌ Lỗi vẽ lại:", err);
          await addBalance(interaction.user.id, DRAW_COST);
          await interaction.followUp({ content: "❌ Không thể vẽ lại lúc này (đã hoàn lại xu).", ephemeral: true });
        }
      });

      collector.on("end", () => {
        sent.edit({ components: [buildRegenRow(true)] }).catch(() => {});
      });
    } catch (error) {
      console.error("❌ Lỗi AI Draw:", error);
      await addBalance(message.author.id, DRAW_COST);
      await message.reply("❌ Có lỗi xảy ra khi tạo ảnh (đã hoàn lại 30 xu). Vui lòng thử lại sau.");
    }
  },
};
