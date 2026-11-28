const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  AttachmentBuilder,
} = require("discord.js");
const { Chess } = require("chess.js");
const puzzles = require("../../games/chessPuzzles.json");
const { renderChessBoardPNG } = require("../../games/chessRenderer");
const { getUserProfile, addBalance, setCpLevel } = require("../../economy/db");

const BET_COST = 100;
const activeUsers = new Set();

function tryMakeMove(chess, input) {
  const raw = input.trim();
  try {
    const m = chess.move(raw);
    if (m) return m;
  } catch {}

  const compact = raw.toLowerCase().replace(/\s+/g, "");
  const match = compact.match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/);
  if (match) {
    try {
      const m = chess.move({
        from: match[1],
        to: match[2],
        promotion: match[3] || "q",
      });
      if (m) return m;
    } catch {}
  }
  return null;
}

// Kiểm tra bên vừa đi có ép chiếu hết được trong <= oppAndUsMovesLeft nước của mình không
function canOpponentSurvive(chess, playerMovesLeft) {
  if (chess.isCheckmate()) return false; // Đã chiếu hết!
  if (playerMovesLeft <= 0) return true; // Hết lượt mà chưa chiếu hết

  const oppMoves = chess.moves({ verbose: true });
  if (oppMoves.length === 0) return true; // Hòa pat (stalemate)

  for (const om of oppMoves) {
    chess.move(om);
    const hasMate = findWinningMove(chess, playerMovesLeft) !== null;
    chess.undo();
    if (!hasMate) return true; // Đối thủ thoát được ở nhánh này
  }
  return false;
}

function findWinningMove(chess, playerMovesLeft) {
  const moves = chess.moves({ verbose: true });
  for (const m of moves) {
    chess.move(m);
    if (chess.isCheckmate()) {
      chess.undo();
      return m;
    }
    if (playerMovesLeft > 1) {
      const survives = canOpponentSurvive(chess, playerMovesLeft - 1);
      if (!survives) {
        chess.undo();
        return m;
      }
    }
    chess.undo();
  }
  return null;
}

function pickOpponentReply(chess, playerMovesLeft) {
  const oppMoves = chess.moves({ verbose: true });
  if (oppMoves.length === 0) return null;
  // Ưu tiên nước không bị chiếu hết ngay ở nước tiếp theo nếu có, hoặc chọn nước đầu tiên
  return oppMoves[Math.floor(Math.random() * oppMoves.length)];
}

