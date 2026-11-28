const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
} = require("discord.js");
const { ITEMS, LEVEL_XP, TRAITS } = require("../../tft/data");
const {
  addXp,
  aiPlanTurn,
  buyShopSlot,
  computeSynergies,
  createPlayerState,
  findFreeBoardSlot,
  getChamp,
  getItem,
  getMaxBoardSize,
  grantRoundIncome,
  renderPlanningBoard,
  rollShop,
  sellValue,
  simulateCombat,
} = require("../../tft/engine");
const { applyMatchResult, formatRank, getTftRank, getTopTftRanks } = require("../../tft/rank");
const { addBalance, getBalance, trackStat } = require("../../economy/db");

const activePlayers = new Set();
const BOT_NAMES = ["YasuoBot", "LuxBot", "JinxBot", "GarenBot", "AhriBot", "ZedBot", "AsheBot"];
const PLANNING_MS = 40000;
const PVP_LOBBY_MS = 45000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatSynergyText(board) {
  const { active } = computeSynergies(board);
  if (!active.length) return "*Chưa kích hoạt tộc/hệ nào*";
  return active
    .slice(0, 6)
    .map((s) => {
      const badge = s.tier > 0 ? "✅" : "▫️";
      const next = s.nextAt ? `/${s.nextAt}` : "";
      return `${badge} **${s.name}** (${s.count}${next})`;
    })
    .join(" • ");
}

function buildBenchSummary(bench) {
  if (!bench.length) return "*Trống*";
  return bench
    .map((u, idx) => {
      const ch = getChamp(u.champId);
      const stars = "★".repeat(u.stars);
      return `\`#${idx + 1}\` ${ch?.name || u.champId} ${stars}`;
    })
    .join(" | ");
}

function buildItemsSummary(items) {
  if (!items.length) return "*Không có*";
  return items
    .map((id) => {
      const it = getItem(id);
      return it ? it.name : id;
    })
    .join(" • ");
}

function buildBoardSummary(board) {
  if (!board.length) return "*Chưa có tướng trên sàn*";
  return board
    .map((u) => {
      const ch = getChamp(u.champId);
      const stars = "★".repeat(u.stars);
      const rowChar = String.fromCharCode(65 + u.row);
      const eq = (u.items || []).map((id) => getItem(id)?.short || "").join("");
      return `\`${rowChar}${u.col + 1}\` **${ch?.name || u.champId}** ${stars}${eq ? ` [${eq}]` : ""}`;
    })
    .join(" • ");
}

