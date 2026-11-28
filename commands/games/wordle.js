const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");
const { WORDS } = require("../../games/wordleWords");
const { getSoloState, saveSoloState } = require("../../games/soloStore");
const { addBalance, trackStat } = require("../../economy/db");

const MAX_TRIES = 6;
const activeUsers = new Set();

function evaluateGuess(guess, target) {
  const res = Array(5).fill("⬛");
  const targetArr = target.split("");
  const guessArr = guess.split("");
  const remaining = {};

  for (let i = 0; i < 5; i++) {
    if (guessArr[i] === targetArr[i]) {
      res[i] = "🟩";
      targetArr[i] = null;
    } else {
      remaining[targetArr[i]] = (remaining[targetArr[i]] || 0) + 1;
    }
  }

  for (let i = 0; i < 5; i++) {
    if (res[i] === "🟩") continue;
    const ch = guessArr[i];
    if (remaining[ch] > 0) {
      res[i] = "🟨";
      remaining[ch] -= 1;
    }
  }

  return res;
}

module.exports = {
  name: "wordle",
  aliases: ["wd"],
  category: "games",
  run: async (client, message, args) => {
    const uid = message.author.id;
    if (activeUsers.has(uid)) {
      return message.reply("⚠️ Bạn đang có một ván Wordle chưa hoàn thành!");
    }

    activeUsers.add(uid);
    const target = WORDS[Math.floor(Math.random() * WORDS.length)];
    const stats = (await getSoloState(uid, "wordle")) || { streak: 0, maxStreak: 0, wins: 0 };

    const history = []; // { word, tiles }
    const wrongLetters = new Set();
    const rightLetters = new Set();

    const buildEmbed = (statusText, color = "#5865F2") => {
      const rows = [];
      for (let i = 0; i < MAX_TRIES; i++) {
        if (history[i]) {
          const letters = history[i].word.toUpperCase().split("").join(" ");
          rows.push(`${history[i].tiles.join("")}  \`${letters}\``);
        } else {
          rows.push("⬜⬜⬜⬜⬜  `_ _ _ _ _`");
        }
      }

      const wrongStr = wrongLetters.size ? [...wrongLetters].sort().join(" ") : "Chưa có";
      const rightStr = rightLetters.size ? [...rightLetters].sort().join(" ") : "Chưa có";

      return new EmbedBuilder()
        .setColor(color)
        .setTitle("🟨 WORDLE (TIẾNG ANH • 5 CHỮ CÁI)")
        .setDescription(
          `👤 <@${uid}> | 🔥 Chuỗi thắng: **${stats.streak}** (Kỷ lục: **${stats.maxStreak}**)\n\n` +
          `${rows.join("\n")}\n\n` +
          `✅ Chữ có trong từ: \`${rightStr}\`\n` +
          `🚫 Chữ không có: \`${wrongStr}\`\n\n${statusText}`
        )
        .setFooter({ text: "Nhắn từ tiếng Anh 5 chữ cái vào chat (VD: apple, brain, light)" });
    };

    const buildRow = (disabled = false) =>
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("wd_giveup")
          .setLabel("Bỏ cuộc")
          .setEmoji("🏳️")
          .setStyle(ButtonStyle.Danger)
          .setDisabled(disabled)
      );

    const msg = await message.reply({
      embeds: [buildEmbed("👉 Nhắn một từ tiếng Anh gồm **5 chữ cái** vào chat để đoán!")],
      components: [buildRow(false)],
    });

    const msgCol = message.channel.createMessageCollector({
      filter: (m) => m.author.id === uid && !m.content.toLowerCase().startsWith(client.prefix || "mi"),
      idle: 180000,
    });
    const btnCol = msg.createMessageComponentCollector({ time: 180000 });

    const finish = (reason) => {
      activeUsers.delete(uid);
      if (!msgCol.ended) msgCol.stop(reason);
      if (!btnCol.ended) btnCol.stop(reason);
    };

    msgCol.on("collect", async (m) => {
      const guess = m.content.trim().toLowerCase();
      if (!/^[a-z]{5}$/.test(guess)) return;

      await m.delete().catch(() => {});

      const tiles = evaluateGuess(guess, target);
      history.push({ word: guess, tiles });

      for (let i = 0; i < 5; i++) {
        const ch = guess[i].toUpperCase();
        if (tiles[i] === "🟩" || tiles[i] === "🟨") {
          rightLetters.add(ch);
        } else if (!target.includes(guess[i])) {
          wrongLetters.add(ch);
        }
      }

      if (guess === target) {
        stats.streak = (stats.streak || 0) + 1;
        stats.wins = (stats.wins || 0) + 1;
        if (stats.streak > (stats.maxStreak || 0)) stats.maxStreak = stats.streak;
        await saveSoloState(uid, "wordle", stats);

        const bonus = history.length <= 3 ? 20 : 0;
        const reward = 80 + bonus;
        const newBal = await addBalance(uid, reward);
        await trackStat(uid, "wordleWins", 1);
        if (history.length === 1) await trackStat(uid, "wordleFast", 1);

        finish("win");
        return msg.edit({
          embeds: [
            buildEmbed(
              `🎉 **CHÍNH XÁC!** Từ bí mật là **${target.toUpperCase()}** (${history.length}/${MAX_TRIES} lượt)!\n` +
              `💰 Thưởng **+${reward} xu**${bonus ? " *(gồm +20 xu đoán nhanh)*" : ""} (Số dư: **${newBal} xu**)`,
              "#00cc66"
            ),
          ],
          components: [buildRow(true)],
        }).catch(() => {});
      }

      if (history.length >= MAX_TRIES) {
        stats.streak = 0;
        await saveSoloState(uid, "wordle", stats);
        finish("lose");
        return msg.edit({
          embeds: [
            buildEmbed(
              `💀 **HẾT LƯỢT!** Đáp án đúng là **${target.toUpperCase()}**. Chuỗi thắng đã về 0.`,
              "#ff4444"
            ),
          ],
          components: [buildRow(true)],
        }).catch(() => {});
      }

      return msg.edit({
        embeds: [buildEmbed(`Còn **${MAX_TRIES - history.length}** lượt đoán!`)],
        components: [buildRow(false)],
      }).catch(() => {});
    });

    btnCol.on("collect", async (interaction) => {
      if (interaction.user.id !== uid) {
        return interaction.reply({ content: "❌ Hãy gõ `/wordle` riêng để chơi!", ephemeral: true });
      }
      if (interaction.customId === "wd_giveup") {
        stats.streak = 0;
        await saveSoloState(uid, "wordle", stats);
        finish("giveup");
        return interaction.update({
          embeds: [buildEmbed(`🏳️ Bạn đã bỏ cuộc! Đáp án là **${target.toUpperCase()}**.`, "#888888")],
          components: [buildRow(true)],
        });
      }
    });

    msgCol.on("end", async (_, reason) => {
      activeUsers.delete(uid);
      if (!btnCol.ended) btnCol.stop(reason);
      if (reason === "idle") {
        await msg.edit({
          embeds: [buildEmbed(`⏰ Hết thời gian chờ! Đáp án là **${target.toUpperCase()}**.`, "#888888")],
          components: [buildRow(true)],
        }).catch(() => {});
      }
    });
  },
};

