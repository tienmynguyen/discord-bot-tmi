const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");
const { BACKGROUNDS, ITEMS, SCENARIO_PRESETS } = require("../../gta/data");
const {
  applyOutcome,
  createCharacterData,
  deleteCampaign,
  getCampaign,
  getCharacter,
  getExpNeeded,
  saveCampaign,
  saveCharacter,
} = require("../../gta/db");
const { processTurn, startAdventure } = require("../../gta/dm");
const { getBalance, addBalance } = require("../../economy/db");
const { generateImage, isConfigured } = require("../../ai/provider");

const activeSessions = new Set();

function makeBar(cur, max, len = 10) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0;
  const filled = Math.round(ratio * len);
  return "█".repeat(filled) + "░".repeat(len - filled);
}

async function handleCreate(message) {
  const existing = await getCharacter(message.author.id);
  const warn = existing
    ? `\n⚠️ *Bạn đã có nhân vật **${existing.name}** (Lv.${existing.level}) — tạo mới sẽ ghi đè nhân vật cũ.*`
    : "";

  const row = new ActionRowBuilder().addComponents(
    Object.values(BACKGROUNDS).map((b) =>
      new ButtonBuilder()
        .setCustomId(`gtabg_${b.id}`)
        .setLabel(b.name.replace(/^[^\wÀ-ỹ]+\s*/u, "").slice(0, 20))
        .setStyle(ButtonStyle.Primary)
    )
  );

  const desc = Object.values(BACKGROUNDS)
    .map((b) => `**${b.name}** — ${b.desc} (HP ${b.hp}, Giáp ${b.armor})`)
    .join("\n");

  const msg = await message.reply({
    embeds: [
      new EmbedBuilder()
        .setColor(0xff2a85)
        .setTitle("🌴 TẠO NHÂN VẬT GTA 6: LEONIDA")
        .setImage(SCENARIO_PRESETS[0].banner)
        .setDescription(`${desc}${warn}`),
    ],
    components: [row],
  });

  try {
    const it = await msg.awaitMessageComponent({
      filter: (i) => i.user.id === message.author.id && i.customId.startsWith("gtabg_"),
      time: 60000,
    });
    await it.deferUpdate().catch(() => {});
    const bgId = it.customId.replace("gtabg_", "");
    const charName = message.member?.displayName || message.author.username;
    const char = createCharacterData(message.author.id, charName, bgId);
    await saveCharacter(char);

    const embed = new EmbedBuilder()
      .setColor(0x22c55e)
      .setTitle(`🎉 ĐÃ TẠO NHÂN VẬT: ${char.name}`)
      .setDescription(
        `${char.bgName} (Lv.1)\n` +
          `❤️ HP: **${char.hp}/${char.maxHp}** | 🛡️ Giáp: **${char.armor}/${char.maxArmor}**\n` +
          `🔫 STR: **${char.str}** | 🏎️ DEX: **${char.dex}** | 💻 INT: **${char.int}** | 💬 CHA: **${char.cha}**\n` +
          `🎒 Hành trang: **1x 🩹 Băng gạc**, **1x 🛡️ Tấm Giáp Kevlar**\n\n` +
          `👉 Gõ \`migta start\` để bắt đầu chiến dịch GTA 6 ngay!`
      );
    await it.editReply({ embeds: [embed], components: [] }).catch(() => msg.edit({ embeds: [embed], components: [] }).catch(() => {}));
  } catch {
    await msg.edit({ content: "⏰ Hết thời gian tạo nhân vật.", components: [] }).catch(() => {});
  }
}