function buildPlanningPayload(state, roundLabel, deadlineUnix, standingsText, prefixId = "tft") {
  const png = renderPlanningBoard(state, roundLabel, "LOBBY", 100);
  const file = new AttachmentBuilder(png, { name: "tft_arena.png" });

  const xpNeed = state.level < 9 ? `${state.xp}/${LEVEL_XP[state.level] || 0}` : "MAX";
  const maxBoard = getMaxBoardSize(state.level);
  const streakTxt =
    state.streak > 1
      ? `🔥 Chuỗi thắng ${state.streak}`
      : state.streak < -1
      ? `❄️ Chuỗi thua ${Math.abs(state.streak)}`
      : "⚖️ Cân bằng";

  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`♟️ ĐẤU TRƯỜNG CHÂN LÝ — Vòng ${roundLabel} (Chuẩn bị)`)
    .setDescription(
      `⏳ Tự động giao tranh <t:${deadlineUnix}:R> • Bấm **⚔️ Sẵn sàng** để đánh ngay!\n` +
        `❤️ HP: **${state.hp}** | 🪙 Vàng: **${state.gold}g** | ⭐ Cấp **${state.level}** (XP: \`${xpNeed}\`) | ${streakTxt}`
    )
    .addFields(
      { name: `🛡️ Đội hình (${state.board.length}/${maxBoard})`, value: buildBoardSummary(state.board), inline: false },
      { name: "✨ Tộc / Hệ", value: formatSynergyText(state.board), inline: false },
      { name: `🪑 Hàng chờ (${state.bench.length}/8)`, value: buildBenchSummary(state.bench), inline: true },
      { name: "🎒 Kho trang bị", value: buildItemsSummary(state.items), inline: true },
      { name: "🏆 Bảng xếp hạng Lobby", value: standingsText, inline: false }
    )
    .setImage("attachment://tft_arena.png")
    .setFooter({ text: "Chọn tướng ở Cửa hàng bên dưới • Lãi +1g mỗi 10g tích lũy (tối đa +5g)" });

  // Row 1: 5 Shop buttons
  const shopRow = new ActionRowBuilder();
  for (let i = 0; i < 5; i++) {
    const cid = state.shop[i];
    const ch = cid ? getChamp(cid) : null;
    if (!ch) {
      shopRow.addComponents(
        new ButtonBuilder()
          .setCustomId(`${prefixId}_buy_${i}`)
          .setLabel(`${i + 1}. Đã mua`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true)
      );
    } else {
      const style =
        ch.cost >= 4
          ? ButtonStyle.Danger
          : ch.cost === 3
          ? ButtonStyle.Primary
          : ch.cost === 2
          ? ButtonStyle.Success
          : ButtonStyle.Secondary;
      shopRow.addComponents(
        new ButtonBuilder()
          .setCustomId(`${prefixId}_buy_${i}`)
          .setLabel(`${ch.name} (${ch.cost}g)`)
          .setStyle(style)
          .setDisabled(state.gold < ch.cost)
      );
    }
  }

  // Row 2: Action buttons
  const actionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${prefixId}_roll`)
      .setLabel("Roll (2g)")
      .setEmoji("🎲")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(state.gold < 2),
    new ButtonBuilder()
      .setCustomId(`${prefixId}_xp`)
      .setLabel("Mua XP (4g)")
      .setEmoji("⬆️")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(state.gold < 4 || state.level >= 9),
    new ButtonBuilder()
      .setCustomId(`${prefixId}_equip`)
      .setLabel("Gắn đồ")
      .setEmoji("🎒")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(state.items.length === 0 || state.board.length === 0),
    new ButtonBuilder()
      .setCustomId(`${prefixId}_sellmode`)
      .setLabel("Bán tướng")
      .setEmoji("💰")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(state.board.length + state.bench.length <= 1),
    new ButtonBuilder()
      .setCustomId(`${prefixId}_ready`)
      .setLabel(state.ready ? "Đã sẵn sàng" : "Sẵn sàng!")
      .setEmoji("⚔️")
      .setStyle(ButtonStyle.Success)
      .setDisabled(state.ready)
  );

  const components = [shopRow, actionRow];

  // Row 3: Swap Bench <-> Board select menu (if any units)
  const unitOptions = [];
  state.bench.forEach((u, idx) => {
    const ch = getChamp(u.champId);
    unitOptions.push({
      label: `⬆️ Đưa lên sàn: ${ch?.name || u.champId} ${"★".repeat(u.stars)}`,
      description: `Từ Hàng chờ #${idx + 1} lên Sàn đấu`,
      value: `up_${u.uid}`,
    });
  });
  state.board.forEach((u) => {
    const ch = getChamp(u.champId);
    const rowChar = String.fromCharCode(65 + u.row);
    unitOptions.push({
      label: `⬇️ Xuống chờ: ${ch?.name || u.champId} ${"★".repeat(u.stars)}`,
      description: `Từ ô ${rowChar}${u.col + 1} xuống Hàng chờ`,
      value: `down_${u.uid}`,
    });
  });

  if (unitOptions.length > 0) {
    components.push(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`${prefixId}_move`)
          .setPlaceholder("🔄 Chuyển tướng giữa Hàng chờ ↔ Sàn đấu...")
          .addOptions(unitOptions.slice(0, 25))
      )
    );
  }

  return { embeds: [embed], files: [file], components };
}

function formatStandings(players) {
  const sorted = [...players].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (a.eliminated && b.eliminated) return a.placement - b.placement;
    return b.hp - a.hp;
  });
  return sorted
    .map((p, idx) => {
      const icon = p.eliminated ? "💀" : idx === 0 ? "👑" : "🔹";
      const tag = p.isBot ? "🤖" : "👤";
      const hpStr = p.eliminated ? `Hạng #${p.placement}` : `${p.hp} HP`;
      return `${icon} ${tag} **${p.name}**: \`${hpStr}\``;
    })
    .join(" | ");
}

