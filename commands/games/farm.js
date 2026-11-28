const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");
const { SEEDS, getLifeProfile, saveLifeProfile } = require("../../games/lifeStore");
const { getBalance, addBalance, trackStat } = require("../../economy/db");

const MAX_PLOTS = 12;

function renderPlots(plots) {
  const now = Date.now();
  return plots
    .map((p, idx) => {
      if (!p) return `Ô ${idx + 1}: 🟫 *Trống*`;
      const seed = SEEDS[p.seedId];
      if (!seed) return `Ô ${idx + 1}: 🟫 *Trống*`;
      if (now >= p.readyAt) {
        return `Ô ${idx + 1}: ${seed.name} — ✅ **Chín rồi!** (+${seed.sell} xu)`;
      }
      const unix = Math.floor(p.readyAt / 1000);
      return `Ô ${idx + 1}: ${seed.name} — ⏳ Chín <t:${unix}:R>`;
    })
    .join("\n");
}

function buildFarmRows(plots, disabled = false) {
  const seedRow = new ActionRowBuilder().addComponents(
    Object.values(SEEDS).map((s) =>
      new ButtonBuilder()
        .setCustomId(`farm_plant_${s.id}`)
        .setLabel(`${s.name} (${s.cost})`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled)
    )
  );

  const expandCost = plots.length * 150;
  const ctrlRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("farm_harvest")
      .setLabel("Thu hoạch tất cả")
      .setEmoji("🌾")
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId("farm_expand")
      .setLabel(plots.length >= MAX_PLOTS ? "Đất đã tối đa" : `Mở thêm ô (${expandCost} xu)`)
      .setEmoji("🔨")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled || plots.length >= MAX_PLOTS)
  );

  return [seedRow, ctrlRow];
}

module.exports = {
  name: "nongtrai",
  aliases: ["farm", "nt"],
  category: "games",
  run: async (client, message, args) => {
    const uid = message.author.id;

    const makeEmbed = async (note = "") => {
      const prof = await getLifeProfile(uid);
      const bal = await getBalance(uid);
      return {
        prof,
        embed: new EmbedBuilder()
          .setColor("#22c55e")
          .setTitle(`🌾 NÔNG TRẠI CỦA ${message.member?.displayName || message.author.username}`)
          .setDescription(
            `💰 Số dư: **${bal} xu** | 🟫 Số ô đất: **${prof.plots.length}/${MAX_PLOTS}**\n\n` +
            `${renderPlots(prof.plots)}${note ? `\n\n${note}` : ""}`
          )
          .setFooter({ text: "Mẹo: Dùng mitrom @user để hái trộm cây chín của bạn bè!" }),
      };
    };

    const init = await makeEmbed();
    const msg = await message.reply({
      embeds: [init.embed],
      components: buildFarmRows(init.prof.plots, false),
    });

    const collector = msg.createMessageComponentCollector({ time: 120000 });

    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== uid) {
        return interaction.reply({ content: "❌ Hãy mở nông trại riêng bằng `/nongtrai`!", ephemeral: true });
      }

      const prof = await getLifeProfile(uid);
      const bal = await getBalance(uid);

      if (interaction.customId === "farm_harvest") {
        const now = Date.now();
        let earned = 0;
        let harvested = 0;

        prof.plots = prof.plots.map((p) => {
          if (p && now >= p.readyAt) {
            earned += SEEDS[p.seedId]?.sell || 0;
            harvested++;
            return null;
          }
          return p;
        });

        if (harvested === 0) {
          return interaction.reply({ content: "⏳ Chưa có cây nào chín để thu hoạch!", ephemeral: true });
        }

        await saveLifeProfile(prof);
        const newBal = await addBalance(uid, earned);
        await trackStat(uid, "farmHarvests", harvested);
        const upd = await makeEmbed(`✅ Đã thu hoạch **${harvested}** ô, bán được **+${earned} xu** (Số dư: **${newBal} xu**)!`);
        return interaction.update({ embeds: [upd.embed], components: buildFarmRows(upd.prof.plots, false) });
      }

      if (interaction.customId === "farm_expand") {
        if (prof.plots.length >= MAX_PLOTS) {
          return interaction.reply({ content: "✅ Đất của bạn đã đạt tối đa 12 ô!", ephemeral: true });
        }
        const cost = prof.plots.length * 150;
        if (bal < cost) {
          return interaction.reply({ content: `❌ Cần **${cost} xu** để mở ô đất mới (bạn có ${bal} xu).`, ephemeral: true });
        }
        await addBalance(uid, -cost);
        prof.plots.push(null);
        await saveLifeProfile(prof);
        const upd = await makeEmbed(`🔨 Đã mở rộng thêm 1 ô đất (-${cost} xu)!`);
        return interaction.update({ embeds: [upd.embed], components: buildFarmRows(upd.prof.plots, false) });
      }

      if (interaction.customId.startsWith("farm_plant_")) {
        const seedId = interaction.customId.replace("farm_plant_", "");
        const seed = SEEDS[seedId];
        if (!seed) return;

        const emptyCount = prof.plots.filter((p) => p === null).length;
        if (emptyCount === 0) {
          return interaction.reply({ content: "⚠️ Không còn ô đất trống nào! Hãy thu hoạch hoặc mở rộng đất.", ephemeral: true });
        }

        const affordable = Math.floor(bal / seed.cost);
        const toPlant = Math.min(emptyCount, affordable);
        if (toPlant <= 0) {
          return interaction.reply({ content: `❌ Bạn không đủ **${seed.cost} xu** để gieo **${seed.name}**!`, ephemeral: true });
        }

        const totalCost = toPlant * seed.cost;
        await addBalance(uid, -totalCost);
        const readyAt = Date.now() + seed.growMs;

        let planted = 0;
        prof.plots = prof.plots.map((p) => {
          if (p === null && planted < toPlant) {
            planted++;
            return { seedId: seed.id, readyAt };
          }
          return p;
        });

        await saveLifeProfile(prof);
        const upd = await makeEmbed(`🌱 Đã gieo **${planted}x ${seed.name}** (-${totalCost} xu)!`);
        return interaction.update({ embeds: [upd.embed], components: buildFarmRows(upd.prof.plots, false) });
      }
    });

    collector.on("end", async () => {
      const prof = await getLifeProfile(uid);
      await msg.edit({ components: buildFarmRows(prof.plots, true) }).catch(() => {});
    });
  },
};