async function handleProfile(message, targetUser) {
  const char = await getCharacter(targetUser.id);
  if (!char) {
    return message.reply(
      targetUser.id === message.author.id
        ? "❌ Bạn chưa có nhân vật GTA 6! Hãy gõ `migta create` để tạo nhân vật."
        : `❌ **${targetUser.username}** chưa tạo nhân vật GTA 6.`
    );
  }
  const xu = await getBalance(targetUser.id);
  const invCounts = {};
  for (const id of char.inventory || []) invCounts[id] = (invCounts[id] || 0) + 1;
  const invText =
    Object.entries(invCounts)
      .map(([id, cnt]) => `${ITEMS[id]?.name || id} x${cnt}`)
      .join(", ") || "Trống";

  const wantedStr = char.wanted > 0 ? `${"⭐".repeat(char.wanted)}${"☆".repeat(5 - char.wanted)}` : "🟢 0★";

  const embed = new EmbedBuilder()
    .setColor(0xec4899)
    .setTitle(`🌴 HỒ SƠ GTA 6: ${char.name}`)
    .setThumbnail(targetUser.displayAvatarURL({ size: 256 }))
    .setDescription(`**${char.bgName}** • Cấp **${char.level}** (\`${char.exp}/${getExpNeeded(char.level)} EXP\`)`)
    .addFields(
      { name: "❤️ Máu (HP)", value: `\`${makeBar(char.hp, char.maxHp)}\` **${char.hp}/${char.maxHp}**`, inline: true },
      { name: "🛡️ Giáp", value: `\`${makeBar(char.armor, char.maxArmor)}\` **${char.armor}/${char.maxArmor}**`, inline: true },
      { name: "🚨 Truy nã", value: wantedStr, inline: true },
      { name: "📊 Chỉ số", value: `STR \`${char.str}\` • DEX \`${char.dex}\` • INT \`${char.int}\` • CHA \`${char.cha}\``, inline: false },
      { name: "🎒 Túi đồ", value: invText, inline: true },
      { name: "💰 Tài sản", value: `$${(char.cash || 0).toLocaleString("en-US")} • **${xu} Xu**`, inline: true }
    );
  return message.reply({ embeds: [embed] });
}

function buildTurnComponents(choices = [], disabled = false, hasImagePrompt = false) {
  const choiceRow = new ActionRowBuilder().addComponents(
    choices.slice(0, 3).map((c, idx) =>
      new ButtonBuilder()
        .setCustomId(`gta_choice_${idx}`)
        .setLabel(`${idx + 1}. ${c}`.slice(0, 80))
        .setStyle(ButtonStyle.Primary)
        .setDisabled(disabled)
    )
  );
  const utilRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("gta_use_item").setLabel("🩹 Dùng đồ").setStyle(ButtonStyle.Success).setDisabled(disabled),
    new ButtonBuilder().setCustomId("gta_gen_img").setLabel("🖼️ Vẽ cảnh AI (20 xu)").setStyle(ButtonStyle.Secondary).setDisabled(disabled || !hasImagePrompt),
    new ButtonBuilder().setCustomId("gta_stop").setLabel("⏹️ Tạm dừng").setStyle(ButtonStyle.Danger).setDisabled(disabled)
  );
  return [choiceRow, utilRow];
}

function wantedColor(stars = 0) {
  if (stars >= 5) return 0xdc2626;
  if (stars >= 3) return 0xf59e0b;
  if (stars >= 1) return 0x00e5ff;
  return 0xff2a85;
}