async function handlePlanningAction(i, state, action, subArg) {
  if (action === "buy") {
    const slotIdx = Number(subArg);
    const res = buyShopSlot(state, slotIdx);
    if (!res.ok) return { feedback: `❌ ${res.msg}` };
    const mergeNote = res.merged.length ? ` • 🌟 **Nâng cấp ${res.merged.join(", ")}!**` : "";
    return { feedback: `✅ Đã mua **${res.champ.name}**!${mergeNote}` };
  }
  if (action === "roll") {
    if (state.gold < 2) return { feedback: "❌ Không đủ 2 vàng để Roll." };
    state.gold -= 2;
    state.shop = rollShop(state.level);
    return { feedback: "🎲 Đã làm mới Cửa hàng (-2g)!" };
  }
  if (action === "xp") {
    if (state.level >= 9) return { feedback: "❌ Đã đạt cấp tối đa (Lv.9)." };
    if (state.gold < 4) return { feedback: "❌ Không đủ 4 vàng để mua XP." };
    state.gold -= 4;
    addXp(state, 4);
    return { feedback: `⬆️ +4 XP! Hiện tại: **Cấp ${state.level}**` };
  }
  if (action === "equip") {
    if (!state.items.length || !state.board.length) {
      return { feedback: "❌ Cần có trang bị và tướng trên sàn." };
    }
    const target = [...state.board]
      .filter((u) => (u.items?.length || 0) < 3)
      .sort((a, b) => (b.stars * 10 + (getChamp(b.champId)?.cost || 1)) - (a.stars * 10 + (getChamp(a.champId)?.cost || 1)))[0];
    if (!target) return { feedback: "❌ Tất cả tướng trên sàn đã đủ 3 trang bị!" };
    const itemId = state.items.shift();
    target.items.push(itemId);
    const it = getItem(itemId);
    const ch = getChamp(target.champId);
    return { feedback: `🎒 Đã gắn **${it?.name || itemId}** cho **${ch?.name}**!` };
  }
  if (action === "sellmode") {
    // Sell weakest bench unit first, or weakest board unit if bench empty
    if (state.board.length + state.bench.length <= 1) {
      return { feedback: "❌ Phải giữ lại ít nhất 1 tướng!" };
    }
    let sold = null;
    if (state.bench.length > 0) {
      sold = state.bench.pop();
    } else {
      sold = state.board.pop();
    }
    const val = sellValue(sold);
    state.gold += val;
    if (sold.items?.length) state.items.push(...sold.items);
    const ch = getChamp(sold.champId);
    return { feedback: `💰 Đã bán **${ch?.name} ${"★".repeat(sold.stars)}** thu về **+${val}g**!` };
  }
  if (action === "move") {
    const val = i.values?.[0] || "";
    const [dir, uid] = val.split("_");
    if (dir === "up") {
      if (state.board.length >= getMaxBoardSize(state.level)) {
        return { feedback: `❌ Sàn đấu đã đầy (${state.board.length}/${getMaxBoardSize(state.level)}). Hãy lên cấp hoặc cho 1 tướng xuống chờ!` };
      }
      const idx = state.bench.findIndex((u) => u.uid === uid);
      if (idx < 0) return { feedback: "❌ Không tìm thấy tướng ở hàng chờ." };
      const unit = state.bench.splice(idx, 1)[0];
      const ch = getChamp(unit.champId);
      const pos = findFreeBoardSlot(state.board, (ch?.range || 1) <= 1);
      unit.row = pos.row;
      unit.col = pos.col;
      state.board.push(unit);
      return { feedback: `⬆️ Đã đưa **${ch?.name}** lên sàn đấu!` };
    }
    if (dir === "down") {
      if (state.bench.length >= 8) {
        return { feedback: "❌ Hàng chờ đã đầy (8/8)." };
      }
      const idx = state.board.findIndex((u) => u.uid === uid);
      if (idx < 0) return { feedback: "❌ Không tìm thấy tướng trên sàn." };
      const unit = state.board.splice(idx, 1)[0];
      state.bench.push(unit);
      const ch = getChamp(unit.champId);
      return { feedback: `⬇️ Đã đưa **${ch?.name}** xuống hàng chờ.` };
    }
  }
  if (action === "ready") {
    state.ready = true;
    return { feedback: "⚔️ Đã sẵn sàng giao tranh!" };
  }
  return { feedback: "" };
}

