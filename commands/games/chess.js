const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  AttachmentBuilder,
} = require("discord.js");
const { Chess } = require("chess.js");
const { getBalance, addBalance } = require("../../economy/db");
const { renderChessBoardPNG } = require("../../games/chessRenderer");
const { chooseBotMove } = require("../../games/chessAI");

const activeGames = new Set();

const DIFF_LABELS = {
  easy: "🟢 Dễ",
  medium: "🟡 Trung bình (Stockfish)",
  hard: "🔴 Khó (Stockfish)",
  gm: "💀 Đại Kiện Tướng (Stockfish Max)",
};

function buildButtons(disabled = false, drawOfferBy = null, isVsBot = false) {
  const buttons = [];
  if (!isVsBot) {
    buttons.push(
      new ButtonBuilder()
        .setCustomId("chess_draw")
        .setLabel(drawOfferBy ? "Đồng ý hòa" : "Xin hòa")
        .setEmoji("🤝")
        .setStyle(drawOfferBy ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setDisabled(disabled)
    );
  }
  buttons.push(
    new ButtonBuilder()
      .setCustomId("chess_resign")
      .setLabel("Đầu hàng / Hủy")
      .setEmoji("🏳️")
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled)
  );
  return [new ActionRowBuilder().addComponents(buttons)];
}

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

function parseBotArgs(args) {
  const lower = args.map((a) => a.toLowerCase());
  if (!lower.includes("bot")) return null;

  let difficulty = "medium";
  if (lower.includes("easy") || lower.includes("de")) difficulty = "easy";
  else if (lower.includes("gm") || lower.includes("max") || lower.includes("impossible")) difficulty = "gm";
  else if (lower.includes("hard") || lower.includes("kho")) difficulty = "hard";
  else if (lower.includes("medium") || lower.includes("tb")) difficulty = "medium";

  const numArg = args.find((a) => /^\d+$/.test(a));
  const bet = numArg ? parseInt(numArg, 10) : 0;

  return { difficulty, bet };
}