async function runCampaignLoop(client, channel, campaign, initialDm = null, initialRollLine = null, coverBuffer = null) {
  const channelId = channel.id;
  if (activeSessions.has(channelId)) {
    return channel.send("⚠️ Kênh này đang có một phiên GTA 6 chạy rồi!");
  }
  activeSessions.add(channelId);

  try {
    let lastDm = initialDm || campaign.lastDm;
    let lastRollLine = initialRollLine;
    let pendingCover = coverBuffer;

    const sendTurnMessage = async () => {
      const partyChars = (await Promise.all(campaign.party.map((uid) => getCharacter(uid)))).filter(Boolean);
      const currentActorId = campaign.party[campaign.turnIndex % campaign.party.length];
      const maxWanted = Math.max(0, ...partyChars.map((c) => c.wanted || 0));
      const partyStatus = partyChars
        .map((c) => {
          const turnMark = c.userId === currentActorId ? "👉 " : "";
          const stars = c.wanted > 0 ? "⭐".repeat(c.wanted) : "🟢0★";
          return (
            `${turnMark}**${c.name}** (Lv.${c.level}) • 💵 \`$${(c.cash || 0).toLocaleString("en-US")}\` • 🚨 ${stars}\n` +
            `└ ❤️ \`${makeBar(c.hp, c.maxHp, 7)}\` ${c.hp}/${c.maxHp} | 🛡️ \`${makeBar(c.armor, c.maxArmor, 7)}\` ${c.armor}/${c.maxArmor}`
          );
        })
        .join("\n");

      let desc = "";
      if (lastRollLine) desc += `${lastRollLine}\n\n`;
      desc += `${lastDm.narrative}\n\n🎯 **Lượt của:** <@${currentActorId}> — Bấm 1 trong 3 nút hoặc **gõ hành động tự do** vào chat!`;

      const embed = new EmbedBuilder()
        .setColor(wantedColor(maxWanted))
        .setTitle(`🌴 GTA 6: ${campaign.setting.slice(0, 75)}`)
        .setDescription(desc.slice(0, 4000))
        .addFields({ name: "👥 Bảng Trạng Thái Leonida", value: partyStatus || "Không có" })
        .setFooter({ text: `📻 ${lastDm.radio || "V-ROCK FM: Chào mừng đến với Vice City!"} • Dùng migta stop để kết thúc` });

      const files = [];
      if (pendingCover) {
        files.push(new AttachmentBuilder(pendingCover, { name: "gta6_cover.png" }));
        embed.setImage("attachment://gta6_cover.png");
        pendingCover = null;
      } else if (campaign.banner) {
        embed.setThumbnail(campaign.banner);
      }

      return channel.send({
        embeds: [embed],
        files,
        components: buildTurnComponents(lastDm.choices, false, Boolean(lastDm.imagePrompt)),
      });
    };

    let turnMsg = await sendTurnMessage();
    let processing = false;

    const msgCollector = channel.createMessageCollector({
      filter: (m) =>
        !m.author.bot &&
        !m.content.toLowerCase().startsWith(client.prefix || "mi") &&
        campaign.party.includes(m.author.id),
    });
    const btnCollector = turnMsg.createMessageComponentCollector();

    const cleanup = () => {
      activeSessions.delete(channelId);
      if (!msgCollector.ended) msgCollector.stop("end");
      if (!btnCollector.ended) btnCollector.stop("end");
    };

    const handleAction = async (actorId, actionText) => {
      if (processing) return;
      const currentActorId = campaign.party[campaign.turnIndex % campaign.party.length];
      if (actorId !== currentActorId) return;

      processing = true;
      try {
        await turnMsg.edit({ components: buildTurnComponents(lastDm.choices, true, false) }).catch(() => {});
        await channel.sendTyping().catch(() => {});

        const partyChars = (await Promise.all(campaign.party.map((uid) => getCharacter(uid)))).filter(Boolean);
        const actorChar = partyChars.find((c) => c.userId === actorId);

        const turnRes = await processTurn(campaign, actorChar, actionText, partyChars);
        lastDm = turnRes.dm;

        const out = await applyOutcome(actorId, turnRes.dm.effects);
        if (campaign.party.length > 1 && turnRes.dm.effects.expGain > 0) {
          const shareExp = Math.max(5, Math.floor(turnRes.dm.effects.expGain * 0.5));
          for (const uid of campaign.party) {
            if (uid !== actorId) await applyOutcome(uid, { expGain: shareExp });
          }
        }

        const eff = turnRes.dm.effects;
        const r = turnRes.rollInfo;
        const critTag = r.isCritSuccess ? " 🌟 **NATURAL 20!**" : r.isCritFail ? " 💀 **NATURAL 1!**" : "";
        const rewardParts = [];
        if (eff.hpDelta !== 0) rewardParts.push(`❤️ ${eff.hpDelta > 0 ? "+" : ""}${eff.hpDelta} HP`);
        if (eff.armorDelta !== 0) rewardParts.push(`🛡️ ${eff.armorDelta > 0 ? "+" : ""}${eff.armorDelta} Giáp`);
        if (eff.wantedDelta !== 0) rewardParts.push(`🚨 ${eff.wantedDelta > 0 ? "+" : ""}${eff.wantedDelta}★`);
        if (eff.cashDelta !== 0) rewardParts.push(`💵 ${eff.cashDelta > 0 ? "+" : ""}$${eff.cashDelta}`);
        if (eff.expGain > 0) rewardParts.push(`⭐ +${eff.expGain} EXP`);
        if (eff.xuGain > 0) rewardParts.push(`🪙 +${eff.xuGain} xu`);
        if (eff.itemId && ITEMS[eff.itemId]) rewardParts.push(`🎁 **${ITEMS[eff.itemId].name}**`);
        if (out?.leveledUp) rewardParts.push(`🎉 **LÊN CẤP Lv.${out.char.level}!**`);
        if (out?.knockedOut) rewardParts.push(`🏥 *WASTED! Đồng đội kéo dậy với ${out.char.hp} HP!*`);

        lastRollLine =
          `🎲 **${actorChar.name}** chọn: *"${actionText}"*\n` +
          `Kiểm tra **${r.statLabel}**: \`d20(${r.rolls[0]}) ${r.modifier >= 0 ? "+" : ""}${r.modifier} = ${r.total}\`${critTag}` +
          (rewardParts.length ? `\n${rewardParts.join(" • ")}` : "");

        campaign.history = [...(campaign.history || []), ...turnRes.messagesToAppend].slice(-12);
        campaign.turnIndex = (campaign.turnIndex + 1) % campaign.party.length;
        campaign.lastDm = lastDm;
        await saveCampaign(campaign);

        turnMsg = await sendTurnMessage();
      } catch (err) {
        console.error("GTA turn error:", err);
        await channel.send(`❌ AI Game Master gặp sự cố: \`${err.message}\``).catch(() => {});
        await turnMsg.edit({ components: buildTurnComponents(lastDm.choices, false, Boolean(lastDm.imagePrompt)) }).catch(() => {});
      } finally {
        processing = false;
      }
    };

    const bindBtnCollector = (col) => {
      col.on("collect", async (i) => {
        if (!campaign.party.includes(i.user.id)) {
          return i.reply({ content: "❌ Bạn không thuộc nhóm trong chiến dịch này.", flags: 64 }).catch(() => {});
        }
        if (i.customId === "gta_stop") {
          await i.deferUpdate().catch(() => {});
          await turnMsg.edit({ components: [] }).catch(() => {});
          cleanup();
          return channel.send("⏸️ Đã tạm dừng chiến dịch GTA 6. Dùng `migta start` để chơi tiếp bất cứ lúc nào!");
        }
        if (i.customId === "gta_use_item") {
          const char = await getCharacter(i.user.id);
          const inv = char?.inventory || [];
          if (!inv.length) return i.reply({ content: "🎒 Túi đồ của bạn đang trống!", flags: 64 }).catch(() => {});
          await i.deferReply({ flags: 64 }).catch(() => {});
          const itemId = inv.shift();
          const it = ITEMS[itemId] || ITEMS.medkit;
          await saveCharacter(char);
          await applyOutcome(i.user.id, { hpDelta: it.hp, armorDelta: it.armor });
          return i.editReply({ content: `✅ Đã dùng **${it.name}** (+${it.hp} HP, +${it.armor} Giáp)!` }).catch(() => {});
        }
        if (i.customId === "gta_gen_img") {
          if (!isConfigured()) return i.reply({ content: "❌ Chưa cấu hình AI.", flags: 64 }).catch(() => {});
          const bal = await getBalance(i.user.id);
          if (bal < 20) return i.reply({ content: "❌ Cần 20 xu để vẽ cảnh AI!", flags: 64 }).catch(() => {});
          await i.deferReply().catch(() => {});
          await addBalance(i.user.id, -20);
          const img = await generateImage(`GTA 6 Vice City neon cinematic scene: ${lastDm.imagePrompt}`);
          const file = new AttachmentBuilder(img.buffer, { name: "gta6_scene.png" });
          return i.editReply({ content: `🖼️ Minh họa cảnh GTA 6 (-20 xu bởi <@${i.user.id}>)`, files: [file] }).catch(() => {});
        }
        if (i.customId.startsWith("gta_choice_")) {
          const currentActorId = campaign.party[campaign.turnIndex % campaign.party.length];
          if (i.user.id !== currentActorId) {
            return i.reply({ content: `⏳ Đang là lượt của <@${currentActorId}>!`, flags: 64 }).catch(() => {});
          }
          const idx = Number(i.customId.replace("gta_choice_", ""));
          const actionText = lastDm.choices[idx] || lastDm.choices[0];
          await i.deferUpdate().catch(() => {});
          await handleAction(i.user.id, actionText);
          if (!activeSessions.has(channelId)) return;
          const nextCol = turnMsg.createMessageComponentCollector();
          bindBtnCollector(nextCol);
        }
      });
    };

    bindBtnCollector(btnCollector);
    msgCollector.on("collect", (m) => {
      const text = m.content.trim();
      if (text) handleAction(m.author.id, text);
    });
  } catch (err) {
    activeSessions.delete(channelId);
    console.error("GTA loop error:", err);
  }
}

