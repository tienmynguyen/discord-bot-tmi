const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  AttachmentBuilder,
} = require("discord.js");
const { generateSudoku, isSudokuSolved, renderSudokuPNG } = require("../../games/sudokuEngine");
const { getSoloState, saveSoloState } = require("../../games/soloStore");
const { addBalance } = require("../../economy/db");

const activeUsers = new Set();
const REWARDS = { easy: 150, medium: 250, hard: 400 };

module.exports = {
  name: "sudoku",
  aliases: ["sdk"],
  category: "games",
  run: async (client, message, args) => {
    const uid = message.author.id;
    if (activeUsers.has(uid)) {
      return message.reply("⚠️ Bạn đang có một bàn Sudoku mở rồi!");
    }

    const arg = args[0]?.toLowerCase();
    let state = await getSoloState(uid, "sudoku");

    if (arg === "easy" || arg === "medium" || arg === "hard" || !state || !state.board) {
      const diff = arg === "easy" || arg === "hard" ? arg : "medium";
      state = generateSudoku(diff);
      await saveSoloState(uid, "sudoku", state);
    }

    activeUsers.add(uid);

    const buildPayload = (statusText, color = "#2563EB", disabled = false) => {
      const png = renderSudokuPNG(state.board, state.fixed);
      const attachment = new AttachmentBuilder(png, { name: "sudoku.png" });

      const emptyCount = state.board.flat().filter((v) => v === 0).length;
      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(`🧩 SUDOKU 9×9 (${state.difficulty.toUpperCase()})`)
        .setDescription(
          `👤 <@${uid}> | ⬜ Ô trống còn lại: **${emptyCount}** | 🏆 Thưởng: **+${REWARDS[state.difficulty] || 250} xu**\n\n` +
          `${statusText}\n` +
          `*Cách điền: nhắn \`<cột><hàng> <số>\` (VD: \`a1 5\`, \`c4 9\`, hoặc \`a1 0\` để xóa)*`
        )
        .setImage("attachment://sudoku.png");

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("sdk_save")
          .setLabel("Lưu & Tạm dừng")
          .setEmoji("💾")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(disabled),
        new ButtonBuilder()
          .setCustomId("sdk_new")
          .setLabel("Tạo bảng mới")
          .setEmoji("🔄")
          .setStyle(ButtonStyle.Danger)
          .setDisabled(disabled)
      );

      return { embeds: [embed], files: [attachment], components: [row] };
    };

    const msg = await message.reply(buildPayload("👉 Nhập tọa độ và số vào chat để giải!"));

    const msgCol = message.channel.createMessageCollector({
      filter: (m) => m.author.id === uid && !m.content.toLowerCase().startsWith(client.prefix || "mi"),
      idle: 300000,
    });
    const btnCol = msg.createMessageComponentCollector({ time: 300000 });

    const finish = (reason) => {
      activeUsers.delete(uid);
      if (!msgCol.ended) msgCol.stop(reason);
      if (!btnCol.ended) btnCol.stop(reason);
    };

    msgCol.on("collect", async (m) => {
      const match = m.content.trim().toLowerCase().match(/^([a-i])([1-9])[\s=]+([0-9])$/);
      if (!match) return;

      const c = match[1].charCodeAt(0) - 97;
      const r = parseInt(match[2], 10) - 1;
      const val = parseInt(match[3], 10);

      await m.delete().catch(() => {});

      if (state.fixed[r][c]) {
        return msg.edit(buildPayload(`⚠️ Ô **${match[1].toUpperCase()}${match[2]}** là số cố định, không thể sửa!`)).catch(() => {});
      }

      state.board[r][c] = val;
      await saveSoloState(uid, "sudoku", state);

      if (isSudokuSolved(state.board)) {
        const reward = REWARDS[state.difficulty] || 250;
        const newBal = await addBalance(uid, reward);
        await saveSoloState(uid, "sudoku", {}); // Clear finished board
        finish("solved");
        return msg.edit(
          buildPayload(
            `🎉 **HOÀN THÀNH SUDOKU!** Chúc mừng bạn đã giải đúng toàn bộ bảng!\n💰 Thưởng **+${reward} xu** (Số dư: **${newBal} xu**)`,
            "#00cc66",
            true
          )
        ).catch(() => {});
      }

      return msg.edit(
        buildPayload(
          val === 0
            ? `🧹 Đã xóa ô **${match[1].toUpperCase()}${match[2]}**.`
            : `✏️ Đã điền **${val}** vào ô **${match[1].toUpperCase()}${match[2]}**.`
        )
      ).catch(() => {});
    });

    btnCol.on("collect", async (interaction) => {
      if (interaction.user.id !== uid) {
        return interaction.reply({ content: "❌ Hãy gõ `/sudoku` riêng để chơi!", ephemeral: true });
      }

      if (interaction.customId === "sdk_save") {
        await saveSoloState(uid, "sudoku", state);
        finish("saved");
        return interaction.update(
          buildPayload("💾 Đã lưu tiến trình vào MongoDB! Gõ `/sudoku` lần sau để chơi tiếp.", "#888888", true)
        );
      }

      if (interaction.customId === "sdk_new") {
        state = generateSudoku(state.difficulty);
        await saveSoloState(uid, "sudoku", state);
        return interaction.update(buildPayload("🔄 Đã tạo bảng Sudoku mới!"));
      }
    });

    msgCol.on("end", async (_, reason) => {
      activeUsers.delete(uid);
      if (!btnCol.ended) btnCol.stop(reason);
      if (reason === "idle") {
        await saveSoloState(uid, "sudoku", state);
        await msg.edit({ components: [] }).catch(() => {});
      }
    });
  },
};

