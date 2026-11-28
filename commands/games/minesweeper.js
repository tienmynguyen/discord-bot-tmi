const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");
const { getBalance, addBalance, trackStat } = require("../../economy/db");

const ROWS = 4;
const COLS = 5;
const TOTAL = ROWS * COLS; // 20 ô
const activeUsers = new Set();

function comb(n, k) {
  if (k < 0 || k > n) return 0;
  let res = 1;
  for (let i = 1; i <= k; i++) {
    res = (res * (n - i + 1)) / i;
  }
  return res;
}

function calcMultiplier(mines, safeOpened) {
  if (safeOpened === 0) return 1.0;
  const raw = comb(TOTAL, safeOpened) / comb(TOTAL - mines, safeOpened);
  return Math.max(1.05, Number((raw * 0.96).toFixed(2)));
}

module.exports = {
  name: "domin",
  aliases: ["mines", "mine"],
  category: "games",
  run: async (client, message, args) => {
    const uid = message.author.id;
    if (activeUsers.has(uid)) {
      return message.reply("⚠️ Bạn đang có một ván Dò Mìn chưa kết thúc!");
    }

    const bet = args[0] ? parseInt(args[0], 10) : 100;
    const mines = args[1] ? parseInt(args[1], 10) : 4;

    if (isNaN(bet) || bet <= 0) {
      return message.reply("❌ Số xu cược phải lớn hơn 0! VD: `midomin 100 4`");
    }
    if (isNaN(mines) || mines < 1 || mines > 15) {
      return message.reply("❌ Số quả bom phải từ **1 đến 15**!");
    }

    const bal = await getBalance(uid);
    if (bal < bet) {
      return message.reply(`❌ Bạn chỉ có **${bal} xu**, không đủ để cược **${bet} xu**!`);
    }

    await addBalance(uid, -bet);
    activeUsers.add(uid);

    // Đặt bom ngẫu nhiên trên 20 ô
    const mineSet = new Set();
    while (mineSet.size < mines) {
      mineSet.add(Math.floor(Math.random() * TOTAL));
    }

    const revealed = Array(TOTAL).fill(false);
    let safeOpened = 0;
    const maxSafe = TOTAL - mines;

    const buildRows = (revealAll = false) => {
      const rows = [];
      for (let r = 0; r < ROWS; r++) {
        const row = new ActionRowBuilder();
        for (let c = 0; c < COLS; c++) {
          const idx = r * COLS + c;
          const isMine = mineSet.has(idx);
          const isOpen = revealed[idx];

          let label = "\u200b";
          let style = ButtonStyle.Secondary;
          let emoji = "⬜";

          if (isOpen) {
            if (isMine) {
              emoji = "💥";
              style = ButtonStyle.Danger;
            } else {
              emoji = "💎";
              style = ButtonStyle.Success;
            }
          } else if (revealAll && isMine) {
            emoji = "💣";
            style = ButtonStyle.Secondary;
          }

          row.addComponents(
            new ButtonBuilder()
              .setCustomId(`mine_${idx}`)
              .setEmoji(emoji)
              .setStyle(style)
              .setDisabled(revealAll || isOpen)
          );
        }
        rows.push(row);
      }

      const mult = calcMultiplier(mines, safeOpened);
      const payout = Math.floor(bet * mult);
      const ctrlRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("mine_cashout")
          .setLabel(safeOpened > 0 ? `Rút tiền (${payout} xu • x${mult})` : "Hủy & Hoàn tiền")
          .setEmoji(safeOpened > 0 ? "💰" : "🏳️")
          .setStyle(safeOpened > 0 ? ButtonStyle.Primary : ButtonStyle.Secondary)
          .setDisabled(revealAll)
      );
      rows.push(ctrlRow);
      return rows;
    };

    const buildEmbed = (statusText, color = "#5865F2") => {
      const mult = calcMultiplier(mines, safeOpened);
      const payout = Math.floor(bet * mult);
      return new EmbedBuilder()
        .setColor(color)
        .setTitle(`💣 DÒ MÌN (${mines} BOM)`)
        .setDescription(
          `👤 <@${uid}> | 💰 Cược: **${bet} xu** | 💎 Đã mở: **${safeOpened}/${maxSafe}**\n` +
          `📈 Hệ số hiện tại: **x${mult}** (Nhận được: **${payout} xu**)\n\n${statusText}`
        );
    };

    const msg = await message.reply({
      embeds: [buildEmbed("👉 Bấm các ô để tìm kim cương 💎, tránh bom 💣!")],
      components: buildRows(false),
    });

    const collector = msg.createMessageComponentCollector({ idle: 120000 });

    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== uid) {
        return interaction.reply({ content: "❌ Đây là bàn Dò Mìn của người khác!", ephemeral: true });
      }

      if (interaction.customId === "mine_cashout") {
        const mult = calcMultiplier(mines, safeOpened);
        const payout = safeOpened > 0 ? Math.floor(bet * mult) : bet;
        const newBal = await addBalance(uid, payout);
        if (safeOpened > 0) await trackStat(uid, "dominCashouts", 1);
        collector.stop("cashout");
        return interaction.update({
          embeds: [
            buildEmbed(
              safeOpened > 0
                ? `💰 **RÚT TIỀN THÀNH CÔNG!** Nhận **${payout} xu** (x${mult}) • Số dư: **${newBal} xu**!`
                : `🏳️ Đã hủy ván và hoàn **${bet} xu** (Số dư: **${newBal} xu**).`,
              "#00cc66"
            ),
          ],
          components: buildRows(true),
        });
      }

      const idx = parseInt(interaction.customId.replace("mine_", ""), 10);
      if (revealed[idx]) return;
      revealed[idx] = true;

      if (mineSet.has(idx)) {
        const curBal = await getBalance(uid);
        await trackStat(uid, "dominBooms", 1);
        collector.stop("boom");
        return interaction.update({
          embeds: [
            buildEmbed(
              `💥 **BÙM!!** Bạn đã đạp trúng bom và mất **${bet} xu**! (Còn: **${curBal} xu**)`,
              "#ff4444"
            ),
          ],
          components: buildRows(true),
        });
      }

      safeOpened++;
      if (safeOpened >= maxSafe) {
        const mult = calcMultiplier(mines, safeOpened);
        const payout = Math.floor(bet * mult);
        const newBal = await addBalance(uid, payout);
        collector.stop("clear");
        return interaction.update({
          embeds: [
            buildEmbed(
              `🏆 **PHÁ ĐẢO TOÀN BỘ!** Bạn mở sạch tất cả ô an toàn và nhận **${payout} xu** (x${mult}) • Số dư: **${newBal} xu**!`,
              "#ffd700"
            ),
          ],
          components: buildRows(true),
        });
      }

      return interaction.update({
        embeds: [buildEmbed("✨ An toàn! Mở tiếp hoặc bấm **Rút tiền**.")],
        components: buildRows(false),
      });
    });

    collector.on("end", async (_, reason) => {
      activeUsers.delete(uid);
      if (reason === "idle") {
        if (safeOpened > 0) {
          const payout = Math.floor(bet * calcMultiplier(mines, safeOpened));
          await addBalance(uid, payout);
        } else {
          await addBalance(uid, bet);
        }
        await msg.edit({ components: buildRows(true) }).catch(() => {});
      }
    });
  },
};