async function handleStart(message, args) {
  if (!isConfigured()) {
    return message.reply("❌ Chưa cấu hình AI (`GROQ_API_KEY` / `OPENAI_API_KEY`) để chạy Game Master GTA 6.");
  }
  const channelId = message.channel.id;
  if (activeSessions.has(channelId)) {
    return message.reply("⚠️ Kênh này đang có một phiên GTA 6 chạy rồi!");
  }

  const char = await getCharacter(message.author.id);
  if (!char) {
    return message.reply("❌ Bạn chưa tạo nhân vật GTA 6! Hãy gõ `migta create` trước nhé.");
  }

  const existingCamp = await getCampaign(channelId);
  if (existingCamp && existingCamp.lastDm) {
    await message.reply("▶️ Đang khôi phục chiến dịch GTA 6 đang dang dở của kênh này...");
    return runCampaignLoop(clientPlaceholder(message), message.channel, existingCamp);
  }

  const customSetting = args.join(" ").trim();
  let setting = customSetting;
  let banner = SCENARIO_PRESETS[0].banner;

  if (!setting) {
    const row = new ActionRowBuilder().addComponents(
      SCENARIO_PRESETS.map((p) =>
        new ButtonBuilder().setCustomId(`gtapreset_${p.id}`).setLabel(p.label).setStyle(ButtonStyle.Primary)
      )
    );
    const pickMsg = await message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0xff2a85)
          .setTitle("🌴 CHỌN BỐI CẢNH CHIẾN DỊCH GTA 6: LEONIDA")
          .setImage(SCENARIO_PRESETS[0].banner)
          .setDescription(SCENARIO_PRESETS.map((p) => `**${p.label}**: ${p.setting}`).join("\n\n")),
      ],
      components: [row],
    });
    try {
      const it = await pickMsg.awaitMessageComponent({
        filter: (i) => i.user.id === message.author.id && i.customId.startsWith("gtapreset_"),
        time: 45000,
      });
      await it.deferUpdate().catch(() => {});
      const pId = it.customId.replace("gtapreset_", "");
      const chosenPreset = SCENARIO_PRESETS.find((x) => x.id === pId) || SCENARIO_PRESETS[0];
      setting = chosenPreset.setting;
      banner = chosenPreset.banner;
      await pickMsg.edit({ components: [] }).catch(() => {});
    } catch {
      return pickMsg.edit({ content: "⏰ Hết thời gian chọn bối cảnh.", components: [] }).catch(() => {});
    }
  }

  const party = [message.author.id];
  const lobbyMsg = await message.channel.send({
    embeds: [
      new EmbedBuilder()
        .setColor(0xf59e0b)
        .setTitle("🤝 PHÒNG CHỜ GTA 6 CO-OP (30 giây)")
        .setDescription(`**Bối cảnh:** ${setting}\n**Thành viên:** <@${message.author.id}>\n\nBạn bè đã tạo nhân vật (\`migta create\`) có thể bấm **Tham gia** để chơi cùng!`),
    ],
    components: [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("gtalobby_join").setLabel("🤝 Tham gia nhóm").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId("gtalobby_go").setLabel("🚀 Bắt đầu ngay").setStyle(ButtonStyle.Primary)
      ),
    ],
  });

  await new Promise((resolve) => {
    const col = lobbyMsg.createMessageComponentCollector({ time: 30000 });
    col.on("collect", async (i) => {
      if (i.customId === "gtalobby_go" && i.user.id === message.author.id) {
        await i.deferUpdate().catch(() => {});
        return col.stop("go");
      }
      if (i.customId === "gtalobby_join") {
        if (party.includes(i.user.id)) return i.reply({ content: "✅ Bạn đã ở trong nhóm rồi!", flags: 64 }).catch(() => {});
        const c = await getCharacter(i.user.id);
        if (!c) return i.reply({ content: "❌ Bạn chưa tạo nhân vật! Gõ `migta create` trước.", flags: 64 }).catch(() => {});
        party.push(i.user.id);
        await i.reply({ content: `🎉 **${c.name}** đã gia nhập nhóm GTA 6!` }).catch(() => {});
      }
    });
    col.on("end", () => resolve());
  });

  await lobbyMsg.edit({ components: [] }).catch(() => {});
  await message.channel.sendTyping().catch(() => {});

  const partyChars = (await Promise.all(party.map((uid) => getCharacter(uid)))).filter(Boolean);
  const started = await startAdventure(setting, partyChars);

  let coverBuffer = null;
  if (started.dm?.imagePrompt) {
    try {
      const img = await generateImage(`GTA 6 Vice City neon cinematic poster: ${started.dm.imagePrompt}`);
      coverBuffer = img?.buffer || null;
    } catch {
      coverBuffer = null;
    }
  }

  const campaign = {
    channelId,
    setting,
    banner,
    party,
    turnIndex: 0,
    history: started.initialHistory,
    lastDm: started.dm,
  };
  await saveCampaign(campaign);
  return runCampaignLoop(clientPlaceholder(message), message.channel, campaign, started.dm, null, coverBuffer);
}

