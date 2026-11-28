const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  AttachmentBuilder,
} = require("discord.js");
const { RACES, CLASSES, ITEMS, CAMPAIGN_PRESETS } = require("../../dnd/data");
const {
  getExpNeeded,
  createCharacterData,
  getCharacter,
  saveCharacter,
  applyOutcome,
  getCampaign,
  saveCampaign,
  deleteCampaign,
} = require("../../dnd/db");
const { startAdventure, processTurn } = require("../../dnd/dm");
const { getBalance, addBalance } = require("../../economy/db");
const { isConfigured, generateImage } = require("../../ai/provider");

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

  const raceRow = new ActionRowBuilder().addComponents(
    Object.values(RACES).map((r) =>
      new ButtonBuilder()
        .setCustomId(`dnd_race_${r.id}`)
        .setLabel(r.name)
        .setStyle(ButtonStyle.Secondary)
    )
  );

  const raceDesc = Object.values(RACES)
    .map((r) => `**${r.name}**: ${r.desc}`)
    .join("\n");

  const msg = await message.reply({
    embeds: [
      new EmbedBuilder()
        .setColor("#5865F2")
        .setTitle("🧙 TẠO NHÂN VẬT D&D — BƯỚC 1/2: CHỌN CHỦNG TỘC")
        .setDescription(`${raceDesc}${warn}`),
    ],
    components: [raceRow],
  });

  let chosenRace = null;
  try {
    const it = await msg.awaitMessageComponent({
      filter: (i) => i.user.id === message.author.id && i.customId.startsWith("dnd_race_"),
      time: 60000,
    });
    chosenRace = it.customId.replace("dnd_race_", "");

    const classRow = new ActionRowBuilder().addComponents(
      Object.values(CLASSES).map((c) =>
        new ButtonBuilder()
          .setCustomId(`dnd_cls_${c.id}`)
          .setLabel(c.name)
          .setStyle(ButtonStyle.Primary)
      )
    );

    const classDesc = Object.values(CLASSES)
      .map((c) => `**${c.name}**: ${c.desc}`)
      .join("\n");

    await it.update({
      embeds: [
        new EmbedBuilder()
          .setColor("#00aa88")
          .setTitle("⚔️ TẠO NHÂN VẬT D&D — BƯỚC 2/2: CHỌN NGHỀ (CLASS)")
          .setDescription(`Chủng tộc đã chọn: **${RACES[chosenRace].name}**\n\n${classDesc}`),
      ],
      components: [classRow],
    });

    const it2 = await msg.awaitMessageComponent({
      filter: (i) => i.user.id === message.author.id && i.customId.startsWith("dnd_cls_"),
      time: 60000,
    });
    const chosenClass = it2.customId.replace("dnd_cls_", "");
    const charName = message.member?.displayName || message.author.username;
    const char = createCharacterData(message.author.id, charName, chosenRace, chosenClass);
    await saveCharacter(char);

    const embed = new EmbedBuilder()
      .setColor("#00cc66")
      .setTitle(`🎉 ĐÃ TẠO NHÂN VẬT: ${char.name}`)
      .setDescription(
        `${RACES[chosenRace].name} • ${CLASSES[chosenClass].name} (Lv.1)\n` +
        `❤️ HP: **${char.hp}/${char.maxHp}** | 💧 MP: **${char.mp}/${char.maxMp}**\n` +
        `⚔️ STR: **${char.str}** | 🏃 DEX: **${char.dex}** | 🔮 INT: **${char.int}** | 💬 CHA: **${char.cha}**\n` +
        `🎒 Hành trang khởi đầu: **2x 🧪 Bình Máu Nhỏ**\n\n` +
        `👉 Gõ \`midnd start\` để bắt đầu cuộc phiêu lưu ngay!`
      );

    await it2.update({ embeds: [embed], components: [] });
  } catch {
    await msg.edit({ content: "⏰ Hết thời gian tạo nhân vật.", components: [] }).catch(() => {});
  }
}

