const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getBalance, addBalance } = require("../../economy/db");

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const activeGames = new Set();

function checkWinner(board) {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return board.every((cell) => cell !== null) ? "DRAW" : null;
}

function renderBoard(board, disabled = false) {
  const rows = [];
  for (let r = 0; r < 3; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const val = board[idx];
      const btn = new ButtonBuilder()
        .setCustomId(`xo_${idx}`)
        .setLabel(val ? val : "\u200b")
        .setStyle(
          val === "X"
            ? ButtonStyle.Danger
            : val === "O"
            ? ButtonStyle.Primary
            : ButtonStyle.Secondary
        )
        .setDisabled(disabled || val !== null);
      row.addComponents(btn);
    }
    rows.push(row);
  }

  const controlRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("xo_surrender")
      .setLabel("Đầu hàng / Hủy")
      .setEmoji("🏳️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled)
  );
  rows.push(controlRow);

  return rows;
}

module.exports = {
  name: "xo",
  aliases: ["caro", "ttt"],
  category: "games",
  run: async (client, message, args) => {
    if (activeGames.has(message.channel.id)) {
      return message.reply("⚠️ Kênh này đang có ván Cờ Caro diễn ra!");
    }

    const opponent = message.mentions.users.first();
    if (!opponent || opponent.bot || opponent.id === message.author.id) {
      return message.reply("❌ Hãy tag một người chơi hợp lệ để thách đấu! VD: `mixo @user [tiền cược]`");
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

    const players = [
      { id: message.author.id, mark: "X", emoji: "❌" },
      { id: opponent.id, mark: "O", emoji: "⭕" },
    ];
    let turn = 0;
    const board = Array(9).fill(null);

    const betText = bet > 0 ? ` | 💰 Cược: **${bet} xu**` : " | *Không cược*";
    const statusText = () =>
      `🎮 **CỜ CARO 3x3**: <@${players[0].id}> (❌) vs <@${players[1].id}> (⭕)${betText}\n` +
      `Lượt của: <@${players[turn].id}> (${players[turn].emoji}) *(Thời gian vô hạn)*`;

    const gameMsg = await message.channel.send({
      content: statusText(),
      components: renderBoard(board, false),
    });

    // Thời gian vô hạn cho tới khi có kết quả thắng/thua/hòa
    const collector = gameMsg.createMessageComponentCollector();

    collector.on("collect", async (interaction) => {
      if (interaction.customId === "xo_surrender") {
        const isPlayer = players.some((p) => p.id === interaction.user.id);
        if (!isPlayer) {
          return interaction.reply({ content: "❌ Bạn không tham gia ván này!", ephemeral: true });
        }

        const hasMoves = board.some((c) => c !== null);
        if (!hasMoves) {
          collector.stop("cancelled");
          return interaction.update({
            content: `🚫 Ván đấu giữa <@${players[0].id}> và <@${players[1].id}> đã được hủy trước khi bắt đầu.`,
            components: renderBoard(board, true),
          });
        }

        const loser = players.find((p) => p.id === interaction.user.id);
        const winner = players.find((p) => p.id !== interaction.user.id);

        let rewardMsg = "";
        if (bet > 0) {
          const newWinBal = await addBalance(winner.id, bet);
          const newLoseBal = await addBalance(loser.id, -bet);
          rewardMsg = `\n💰 <@${winner.id}> nhận **+${bet} xu** (Tổng: **${newWinBal} xu**) | <@${loser.id}> mất **-${bet} xu** (Còn: **${newLoseBal} xu**)`;
        }

        collector.stop(`surrender:${winner.id}`);
        return interaction.update({
          content: `🏳️ <@${loser.id}> đã đầu hàng! 🏆 <@${winner.id}> (${winner.emoji}) thắng!${rewardMsg}`,
          components: renderBoard(board, true),
        });
      }

      const currentPlayer = players[turn];
      if (interaction.user.id !== currentPlayer.id) {
        return interaction.reply({
          content: "⏳ Chưa tới lượt của bạn!",
          ephemeral: true,
        });
      }

      const idx = parseInt(interaction.customId.replace("xo_", ""), 10);
      if (board[idx] !== null) return;

      board[idx] = currentPlayer.mark;
      const result = checkWinner(board);

      if (result === "DRAW") {
        collector.stop("draw");
        await interaction.update({
          content: `🤝 **HÒA!** <@${players[0].id}> và <@${players[1].id}> bất phân thắng bại!${bet > 0 ? " (Hoàn cược)" : ""}`,
          components: renderBoard(board, true),
        });
      } else if (result) {
        const loser = players[1 - turn];
        let rewardMsg = "";
        if (bet > 0) {
          const newWinBal = await addBalance(currentPlayer.id, bet);
          const newLoseBal = await addBalance(loser.id, -bet);
          rewardMsg = `\n💰 <@${currentPlayer.id}> nhận **+${bet} xu** (Tổng: **${newWinBal} xu**) | <@${loser.id}> mất **-${bet} xu** (Còn: **${newLoseBal} xu**)`;
        }

        collector.stop(`win:${currentPlayer.id}`);
        await interaction.update({
          content: `🏆 **CHIẾN THẮNG!** <@${currentPlayer.id}> (${currentPlayer.emoji}) đã thắng!${rewardMsg}`,
          components: renderBoard(board, true),
        });
      } else {
        turn = 1 - turn;
        await interaction.update({
          content: statusText(),
          components: renderBoard(board, false),
        });
      }
    });

    collector.on("end", () => {
      activeGames.delete(message.channel.id);
    });
  },
};
