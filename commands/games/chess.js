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

const activeGames = new Set();

function buildButtons(disabled = false, drawOfferBy = null) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("chess_draw")
      .setLabel(drawOfferBy ? "Đồng ý hòa" : "Xin hòa")
      .setEmoji("🤝")
      .setStyle(drawOfferBy ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId("chess_resign")
      .setLabel("Đầu hàng / Hủy")
      .setEmoji("🏳️")
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled)
  );
  return [row];
}

function tryMakeMove(chess, input) {
  const raw = input.trim();
  // Thử SAN trực tiếp (e4, Nf3, O-O, Qxd5...)
  try {
    const m = chess.move(raw);
    if (m) return m;
  } catch {}

  // Thử dạng tọa độ: "e2e4", "e2 e4", "e7e8q"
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

module.exports = {
  name: "covua",
  aliases: ["chess", "cv"],
  category: "games",
  run: async (client, message, args) => {
    if (activeGames.has(message.channel.id)) {
      return message.reply("⚠️ Kênh này đang có ván Cờ Vua diễn ra!");
    }

    const opponent = message.mentions.users.first();
    if (!opponent || opponent.bot || opponent.id === message.author.id) {
      return message.reply("❌ Hãy tag một người chơi hợp lệ! VD: `micovua @user [tiền cược]`");
    }

    let bet = 0;
    if (args[1] !== undefined) {
      bet = parseInt(args[1], 10);
      if (isNaN(bet) || bet < 0) {
        return message.reply("❌ Số xu cược không hợp lệ!");
      }
    }

    if (bet > 0) {
      const bal1 = await getBalance(message.author.id);
      const bal2 = await getBalance(opponent.id);

      if (bal1 < bet) {
        return message.reply(`❌ Bạn chỉ có **${bal1} xu**, không đủ để cược **${bet} xu**!`);
      }
      if (bal2 < bet) {
        return message.reply(`❌ **${opponent.username}** chỉ có **${bal2} xu**, không đủ để cược **${bet} xu**!`);
      }
    }

    activeGames.add(message.channel.id);

    const chess = new Chess();
    const players = {
      w: { id: message.author.id, label: "⬜ Trắng" },
      b: { id: opponent.id, label: "⬛ Đen" },
    };

    let lastMoveObj = null;
    let lastMoveText = "Chưa có nước đi nào";
    let drawOfferBy = null; // "w" | "b" | null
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
        .setTitle("♟️ CỜ VUA")
        .setDescription(
          `⬜ Trắng: <@${players.w.id}> vs ⬛ Đen: <@${players.b.id}> | ${betNotice}\n` +
          `📝 Nước vừa đi: **${lastMoveText}**\n\n${status}`
        )
        .setImage("attachment://board.png");

      return {
        embeds: [embed],
        files: [attachment],
        components: buildButtons(disabled, disabled ? null : drawOfferBy),
      };
    };

    const boardMsg = await message.channel.send(buildBoardPayload());

    // Thời gian vô hạn cho tới khi kết thúc ván
    const msgCollector = message.channel.createMessageCollector({
      filter: (m) => !m.author.bot && (m.author.id === players.w.id || m.author.id === players.b.id),
    });

    const btnCollector = boardMsg.createMessageComponentCollector();

    const finishGame = (reason) => {
      activeGames.delete(message.channel.id);
      if (!msgCollector.ended) msgCollector.stop(reason);
      if (!btnCollector.ended) btnCollector.stop(reason);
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
        let rewardMsg = "";
        if (bet > 0) {
          const newWinBal = await addBalance(winner.id, bet);
          const newLoseBal = await addBalance(loser.id, -bet);
          rewardMsg = `\n💰 <@${winner.id}> nhận **+${bet} xu** (Tổng: **${newWinBal} xu**) | <@${loser.id}> mất **-${bet} xu** (Còn: **${newLoseBal} xu**)`;
        }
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

      await boardMsg.edit(buildBoardPayload()).catch(() => {});
    });

    btnCollector.on("collect", async (interaction) => {
      const uid = interaction.user.id;
      const playerColor = uid === players.w.id ? "w" : uid === players.b.id ? "b" : null;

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
        let rewardMsg = "";
        if (bet > 0) {
          const newWinBal = await addBalance(winner.id, bet);
          const newLoseBal = await addBalance(loser.id, -bet);
          rewardMsg = `\n💰 <@${winner.id}> nhận **+${bet} xu** (Tổng: **${newWinBal} xu**) | <@${loser.id}> mất **-${bet} xu** (Còn: **${newLoseBal} xu**)`;
        }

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