async function handleProfile(message, targetUser) {
  const char = await getCharacter(targetUser.id);
  if (!char) {
    return message.reply(
      targetUser.id === message.author.id
        ? "❌ Bạn chưa có nhân vật D&D! Gõ `midnd create` để tạo trong 10 giây."
        : `❌ **${targetUser.username}** chưa tạo nhân vật D&D.`
    );
  }

  const race = RACES[char.raceId]?.name || char.raceId;
  const cls = CLASSES[char.classId]?.name || char.classId;
  const expNeed = getExpNeeded(char.level);
  const xu = await getBalance(targetUser.id);

  const invLines = Object.entries(char.inventory || {})
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => `${ITEMS[id]?.name || id} x**${qty}**`);

  const weaponName = char.equipped?.weapon ? ITEMS[char.equipped.weapon]?.name : "Tay không";
  const armorName = char.equipped?.armor ? ITEMS[char.equipped.armor]?.name : "Áo vải";

  const embed = new EmbedBuilder()
    .setColor("#9b59b6")
    .setTitle(`🛡️ HỒ SƠ D&D: ${char.name}`)
    .setThumbnail(targetUser.displayAvatarURL({ extension: "png", size: 256 }))
    .addFields(
      { name: "🧬 Chủng tộc & Nghề", value: `${race} • ${cls}`, inline: true },
      { name: "⭐ Cấp độ", value: `Lv.**${char.level}** (${char.exp}/${expNeed} EXP)`, inline: true },
      { name: "💰 Xu", value: `**${xu} xu**`, inline: true },
      { name: "❤️ Máu (HP)", value: `\`${makeBar(char.hp, char.maxHp)}\` **${char.hp}/${char.maxHp}**`, inline: false },
      { name: "💧 Năng lượng (MP)", value: `\`${makeBar(char.mp, char.maxMp)}\` **${char.mp}/${char.maxMp}**`, inline: false },
      {
        name: "📊 Chỉ số",
        value: `⚔️ STR: **${char.str}** | 🏃 DEX: **${char.dex}** | 🔮 INT: **${char.int}** | 💬 CHA: **${char.cha}**`,
        inline: false,
      },
      { name: "🗡️ Trang bị", value: `Vũ khí: **${weaponName}** | Giáp: **${armorName}**`, inline: false },
      { name: "🎒 Túi đồ", value: invLines.length ? invLines.join(" • ") : "*Trống*", inline: false }
    );

  return message.reply({ embeds: [embed] });
}

