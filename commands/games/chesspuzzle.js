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
const { analyzeMate } = require("../../games/chessAI");
const { getUserProfile, addBalance, addCpElo, trackStat } = require("../../economy/db");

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

function uciToMoveObj(chess, uci) {
  if (!uci || uci.length < 4) return null;
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;
  return (
    chess
      .moves({ verbose: true })
      .find((m) => m.from === from && m.to === to && (!promotion || m.promotion === promotion)) || null
  );
}

function getEloDelta(mateIn, won) {
  if (won) {
    return mateIn === 5 ? 40 : mateIn === 4 ? 30 : 20;
  }
  return mateIn === 5 ? -15 : mateIn === 4 ? -20 : -25;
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

    let bet = 100;
    if (args[0] !== undefined) {
      bet = parseInt(args[0], 10);
      if (isNaN(bet) || bet <= 0) {
        return message.reply("❌ Số xu cược không hợp lệ! VD: `micp 100` hoặc `micp 500`.");
      }
    }

    const profile = await getUserProfile(uid);
    if (profile.balance < bet) {
      return message.reply(
        `❌ Bạn cần **${bet} xu** để cược thế cờ này (Hiện có: **${profile.balance} xu**). Dùng \`midiemdanh\` để nhận xu!`
      );
    }

    if (!Array.isArray(puzzles) || puzzles.length === 0) {
      return message.reply("❌ Chưa có dữ liệu thế cờ.");
    }

    // Random 1 trong 500 thế cờ (Mate in 3 / 4 / 5)
    const puzzle = puzzles[Math.floor(Math.random() * puzzles.length)];
    const userElo = profile.cpElo || 800;

    await addBalance(uid, -bet);
    activeUsers.add(uid);

    const chess = new Chess(puzzle.fen);
    const playerColor = chess.turn();
    const colorLabel = playerColor === "w" ? "⬜ Trắng đi trước" : "⬛ Đen đi trước";
    let movesRemaining = puzzle.mateIn;
    let stepIdx = 0;
    let onMainLine = Array.isArray(puzzle.solution) && puzzle.solution.length > 0;
    let lastMoveObj = null;

    const buildPayload = (statusText, color = "#5865F2", disabled = false) => {
      const png = renderChessBoardPNG(chess, lastMoveObj);
      const attachment = new AttachmentBuilder(png, { name: "puzzle.png" });

      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(`🧩 THẾ CỜ VUA #${puzzle.id} — CHIẾU HẾT TRONG ${puzzle.mateIn} NƯỚC`)
        .setDescription(
          `👤 <@${uid}> (**${userElo} Elo**) | 💰 Cược: **${bet} xu**\n` +
          `🎯 **${colorLabel}** — Còn **${movesRemaining}** nước để chiếu hết\n\n` +
          statusText
        )
        .setImage("attachment://puzzle.png")
        .setFooter({ text: "Nhắn nước đi vào chat (VD: e2e4, Qh5, Nf3) • Hết giờ sau 3 phút" });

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
      idle: 180000,
    });
    const btnCol = puzzleMsg.createMessageComponentCollector({ time: 180000 });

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
        const newBal = await addBalance(uid, bet * 2);
        const eloDelta = getEloDelta(puzzle.mateIn, true);
        const newElo = await addCpElo(uid, eloDelta);
        await trackStat(uid, "cpWins", 1);
        finish("win");
        return puzzleMsg.edit(
          buildPayload(
            `🏆 **CHÍNH XÁC! CHIẾU HẾT!**\n` +
            `💰 Nhận **+${bet} xu** lời (Tổng: **${newBal} xu**)\n` +
            `📈 Elo: **${userElo} → ${newElo}** (**+${eloDelta} Elo**)!`,
            "#00cc66",
            true
          )
        ).catch(() => {});
      }

      // Kiểm tra nhanh theo đáp án chuẩn của Lichess trước (0ms)
      const moveUci = move.from + move.to + (move.promotion || "");
      const expectedUci = onMainLine ? puzzle.solution[stepIdx] : null;

      if (expectedUci && moveUci === expectedUci) {
        movesRemaining--;
        const replyUci = puzzle.solution[stepIdx + 1];
        stepIdx += 2;
        const replyMove = uciToMoveObj(chess, replyUci);
        if (replyMove) {
          chess.move(replyMove);
          lastMoveObj = replyMove;
        }
        return puzzleMsg.edit(
          buildPayload(
            `✅ Nước **${move.san}** chuẩn xác! Đối thủ đáp trả: **${replyMove?.san || "?"}**.\n👉 Tiếp tục tìm nước chiếu hết! (Còn **${movesRemaining}** nước)`
          )
        ).catch(() => {});
      }

      onMainLine = false;

      if (movesRemaining <= 1) {
        const curBal = (await getUserProfile(uid)).balance;
        const eloDelta = getEloDelta(puzzle.mateIn, false);
        const newElo = await addCpElo(uid, eloDelta);
        finish("lose");
        return puzzleMsg.edit(
          buildPayload(
            `❌ **SAI RỒI!** Nước **${move.san}** không chiếu hết được ở nước cuối.\n` +
            `💸 Mất **${bet} xu** (Còn: **${curBal} xu**) | 📉 Elo: **${userElo} → ${newElo}** (**${eloDelta} Elo**).`,
            "#ff4444",
            true
          )
        ).catch(() => {});
      }

      // Nếu người chơi đi nước khác đáp án chính, dùng Stockfish kiểm tra xem có ép chiếu hết không
      let oppAnalysis = null;
      try {
        oppAnalysis = await analyzeMate(chess.fen(), 220);
      } catch (err) {
        console.error("Stockfish analyzeMate fallback:", err.message);
      }
      const oppMate = oppAnalysis?.mate ?? null;
      const isForcedMate = oppMate !== null && oppMate < 0 && Math.abs(oppMate) <= movesRemaining - 1;

      if (!isForcedMate) {
        let hint = "";
        if (expectedUci) {
          hint = ` (Gợi ý nước đúng: \`${expectedUci}\`)`;
        } else {
          try {
            const bestBefore = await analyzeMate(snapshotFen, 220);
            if (bestBefore?.bestMove) hint = ` (Gợi ý nước đúng: \`${bestBefore.bestMove}\`)`;
          } catch {}
        }
        const curBal = (await getUserProfile(uid)).balance;
        const eloDelta = getEloDelta(puzzle.mateIn, false);
        const newElo = await addCpElo(uid, eloDelta);
        finish("lose");
        return puzzleMsg.edit(
          buildPayload(
            `❌ **SAI RỒI!** Nước **${move.san}** làm mất thế chiếu hết bắt buộc.${hint}\n` +
            `💸 Mất **${bet} xu** (Còn: **${curBal} xu**) | 📉 Elo: **${userElo} → ${newElo}** (**${eloDelta} Elo**).`,
            "#ff4444",
            true
          )
        ).catch(() => {});
      }

      // Đúng nhánh phụ! Máy đi nước phòng thủ mạnh nhất của Stockfish
      movesRemaining--;
      const replyMove = uciToMoveObj(chess, oppAnalysis.bestMove) || chess.moves({ verbose: true })[0];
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
        const curBal = (await getUserProfile(uid)).balance;
        const eloDelta = getEloDelta(puzzle.mateIn, false);
        const newElo = await addCpElo(uid, eloDelta);
        finish("giveup");
        return interaction.update(
          buildPayload(
            `🏳️ Bạn đã bỏ cuộc! Mất **${bet} xu** (Còn: **${curBal} xu**) | 📉 Elo: **${userElo} → ${newElo}** (**${eloDelta} Elo**).`,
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
        const curBal = (await getUserProfile(uid)).balance;
        const eloDelta = getEloDelta(puzzle.mateIn, false);
        const newElo = await addCpElo(uid, eloDelta);
        await puzzleMsg.edit(
          buildPayload(
            `⏰ Hết thời gian 3 phút! Mất **${bet} xu** (Còn: **${curBal} xu**) | 📉 Elo: **${userElo} → ${newElo}** (**${eloDelta} Elo**).`,
            "#888888",
            true
          )
        ).catch(() => {});
      }
    });
  },
};
