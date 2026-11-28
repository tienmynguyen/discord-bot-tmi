const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");
const { getSoloState, saveSoloState } = require("../../games/soloStore");
const { addBalance } = require("../../economy/db");

const TILE_EMOJIS = {
  0: "⬛",
  2: "2️⃣",
  4: "4️⃣",
  8: "8️⃣",
  16: "🟦",
  32: "🟩",
  64: "🟨",
  128: "🟧",
  256: "🟥",
  512: "🟪",
  1024: "⭐",
  2048: "👑",
};

const activeUsers = new Set();

function spawnTile(board) {
  const empty = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  board[r][c] = Math.random() < 0.9 ? 2 : 4;
}

function createBoard() {
  const b = Array.from({ length: 4 }, () => Array(4).fill(0));
  spawnTile(b);
  spawnTile(b);
  return b;
}

function slideRowLeft(row) {
  const arr = row.filter((v) => v !== 0);
  let gained = 0;
  for (let i = 0; i < arr.length - 1; i++) {
    if (arr[i] === arr[i + 1]) {
      arr[i] *= 2;
      gained += arr[i];
      arr.splice(i + 1, 1);
    }
  }
  while (arr.length < 4) arr.push(0);
  return { row: arr, gained };
}

function rotateCW(board) {
  return board[0].map((_, c) => board.map((row) => row[c]).reverse());
}

function moveBoard(board, dir) {
  let b = board.map((r) => [...r]);
  const rotations = dir === "left" ? 0 : dir === "down" ? 1 : dir === "right" ? 2 : 3;
  for (let i = 0; i < rotations; i++) b = rotateCW(b);

  let gained = 0;
  let moved = false;
  for (let r = 0; r < 4; r++) {
    const res = slideRowLeft(b[r]);
    if (res.row.some((v, idx) => v !== b[r][idx])) moved = true;
    b[r] = res.row;
    gained += res.gained;
  }

  for (let i = 0; i < (4 - rotations) % 4; i++) b = rotateCW(b);
  if (moved) spawnTile(b);
  return { board: b, gained, moved };
}

function canMove(board) {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) return true;
      if (c < 3 && board[r][c] === board[r][c + 1]) return true;
      if (r < 3 && board[r][c] === board[r + 1][c]) return true;
    }
  }
  return false;
}

function renderBoard(board) {
  return board
    .map((row) =>
      row
        .map((v) => {
          if (TILE_EMOJIS[v]) return TILE_EMOJIS[v];
          return `**${v}**`;
        })
        .join(" ")
    )
    .join("\n") +
    "\n\n`🟦=16 | 🟩=32 | 🟨=64 | 🟧=128 | 🟥=256 | 🟪=512 | ⭐=1024 | 👑=2048`";
}

function buildControls(disabled = false) {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("g2048_left").setEmoji("⬅️").setStyle(ButtonStyle.Primary).setDisabled(disabled),
    new ButtonBuilder().setCustomId("g2048_up").setEmoji("⬆️").setStyle(ButtonStyle.Primary).setDisabled(disabled),
    new ButtonBuilder().setCustomId("g2048_down").setEmoji("⬇️").setStyle(ButtonStyle.Primary).setDisabled(disabled),
    new ButtonBuilder().setCustomId("g2048_right").setEmoji("➡️").setStyle(ButtonStyle.Primary).setDisabled(disabled)
  );
  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("g2048_new").setLabel("Ván mới").setEmoji("🔄").setStyle(ButtonStyle.Secondary).setDisabled(disabled),
    new ButtonBuilder().setCustomId("g2048_save").setLabel("Lưu & Dừng").setEmoji("💾").setStyle(ButtonStyle.Danger).setDisabled(disabled)
  );
  return [row1, row2];
}

module.exports = {
  name: "2048",
  aliases: ["g2048"],
  category: "games",
  run: async (client, message, args) => {
    const uid = message.author.id;
    if (activeUsers.has(uid)) {
      return message.reply("⚠️ Bạn đang mở một bàn 2048 rồi!");
    }

    activeUsers.add(uid);
    let saved = (await getSoloState(uid, "2048")) || {
      board: createBoard(),
      score: 0,
      bestScore: 0,
      milestones: [],
    };
    if (!saved.board || !canMove(saved.board)) {
      saved.board = createBoard();
      saved.score = 0;
      saved.milestones = [];
    }
    if (!Array.isArray(saved.milestones)) saved.milestones = [];

    const makeEmbed = (note = "") =>
      new EmbedBuilder()
        .setColor("#ffaa00")
        .setTitle("🔢 GAME 2048 (LƯU TIẾN TRÌNH)")
        .setDescription(
          `👤 <@${uid}> | 🏆 Điểm: **${saved.score}** | 🥇 Kỷ lục: **${saved.bestScore}**\n\n` +
          `${renderBoard(saved.board)}${note ? `\n\n${note}` : ""}`
        )
        .setFooter({ text: "Đạt 512 (+100 xu), 1024 (+250 xu), 2048 (+600 xu)!" });

    const msg = await message.reply({
      embeds: [makeEmbed()],
      components: buildControls(false),
    });

    const collector = msg.createMessageComponentCollector({ idle: 300000 });

    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== uid) {
        return interaction.reply({ content: "❌ Hãy gõ `/2048` riêng để chơi!", ephemeral: true });
      }

      if (interaction.customId === "g2048_save") {
        await saveSoloState(uid, "2048", saved);
        collector.stop("saved");
        return interaction.update({
          embeds: [makeEmbed("💾 Đã lưu bàn cờ vào MongoDB! Gõ `/2048` lần sau để chơi tiếp.")],
          components: buildControls(true),
        });
      }

      if (interaction.customId === "g2048_new") {
        saved.board = createBoard();
        saved.score = 0;
        saved.milestones = [];
        await saveSoloState(uid, "2048", saved);
        return interaction.update({ embeds: [makeEmbed("🔄 Đã tạo ván mới!")], components: buildControls(false) });
      }

      const dir = interaction.customId.replace("g2048_", "");
      const res = moveBoard(saved.board, dir);
      if (!res.moved) {
        return interaction.deferUpdate();
      }

      saved.board = res.board;
      saved.score += res.gained;
      if (saved.score > saved.bestScore) saved.bestScore = saved.score;

      let note = "";
      const maxTile = Math.max(...saved.board.flat());
      const rewards = { 512: 100, 1024: 250, 2048: 600 };
      for (const [m, xu] of Object.entries(rewards)) {
        const mNum = parseInt(m, 10);
        if (maxTile >= mNum && !saved.milestones.includes(mNum)) {
          saved.milestones.push(mNum);
          const newBal = await addBalance(uid, xu);
          note += `🎉 Chạm mốc **${mNum}**! Thưởng **+${xu} xu** (Số dư: **${newBal} xu**)\n`;
        }
      }

      if (!canMove(saved.board)) {
        await saveSoloState(uid, "2048", saved);
        collector.stop("gameover");
        return interaction.update({
          embeds: [makeEmbed(`${note}💀 **HẾT NƯỚC ĐI!** Tổng điểm: **${saved.score}**.`)],
          components: buildControls(true),
        });
      }

      await saveSoloState(uid, "2048", saved);
      return interaction.update({ embeds: [makeEmbed(note.trim())], components: buildControls(false) });
    });

    collector.on("end", async (_, reason) => {
      activeUsers.delete(uid);
      if (reason === "idle") {
        await saveSoloState(uid, "2048", saved);
        await msg.edit({ components: buildControls(true) }).catch(() => {});
      }
    });
  },
};