async function handleShop(message) {
  const char = await getCharacter(message.author.id);
  if (!char) {
    return message.reply("❌ Bạn cần tạo nhân vật trước! Gõ `midnd create`.");
  }

  const xu = await getBalance(message.author.id);
  const itemList = Object.values(ITEMS);

  const desc = itemList
    .map((it) => `**${it.name}** — 💰 **${it.price} xu** *(${it.desc})*`)
    .join("\n");

  const row1 = new ActionRowBuilder().addComponents(
    itemList.slice(0, 3).map((it) =>
      new ButtonBuilder().setCustomId(`dndbuy_${it.id}`).setLabel(it.name).setStyle(ButtonStyle.Secondary)
    )
  );
  const row2 = new ActionRowBuilder().addComponents(
    itemList.slice(3, 6).map((it) =>
      new ButtonBuilder().setCustomId(`dndbuy_${it.id}`).setLabel(it.name).setStyle(ButtonStyle.Primary)
    )
  );

  const msg = await message.reply({
    embeds: [
      new EmbedBuilder()
        .setColor("#ff9900")
        .setTitle("🏪 CỬA HÀNG TRANG BỊ & DƯỢC PHẨM D&D")
        .setDescription(`Số dư của bạn: **${xu} xu**\n\n${desc}`),
    ],
    components: [row1, row2],
  });

  const collector = msg.createMessageComponentCollector({ time: 60000 });
  collector.on("collect", async (interaction) => {
    if (interaction.user.id !== message.author.id) {
      return interaction.reply({ content: "❌ Hãy gõ `midnd shop` riêng để mua!", ephemeral: true });
    }

    const itemId = interaction.customId.replace("dndbuy_", "");
    const item = ITEMS[itemId];
    const currentChar = await getCharacter(interaction.user.id);
    const bal = await getBalance(interaction.user.id);

    if (bal < item.price) {
      return interaction.reply({
        content: `❌ Bạn chỉ có **${bal} xu**, cần **${item.price} xu** để mua **${item.name}**!`,
        ephemeral: true,
      });
    }

    if (item.type === "weapon" && currentChar.equipped?.weapon === item.id) {
      return interaction.reply({ content: `✅ Bạn đã trang bị **${item.name}** rồi!`, ephemeral: true });
    }
    if (item.type === "armor" && currentChar.equipped?.armor === item.id) {
      return interaction.reply({ content: `✅ Bạn đã mặc **${item.name}** rồi!`, ephemeral: true });
    }

    const newBal = await addBalance(interaction.user.id, -item.price);

    if (item.type === "consumable") {
      currentChar.inventory = currentChar.inventory || {};
      currentChar.inventory[item.id] = (currentChar.inventory[item.id] || 0) + 1;
    } else if (item.type === "weapon") {
      // Gỡ bonus vũ khí cũ nếu có
      const oldWep = currentChar.equipped?.weapon ? ITEMS[currentChar.equipped.weapon] : null;
      if (oldWep?.statBonus) {
        for (const [k, v] of Object.entries(oldWep.statBonus)) currentChar[k] -= v;
      }
      currentChar.equipped = currentChar.equipped || {};
      currentChar.equipped.weapon = item.id;
      for (const [k, v] of Object.entries(item.statBonus)) currentChar[k] += v;
    } else if (item.type === "armor") {
      const oldArm = currentChar.equipped?.armor ? ITEMS[currentChar.equipped.armor] : null;
      if (oldArm?.statBonus) {
        for (const [k, v] of Object.entries(oldArm.statBonus)) currentChar[k] -= v;
      }
      currentChar.equipped = currentChar.equipped || {};
      currentChar.equipped.armor = item.id;
      for (const [k, v] of Object.entries(item.statBonus)) currentChar[k] += v;
      currentChar.hp = Math.min(currentChar.maxHp, currentChar.hp + (item.statBonus.maxHp || 0));
    }

    await saveCharacter(currentChar);
    return interaction.reply({
      content: `✅ Đã mua **${item.name}** (-${item.price} xu | Còn: **${newBal} xu**)!`,
      ephemeral: true,
    });
  });

  collector.on("end", () => {
    msg.edit({ components: [] }).catch(() => {});
  });
}

function buildTurnComponents(choices, disabled = false, hasImagePrompt = false) {
  const choiceRow = new ActionRowBuilder().addComponents(
    choices.slice(0, 3).map((c, idx) =>
      new ButtonBuilder()
        .setCustomId(`dnd_act_${idx}`)
        .setLabel(`${idx + 1}. ${c.slice(0, 42)}`)
        .setStyle(ButtonStyle.Primary)
        .setDisabled(disabled)
    )
  );

  const utilRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("dnd_heal")
      .setLabel("Uống Bình Máu")
      .setEmoji("🧪")
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId("dnd_draw_scene")
      .setLabel("Vẽ cảnh (30 xu)")
      .setEmoji("🎨")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled || !hasImagePrompt),
    new ButtonBuilder()
      .setCustomId("dnd_pause")
      .setLabel("Tạm dừng")
      .setEmoji("⏸️")
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled)
  );

  return [choiceRow, utilRow];
}

