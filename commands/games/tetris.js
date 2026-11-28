const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");
const { getSoloState, saveSoloState } = require("../../games/soloStore");
const { addBalance } = require("../../economy/db");

const W = 10;
const H = 14;
const SHAPES = [
  { emoji: "🟦", cells: [[1, 1, 1, 1]] }, // I
  { emoji: "🟨", cells: [[1, 1], [1, 1]] }, // O
  { emoji: "🟪", cells: [[0, 1, 0], [1, 1, 1]] }, // T
  { emoji: "🟩", cells: [[0, 1, 1], [1, 1, 0]] }, // S
  { emoji: "🟥", cells: [[1, 1, 0], [0, 1, 1]] }, // Z
  { emoji: "🟧", cells: [[1, 0, 0], [1, 1, 1]] }, // L
];

const activeUsers = new Set();

function randomPiece() {
  const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  return {
    emoji: s.emoji,
    cells: s.cells.map((r) => [...r]),
    x: Math.floor((W - s.cells[0].length) / 2),
    y: 0,
  };
}

function rotateCells(cells) {
  return cells[0].map((_, c) => cells.map((row) => row[c]).reverse());
}

function collides(grid, piece, dx = 0, dy = 0, cellsOverride = null) {
  const cells = cellsOverride || piece.cells;
  for (let r = 0; r < cells.length; r++) {
    for (let c = 0; c < cells[r].length; c++) {
      if (!cells[r][c]) continue;
      const nx = piece.x + c + dx;
      const ny = piece.y + r + dy;
      if (nx < 0 || nx >= W || ny >= H) return true;
      if (ny >= 0 && grid[ny][nx] !== null) return true;
    }
  }
  return false;
}

function lockPiece(grid, piece) {
  for (let r = 0; r < piece.cells.length; r++) {
    for (let c = 0; c < piece.cells[r].length; c++) {
      if (!piece.cells[r][c]) continue;
      const y = piece.y + r;
      const x = piece.x + c;
      if (y >= 0 && y < H && x >= 0 && x < W) {
        grid[y][x] = piece.emoji;
      }
    }
  }
  let cleared = 0;
  for (let r = H - 1; r >= 0; r--) {
    if (grid[r].every((cell) => cell !== null)) {
      grid.splice(r, 1);
      grid.unshift(Array(W).fill(null));
      cleared++;
      r++;
    }
  }
  return cleared;
}

function renderGrid(grid, piece) {
  const view = grid.map((r) => [...r]);
  if (piece) {
    for (let r = 0; r < piece.cells.length; r++) {
      for (let c = 0; c < piece.cells[r].length; c++) {
        if (!piece.cells[r][c]) continue;
        const y = piece.y + r;
        const x = piece.x + c;
        if (y >= 0 && y < H && x >= 0 && x < W) {
          view[y][x] = piece.emoji;
        }
      }
    }
  }
  return view.map((r) => r.map((cell) => cell || "⬛").join("")).join("\n");
}

function buildRows(disabled = false) {
  const r1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("tet_left").setEmoji("⬅️").setStyle(ButtonStyle.Primary).setDisabled(disabled),
    new ButtonBuilder().setCustomId("tet_rotate").setEmoji("🔄").setStyle(ButtonStyle.Primary).setDisabled(disabled),
    new ButtonBuilder().setCustomId("tet_right").setEmoji("➡️").setStyle(ButtonStyle.Primary).setDisabled(disabled),
    new ButtonBuilder().setCustomId("tet_drop").setLabel("Thả nhanh").setEmoji("⏬").setStyle(ButtonStyle.Success).setDisabled(disabled)
  );
  const r2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("tet_down").setLabel("Xuống 1 ô").setEmoji("⬇️").setStyle(ButtonStyle.Secondary).setDisabled(disabled),
    new ButtonBuilder().setCustomId("tet_stop").setLabel("Dừng").setEmoji("🛑").setStyle(ButtonStyle.Danger).setDisabled(disabled)
  );
  return [r1, r2];
}

module.exports = {
  name: "tetris",
  aliases: ["xephinh"],
  category: "games",
  run: async (client, message, args) => {
    const uid = message.author.id;
    if (activeUsers.has(uid)) {
      return message.reply("⚠️ Bạn đang chơi một ván Tetris rồi!");
    }

    activeUsers.add(uid);
    const saved = (await getSoloState(uid, "tetris")) || { bestScore: 0 };
    let bestScore = saved.bestScore || 0;

    const grid = Array.from({ length: H }, () => Array(W).fill(null));
    let piece = randomPiece();
    let score = 0;
    let lines = 0;

    const buildEmbed = (note = "") =>
      new EmbedBuilder()
        .setColor("#00b0f4")
        .setTitle("🧱 TETRIS (XẾP HÌNH)")
        .setDescription(
          `👤 <@${uid}> | 🏆 Điểm: **${score}** | 📏 Hàng: **${lines}** | 🥇 Kỷ lục: **${bestScore}**\n\n` +
          `${renderGrid(grid, piece)}${note ? `\n\n${note}` : ""}`
        )
        .setFooter({ text: "Mỗi hàng xóa được thưởng +15 xu!" });

    const msg = await message.reply({
      embeds: [buildEmbed()],
      components: buildRows(false),
    });

    const collector = msg.createMessageComponentCollector({ idle: 180000 });

    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== uid) {
        return interaction.reply({ content: "❌ Hãy gõ `/tetris` riêng để chơi!", ephemeral: true });
      }

      const act = interaction.customId.replace("tet_", "");
      if (act === "stop") {
        await saveSoloState(uid, "tetris", { bestScore });
        collector.stop("manual");
        return interaction.update({
          embeds: [buildEmbed("🛑 Đã dừng game Tetris.")],
          components: buildRows(true),
        });
      }

      if (act === "left" && !collides(grid, piece, -1, 0)) piece.x -= 1;
      else if (act === "right" && !collides(grid, piece, 1, 0)) piece.x += 1;
      else if (act === "rotate") {
        const rot = rotateCells(piece.cells);
        if (!collides(grid, piece, 0, 0, rot)) piece.cells = rot;
      }

      let note = "";
      if (act === "drop") {
        while (!collides(grid, piece, 0, 1)) {
          piece.y += 1;
        }
      }

      if (!collides(grid, piece, 0, 1) && act !== "drop") {
        piece.y += 1;
      } else {
        const cleared = lockPiece(grid, piece);
        if (cleared > 0) {
          lines += cleared;
          const pts = cleared * 100 * cleared;
          score += pts;
          if (score > bestScore) bestScore = score;
          const xuGain = cleared * 15;
          const newBal = await addBalance(uid, xuGain);
          note = `✨ Xóa **${cleared}** hàng! (**+${xuGain} xu** • Số dư: **${newBal} xu**)`;
        }
        piece = randomPiece();
        if (collides(grid, piece, 0, 0)) {
          await saveSoloState(uid, "tetris", { bestScore });
          collector.stop("gameover");
          return interaction.update({
            embeds: [buildEmbed(`${note ? note + "\n" : ""}💀 **GAME OVER!** Tổng điểm: **${score}**.`)],
            components: buildRows(true),
          });
        }
      }

      await saveSoloState(uid, "tetris", { bestScore });
      return interaction.update({
        embeds: [buildEmbed(note)],
        components: buildRows(false),
      });
    });

    collector.on("end", () => {
      activeUsers.delete(uid);
    });
  },
};