async function runSoloMatch(client, message) {
  const userId = message.author.id;
  if (activePlayers.has(userId)) {
    return message.reply("⏳ Bạn đang ở trong một trận TFT rồi!");
  }
  activePlayers.add(userId);

  try {
    const human = createPlayerState({
      id: userId,
      name: message.author.username,
      isBot: false,
    });
    const bots = BOT_NAMES.map((bname, idx) =>
      createPlayerState({ id: `bot_${idx}`, name: bname, isBot: true })
    );
    const players = [human, ...bots];
    let aliveCount = players.length;

    const lobbyMsg = await message.reply("♟️ **Đang khởi tạo bàn cờ Đấu Trường Chân Lý (Solo vs 7 AI)...**");

    for (let round = 1; round <= 18; round++) {
      if (human.eliminated || aliveCount <= 1) break;
      const stage = Math.ceil(round / 3);
      const sub = ((round - 1) % 3) + 1;
      const roundLabel = `${stage}-${sub}`;

      // Bonus item on round 1, 4, 7, 10...
      if (round > 1 && round % 3 === 1) {
        const itemKeys = Object.keys(ITEMS);
        for (const p of players) {
          if (!p.eliminated) {
            p.items.push(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
          }
        }
      }

      // AI plans turn
      for (const b of bots) aiPlanTurn(b, round);

      // Human planning phase
      const deadlineUnix = Math.floor((Date.now() + PLANNING_MS) / 1000);
      const prefixId = `tfts_${userId}_${round}`;
      const payload = buildPlanningPayload(
        human,
        roundLabel,
        deadlineUnix,
        formatStandings(players),
        prefixId
      );
      await lobbyMsg.edit({ content: null, ...payload });

      await new Promise((resolve) => {
        const collector = lobbyMsg.createMessageComponentCollector({
          filter: (i) => i.user.id === userId && i.customId.startsWith(prefixId),
          time: PLANNING_MS,
        });

        collector.on("collect", async (i) => {
          const rest = i.customId.slice(prefixId.length + 1);
          const [action, subArg] = rest.split("_");
          const res = await handlePlanningAction(i, human, action, subArg);

          if (human.ready) {
            await i.deferUpdate().catch(() => {});
            collector.stop("ready");
            return;
          }

          const updated = buildPlanningPayload(
            human,
            roundLabel,
            deadlineUnix,
            formatStandings(players),
            prefixId
          );
          await i.update({ content: res.feedback || null, ...updated }).catch(() => {});
        });

        collector.on("end", () => resolve());
      });

      // Matchmaking pairings among alive players
      const alive = players.filter((p) => !p.eliminated);
      const shuffled = [...alive].sort(() => Math.random() - 0.5);
      let humanResult = null;
      let humanOpponent = null;

      for (let idx = 0; idx < shuffled.length; idx += 2) {
        const p1 = shuffled[idx];
        const p2 = shuffled[idx + 1] || shuffled[0]; // Ghost if odd

        const sim = simulateCombat(p1, p2, roundLabel);
        if (p1 === human) {
          humanResult = sim;
          humanOpponent = p2;
        } else if (p2 === human) {
          // Re-simulate from human perspective for accurate PNG
          humanResult = simulateCombat(human, p1, roundLabel);
          humanOpponent = p1;
        }

        if (sim.allyWon) {
          if (shuffled[idx + 1]) p2.hp = Math.max(0, p2.hp - sim.hpDamage);
          grantRoundIncome(p1, true);
          if (shuffled[idx + 1]) grantRoundIncome(p2, false);
        } else {
          p1.hp = Math.max(0, p1.hp - sim.hpDamage);
          grantRoundIncome(p1, false);
          if (shuffled[idx + 1]) grantRoundIncome(p2, true);
        }
      }

      // Check eliminations
      const newlyDead = players
        .filter((p) => !p.eliminated && p.hp <= 0)
        .sort((a, b) => a.hp - b.hp);
      for (const dead of newlyDead) {
        dead.eliminated = true;
        dead.placement = aliveCount;
        aliveCount -= 1;
      }

      // Render human combat phase (mid-fight -> result)
      if (humanResult && humanOpponent) {
        const midFile = new AttachmentBuilder(humanResult.midPng, { name: "tft_combat.png" });
        const midEmbed = new EmbedBuilder()
          .setColor(0x38bdf8)
          .setTitle(`⚔️ GIAO TRANH Vòng ${roundLabel}: ${human.name} vs ${humanOpponent.name}`)
          .setDescription(
            humanResult.logs.length ? humanResult.logs.join("\n") : "⚔️ Hai đội đang lao vào giao tranh quyết liệt!"
          )
          .setImage("attachment://tft_combat.png");

        await lobbyMsg.edit({ content: null, embeds: [midEmbed], files: [midFile], components: [] });
        await sleep(3200);

        const endFile = new AttachmentBuilder(humanResult.finalPng, { name: "tft_result.png" });
        const resEmbed = new EmbedBuilder()
          .setColor(humanResult.allyWon ? 0x22c55e : 0xef4444)
          .setTitle(
            humanResult.allyWon
              ? `🏆 CHIẾN THẮNG Vòng ${roundLabel}!`
              : `💥 THẤT BẠI Vòng ${roundLabel} (-${humanResult.hpDamage} HP)`
          )
          .setDescription(
            `Đối thủ: **${humanOpponent.name}** | Thời gian: **${humanResult.durationSec}s**\n` +
              `❤️ HP còn lại: **${human.hp}** | 🏆 Xếp hạng:\n${formatStandings(players)}`
          )
          .setImage("attachment://tft_result.png");

        await lobbyMsg.edit({ embeds: [resEmbed], files: [endFile], components: [] });
        await sleep(3200);
      }
    }

    if (!human.eliminated) {
      human.placement = 1;
    }

    const placement = human.placement || 1;
    const xuReward = placement === 1 ? 150 : placement <= 4 ? 70 : 15;
    await addBalance(userId, xuReward);
    await trackStat(userId, "gamesPlayed", 1);
    if (placement === 1) await trackStat(userId, "gamesWon", 1);

    const rankRes = await applyMatchResult(userId, placement, true, 8);
    const lpSign = rankRes.lpDelta >= 0 ? `+${rankRes.lpDelta}` : `${rankRes.lpDelta}`;

    const finalEmbed = new EmbedBuilder()
      .setColor(placement === 1 ? 0xfacc15 : placement <= 4 ? 0x22c55e : 0x94a3b8)
      .setTitle(`🏁 KẾT THÚC TRẬN ĐẤU — HẠNG #${placement}/8`)
      .setDescription(
        `👤 Người chơi: **${human.name}**\n` +
          `🏅 Rank: **${rankRes.after}** (\`${lpSign} LP\`)\n` +
          `🪙 Thưởng: **+${xuReward} Xu**\n\n` +
          `📊 **Bảng xếp hạng cuối:**\n${formatStandings(players)}`
      )
      .setFooter({ text: "Chế độ Solo giới hạn tối đa Kim Cương I • Chơi PvP để leo Cao Thủ / Thách Đấu!" });

    await lobbyMsg.edit({ embeds: [finalEmbed], files: [], components: [] });
  } finally {
    activePlayers.delete(userId);
  }
}

async function runPvpMatch(client, message, betAmount = 0) {
  const hostId = message.author.id;
  if (activePlayers.has(hostId)) {
    return message.reply("⏳ Bạn đang ở trong một trận TFT rồi!");
  }
  if (betAmount > 0) {
    const bal = await getBalance(hostId);
    if (bal < betAmount) {
      return message.reply(`❌ Bạn không đủ **${betAmount} Xu** để tạo phòng cược (hiện có ${bal} Xu).`);
    }
  }

  const joined = new Map([[hostId, message.author]]);
  const prefixId = `tftpvp_${hostId}_${Date.now()}`;
  const lobbyDeadline = Math.floor((Date.now() + PVP_LOBBY_MS) / 1000);

  const buildLobbyEmbed = () =>
    new EmbedBuilder()
      .setColor(0x8b5cf6)
      .setTitle("♟️ PHÒNG CHỜ ĐẤU TRƯỜNG CHÂN LÝ (PvP 2–8 Người)")
      .setDescription(
        `👑 Chủ phòng: <@${hostId}>\n` +
          `🪙 Tiền cược: **${betAmount > 0 ? `${betAmount} Xu/người` : "Miễn phí (Leo Rank không giới hạn)"}**\n` +
          `⏳ Tự động bắt đầu <t:${lobbyDeadline}:R> • Tối đa 8 người!\n\n` +
          `👥 **Đã tham gia (${joined.size}/8):**\n` +
          [...joined.values()].map((u, idx) => `${idx + 1}. <@${u.id}>`).join("\n")
      );

  const lobbyRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`${prefixId}_join`).setLabel("Tham gia").setEmoji("✅").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`${prefixId}_start`).setLabel("Bắt đầu ngay").setEmoji("🚀").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`${prefixId}_cancel`).setLabel("Hủy phòng").setEmoji("❌").setStyle(ButtonStyle.Danger)
  );

  const lobbyMsg = await message.reply({ embeds: [buildLobbyEmbed()], components: [lobbyRow] });

  const startSignal = await new Promise((resolve) => {
    const collector = lobbyMsg.createMessageComponentCollector({
      filter: (i) => i.customId.startsWith(prefixId),
      time: PVP_LOBBY_MS,
    });

    collector.on("collect", async (i) => {
      const action = i.customId.split("_").pop();
      if (action === "cancel") {
        if (i.user.id !== hostId) {
          return i.reply({ content: "❌ Chỉ chủ phòng mới được hủy.", flags: 64 });
        }
        await i.deferUpdate().catch(() => {});
        collector.stop("cancelled");
        return;
      }
      if (action === "start") {
        if (i.user.id !== hostId) {
          return i.reply({ content: "❌ Chỉ chủ phòng mới được bắt đầu sớm.", flags: 64 });
        }
        if (joined.size < 2) {
          return i.reply({ content: "❌ Cần ít nhất 2 người chơi để bắt đầu PvP!", flags: 64 });
        }
        await i.deferUpdate().catch(() => {});
        collector.stop("started");
        return;
      }
      if (action === "join") {
        if (joined.has(i.user.id)) {
          return i.reply({ content: "✅ Bạn đã ở trong phòng rồi!", flags: 64 });
        }
        if (joined.size >= 8) {
          return i.reply({ content: "❌ Phòng đã đủ 8 người!", flags: 64 });
        }
        if (activePlayers.has(i.user.id)) {
          return i.reply({ content: "❌ Bạn đang ở trong một trận TFT khác!", flags: 64 });
        }
        if (betAmount > 0) {
          const bal = await getBalance(i.user.id);
          if (bal < betAmount) {
            return i.reply({ content: `❌ Bạn cần ít nhất ${betAmount} Xu để tham gia!`, flags: 64 });
          }
        }
        joined.set(i.user.id, i.user);
        await i.update({ embeds: [buildLobbyEmbed()], components: [lobbyRow] }).catch(() => {});
        if (joined.size >= 8) collector.stop("full");
      }
    });

    collector.on("end", (_, reason) => resolve(reason));
  });

  if (startSignal === "cancelled" || joined.size < 2) {
    return lobbyMsg.edit({
      embeds: [
        new EmbedBuilder()
          .setColor(0xef4444)
          .setTitle("❌ Phòng PvP đã hủy")
          .setDescription("Không đủ người chơi (tối thiểu 2 người) hoặc chủ phòng đã hủy."),
      ],
      components: [],
    });
  }

  // Deduct bets & lock active players
  const participantIds = [...joined.keys()];
  for (const uid of participantIds) {
    activePlayers.add(uid);
    if (betAmount > 0) await addBalance(uid, -betAmount);
  }
  const pot = betAmount * participantIds.length;

  try {
    const players = [...joined.values()].map((u) =>
      createPlayerState({ id: u.id, name: u.username, isBot: false })
    );
    let aliveCount = players.length;

    for (let round = 1; round <= 18; round++) {
      if (aliveCount <= 1) break;
      const stage = Math.ceil(round / 3);
      const sub = ((round - 1) % 3) + 1;
      const roundLabel = `${stage}-${sub}`;

      if (round > 1 && round % 3 === 1) {
        const itemKeys = Object.keys(ITEMS);
        for (const p of players) {
          if (!p.eliminated) {
            p.items.push(itemKeys[Math.floor(Math.random() * itemKeys.length)]);
          }
        }
      }

      const deadlineUnix = Math.floor((Date.now() + PLANNING_MS) / 1000);
      const roundPrefix = `tftp_${hostId}_${round}`;

      const hubEmbed = new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle(`♟️ ĐẤU TRƯỜNG CHÂN LÝ PvP — Vòng ${roundLabel}`)
        .setDescription(
          `⏳ Giao tranh bắt đầu <t:${deadlineUnix}:R>\n` +
            `👇 Mỗi người chơi bấm nút bên dưới để mở **Bảng Điều Khiển Riêng** (Shop, Đội hình, Sẵn sàng)!\n\n` +
            `🏆 **Xếp hạng hiện tại:**\n${formatStandings(players)}`
        );

      const hubRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${roundPrefix}_panel`)
          .setLabel("Mở Bảng Điều Khiển")
          .setEmoji("🛠️")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`${roundPrefix}_readyhub`)
          .setLabel("Sẵn sàng ngay")
          .setEmoji("⚔️")
          .setStyle(ButtonStyle.Success)
      );

      await lobbyMsg.edit({ embeds: [hubEmbed], files: [], components: [hubRow] });

      await new Promise((resolve) => {
        const collector = lobbyMsg.createMessageComponentCollector({
          filter: (i) => i.customId.startsWith(roundPrefix) && joined.has(i.user.id),
          time: PLANNING_MS,
        });

        collector.on("collect", async (i) => {
          const pState = players.find((p) => p.id === i.user.id);
          if (!pState || pState.eliminated) {
            return i.reply({ content: "💀 Bạn đã bị loại khỏi ván đấu này.", flags: 64 });
          }

          const rest = i.customId.slice(roundPrefix.length + 1);
          if (rest === "panel") {
            const panelId = `${roundPrefix}_p_${pState.id}`;
            const payload = buildPlanningPayload(
              pState,
              roundLabel,
              deadlineUnix,
              formatStandings(players),
              panelId
            );
            const ephemMsg = await i.reply({ ...payload, flags: 64, fetchReply: true });
            const pCol = ephemMsg.createMessageComponentCollector({
              filter: (pi) => pi.user.id === pState.id && pi.customId.startsWith(panelId),
              time: Math.max(2000, deadlineUnix * 1000 - Date.now()),
            });
            pCol.on("collect", async (pi) => {
              const pRest = pi.customId.slice(panelId.length + 1);
              const [action, subArg] = pRest.split("_");
              const res = await handlePlanningAction(pi, pState, action, subArg);
              const nextPayload = buildPlanningPayload(
                pState,
                roundLabel,
                deadlineUnix,
                formatStandings(players),
                panelId
              );
              await pi.update({ content: res.feedback || null, ...nextPayload }).catch(() => {});
              if (players.filter((p) => !p.eliminated).every((p) => p.ready)) {
                collector.stop("all_ready");
              }
            });
            return;
          }

          if (rest === "readyhub") {
            pState.ready = true;
            await i.reply({ content: "✅ Bạn đã đánh dấu **Sẵn sàng**!", flags: 64 });
            if (players.filter((p) => !p.eliminated).every((p) => p.ready)) {
              collector.stop("all_ready");
            }
          }
        });

        collector.on("end", () => resolve());
      });

      // Combat pairings
      const alive = players.filter((p) => !p.eliminated);
      const shuffled = [...alive].sort(() => Math.random() - 0.5);
      const combatSummaries = [];
      let featuredSim = null;
      let featuredPair = null;

      for (let idx = 0; idx < shuffled.length; idx += 2) {
        const p1 = shuffled[idx];
        const p2 = shuffled[idx + 1] || shuffled[0];
        const sim = simulateCombat(p1, p2, roundLabel);
        if (!featuredSim) {
          featuredSim = sim;
          featuredPair = [p1, p2];
        }

        if (sim.allyWon) {
          if (shuffled[idx + 1]) p2.hp = Math.max(0, p2.hp - sim.hpDamage);
          grantRoundIncome(p1, true);
          if (shuffled[idx + 1]) grantRoundIncome(p2, false);
          combatSummaries.push(`🏆 **${p1.name}** thắng **${p2.name}** (-${sim.hpDamage} HP)`);
        } else {
          p1.hp = Math.max(0, p1.hp - sim.hpDamage);
          grantRoundIncome(p1, false);
          if (shuffled[idx + 1]) grantRoundIncome(p2, true);
          combatSummaries.push(`🏆 **${p2.name}** thắng **${p1.name}** (-${sim.hpDamage} HP)`);
        }
      }

      const newlyDead = players
        .filter((p) => !p.eliminated && p.hp <= 0)
        .sort((a, b) => a.hp - b.hp);
      for (const dead of newlyDead) {
        dead.eliminated = true;
        dead.placement = aliveCount;
        aliveCount -= 1;
      }

      if (featuredSim && featuredPair) {
        const file = new AttachmentBuilder(featuredSim.finalPng, { name: "tft_pvp.png" });
        const embed = new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle(`⚔️ KẾT QUẢ GIAO TRANH Vòng ${roundLabel}`)
          .setDescription(
            `${combatSummaries.join("\n")}\n\n` +
              `📸 *Trận tâm điểm: ${featuredPair[0].name} vs ${featuredPair[1].name}*\n` +
              `🏆 **Xếp hạng:**\n${formatStandings(players)}`
          )
          .setImage("attachment://tft_pvp.png");

        await lobbyMsg.edit({ embeds: [embed], files: [file], components: [] });
        await sleep(4000);
      }
    }

    const survivors = players.filter((p) => !p.eliminated).sort((a, b) => b.hp - a.hp);
    survivors.forEach((p, idx) => {
      p.placement = idx + 1;
    });

    const sortedFinal = [...players].sort((a, b) => a.placement - b.placement);
    const lines = [];
    for (const p of sortedFinal) {
      let xuDelta = 0;
      if (pot > 0) {
        if (sortedFinal.length >= 4) {
          if (p.placement === 1) xuDelta = Math.round(pot * 0.65);
          else if (p.placement === 2) xuDelta = Math.round(pot * 0.35);
        } else if (p.placement === 1) {
          xuDelta = pot;
        }
      } else {
        xuDelta = p.placement === 1 ? 180 : p.placement <= 4 ? 80 : 20;
      }
      if (xuDelta > 0) await addBalance(p.id, xuDelta);
      await trackStat(p.id, "gamesPlayed", 1);
      if (p.placement === 1) await trackStat(p.id, "gamesWon", 1);

      const rankRes = await applyMatchResult(p.id, p.placement, false, sortedFinal.length);
      const lpSign = rankRes.lpDelta >= 0 ? `+${rankRes.lpDelta}` : `${rankRes.lpDelta}`;
      lines.push(
        `**#${p.placement}** <@${p.id}> — ${rankRes.after} (\`${lpSign} LP\`)` +
          (xuDelta > 0 ? ` • **+${xuDelta} Xu**` : "")
      );
    }

    const endEmbed = new EmbedBuilder()
      .setColor(0xfacc15)
      .setTitle("🏆 KẾT THÚC TRẬN ĐẤU PvP — ĐẤU TRƯỜNG CHÂN LÝ")
      .setDescription(lines.join("\n"));
    await lobbyMsg.edit({ embeds: [endEmbed], files: [], components: [] });
  } finally {
    for (const uid of participantIds) activePlayers.delete(uid);
  }
}

