const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");
const { getBalance, addBalance } = require("../../economy/db");

const activeGames = new Set();
const SUITS = ["♠️", "♥️", "♦️", "♣️"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function createDeck() {
  const deck = [];
  for (const s of SUITS) {
    for (const r of RANKS) {
      deck.push({ rank: r, suit: s });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function formatHand(hand, hideSecond = false) {
  return hand
    .map((c, i) => (hideSecond && i > 0 ? "🂠" : `${c.rank}${c.suit}`))
    .join(" ");
}

function evalHand(hand) {
  let sum = 0;
  let aces = 0;
  for (const c of hand) {
    if (c.rank === "A") {
      aces++;
      sum += 11;
    } else if (["J", "Q", "K"].includes(c.rank)) {
      sum += 10;
    } else {
      sum += parseInt(c.rank, 10);
    }
  }
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces--;
  }

  const isXiBang = hand.length === 2 && hand[0].rank === "A" && hand[1].rank === "A";
  const isXiDach = hand.length === 2 && sum === 21;
  const isNguLinh = hand.length >= 5 && sum <= 21;
  const isBust = sum > 21;

  let tier = 1; // 0: bust, 1: normal, 2: ngu linh, 3: xi dach, 4: xi bang
  if (isBust) tier = 0;
  else if (isXiBang) tier = 4;
  else if (isXiDach) tier = 3;
  else if (isNguLinh) tier = 2;

  return { sum, tier, isXiBang, isXiDach, isNguLinh, isBust };
}

function handLabel(ev) {
  if (ev.isXiBang) return "🔥 Xì Bàng";
  if (ev.isXiDach) return "✨ Xì Dách";
  if (ev.isNguLinh) return `🌟 Ngũ Linh (${ev.sum})`;
  if (ev.isBust) return `💥 Quắc (${ev.sum})`;
  return `${ev.sum} điểm`;
}

module.exports = {
  name: "xidach",
  aliases: ["bj", "blackjack"],
  category: "games",
  run: async (client, message, args) => {
    if (activeGames.has(message.channel.id)) {
      return message.reply("⚠️ Kênh này đang có sòng Xì Dách mở!");
    }

    const bet = args[0] ? parseInt(args[0], 10) : 100;
    if (isNaN(bet) || bet <= 0) {
      return message.reply("❌ Số xu cược phải lớn hơn 0! VD: `mixidach 100`");
    }

    activeGames.add(message.channel.id);

    try {
      const joined = new Map(); // userId -> { id, hand, stood }

      const lobbyRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("bj_join")
          .setLabel(`Tham gia (${bet} xu)`)
          .setEmoji("🪑")
          .setStyle(ButtonStyle.Success)
      );

      const lobbyEmbed = () =>
        new EmbedBuilder()
          .setColor("#00aa88")
          .setTitle("🃏 SÒNG XÌ DÁCH (BLACKJACK)")
          .setDescription(
            `Mức cược: **${bet} xu** | Bấm **Tham gia** trong **15 giây** (tối đa 6 người)\n\n` +
            `Người chơi (${joined.size}/6): ${
              joined.size ? [...joined.keys()].map((id) => `<@${id}>`).join(", ") : "*Chưa có ai*"
            }`
          );

      const lobbyMsg = await message.channel.send({
        embeds: [lobbyEmbed()],
        components: [lobbyRow],
      });

      const lobbyCollector = lobbyMsg.createMessageComponentCollector({ time: 15000 });

      lobbyCollector.on("collect", async (interaction) => {
        const uid = interaction.user.id;
        if (joined.has(uid)) {
          return interaction.reply({ content: "✅ Bạn đã vào bàn rồi!", ephemeral: true });
        }
        if (joined.size >= 6) {
          return interaction.reply({ content: "❌ Bàn đã đủ 6 người!", ephemeral: true });
        }

        const bal = await getBalance(uid);
        if (bal < bet) {
          return interaction.reply({
            content: `❌ Bạn chỉ có **${bal} xu**, cần **${bet} xu** để vào bàn!`,
            ephemeral: true,
          });
        }

        await addBalance(uid, -bet);
        joined.set(uid, { id: uid, hand: [], stood: false });
        await interaction.update({ embeds: [lobbyEmbed()], components: [lobbyRow] }).catch(() => {});
      });

      await new Promise((resolve) => lobbyCollector.on("end", resolve));

      if (joined.size === 0) {
        await lobbyMsg.edit({
          embeds: [
            new EmbedBuilder()
              .setColor("#888888")
              .setTitle("🃏 SÒNG XÌ DÁCH")
              .setDescription("Không có ai tham gia ván này."),
          ],
          components: [],
        }).catch(() => {});
        return;
      }

      const deck = createDeck();
      const players = [...joined.values()];
      const dealer = { hand: [deck.pop(), deck.pop()] };

      for (const p of players) {
        p.hand = [deck.pop(), deck.pop()];
        const ev = evalHand(p.hand);
        if (ev.isXiBang || ev.isXiDach) {
          p.stood = true;
        }
      }

      const buildTableEmbed = (turnIdx, revealDealer = false, footer = "") => {
        const dealerEv = evalHand(dealer.hand);
        const dealerLine = revealDealer
          ? `🎩 **Nhà cái**: ${formatHand(dealer.hand)} → **${handLabel(dealerEv)}**`
          : `🎩 **Nhà cái**: ${formatHand(dealer.hand, true)}`;

        const playerLines = players.map((p, idx) => {
          const ev = evalHand(p.hand);
          const pointer = idx === turnIdx && !revealDealer ? "👉 " : "";
          return `${pointer}<@${p.id}>: ${formatHand(p.hand)} → **${handLabel(ev)}**`;
        });

        return new EmbedBuilder()
          .setColor(revealDealer ? "#00cc66" : "#ff9900")
          .setTitle("🃏 XÌ DÁCH — ĐANG CHƠI")
          .setDescription(`${dealerLine}\n\n${playerLines.join("\n")}`)
          .setFooter(footer ? { text: footer } : null);
      };

      const actionRow = (disabled = false) =>
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("bj_hit")
            .setLabel("Rút bài")
            .setEmoji("🃏")
            .setStyle(ButtonStyle.Primary)
            .setDisabled(disabled),
          new ButtonBuilder()
            .setCustomId("bj_stand")
            .setLabel("Dằn")
            .setEmoji("✋")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(disabled)
        );

      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (p.stood) continue;

        await lobbyMsg.edit({
          embeds: [buildTableEmbed(i, false, "Mỗi lượt có 30 giây để Rút hoặc Dằn")],
          components: [actionRow(false)],
        }).catch(() => {});

        while (!p.stood) {
          try {
            const interaction = await lobbyMsg.awaitMessageComponent({
              filter: (it) => it.user.id === p.id,
              time: 30000,
            });

            if (interaction.customId === "bj_hit") {
              p.hand.push(deck.pop());
              const ev = evalHand(p.hand);
              if (ev.isBust || ev.isNguLinh || ev.sum === 21) {
                p.stood = true;
              }
              await interaction.update({
                embeds: [buildTableEmbed(i, false, "Mỗi lượt có 30 giây để Rút hoặc Dằn")],
                components: [actionRow(p.stood)],
              });
            } else {
              p.stood = true;
              await interaction.update({
                embeds: [buildTableEmbed(i, false, "Đã dằn bài")],
                components: [actionRow(true)],
              });
            }
          } catch {
            p.stood = true;
          }
        }
      }

      // Lượt nhà cái rút nếu cần (rút tới >= 17)
      let dealerEv = evalHand(dealer.hand);
      while (dealerEv.tier === 1 && dealerEv.sum < 17 && dealer.hand.length < 5) {
        dealer.hand.push(deck.pop());
        dealerEv = evalHand(dealer.hand);
      }

      // Chấm kết quả
      const results = [];
      for (const p of players) {
        const ev = evalHand(p.hand);
        let outcome = "lose";

        if (ev.isBust) {
          outcome = "lose";
        } else if (dealerEv.isBust) {
          outcome = "win";
        } else if (ev.tier !== dealerEv.tier) {
          outcome = ev.tier > dealerEv.tier ? "win" : "lose";
        } else if (ev.tier === 1) {
          if (ev.sum > dealerEv.sum) outcome = "win";
          else if (ev.sum === dealerEv.sum) outcome = "draw";
          else outcome = "lose";
        } else {
          outcome = "draw";
        }

        if (outcome === "win") {
          const newBal = await addBalance(p.id, bet * 2);
          results.push(`🎉 <@${p.id}> **THẮNG +${bet} xu** (Số dư: **${newBal} xu**)`);
        } else if (outcome === "draw") {
          const newBal = await addBalance(p.id, bet);
          results.push(`🤝 <@${p.id}> **HÒA** (Hoàn ${bet} xu • Số dư: **${newBal} xu**)`);
        } else {
          const newBal = await getBalance(p.id);
          results.push(`💸 <@${p.id}> **THUA -${bet} xu** (Còn: **${newBal} xu**)`);
        }
      }

      const finalEmbed = buildTableEmbed(-1, true, "Ván Xì Dách đã kết thúc");
      finalEmbed.addFields({ name: "📊 Kết quả trả thưởng", value: results.join("\n") });

      await lobbyMsg.edit({ embeds: [finalEmbed], components: [] }).catch(() => {});
    } finally {
      activeGames.delete(message.channel.id);
    }
  },
};