function clientPlaceholder(message) {
  return message.client || { prefix: "mi" };
}

module.exports = {
  name: "gta",
  aliases: ["gta6", "vice"],
  category: "games",
  run: async (client, message, args) => {
    const sub = (args[0] || "help").toLowerCase();

    if (sub === "create" || sub === "new") return handleCreate(message);
    if (sub === "info" || sub === "me" || sub === "profile") {
      const target = message.mentions?.users?.first() || message.author;
      return handleProfile(message, target);
    }
    if (sub === "start" || sub === "play") return handleStart(message, args.slice(1));
    if (sub === "stop" || sub === "end") {
      await deleteCampaign(message.channel.id);
      activeSessions.delete(message.channel.id);
      return message.reply("🛑 Đã kết thúc và xóa chiến dịch GTA 6 hiện tại của kênh này.");
    }

    return message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0xec4899)
          .setTitle("🌴 GTA 6: LEONIDA (AI Game Master giống D&D)")
          .setDescription(
            "Trải nghiệm cốt truyện **GTA 6 tương tác cùng AI Game Master** + tung xúc xắc `d20` (hỗ trợ chơi đơn hoặc Co-op nhiều người)!\n\n" +
              "**📌 Danh sách lệnh:**\n" +
              "• `migta create` (`/gta create`) — Tạo nhân vật (Lucia / Jason / Netrunner / Đao Phủ)\n" +
              "• `migta start [bối cảnh]` (`/gta start`) — Bắt đầu hoặc chơi tiếp chiến dịch GTA 6\n" +
              "• `migta info [@user]` (`/gta info`) — Xem hồ sơ HP, Giáp, Sao Truy Nã & Túi đồ\n" +
              "• `migta stop` (`/gta stop`) — Kết thúc chiến dịch hiện tại của kênh"
          ),
      ],
    });
  },
};