module.exports = {
  name: "tft",
  aliases: ["dtcl"],
  category: "games",
  run: async (client, message, args) => {
    const sub = (args[0] || "help").toLowerCase();

    if (sub === "solo") {
      return runSoloMatch(client, message);
    }

    if (sub === "pvp") {
      const bet = Math.max(0, parseInt(args[1], 10) || 0);
      return runPvpMatch(client, message, bet);
    }

    if (sub === "rank") {
      const target = message.mentions?.users?.first() || message.author;
      const doc = await getTftRank(target.id);
      const wr = doc.games > 0 ? Math.round((doc.wins / doc.games) * 100) : 0;
      const embed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle(`🏅 Rank Đấu Trường Chân Lý — ${target.username}`)
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: "🎖️ Bậc hiện tại", value: `**${formatRank(doc)}**`, inline: false },
          { name: "🎮 Tổng trận", value: `\`${doc.games}\``, inline: true },
          { name: "🏆 Top 1", value: `\`${doc.wins}\` (${wr}%)`, inline: true },
          { name: "🥈 Top 4", value: `\`${doc.top4}\``, inline: true }
        );
      return message.reply({ embeds: [embed] });
    }

    if (sub === "top") {
      const top = await getTopTftRanks(10);
      if (!top.length) {
        return message.reply("📊 Chưa có ai thi đấu TFT Rank! Hãy dùng `/tft solo` hoặc `/tft pvp` để mở màn.");
      }
      const lines = top.map((doc, idx) => {
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `\`#${idx + 1}\``;
        return `${medal} <@${doc.userId}> — **${formatRank(doc)}** (${doc.wins} thắng)`;
      });
      const embed = new EmbedBuilder()
        .setColor(0xfacc15)
        .setTitle("👑 BẢNG XẾP HẠNG ĐẤU TRƯỜNG CHÂN LÝ")
        .setDescription(lines.join("\n"));
      return message.reply({ embeds: [embed] });
    }

    const traitLines = Object.values(TRAITS)
      .map((t) => `**${t.name}** (${t.thresholds.join("/")}) — ${t.desc}`)
      .join("\n");

    const helpEmbed = new EmbedBuilder()
      .setColor(0xf59e0b)
      .setTitle("♟️ ĐẤU TRƯỜNG CHÂN LÝ (TFT) — Hướng dẫn")
      .setDescription(
        "Trò chơi Auto-Battler đồ họa 2D với 20 tướng, 6 tộc/hệ, 6 trang bị và hệ thống Rank chuẩn Riot!\n\n" +
          "**📌 Lệnh chơi:**\n" +
          "• `/tft solo` (`mitft solo`) — Đấu 1 mình với **7 AI Bot** (Max Rank Solo: Kim Cương I)\n" +
          "• `/tft pvp [bet]` (`mitft pvp 100`) — Mở phòng **2–8 người chơi** (Leo Rank không giới hạn đến Thách Đấu)\n" +
          "• `/tft rank [@user]` — Xem bậc Rank TFT\n" +
          "• `/tft top` — Xem BXH Top 10 Cao Thủ / Thách Đấu\n\n" +
          `**✨ 6 Tộc / Hệ:**\n${traitLines}`
      )
      .setFooter({ text: "3 tướng giống nhau tự động ghép lên ★★ và ★★★! Mỗi 10g nhận +1g lãi (tối đa +5g)." });
    return message.reply({ embeds: [helpEmbed] });
  },
};
