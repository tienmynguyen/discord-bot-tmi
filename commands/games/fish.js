const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");
const { RODS, FISH_TIERS, getLifeProfile, saveLifeProfile } = require("../../games/lifeStore");
const { getBalance, addBalance, trackStat } = require("../../economy/db");

const COOLDOWN_MS = 20000;
const cooldowns = new Map();

function rollFish(rodLuck) {
  // Luck từ cần câu giảm tỉ lệ rác và tăng tỉ lệ cá hiếm/huyền thoại
  const weights = FISH_TIERS.map((t, idx) => {
    if (idx === 0) return Math.max(2, t.weight * (1 - rodLuck));
    if (idx >= 2) return t.weight * (1 + rodLuck * 2);
    return t.weight;
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  let tier = FISH_TIERS[0];
  for (let i = 0; i < FISH_TIERS.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      tier = FISH_TIERS[i];
      break;
    }
  }

  const base = tier.items[Math.floor(Math.random() * tier.items.length)];
  const kg = Number((0.5 + Math.random() * 14.5).toFixed(1));
  const value = Math.floor(base.val * (0.85 + kg / 20));
  return { rarity: tier.rarity, name: base.name, kg, value };
}

module.exports = {
  name: "cau",
  aliases: ["fish", "cauca"],
  category: "games",
  run: async (client, message, args) => {
    const uid = message.author.id;
    const now = Date.now();
    const last = cooldowns.get(uid) || 0;

    if (now - last < COOLDOWN_MS) {
      const wait = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
      return message.reply(`⏳ Cá đang sợ chạy mất, đợi **${wait}s** rồi thả câu lại nhé!`);
    }

    cooldowns.set(uid, now);
    const prof = await getLifeProfile(uid);
    const rod = RODS.find((r) => r.level === prof.rodLevel) || RODS[0];
    const nextRod = RODS.find((r) => r.level === prof.rodLevel + 1) || null;

    const caught = rollFish(rod.luck);
    prof.fishBag = prof.fishBag || { count: 0, totalValue: 0 };
    prof.fishBag.count += 1;
    prof.fishBag.totalValue += caught.value;
    prof.totalCaught = (prof.totalCaught || 0) + 1;

    let isRecord = false;
    if (!prof.bestFish || caught.kg > prof.bestFish.kg) {
      prof.bestFish = caught;
      isRecord = true;
    }

    await saveLifeProfile(prof);
    await trackStat(uid, "fishCaught", 1);
    if (caught.rarity.includes("Huyền Thoại")) await trackStat(uid, "legendaryFish", 1);
    if (caught.rarity.includes("Rác")) await trackStat(uid, "trashFish", 1);

    const buildEmbed = async (note = "") => {
      const p = await getLifeProfile(uid);
      const bal = await getBalance(uid);
      const curRod = RODS.find((r) => r.level === p.rodLevel) || RODS[0];
      return new EmbedBuilder()
        .setColor("#0ea5e9")
        .setTitle(`🎣 CÂU CÁ — ${curRod.name}`)
        .setDescription(
          `Bạn vừa câu được: **${caught.name}** (${caught.rarity}) — **${caught.kg} kg** (Trị giá: **${caught.value} xu**)` +
          `${isRecord ? " 🏆 **KỶ LỤC MỚI!**" : ""}\n\n` +
          `🧺 Giỏ cá hiện tại: **${p.fishBag.count}** con (Tổng giá trị: **${p.fishBag.totalValue} xu**)\n` +
          `🥇 Kỷ lục cá nặng nhất: ${p.bestFish ? `**${p.bestFish.name} (${p.bestFish.kg} kg)**` : "Chưa có"}\n` +
          `💰 Số dư của bạn: **${bal} xu**${note ? `\n\n${note}` : ""}`
        );
    };

    const buildRow = (p, disabled = false) => {
      const nxt = RODS.find((r) => r.level === p.rodLevel + 1);
      return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("fish_sell")
          .setLabel(`Bán hết cá (+${p.fishBag.totalValue} xu)`)
          .setEmoji("💰")
          .setStyle(ButtonStyle.Success)
          .setDisabled(disabled || p.fishBag.count === 0),
        new ButtonBuilder()
          .setCustomId("fish_upgrade")
          .setLabel(nxt ? `Nâng ${nxt.name} (${nxt.price} xu)` : "Cần đã tối đa")
          .setEmoji("⬆️")
          .setStyle(ButtonStyle.Primary)
          .setDisabled(disabled || !nxt)
      );
    };

    const msg = await message.reply({
      embeds: [await buildEmbed()],
      components: [buildRow(prof, false)],
    });

    const collector = msg.createMessageComponentCollector({ time: 60000 });
    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== uid) {
        return interaction.reply({ content: "❌ Hãy gõ `/cau` riêng để câu cá!", ephemeral: true });
      }

      const p = await getLifeProfile(uid);
      if (interaction.customId === "fish_sell") {
        const val = p.fishBag.totalValue;
        if (val <= 0) {
          return interaction.reply({ content: "🧺 Giỏ cá đang trống!", ephemeral: true });
        }
        p.fishBag = { count: 0, totalValue: 0 };
        await saveLifeProfile(p);
        const newBal = await addBalance(uid, val);
        return interaction.update({
          embeds: [await buildEmbed(`✅ Đã bán toàn bộ giỏ cá nhận **+${val} xu** (Số dư: **${newBal} xu**)!`)],
          components: [buildRow(p, false)],
        });
      }

      if (interaction.customId === "fish_upgrade") {
        const nxt = RODS.find((r) => r.level === p.rodLevel + 1);
        if (!nxt) return;
        const bal = await getBalance(uid);
        if (bal < nxt.price) {
          return interaction.reply({
            content: `❌ Bạn chỉ có **${bal} xu**, cần **${nxt.price} xu** để mua **${nxt.name}**!`,
            ephemeral: true,
          });
        }
        await addBalance(uid, -nxt.price);
        p.rodLevel = nxt.level;
        await saveLifeProfile(p);
        return interaction.update({
          embeds: [await buildEmbed(`🎉 Đã nâng cấp lên **${nxt.name}** (-${nxt.price} xu)!`)],
          components: [buildRow(p, false)],
        });
      }
    });

    collector.on("end", async () => {
      const p = await getLifeProfile(uid);
      await msg.edit({ components: [buildRow(p, true)] }).catch(() => {});
    });
  },
};