async function runCampaignLoop(client, channel, campaign) {
  const channelId = channel.id;
  activeSessions.add(channelId);

  try {
    let lastDm = campaign.lastDm;

    const sendTurnMessage = async (rollLine = null, rewardLine = null) => {
      const partyChars = (
        await Promise.all(campaign.party.map((uid) => getCharacter(uid)))
      ).filter(Boolean);

      const currentActorId = campaign.party[campaign.turnIndex % campaign.party.length];
      const partyStatus = partyChars
        .map((c) => `${c.userId === currentActorId ? "👉 " : ""}**${c.name}** (❤️${c.hp}/${c.maxHp} • Lv.${c.level})`)
        .join(" | ");

      let desc = "";
      if (rollLine) desc += `${rollLine}\n\n`;
      desc += `${lastDm.narrative}\n`;
      if (rewardLine) desc += `\n${rewardLine}\n`;
      desc += `\n**Lượt của:** <@${currentActorId}> — Bấm 1 trong 3 nút hoặc **gõ hành động tự do** vào chat!`;

      const embed = new EmbedBuilder()
        .setColor("#8b5cf6")
        .setTitle(`🐉 D&D: ${campaign.setting.slice(0, 80)}`)
        .setDescription(desc.slice(0, 4000))
        .addFields({ name: "👥 Trạng thái Party", value: partyStatus || "Không có" })
        .setFooter({ text: "Không giới hạn thời gian • Dùng midnd stop để kết thúc hẳn" });

      return await channel.send({
        embeds: [embed],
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
        await channel.sendTyping();

        const partyChars = (
          await Promise.all(campaign.party.map((uid) => getCharacter(uid)))
        ).filter(Boolean);
        const actorChar = partyChars.find((c) => c.userId === actorId);

        const turnRes = await processTurn(campaign, actorChar, actionText, partyChars);
        lastDm = turnRes.dm;

        const out = await applyOutcome(actorId, turnRes.dm.effects);
        // Chia sẻ 50% EXP cho đồng đội khác nếu chơi nhóm
        if (campaign.party.length > 1 && turnRes.dm.effects.expGain > 0) {
          const shareExp = Math.max(5, Math.floor(turnRes.dm.effects.expGain * 0.5));
          for (const uid of campaign.party) {
            if (uid !== actorId) {
              await applyOutcome(uid, { expGain: shareExp });
            }
          }
        }

        const eff = turnRes.dm.effects;
        const rewardParts = [];
        if (eff.hpDelta !== 0) rewardParts.push(`❤️ ${eff.hpDelta > 0 ? "+" : ""}${eff.hpDelta} HP`);
        if (eff.mpDelta !== 0) rewardParts.push(`💧 ${eff.mpDelta > 0 ? "+" : ""}${eff.mpDelta} MP`);
        if (eff.expGain > 0) rewardParts.push(`⭐ +${eff.expGain} EXP`);
        if (eff.xuGain > 0) rewardParts.push(`💰 +${eff.xuGain} xu`);
        if (eff.itemId && ITEMS[eff.itemId]) rewardParts.push(`🎁 Nhặt được **${ITEMS[eff.itemId].name}**`);
        if (out?.leveledUp) rewardParts.push(`🎉 **LÊN CẤP Lv.${out.char.level}!**`);
        if (out?.knockedOut) rewardParts.push(`🏥 *Kiệt sức, đồng đội kéo bạn dậy với ${out.char.hp} HP!*`);

        campaign.history = [...(campaign.history || []), ...turnRes.messagesToAppend].slice(-12);
        campaign.turnIndex = (campaign.turnIndex + 1) % campaign.party.length;
        campaign.lastDm = lastDm;
        await saveCampaign(campaign);

        if (!btnCollector.ended) btnCollector.stop("next_turn");
        turnMsg = await sendTurnMessage(
          turnRes.rollSummary,
          rewardParts.length ? `📌 **Kết quả:** ${rewardParts.join(" | ")}` : null
        );
        attachButtonCollector(turnMsg);
      } catch (err) {
        console.error("❌ Lỗi lượt D&D:", err);
        await channel.send("❌ AI DM đang bị lag một chút, hãy thử lại hành động vừa rồi nhé!").catch(() => {});
        await turnMsg.edit({ components: buildTurnComponents(lastDm.choices, false, Boolean(lastDm.imagePrompt)) }).catch(() => {});
      } finally {
        processing = false;
      }
    };

    const attachButtonCollector = (msgObj) => {
      const col = msgObj.createMessageComponentCollector();
      col.on("collect", async (interaction) => {
        const uid = interaction.user.id;
        if (!campaign.party.includes(uid)) {
          return interaction.reply({ content: "❌ Bạn không ở trong Party này!", ephemeral: true });
        }

        if (interaction.customId === "dnd_pause") {
          await saveCampaign(campaign);
          cleanup();
          if (!col.ended) col.stop("paused");
          await interaction.update({
            components: buildTurnComponents(lastDm.choices, true, false),
          });
          return channel.send("⏸️ Đã lưu tiến trình chiến dịch lên MongoDB! Gõ `midnd resume` bất cứ lúc nào để chơi tiếp.");
        }

        if (interaction.customId === "dnd_heal") {
          const char = await getCharacter(uid);
          const qty = char?.inventory?.hp_small || 0;
          const bigQty = char?.inventory?.hp_large || 0;
          if (qty <= 0 && bigQty <= 0) {
            return interaction.reply({
              content: "❌ Bạn hết bình máu rồi! Mua thêm bằng `midnd shop`.",
              ephemeral: true,
            });
          }
          const useId = qty > 0 ? "hp_small" : "hp_large";
          const restore = ITEMS[useId].hpRestore;
          char.inventory[useId] -= 1;
          char.hp = Math.min(char.maxHp, char.hp + restore);
          await saveCharacter(char);
          return interaction.reply({
            content: `🧪 **${char.name}** đã uống **${ITEMS[useId].name}**, hồi phục lên **${char.hp}/${char.maxHp} HP**!`,
          });
        }

        if (interaction.customId === "dnd_draw_scene") {
          if (!lastDm.imagePrompt) {
            return interaction.reply({ content: "❌ Cảnh này chưa có mô tả vẽ.", ephemeral: true });
          }
          const bal = await getBalance(uid);
          if (bal < 30) {
            return interaction.reply({ content: `❌ Cần **30 xu** để vẽ cảnh (bạn có ${bal} xu).`, ephemeral: true });
          }
          await interaction.deferReply();
          await addBalance(uid, -30);
          try {
            const img = await generateImage(`Dark fantasy D&D scene illustration: ${lastDm.imagePrompt}`);
            const imgEmbed = new EmbedBuilder()
              .setColor("#8b5cf6")
              .setTitle("🎨 Minh họa cảnh hiện tại (-30 xu)");
            const files = [];
            if (img.buffer) {
              files.push(new AttachmentBuilder(img.buffer, { name: "dnd_scene.png" }));
              imgEmbed.setImage("attachment://dnd_scene.png");
            } else if (img.url) {
              imgEmbed.setImage(img.url);
            }
            return interaction.editReply({ embeds: [imgEmbed], files });
          } catch {
            await addBalance(uid, 30);
            return interaction.editReply("❌ Không thể vẽ cảnh lúc này (đã hoàn 30 xu).");
          }
        }

        if (interaction.customId.startsWith("dnd_act_")) {
          const currentActorId = campaign.party[campaign.turnIndex % campaign.party.length];
          if (uid !== currentActorId) {
            return interaction.reply({
              content: `⏳ Hiện đang là lượt của <@${currentActorId}>!`,
              ephemeral: true,
            });
          }
          const idx = parseInt(interaction.customId.replace("dnd_act_", ""), 10);
          const choiceText = lastDm.choices[idx];
          if (!choiceText) return;
          await interaction.deferUpdate();
          if (!col.ended) col.stop("acted");
          await handleAction(uid, choiceText);
        }
      });
    };

    attachButtonCollector(turnMsg);

    msgCollector.on("collect", async (m) => {
      const currentActorId = campaign.party[campaign.turnIndex % campaign.party.length];
      if (m.author.id !== currentActorId) return;
      const text = m.content.trim();
      if (!text) return;
      await handleAction(m.author.id, text);
    });
  } catch (err) {
    activeSessions.delete(channelId);
    console.error("Campaign loop error:", err);
  }
}

async function handleStart(client, message, settingArg) {
  if (!isConfigured()) {
    return message.reply("❌ Chưa cấu hình `API_KEY` cho Kimi AI trong `.env`.");
  }
  if (activeSessions.has(message.channel.id)) {
    return message.reply("⚠️ Kênh này đang có chiến dịch D&D chạy rồi!");
  }

  const hostChar = await getCharacter(message.author.id);
  if (!hostChar) {
    return message.reply("❌ Bạn chưa có nhân vật! Gõ `midnd create` để tạo nhân vật trong 10 giây.");
  }

  const setting =
    settingArg ||
    CAMPAIGN_PRESETS[Math.floor(Math.random() * CAMPAIGN_PRESETS.length)];

  const party = new Set([message.author.id]);

  const lobbyRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("dnd_join")
      .setLabel("Tham gia Party")
      .setEmoji("⚔️")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId("dnd_go")
      .setLabel("Bắt đầu ngay")
      .setEmoji("🚀")
      .setStyle(ButtonStyle.Primary)
  );

  const makeLobbyEmbed = () =>
    new EmbedBuilder()
      .setColor("#00aa88")
      .setTitle("🐉 MỞ PHÒNG PHIÊU LƯU D&D")
      .setDescription(
        `**Bối cảnh:** ${setting}\n\n` +
        `Bấm **Tham gia Party** trong **20 giây** (tối đa 5 người), hoặc chủ phòng bấm **Bắt đầu ngay**!\n` +
        `👥 Party (${party.size}/5): ${[...party].map((id) => `<@${id}>`).join(", ")}`
      );

  const lobbyMsg = await message.channel.send({
    embeds: [makeLobbyEmbed()],
    components: [lobbyRow],
  });

  const col = lobbyMsg.createMessageComponentCollector({ time: 20000 });

  col.on("collect", async (interaction) => {
    if (interaction.customId === "dnd_go") {
      if (interaction.user.id !== message.author.id) {
        return interaction.reply({ content: "❌ Chỉ chủ phòng mới có thể bắt đầu sớm!", ephemeral: true });
      }
      await interaction.deferUpdate();
      col.stop("go");
      return;
    }

    if (interaction.customId === "dnd_join") {
      if (party.has(interaction.user.id)) {
        return interaction.reply({ content: "✅ Bạn đã ở trong Party rồi!", ephemeral: true });
      }
      if (party.size >= 5) {
        return interaction.reply({ content: "❌ Party đã đủ 5 người!", ephemeral: true });
      }
      const c = await getCharacter(interaction.user.id);
      if (!c) {
        return interaction.reply({
          content: "❌ Bạn chưa có nhân vật D&D! Hãy gõ `midnd create` trước rồi bấm tham gia nhé.",
          ephemeral: true,
        });
      }
      party.add(interaction.user.id);
      await interaction.update({ embeds: [makeLobbyEmbed()], components: [lobbyRow] });
    }
  });

  await new Promise((resolve) => col.on("end", resolve));

  await lobbyMsg.edit({ components: [] }).catch(() => {});
  await message.channel.send("🎭 **Dungeon Master (Kimi K3.1 Pro) đang dựng bối cảnh...**");

  const partyIds = [...party];
  const partyChars = (await Promise.all(partyIds.map((id) => getCharacter(id)))).filter(Boolean);

  try {
    const startRes = await startAdventure(setting, partyChars);
    const campaign = {
      channelId: message.channel.id,
      setting,
      party: partyIds,
      history: startRes.messagesToAppend,
      turnIndex: 0,
      lastDm: startRes.dm,
      updatedAt: Date.now(),
    };
    await saveCampaign(campaign);
    await runCampaignLoop(client, message.channel, campaign);
  } catch (err) {
    console.error("❌ Lỗi khởi tạo D&D:", err);
    await message.channel.send("❌ Không thể kết nối với AI Dungeon Master lúc này, vui lòng thử lại!");
  }
}

