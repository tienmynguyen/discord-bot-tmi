const {
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const {
  SHOP_ITEMS,
  HIDDEN_TITLES,
  getUserProfile,
  equipTitle,
} = require("../../economy/db");

const PAGE_SIZE = 25;

module.exports = {
  name: "danhhieu",
  aliases: ["titles", "title"],
  category: "economy",
  run: async (client, message, args) => {
    const uid = message.author.id;
    let profile = await getUserProfile(uid);
    const totalAll = SHOP_ITEMS.length + HIDDEN_TITLES.length;

    if (!profile.titles || profile.titles.length === 0) {
      return message.reply(
        `📭 Bạn chưa sở hữu danh hiệu nào (0/${totalAll})! Dùng \`/shop\` để mua hoặc mở **Túi Mù 100 Danh Hiệu Ẩn**!`
      );
    }

    let page = 0;

    const buildView = (prof, pg, disabled = false) => {
      const totalPages = Math.max(1, Math.ceil(prof.titles.length / PAGE_SIZE));
      pg = Math.max(0, Math.min(totalPages - 1, pg));
      const slice = prof.titles.slice(pg * PAGE_SIZE, (pg + 1) * PAGE_SIZE);

      const listStr = slice
        .map((name) => {
          const hidden = HIDDEN_TITLES.find((h) => h.name === name);
          const tag = hidden ? ` *(${hidden.rarity})*` : " *(Shop)*";
          const eq = prof.activeTitle === name ? " ✅" : "";
          return `• **${name}**${tag}${eq}`;
        })
        .join("\n");

      const embed = new EmbedBuilder()
        .setColor("#a855f7")
        .setTitle(`🎖️ BỘ SƯU TẬP DANH HIỆU (${prof.titles.length}/${totalAll})`)
        .setDescription(
          `Đang trang bị: **${prof.activeTitle || "Chưa có"}**\n\n${listStr}`
        )
        .setFooter({ text: `Trang ${pg + 1}/${totalPages} • Chọn trong menu bên dưới để đeo` });

      const select = new StringSelectMenuBuilder()
        .setCustomId("title_equip")
        .setPlaceholder("🎖️ Chọn danh hiệu muốn đeo...")
        .setDisabled(disabled)
        .addOptions(
          slice.map((name) => ({
            label: name.slice(0, 90),
            value: name,
            default: name === prof.activeTitle,
          }))
        );

      const rows = [new ActionRowBuilder().addComponents(select)];

      if (totalPages > 1) {
        rows.push(
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId("title_prev")
              .setLabel("Trước")
              .setEmoji("◀️")
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(disabled || pg === 0),
            new ButtonBuilder()
              .setCustomId("title_next")
              .setLabel("Sau")
              .setEmoji("▶️")
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(disabled || pg >= totalPages - 1)
          )
        );
      }

      return { embed, rows };
    };

    const init = buildView(profile, page, false);
    const msg = await message.reply({ embeds: [init.embed], components: init.rows });

    const collector = msg.createMessageComponentCollector({ time: 60000 });
    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== uid) {
        return interaction.reply({ content: "❌ Hãy gõ `/danhhieu` riêng để xem của bạn!", ephemeral: true });
      }

      if (interaction.customId === "title_prev") page--;
      else if (interaction.customId === "title_next") page++;
      else if (interaction.customId === "title_equip") {
        await equipTitle(uid, interaction.values[0]);
      }

      profile = await getUserProfile(uid);
      const upd = buildView(profile, page, false);
      return interaction.update({ embeds: [upd.embed], components: upd.rows });
    });

    collector.on("end", () => {
      const fin = buildView(profile, page, true);
      msg.edit({ components: fin.rows }).catch(() => {});
    });
  },
};