module.exports = {
  name: "cp",
  aliases: ["chesspuzzle", "puzzle", "theco"],
  category: "games",
  run: async (client, message, args) => {
    const uid = message.author.id;
    if (activeUsers.has(uid)) {
      return message.reply("⚠️ Bạn đang có một thế cờ chưa giải xong!");
    }

    const profile = await getUserProfile(uid);
    if (profile.balance < BET_COST) {
      return message.reply(
        `❌ Bạn cần **${BET_COST} xu** để giải thế cờ (Hiện có: **${profile.balance} xu**). Dùng \`midiemdanh\` để nhận xu!`
      );
    }

    const cpLevel = Math.max(1, Math.min(puzzles.length, profile.cpLevel || 1));
    const puzzle = puzzles[cpLevel - 1];
    if (!puzzle) {
      return message.reply("❌ Không tìm thấy dữ liệu thế cờ.");
    }

    await addBalance(uid, -BET_COST);
    activeUsers.add(uid);

    const chess = new Chess(puzzle.fen);
    const playerColor = chess.turn();
    const colorLabel = playerColor === "w" ? "⬜ Trắng đi trước" : "⬛ Đen đi trước";
    let movesRemaining = puzzle.mateIn;
    let lastMoveObj = null;

    const buildPayload = (statusText, color = "#5865F2", disabled = false) => {
      const png = renderChessBoardPNG(chess, lastMoveObj);
      const attachment = new AttachmentBuilder(png, { name: "puzzle.png" });

      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(`🧩 THẾ CỜ VUA — LEVEL ${cpLevel}/1000`)
        .setDescription(
          `👤 Người giải: <@${uid}> | 💰 Cược: **${BET_COST} xu**\n` +
          `🎯 Mục tiêu: **${colorLabel}** — Chiếu hết trong **${puzzle.mateIn} nước** *(Còn ${movesRemaining} nước)*\n\n` +
          statusText
        )
        .setImage("attachment://puzzle.png")
        .setFooter({ text: "Nhắn nước đi vào chat (VD: e2e4, Qh5, Nf3) • Hết giờ sau 2 phút" });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("cp_giveup")
          .setLabel("Bỏ cuộc")
          .setEmoji("🏳️")
          .setStyle(ButtonStyle.Danger)
          .setDisabled(disabled)
      );

      return { embeds: [embed], files: [attachment], components: [row] };
    };

    const puzzleMsg = await message.reply(
      buildPayload("👉 Hãy nhắn nước đi chính xác nhất vào chat!")
    );

    const msgCol = message.channel.createMessageCollector({
      filter: (m) => m.author.id === uid && !m.content.toLowerCase().startsWith(client.prefix || "mi"),
      idle: 120000,
    });
    const btnCol = puzzleMsg.createMessageComponentCollector({ time: 120000 });

    const finish = (reason) => {
      activeUsers.delete(uid);
      if (!msgCol.ended) msgCol.stop(reason);
      if (!btnCol.ended) btnCol.stop(reason);
    };

    msgCol.on("collect", async (m) => {
      const snapshotFen = chess.fen();
      const move = tryMakeMove(chess, m.content);
      if (!move) {
        await m.reply("❌ Nước đi không hợp lệ! Hãy nhập lại (VD: `e2e4` hoặc `Qh5`).").catch(() => {});
        return;
      }

      lastMoveObj = move;
      await m.delete().catch(() => {});

      // Nếu chiếu hết ngay!
      if (chess.isCheckmate()) {
        const newBal = await addBalance(uid, BET_COST * 2);
        const nextLv = Math.min(puzzles.length, cpLevel + 1);
        await setCpLevel(uid, nextLv);
        finish("win");
        return puzzleMsg.edit(
          buildPayload(
            `🏆 **CHÍNH XÁC! CHIẾU HẾT!**\n💰 Bạn nhận **+${BET_COST} xu** lời (Tổng: **${newBal} xu**)\n📈 Đã mở khóa **Level ${nextLv}**!`,
            "#00cc66",
            true
          )
        ).catch(() => {});
      }

      // Kiểm tra xem nước vừa đi có ép chiếu hết trong (movesRemaining - 1) nước không
      const oppCanEscape = canOpponentSurvive(chess, movesRemaining - 1);
      if (oppCanEscape || movesRemaining <= 1) {
        // Sai nước! Tìm gợi ý nước đúng từ vị trí trước đó
        const hintBoard = new Chess(snapshotFen);
        const best = findWinningMove(hintBoard, movesRemaining);
        const hintText = best ? ` (Gợi ý nước đúng: \`${best.san}\` / \`${best.from}${best.to}\`)` : "";
        const curBal = await getUserProfile(uid).then((p) => p.balance);
        finish("lose");
        return puzzleMsg.edit(
          buildPayload(
            `❌ **SAI RỒI!** Nước **${move.san}** không thể chiếu hết trong số bước quy định.${hintText}\n💸 Mất **${BET_COST} xu** (Còn: **${curBal} xu**) • Vẫn ở **Level ${cpLevel}**.`,
            "#ff4444",
            true
          )
        ).catch(() => {});
      }

      // Đúng bước trung gian! Bot tự đi nước đáp trả của đối thủ
      movesRemaining--;
      const replyMove = pickOpponentReply(chess, movesRemaining);
      if (replyMove) {
        chess.move(replyMove);
        lastMoveObj = replyMove;
      }

      await puzzleMsg.edit(
        buildPayload(
          `✅ Nước **${move.san}** chuẩn xác! Đối thủ đáp trả: **${replyMove?.san || "?"}**.\n👉 Tiếp tục tìm nước chiếu hết! (Còn **${movesRemaining}** nước)`
        )
      ).catch(() => {});
    });

    btnCol.on("collect", async (interaction) => {
      if (interaction.user.id !== uid) {
        return interaction.reply({ content: "❌ Đây là thế cờ của người khác!", ephemeral: true });
      }
      if (interaction.customId === "cp_giveup") {
        const curBal = await getUserProfile(uid).then((p) => p.balance);
        finish("giveup");
        return interaction.update(
          buildPayload(
            `🏳️ Bạn đã bỏ cuộc! Mất **${BET_COST} xu** (Còn: **${curBal} xu**).`,
            "#888888",
            true
          )
        );
      }
    });

    msgCol.on("end", async (_, reason) => {
      activeUsers.delete(uid);
      if (!btnCol.ended) btnCol.stop(reason);
      if (reason === "idle") {
        const curBal = await getUserProfile(uid).then((p) => p.balance);
        await puzzleMsg.edit(
          buildPayload(
            `⏰ Hết thời gian 2 phút! Mất **${BET_COST} xu** (Còn: **${curBal} xu**).`,
            "#888888",
            true
          )
        ).catch(() => {});
      }
    });
  },
};

