const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const { SHOP_ITEMS, getUserProfile, buyShopTitle } = require("../../economy/db");

module.exports = {
  name: "shop",
  aliases: ["cuahang"],
  category: "economy",
  run: async (client, message, args) => {
    const profile = await getUserProfile(message.author.id);

    const lines = SHOP_ITEMS.map((item) => {
      const owned = profile.titles.includes(item.name);
      const equipped = profile.activeTitle === item.name;
      const status = equipped
        ? "✅ *(Đang đeo)*"
        : owned
        ? "🎒 *(Đã sở hữu — bấm để đeo)*"
        : `💰 **${item.price} xu**`;
      return `**${item.name}** — ${status}`;
    });

    const embed = new EmbedBuilder()
      .setColor("#ff9900")
      .setTitle("🛒 CỬA HÀNG DANH HIỆU")
      .setDescription(
        `Số dư của bạn: **${profile.balance} xu**\nDanh hiệu đang đeo: **${profile.activeTitle || "Chưa có"}**\n\n` +
        lines.join("\n")
      )
      .setFooter({ text: "Bấm nút bên dưới để mua hoặc trang bị danh hiệu (hiện trong miinfo)" });

    const row = new ActionRowBuilder().addComponents(
      SHOP_ITEMS.map((item) =>
        new ButtonBuilder()
          .setCustomId(`shop_${item.id}`)
          .setLabel(item.name)
          .setStyle(
            profile.activeTitle === item.name
              ? ButtonStyle.Success
              : profile.titles.includes(item.name)
              ? ButtonStyle.Primary
              : ButtonStyle.Secondary
          )
      )
    );

    const msg = await message.reply({ embeds: [embed], components: [row] });

    const collector = msg.createMessageComponentCollector({ time: 60000 });
    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== message.author.id) {
        return interaction.reply({ content: "❌ Hãy gõ `mishop` riêng để mua sắm!", ephemeral: true });
      }

      const itemId = interaction.customId.replace("shop_", "");
      const res = await buyShopTitle(interaction.user.id, itemId);

      if (!res.ok) {
        if (res.reason === "NO_MONEY") {
          return interaction.reply({
            content: `❌ Bạn chỉ có **${res.balance} xu**, cần **${res.item.price} xu** để mua **${res.item.name}**!`,
            ephemeral: true,
          });
        }
        return interaction.reply({ content: "❌ Vật phẩm không tồn tại.", ephemeral: true });
      }

      const notice = res.equippedOnly
        ? `✅ Đã trang bị danh hiệu **${res.item.name}**!`
        : `🎉 Mua và trang bị thành công **${res.item.name}** (-${res.item.price} xu)! Số dư còn: **${res.balance} xu**.`;

      return interaction.reply({ content: notice, ephemeral: true });
    });

    collector.on("end", () => {
      const disabledRow = new ActionRowBuilder().addComponents(
        row.components.map((b) => ButtonBuilder.from(b).setDisabled(true))
      );
      msg.edit({ components: [disabledRow] }).catch(() => {});
    });
  },
};