module.exports = {
  name: "covua",
  aliases: ["chess", "cv"],
  category: "games",
  run: async (client, message, args) => {
    if (activeGames.has(message.channel.id)) {
      return message.reply("⚠️ Kênh này đang có ván Cờ Vua diễn ra!");
    }

    const botConfig = parseBotArgs(args);
    const opponent = botConfig ? client.user : message.mentions.users.first();

    if (!botConfig && (!opponent || opponent.bot || opponent.id === message.author.id)) {
      return message.reply(
        "❌ Hãy tag đối thủ hoặc đấu với máy!\n" +
        "• Đấu người: `micovua @user [tiền cược]`\n" +
        "• Đấu máy: `micovua <easy|medium|hard|gm> bot [tiền cược]`"
      );
    }

    let bet = 0;
    if (botConfig) {
      bet = botConfig.bet;
    } else if (args[1] !== undefined) {
      bet = parseInt(args[1], 10);
      if (isNaN(bet) || bet < 0) {
        return message.reply("❌ Số xu cược không hợp lệ!");
      }
    }

    if (bet > 0) {
      const bal1 = await getBalance(message.author.id);
      if (bal1 < bet) {
        return message.reply(`❌ Bạn chỉ có **${bal1} xu**, không đủ để cược **${bet} xu**!`);
      }
      if (!botConfig) {
        const bal2 = await getBalance(opponent.id);
        if (bal2 < bet) {
          return message.reply(`❌ **${opponent.username}** chỉ có **${bal2} xu**, không đủ để cược **${bet} xu**!`);
        }
      }
    }

    activeGames.add(message.channel.id);

    const isVsBot = Boolean(botConfig);
    const difficulty = botConfig?.difficulty || "medium";
    const chess = new Chess();
    const players = {
      w: { id: message.author.id, label: "⬜ Trắng" },
      b: {
        id: opponent.id,
        label: isVsBot ? `⬛ Máy (${DIFF_LABELS[difficulty]})` : "⬛ Đen",
      },
    };

    let lastMoveObj = null;
    let lastMoveText = "Chưa có nước đi nào";
    let drawOfferBy = null;
    let moveCount = 0;

    const buildBoardPayload = (statusOverride = null, color = "#2b2d31", disabled = false) => {
      const turnColor = chess.turn();
      const current = players[turnColor];
      const checkNotice = chess.inCheck() ? "\n⚠️ **ĐANG BỊ CHIẾU!**" : "";
      const betNotice = bet > 0 ? `💰 Cược: **${bet} xu**` : "*Không cược*";
      const drawNotice = drawOfferBy
        ? `\n🤝 <@${players[drawOfferBy].id}> đang đề nghị **hòa**! Đối thủ bấm **Đồng ý hòa** nếu chấp nhận.`
        : "";

      const status =
        statusOverride ||
        `Lượt của: <@${current.id}> — **${current.label}**${checkNotice}${drawNotice}\n` +
        `👉 Nhắn nước đi vào chat (VD: \`e2e4\`, \`e4\`, \`Nf3\`, \`O-O\`) *(Thời gian vô hạn)*`;

      const pngBuffer = renderChessBoardPNG(chess, lastMoveObj);
      const attachment = new AttachmentBuilder(pngBuffer, { name: "board.png" });

      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(isVsBot ? `♟️ CỜ VUA VS MÁY (${DIFF_LABELS[difficulty]})` : "♟️ CỜ VUA")
        .setDescription(
          `⬜ Trắng: <@${players.w.id}> vs ⬛ Đen: <@${players.b.id}> | ${betNotice}\n` +
          `📝 Nước vừa đi: **${lastMoveText}**\n\n${status}`
        )
        .setImage("attachment://board.png");

      return {
        embeds: [embed],
        files: [attachment],
        components: buildButtons(disabled, disabled ? null : drawOfferBy, isVsBot),
      };
    };

    const boardMsg = await message.channel.send(buildBoardPayload());

    const msgCollector = message.channel.createMessageCollector({
      filter: (m) =>
        !m.author.bot &&
        (m.author.id === players.w.id || (!isVsBot && m.author.id === players.b.id)),
    });

    const btnCollector = boardMsg.createMessageComponentCollector();

    const finishGame = (reason) => {
      activeGames.delete(message.channel.id);
      if (!msgCollector.ended) msgCollector.stop(reason);
      if (!btnCollector.ended) btnCollector.stop(reason);
    };

    const settleBet = async (winnerId, loserId) => {
      if (bet <= 0) return "";
      let msg = "";
      if (winnerId !== client.user.id) {
        const newWin = await addBalance(winnerId, bet);
        msg += `<@${winnerId}> nhận **+${bet} xu** (Tổng: **${newWin} xu**)`;
      }
      if (loserId !== client.user.id) {
        const newLose = await addBalance(loserId, -bet);
        msg += (msg ? " | " : "") + `<@${loserId}> mất **-${bet} xu** (Còn: **${newLose} xu**)`;
      }
      return msg ? `\n💰 ${msg}` : "";
    };

    msgCollector.on("collect", async (m) => {
      const turnColor = chess.turn();
      const current = players[turnColor];
      if (m.author.id !== current.id) return;

      const move = tryMakeMove(chess, m.content);
      if (!move) return;

      moveCount++;
      drawOfferBy = null;
      lastMoveObj = move;
      lastMoveText = `${move.san} (${move.from}→${move.to})`;
      await m.delete().catch(() => {});

      if (chess.isCheckmate()) {
        const winner = players[turnColor];
        const loser = players[turnColor === "w" ? "b" : "w"];
        const rewardMsg = await settleBet(winner.id, loser.id);
        finishGame(`checkmate:${winner.id}`);
        return boardMsg.edit(
          buildBoardPayload(`🏆 **CHIẾU HẾT!** <@${winner.id}> giành chiến thắng!${rewardMsg}`, "#00cc66", true)
        ).catch(() => {});
      }

      if (chess.isDraw()) {
        finishGame("draw");
        return boardMsg.edit(
          buildBoardPayload(`🤝 **HÒA CỜ!** Ván đấu kết thúc hòa.${bet > 0 ? " (Hoàn cược)" : ""}`, "#ffaa00", true)
        ).catch(() => {});
      }

      // Nếu đấu với máy, máy tự đi nước tiếp theo
      if (isVsBot && chess.turn() === "b") {
        // Cập nhật ngay bàn cờ của người chơi + gửi trạng thái đếm giây để biết bot đang tính
        await boardMsg.edit(
          buildBoardPayload(`⏳ **Máy (${DIFF_LABELS[difficulty]}) đang suy nghĩ nước đi...**`, "#ffaa00", true)
        ).catch(() => {});

        const t0 = Date.now();
        const thinkingMsg = await message.channel
          .send(`🤖 **Stockfish đang tính toán...** ⏱️ \`0.0s\``)
          .catch(() => null);

        const ticker = setInterval(() => {
          if (!thinkingMsg) return;
          const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
          thinkingMsg.edit(`🤖 **Stockfish đang tính toán...** ⏱️ \`${elapsed}s\``).catch(() => {});
        }, 1000);

        let botMove = null;
        try {
          botMove = await chooseBotMove(chess, difficulty);
        } finally {
          clearInterval(ticker);
          if (thinkingMsg) await thinkingMsg.delete().catch(() => {});
        }

        const thinkSec = ((Date.now() - t0) / 1000).toFixed(2);
        if (botMove) {
          const played = chess.move(botMove);
          moveCount++;
          lastMoveObj = played;
          lastMoveText = `🤖 ${played.san} (${played.from}→${played.to}) • ⏱️ ${thinkSec}s`;

          if (chess.isCheckmate()) {
            const rewardMsg = await settleBet(client.user.id, players.w.id);
            finishGame("bot_win");
            return boardMsg.edit(
              buildBoardPayload(`🤖 **CHIẾU HẾT!** Máy (${DIFF_LABELS[difficulty]}) đã thắng!${rewardMsg}`, "#ff4444", true)
            ).catch(() => {});
          }

          if (chess.isDraw()) {
            finishGame("draw");
            return boardMsg.edit(
              buildBoardPayload(`🤝 **HÒA CỜ!** Ván đấu kết thúc hòa.${bet > 0 ? " (Hoàn cược)" : ""}`, "#ffaa00", true)
            ).catch(() => {});
          }
        }
      }

      await boardMsg.edit(buildBoardPayload()).catch(() => {});
    });

    btnCollector.on("collect", async (interaction) => {
      const uid = interaction.user.id;
      const playerColor = uid === players.w.id ? "w" : (!isVsBot && uid === players.b.id) ? "b" : null;

      if (!playerColor) {
        return interaction.reply({ content: "❌ Bạn không tham gia ván cờ này!", ephemeral: true });
      }

      if (interaction.customId === "chess_resign") {
        if (moveCount === 0) {
          finishGame("cancelled");
          return interaction.update(
            buildBoardPayload("🚫 Ván cờ đã được hủy trước khi bắt đầu.", "#888888", true)
          );
        }

        const loser = players[playerColor];
        const winner = players[playerColor === "w" ? "b" : "w"];
        const rewardMsg = await settleBet(winner.id, loser.id);

        finishGame(`resign:${winner.id}`);
        return interaction.update(
          buildBoardPayload(`🏳️ <@${loser.id}> đã đầu hàng! 🏆 <@${winner.id}> thắng!${rewardMsg}`, "#00cc66", true)
        );
      }

      if (interaction.customId === "chess_draw") {
        if (drawOfferBy === playerColor) {
          return interaction.reply({ content: "⏳ Bạn đã gửi lời đề nghị hòa rồi, đang chờ đối thủ.", ephemeral: true });
        }

        if (drawOfferBy && drawOfferBy !== playerColor) {
          finishGame("agreed_draw");
          return interaction.update(
            buildBoardPayload(`🤝 **HÒA CỜ!** Hai bên đã đồng ý hòa.${bet > 0 ? " (Hoàn cược)" : ""}`, "#ffaa00", true)
          );
        }

        drawOfferBy = playerColor;
        return interaction.update(buildBoardPayload());
      }
    });
  },
};
