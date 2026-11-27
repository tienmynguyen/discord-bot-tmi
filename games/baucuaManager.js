const fs = require("fs");
const path = require("path");
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require("discord.js");
const { getBalance, addBalance } = require("../economy/db");
const { getDB, connectMongo } = require("../database/mongo");

const statePath = path.join(__dirname, "..", "data", "baucua.json");
const BET_AMOUNT = 100;
const ROUND_DURATION_MS = 60 * 1000; // 1 phút

const FACES = [
  { id: "nai", label: "Nai", emoji: "🦌" },
  { id: "bau", label: "Bầu", emoji: "🎃" },
  { id: "ga", label: "Gà", emoji: "🐓" },
  { id: "ca", label: "Cá", emoji: "🐟" },
  { id: "cua", label: "Cua", emoji: "🦀" },
  { id: "tom", label: "Tôm", emoji: "🦐" },
];

// channelId -> { running: boolean, roundNumber: number, collector?: Collector }
const activeChannels = new Map();

async function getBaucuaCollection() {
  let db = getDB();
  if (!db && process.env.MONGODB_URI) {
    db = await connectMongo();
  }
  return db ? db.collection("baucua_channels") : null;
}

async function loadSavedChannels() {
  const col = await getBaucuaCollection();
  if (col) {
    const docs = await col.find({ active: true }).toArray();
    return docs.map((d) => d._id);
  }

  if (!fs.existsSync(statePath)) return [];
  try {
    const raw = fs.readFileSync(statePath, "utf8").trim();
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveActiveChannels() {
  const ids = [...activeChannels.keys()];
  const col = await getBaucuaCollection();
  if (col) {
    await col.deleteMany({});
    if (ids.length > 0) {
      await col.insertMany(ids.map((id) => ({ _id: id, active: true })));
    }
    return;
  }

  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(ids, null, 2));
}

function buildRows(disabled = false) {
  const row1 = new ActionRowBuilder().addComponents(
    FACES.slice(0, 3).map((f) =>
      new ButtonBuilder()
        .setCustomId(`bc_${f.id}`)
        .setLabel(`${f.label} (${BET_AMOUNT})`)
        .setEmoji(f.emoji)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled)
    )
  );
  const row2 = new ActionRowBuilder().addComponents(
    FACES.slice(3, 6).map((f) =>
      new ButtonBuilder()
        .setCustomId(`bc_${f.id}`)
        .setLabel(`${f.label} (${BET_AMOUNT})`)
        .setEmoji(f.emoji)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled)
    )
  );
  return [row1, row2];
}