module.exports = {
  name: "dnd",
  aliases: ["phieuluu", "rpg"],
  category: "games",
  run: async (client, message, args) => {
    const sub = args[0]?.toLowerCase();

    if (!sub || sub === "help") {
      const embed = new EmbedBuilder()
        .setColor("#8b5cf6")
        .setTitle("🐉 HƯỚNG DẪN CHƠI D&D (DUNGEONS & DRAGONS)")
        .setDescription(
          "Trò chơi nhập vai phiêu lưu do **Kimi K3.1 Pro** làm Quản Trò (Dungeon Master), lưu tiến trình 24/7 trên MongoDB!\n\n" +
          "**Các bước cho người mới:**\n" +
          "1️⃣ `midnd create` — Chọn Chủng tộc & Nghề bằng nút bấm\n" +
          "2️⃣ `midnd start [bối cảnh]` — Mở phòng chơi 1 mình hoặc rủ bạn bè vào Party\n" +
          "3️⃣ Bấm nút `1 / 2 / 3` hoặc **gõ tự do** hành động của bạn (bot tự tung xúc xắc `1d20`!)\n\n" +
          "**Lệnh khác:**\n" +
          "• `midnd profile [@user]` — Xem chỉ số, EXP, trang bị\n" +
          "• `midnd shop` — Mua bình máu, kiếm, trượng, áo giáp bằng **Xu**\n" +
          "• `midnd resume` — Tiếp tục chiến dịch đang tạm dừng trong kênh\n" +
          "• `midnd stop` — Xóa chiến dịch cũ để mở màn mới\n" +
          "• `miroll 1d20` — Tung xúc xắc tự do"
        );
      return message.reply({ embeds: [embed] });
    }

    if (sub === "create" || sub === "tao") {
      return handleCreate(message);
    }

    if (sub === "profile" || sub === "me" || sub === "info") {
      const target = message.mentions.users.first() || message.author;
      return handleProfile(message, target);
    }

    if (sub === "shop" || sub === "cuahang") {
      return handleShop(message);
    }

    if (sub === "start" || sub === "play") {
      const setting = args.slice(1).join(" ").trim();
      return handleStart(client, message, setting);
    }

    if (sub === "resume" || sub === "tieptuc") {
      if (activeSessions.has(message.channel.id)) {
        return message.reply("⚠️ Chiến dịch trong kênh này đang chạy sẵn rồi!");
      }
      const saved = await getCampaign(message.channel.id);
      if (!saved) {
        return message.reply("❌ Kênh này chưa có chiến dịch nào được lưu. Gõ `midnd start` để tạo mới!");
      }
      await message.channel.send("📜 Đang khôi phục chiến dịch D&D từ MongoDB...");
      return runCampaignLoop(client, message.channel, saved);
    }

    if (sub === "stop" || sub === "end") {
      await deleteCampaign(message.channel.id);
      activeSessions.delete(message.channel.id);
      return message.reply("🏁 Đã kết thúc và đóng chiến dịch D&D ở kênh này.");
    }

    return message.reply("❓ Không rõ lệnh con. Gõ `midnd help` để xem hướng dẫn D&D.");
  },
};