async function runRound(client, channelId) {
  const state = activeChannels.get(channelId);
  if (!state || !state.running) return;

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    activeChannels.delete(channelId);
    await saveActiveChannels();
    return;
  }

  state.roundNumber++;
  const roundNo = state.roundNumber;
  const bets = new Map(); // userId -> faceId
  const endsAtUnix = Math.floor((Date.now() + ROUND_DURATION_MS) / 1000);

  const makeEmbed = () => {
    const grouped = FACES.map((f) => {
      const players = [...bets.entries()]
        .filter(([, choice]) => choice === f.id)
        .map(([uid]) => `<@${uid}>`);
      return `${f.emoji} **${f.label}**: ${players.length ? players.join(", ") : "*Trống*"}`;
    }).join("\n");

    return new EmbedBuilder()
      .setColor("#ff9900")
      .setTitle(`🎲 BẦU CUA 24/7 — PHIÊN #${roundNo}`)
      .setDescription(
        `Mỗi lần đặt cược: **${BET_AMOUNT} xu** | Xổ sau: <t:${endsAtUnix}:R>\n` +
        `Bấm nút bên dưới để đặt hoặc đổi cửa!\n\n${grouped}`
      )
      .setFooter({ text: `Tổng người đặt: ${bets.size} | Dùng mibaucua stop để tắt` });
  };

  const msg = await channel.send({
    embeds: [makeEmbed()],
    components: buildRows(false),
  }).catch(() => null);

  if (!msg) {
    activeChannels.delete(channelId);
    await saveActiveChannels();
    return;
  }

  const collector = msg.createMessageComponentCollector({ time: ROUND_DURATION_MS });
  state.collector = collector;

  collector.on("collect", async (interaction) => {
    const faceId = interaction.customId.replace("bc_", "");
    const uid = interaction.user.id;

    if (!bets.has(uid)) {
      const bal = await getBalance(uid);
      if (bal < BET_AMOUNT) {
        return interaction.reply({
          content: `❌ Bạn chỉ có **${bal} xu**, cần **${BET_AMOUNT} xu** để đặt cược! (Dùng \`midiemdanh\` để nhận 500 xu/ngày)`,
          ephemeral: true,
        });
      }
      await addBalance(uid, -BET_AMOUNT);
    }

    bets.set(uid, faceId);
    await interaction.update({ embeds: [makeEmbed()], components: buildRows(false) }).catch(() => {});
  });

  collector.on("end", async () => {
    const results = [
      FACES[Math.floor(Math.random() * FACES.length)],
      FACES[Math.floor(Math.random() * FACES.length)],
      FACES[Math.floor(Math.random() * FACES.length)],
    ];

    const resultLine = results.map((r) => `${r.emoji} **${r.label}**`).join("  |  ");
    const summary = [];

    for (const [uid, choice] of bets.entries()) {
      const hits = results.filter((r) => r.id === choice).length;
      const face = FACES.find((f) => f.id === choice);
      if (hits > 0) {
        const payout = BET_AMOUNT * (hits + 1);
        const profit = BET_AMOUNT * hits;
        const newBal = await addBalance(uid, payout);
        summary.push(`🎉 <@${uid}> (${face.emoji}) trúng **x${hits}** → **+${profit} xu** (Số dư: **${newBal} xu**)`);
      } else {
        const newBal = await getBalance(uid);
        summary.push(`💸 <@${uid}> (${face.emoji}) trật → **-${BET_AMOUNT} xu** (Còn: **${newBal} xu**)`);
      }
    }

    const finalEmbed = new EmbedBuilder()
      .setColor("#00cc66")
      .setTitle(`🎲 KẾT QUẢ BẦU CUA — PHIÊN #${roundNo}`)
      .setDescription(
        `Kết quả: ${resultLine}\n\n` +
        (bets.size === 0 ? "Không có ai đặt cược phiên này." : summary.join("\n"))
      )
      .setFooter({ text: activeChannels.has(channelId) ? "Phiên mới sẽ bắt đầu ngay sau đây..." : "Sòng đã đóng." });

    await msg.edit({ embeds: [finalEmbed], components: buildRows(true) }).catch(() => {});

    const currentState = activeChannels.get(channelId);
    if (currentState && currentState.running) {
      setTimeout(() => runRound(client, channelId), 2000);
    }
  });
}

async function startChannel(client, channelId) {
  if (activeChannels.has(channelId)) return false;
  activeChannels.set(channelId, { running: true, roundNumber: 0 });
  await saveActiveChannels();
  runRound(client, channelId);
  return true;
}

async function stopChannel(channelId) {
  const state = activeChannels.get(channelId);
  if (!state) return false;
  state.running = false;
  activeChannels.delete(channelId);
  await saveActiveChannels();
  if (state.collector && !state.collector.ended) {
    state.collector.stop("manual_stop");
  }
  return true;
}

async function resumeAll(client) {
  const saved = await loadSavedChannels();
  for (const channelId of saved) {
    if (!activeChannels.has(channelId)) {
      await startChannel(client, channelId);
    }
  }
}

module.exports = {
  BET_AMOUNT,
  ROUND_DURATION_MS,
  startChannel,
  stopChannel,
  resumeAll,
};
