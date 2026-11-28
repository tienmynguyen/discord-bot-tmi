const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
} = require("discord.js");
const {
  BALLS,
  GYM_LEADERS,
  ITEMS,
  MOVES,
  POKEMON_LIST,
  RARITY_INFO,
  TYPE_EMOJI,
  findSpeciesByQuery,
  getAnimatedUrl,
  getSpecies,
  getSpriteUrl,
  rollWildSpecies,
} = require("../../pokemon/data");
const {
  addPokemonXp,
  calcStats,
  canMegaEvolve,
  createPokemonInstance,
  getBattleTeam,
  getPartner,
  getPokeRankTitle,
  getTopTrainers,
  getTrainer,
  saveTrainer,
  xpForNextLevel,
} = require("../../pokemon/db");
const { createFighter, executeAttack, renderHpBar } = require("../../pokemon/battle");
const { addBalance, getBalance, trackStat } = require("../../economy/db");

const HUNT_COOLDOWN_MS = 12000;
const DAILY_COOLDOWN_MS = 20 * 60 * 60 * 1000;
const activeBattles = new Set();

function formatTypes(types) {
  return types.map((t) => `${TYPE_EMOJI[t] || ""} ${t}`).join(" / ");
}

function formatPokemonLine(pkm, idx, partnerUid, teamUids = []) {
  const sp = getSpecies(pkm.dexId);
  const star = pkm.uid === partnerUid ? "⭐ " : "";
  const inTeam = teamUids.includes(pkm.uid) ? " `[3v3]`" : "";
  const shiny = pkm.shiny ? "✨ " : "";
  return `${star}${shiny}**#${idx + 1} ${sp?.name || pkm.dexId}** — Lv.${pkm.level} (IV ${pkm.iv}/31)${inTeam}`;
}

async function handleStart(message) {
  const userId = message.author.id;
  const trainer = await getTrainer(userId);
  if (trainer.starterPicked && trainer.pokemon.length > 0) {
    const partner = getPartner(trainer);
    const sp = getSpecies(partner.dexId);
    return message.reply(
      `🎒 Bạn đã chọn Pokémon khởi đầu rồi! Đồng hành hiện tại: **${partner.shiny ? "✨ " : ""}${sp?.name}** (Lv.${partner.level}).\nDùng \`/poke hunt\` để đi săn hoặc \`/poke bag\` để xem túi!`
    );
  }

  const embed = new EmbedBuilder()
    .setColor(0xfacc15)
    .setTitle("🎒 CHÀO MỪNG ĐẾN VỚI THẾ GIỚI POKÉMON!")
    .setDescription(
      "Hãy chọn **Pokémon đồng hành đầu tiên** của bạn bên dưới!\n\n" +
        "🌿 **Bulbasaur** (Cỏ / Độc) — Trâu bò, hồi phục bền bỉ\n" +
        "🔥 **Charmander** (Lửa) — Sát thương cao, tiến hóa Mega Charizard X\n" +
        "💧 **Squirtle** (Nước) — Giáp dày, tiến hóa Mega Blastoise\n" +
        "⚡ **Pikachu** (Điện) — Tốc độ cực nhanh, dồn sát thương"
    )
    .setThumbnail(getAnimatedUrl(25, false))
    .setImage(getSpriteUrl(25, false))
    .setFooter({ text: "Tặng kèm 8 Poké Ball, 2 Great Ball, 1 Rare Candy & 2 Hyper Potion!" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`pkstart_${userId}_1`).setLabel("Bulbasaur").setEmoji("🌿").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`pkstart_${userId}_4`).setLabel("Charmander").setEmoji("🔥").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(`pkstart_${userId}_7`).setLabel("Squirtle").setEmoji("💧").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`pkstart_${userId}_25`).setLabel("Pikachu").setEmoji("⚡").setStyle(ButtonStyle.Secondary)
  );

  const msg = await message.reply({ embeds: [embed], components: [row] });
  const collector = msg.createMessageComponentCollector({
    filter: (i) => i.user.id === userId && i.customId.startsWith(`pkstart_${userId}_`),
    time: 45000,
    max: 1,
  });

  collector.on("collect", async (i) => {
    await i.deferUpdate().catch(() => {});
    const dexId = Number(i.customId.split("_").pop());
    const sp = getSpecies(dexId);
    if (!sp) return;
    const shiny = Math.random() < 0.03;
    const starter = createPokemonInstance(dexId, 5, shiny, 22);
    trainer.starterPicked = true;
    trainer.pokemon.push(starter);
    trainer.partnerUid = starter.uid;
    if (!trainer.pokedex.includes(dexId)) trainer.pokedex.push(dexId);
    await saveTrainer(trainer);

    const doneEmbed = new EmbedBuilder()
      .setColor(0x22c55e)
      .setTitle(`🎉 Chúc mừng! Bạn đã chọn ${shiny ? "✨ SHINY " : ""}${sp.name}!`)
      .setDescription(
        `• Hệ: ${formatTypes(sp.types)}\n` +
          `• Cấp độ: **Lv.5** | IV: **22/31**\n` +
          `• Hành trang: **8x 🔴 Poké Ball**, **2x 🔵 Great Ball**, **1x 🍬 Rare Candy**, **2x 🧪 Hyper Potion**\n\n` +
          `👉 Dùng \`/poke hunt\` để đi săn hoặc \`/poke battle\` để khiêu chiến Gym!`
      )
      .setThumbnail(getAnimatedUrl(sp, shiny))
      .setImage(getSpriteUrl(dexId, shiny));

    await i.editReply({ embeds: [doneEmbed], components: [] }).catch(() => msg.edit({ embeds: [doneEmbed], components: [] }).catch(() => {}));
  });

  collector.on("end", (col) => {
    if (col.size === 0) msg.edit({ components: [] }).catch(() => {});
  });
}

async function handleHunt(message) {
  const userId = message.author.id;
  const trainer = await getTrainer(userId);
  if (!trainer.starterPicked || trainer.pokemon.length === 0) {
    return message.reply("🎒 Bạn chưa có Pokémon đồng hành! Hãy dùng `/poke start` trước nhé.");
  }

  const now = Date.now();
  const wait = trainer.lastHunt + HUNT_COOLDOWN_MS - now;
  if (wait > 0) {
    return message.reply(`⏳ Bạn đang nghỉ ngơi sau chuyến đi săn. Quay lại sau **${Math.ceil(wait / 1000)}s** nhé!`);
  }
  trainer.lastHunt = now;
  await saveTrainer(trainer);

  const species = rollWildSpecies();
  const partner = getPartner(trainer);
  const wildLevel = Math.max(3, Math.min(65, (partner?.level || 5) + Math.floor(Math.random() * 5) - 2));
  const shiny = Math.random() < 0.025;
  const iv = Math.floor(Math.random() * 32);
  const rar = RARITY_INFO[species.rarity] || RARITY_INFO.common;

  let wildHpRatio = 1.0;
  const buildEncounterEmbed = (statusText = null, ballImg = null) =>
    new EmbedBuilder()
      .setColor(shiny ? 0xfacc15 : rar.color)
      .setTitle(`${shiny ? "✨ SHINY " : ""}${species.name} hoang dã xuất hiện!`)
      .setDescription(
        `${statusText ? `${statusText}\n\n` : ""}` +
          `• Độ hiếm: **${rar.label}**\n` +
          `• Hệ: ${formatTypes(species.types)}\n` +
          `• Cấp độ: **Lv.${wildLevel}** | Máu hoang dã: **${Math.round(wildHpRatio * 100)}%**`
      )
      .setThumbnail(ballImg || getSpriteUrl(species.id, shiny))
      .setImage(getAnimatedUrl(species, shiny))
      .setFooter({
        text: `Bóng: 🔴 ${trainer.balls.pokeball} | 🔵 ${trainer.balls.greatball} | 🟡 ${trainer.balls.ultraball} | 🟣 ${trainer.balls.masterball}`,
      });

  const prefix = `pkhunt_${userId}_${Date.now()}`;
  const buildButtons = () =>
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${prefix}_pokeball`)
        .setLabel(`Poké (${trainer.balls.pokeball})`)
        .setEmoji("🔴")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(trainer.balls.pokeball <= 0),
      new ButtonBuilder()
        .setCustomId(`${prefix}_greatball`)
        .setLabel(`Great (${trainer.balls.greatball})`)
        .setEmoji("🔵")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(trainer.balls.greatball <= 0),
      new ButtonBuilder()
        .setCustomId(`${prefix}_ultraball`)
        .setLabel(`Ultra (${trainer.balls.ultraball})`)
        .setEmoji("🟡")
        .setStyle(ButtonStyle.Success)
        .setDisabled(trainer.balls.ultraball <= 0),
      new ButtonBuilder()
        .setCustomId(`${prefix}_masterball`)
        .setLabel(`Master (${trainer.balls.masterball})`)
        .setEmoji("🟣")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(trainer.balls.masterball <= 0),
      new ButtonBuilder()
        .setCustomId(`${prefix}_weaken`)
        .setLabel("Đánh yếu")
        .setEmoji("⚔️")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(wildHpRatio <= 0.25)
    );

  const msg = await message.reply({ embeds: [buildEncounterEmbed()], components: [buildButtons()] });

  let huntBusy = false;
  const collector = msg.createMessageComponentCollector({
    filter: (i) => i.user.id === userId && i.customId.startsWith(prefix),
    time: 35000,
  });

  collector.on("collect", async (i) => {
    if (huntBusy) {
      return i.deferUpdate().catch(() => {});
    }
    const action = i.customId.slice(prefix.length + 1);

    if (action === "weaken") {
      wildHpRatio = Math.max(0.2, wildHpRatio - 0.35);
      await i.update({
        embeds: [buildEncounterEmbed(`⚔️ **${getSpecies(partner.dexId)?.name}** đã làm **${species.name}** yếu đi! Tỉ lệ bắt tăng mạnh!`)],
        components: [buildButtons()],
      }).catch(() => {});
      return;
    }

    const ball = BALLS[action];
    if (!ball || (trainer.balls[action] || 0) <= 0) {
      return i.reply({ content: "❌ Bạn không còn loại bóng này!", flags: 64 }).catch(() => {});
    }

    huntBusy = true;
    await i.deferUpdate().catch(() => {});

    try {
      trainer.balls[action] -= 1;
      const hpBonus = 2 - wildHpRatio;
      const chance = action === "masterball" ? 1.0 : Math.min(0.95, species.catchRate * ball.mult * hpBonus);
      const caught = Math.random() <= chance;

      if (caught) {
        const newPkm = createPokemonInstance(species.id, wildLevel, shiny, iv);
        trainer.pokemon.push(newPkm);
        const isNewDex = !trainer.pokedex.includes(species.id);
        if (isNewDex) trainer.pokedex.push(species.id);

        const xpRes = addPokemonXp(trainer, partner, 20 + wildLevel);
        await saveTrainer(trainer);
        await addBalance(userId, 20);
        await trackStat(userId, "gamesPlayed", 1);

        let extra = "";
        if (isNewDex) extra += "\n📖 **Đã mở khóa mục Pokédex mới!**";
        if (xpRes.leveledUp) extra += `\n⬆️ Đồng hành tăng lên **Lv.${partner.level}**!`;
        if (xpRes.evolvedTo) extra += `\n🌟 **${xpRes.evolvedFrom} đã tiến hóa thành ${xpRes.evolvedTo}!**`;

        const winEmbed = new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle(`🎉 BẮT THÀNH CÔNG ${shiny ? "✨ SHINY " : ""}${species.name}!`)
          .setDescription(
            `Đã dùng **${ball.name}**!\n` +
              `• Cấp: **Lv.${wildLevel}** | IV: **${iv}/31**\n` +
              `• Phần thưởng: **+20 Xu**${extra}`
          )
          .setThumbnail(ball.img)
          .setImage(getSpriteUrl(species.id, shiny));

        await i.editReply({ embeds: [winEmbed], components: [] }).catch(() => msg.edit({ embeds: [winEmbed], components: [] }).catch(() => {}));
        collector.stop("caught");
      } else {
        await saveTrainer(trainer);
        const escaped = Math.random() < 0.28;
        if (escaped) {
          const escEmbed = new EmbedBuilder()
            .setColor(0xef4444)
            .setTitle(`💨 ${species.name} đã thoát khỏi ${ball.name} và chạy mất!`)
            .setThumbnail(ball.img)
            .setImage(getSpriteUrl(species.id, shiny));
          await i.editReply({ embeds: [escEmbed], components: [] }).catch(() => msg.edit({ embeds: [escEmbed], components: [] }).catch(() => {}));
          collector.stop("escaped");
        } else {
          const retryPayload = {
            embeds: [buildEncounterEmbed(`💥 **${species.name}** bật ra khỏi **${ball.name}**! Hãy thử ném lại hoặc đánh yếu nó!`, ball.img)],
            components: [buildButtons()],
          };
          await i.editReply(retryPayload).catch(() => msg.edit(retryPayload).catch(() => {}));
        }
      }
    } finally {
      huntBusy = false;
    }
  });

  collector.on("end", (_, reason) => {
    if (reason === "time") {
      msg.edit({ content: `💨 **${species.name}** đã bỏ đi vì bạn đứng nhìn quá lâu!`, components: [] }).catch(() => {});
    }
  });
}

async function handleBag(message) {
  const userId = message.author.id;
  const trainer = await getTrainer(userId);
  if (!trainer.pokemon.length) {
    return message.reply("🎒 Túi của bạn chưa có Pokémon nào! Hãy dùng `/poke start` để nhận Pokémon đầu tiên.");
  }

  let currentUid = getPartner(trainer).uid;

  const buildBagEmbed = () => {
    const chosen = trainer.pokemon.find((p) => p.uid === currentUid) || getPartner(trainer);
    const sp = getSpecies(chosen.dexId);
    const st = calcStats(sp, chosen.level, chosen.iv, chosen.shiny);
    const reqXp = xpForNextLevel(chosen.level);
    const megaId = canMegaEvolve(sp.id);

    const activeTeam = getBattleTeam(trainer);
    const activeTeamUids = activeTeam.map((x) => x.uid);
    const listText = trainer.pokemon
      .slice(0, 15)
      .map((p, idx) => formatPokemonLine(p, idx, trainer.partnerUid, activeTeamUids))
      .join("\n");

    return new EmbedBuilder()
      .setColor(0x38bdf8)
      .setTitle(`🎒 TÚI POKÉMON — ${message.author.username}`)
      .setDescription(
        `🏅 **Rank:** ${getPokeRankTitle(trainer.elo)} (\`${trainer.elo} Elo\`) | 🎖️ Huy hiệu: **${trainer.badges}/8** | 📖 Pokédex: **${trainer.pokedex.length}/${POKEMON_LIST.length}**\n` +
          `🎱 **Bóng:** 🔴 ${trainer.balls.pokeball} | 🔵 ${trainer.balls.greatball} | 🟡 ${trainer.balls.ultraball} | 🟣 ${trainer.balls.masterball}\n` +
          `🎒 **Vật phẩm:** 🍬 Rare Candy: \`${trainer.items.rare_candy}\` | 🧪 Hyper Potion: \`${trainer.items.hyper_potion}\` | 💎 Mega Stone: \`${trainer.items.mega_stone}\`\n\n` +
          `**📋 Danh sách (${trainer.pokemon.length} Pokémon${trainer.pokemon.length > 15 ? ", 15 đầu" : ""}):**\n${listText}`
      )
      .addFields({
        name: `🔍 Đang xem: ${chosen.shiny ? "✨ " : ""}${sp.name} (Lv.${chosen.level})`,
        value:
          `Hệ: ${formatTypes(sp.types)} | XP: \`${chosen.xp}/${reqXp}\` | IV: \`${chosen.iv}/31\`\n` +
          `❤️ HP: \`${st.maxHp}\` • ⚔️ ATK: \`${st.atk}\` • 🛡️ DEF: \`${st.def}\` • ⚡ SPD: \`${st.spd}\`\n` +
          `Chiêu: ${sp.moves.map((m) => `\`${MOVES[m]?.name || m}\``).join(", ")}` +
          (megaId ? `\n💎 *Có thể Tiến hóa Mega thành **${getSpecies(megaId)?.name}**!*` : ""),
        inline: false,
      })
      .setThumbnail(getSpriteUrl(sp.id, chosen.shiny))
      .setImage(getAnimatedUrl(sp, chosen.shiny));
  };

  const prefix = `pkbag_${userId}_${Date.now()}`;

  const buildComponents = () => {
    const chosen = trainer.pokemon.find((p) => p.uid === currentUid) || getPartner(trainer);
    const megaId = canMegaEvolve(chosen.dexId);

    const opts = trainer.pokemon.slice(0, 25).map((p, idx) => {
      const sp = getSpecies(p.dexId);
      return {
        label: `#${idx + 1} ${p.shiny ? "✨ " : ""}${sp?.name || p.dexId} (Lv.${p.level})`,
        description: `IV ${p.iv}/31${p.uid === trainer.partnerUid ? " • Đang đồng hành" : ""}`,
        value: p.uid,
        default: p.uid === currentUid,
      };
    });

    const row1 = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`${prefix}_select`)
        .setPlaceholder("Chọn Pokémon để xem hoặc thao tác...")
        .addOptions(opts)
    );

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${prefix}_partner`)
        .setLabel("Đồng hành")
        .setEmoji("⭐")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(currentUid === trainer.partnerUid),
      new ButtonBuilder()
        .setCustomId(`${prefix}_squad`)
        .setLabel((trainer.teamUids || []).includes(currentUid) ? "Rời đội 3v3" : "Vào đội 3v3")
        .setEmoji("🧩")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`${prefix}_candy`)
        .setLabel(`Rare Candy (${trainer.items.rare_candy})`)
        .setEmoji("🍬")
        .setStyle(ButtonStyle.Success)
        .setDisabled((trainer.items.rare_candy || 0) <= 0 || chosen.level >= 100),
      new ButtonBuilder()
        .setCustomId(`${prefix}_mega`)
        .setLabel(`Tiến hóa Mega (${trainer.items.mega_stone})`)
        .setEmoji("💎")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(!megaId || (trainer.items.mega_stone || 0) <= 0),
      new ButtonBuilder()
        .setCustomId(`${prefix}_release`)
        .setLabel("Phóng thích (+30g)")
        .setEmoji("🕊️")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(trainer.pokemon.length <= 1)
    );

    return [row1, row2];
  };

  const msg = await message.reply({ embeds: [buildBagEmbed()], components: buildComponents() });
  const collector = msg.createMessageComponentCollector({
    filter: (i) => i.user.id === userId && i.customId.startsWith(prefix),
    time: 60000,
  });

  collector.on("collect", async (i) => {
    const action = i.customId.slice(prefix.length + 1);
    const chosen = trainer.pokemon.find((p) => p.uid === currentUid);

    if (action === "select") {
      currentUid = i.values[0];
      return i.update({ embeds: [buildBagEmbed()], components: buildComponents() }).catch(() => {});
    }
    if (action === "partner") {
      await i.deferUpdate().catch(() => {});
      trainer.partnerUid = currentUid;
      await saveTrainer(trainer);
      const payload = { content: "⭐ Đã đổi Pokémon đồng hành!", embeds: [buildBagEmbed()], components: buildComponents() };
      return i.editReply(payload).catch(() => msg.edit(payload).catch(() => {}));
    }
    if (action === "squad") {
      await i.deferUpdate().catch(() => {});
      trainer.teamUids = trainer.teamUids || [];
      const existsIdx = trainer.teamUids.indexOf(currentUid);
      let note = "";
      if (existsIdx >= 0) {
        trainer.teamUids.splice(existsIdx, 1);
        note = "🧩 Đã đưa Pokémon này ra khỏi danh sách chọn 3v3.";
      } else {
        if (trainer.teamUids.length >= 3) trainer.teamUids.shift();
        trainer.teamUids.push(currentUid);
        note = `🧩 Đã thêm vào đội hình 3v3 (${trainer.teamUids.length}/3)!`;
      }
      await saveTrainer(trainer);
      const payload = { content: note, embeds: [buildBagEmbed()], components: buildComponents() };
      return i.editReply(payload).catch(() => msg.edit(payload).catch(() => {}));
    }
    if (action === "candy" && chosen) {
      if ((trainer.items.rare_candy || 0) <= 0) {
        return i.reply({ content: "❌ Bạn không có Rare Candy!", flags: 64 }).catch(() => {});
      }
      await i.deferUpdate().catch(() => {});
      trainer.items.rare_candy -= 1;
      const req = xpForNextLevel(chosen.level);
      const res = addPokemonXp(trainer, chosen, req);
      await saveTrainer(trainer);
      const sp = getSpecies(chosen.dexId);
      const note = res.evolvedTo
        ? `🌟 **${res.evolvedFrom} đã tiến hóa thành ${res.evolvedTo} (Lv.${chosen.level})!**`
        : `🍬 **${sp?.name}** đã tăng lên **Lv.${chosen.level}**!`;
      const payload = { content: note, embeds: [buildBagEmbed()], components: buildComponents() };
      return i.editReply(payload).catch(() => msg.edit(payload).catch(() => {}));
    }
    if (action === "mega" && chosen) {
      const megaId = canMegaEvolve(chosen.dexId);
      if (!megaId || (trainer.items.mega_stone || 0) <= 0) {
        return i.reply({ content: "❌ Không đủ Mega Stone hoặc Pokémon này chưa hỗ trợ Mega!", flags: 64 }).catch(() => {});
      }
      await i.deferUpdate().catch(() => {});
      const oldName = getSpecies(chosen.dexId)?.name;
      const newSp = getSpecies(megaId);
      trainer.items.mega_stone -= 1;
      chosen.dexId = megaId;
      if (!trainer.pokedex.includes(megaId)) trainer.pokedex.push(megaId);
      await saveTrainer(trainer);
      const payload = {
        content: `💎🔥 **${oldName} đã TIẾN HÓA MEGA thành ${newSp?.name}!**`,
        embeds: [buildBagEmbed()],
        components: buildComponents(),
      };
      return i.editReply(payload).catch(() => msg.edit(payload).catch(() => {}));
    }
    if (action === "release" && chosen) {
      if (trainer.pokemon.length <= 1) {
        return i.reply({ content: "❌ Phải giữ lại ít nhất 1 Pokémon!", flags: 64 }).catch(() => {});
      }
      await i.deferUpdate().catch(() => {});
      const idx = trainer.pokemon.findIndex((p) => p.uid === currentUid);
      const removed = trainer.pokemon.splice(idx, 1)[0];
      if (trainer.partnerUid === removed.uid) trainer.partnerUid = trainer.pokemon[0].uid;
      currentUid = trainer.partnerUid;
      await saveTrainer(trainer);
      await addBalance(userId, 30);
      const sp = getSpecies(removed.dexId);
      const payload = {
        content: `🕊️ Đã phóng thích **${sp?.name}** và nhận **+30 Xu**!`,
        embeds: [buildBagEmbed()],
        components: buildComponents(),
      };
      return i.editReply(payload).catch(() => msg.edit(payload).catch(() => {}));
    }
  });

  collector.on("end", () => msg.edit({ components: [] }).catch(() => {}));
}

async function handleShop(message, args) {
  const userId = message.author.id;
  const bal = await getBalance(userId);
  const allProducts = { ...BALLS, ...ITEMS };

  const buyKey = (args[0] || "").toLowerCase();
  const qty = Math.max(1, parseInt(args[1], 10) || 1);

  if (buyKey && allProducts[buyKey]) {
    const prod = allProducts[buyKey];
    const total = prod.price * qty;
    if (bal < total) {
      return message.reply(`❌ Bạn cần **${total} Xu** để mua ${qty}x ${prod.name} (hiện có **${bal} Xu**).`);
    }
    const trainer = await getTrainer(userId);
    await addBalance(userId, -total);
    if (BALLS[buyKey]) trainer.balls[buyKey] = (trainer.balls[buyKey] || 0) + qty;
    else trainer.items[buyKey] = (trainer.items[buyKey] || 0) + qty;
    await saveTrainer(trainer);
    return message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle(`✅ Đã mua ${qty}x ${prod.name}!`)
          .setDescription(`Tổng thanh toán: **-${total} Xu**`)
          .setThumbnail(prod.img),
      ],
    });
  }

  const ballLines = Object.values(BALLS)
    .map((b) => `• **${b.name}** — \`${b.price} Xu\` — ${b.desc}`)
    .join("\n");
  const itemLines = Object.values(ITEMS)
    .map((it) => `• **${it.name}** — \`${it.price} Xu\` — ${it.desc}`)
    .join("\n");

  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle("🛒 CỬA HÀNG POKÉ MART")
    .setThumbnail(BALLS.ultraball.img)
    .setDescription(
      `💰 Số dư của bạn: **${bal} Xu**\n\n` +
        `**🎱 Poké Balls:**\n${ballLines}\n\n` +
        `**🎒 Vật phẩm nâng cấp:**\n${itemLines}`
    )
    .setFooter({ text: "Bấm nút để mua nhanh 1 món hoặc gõ: mipoke shop <tên_vật_phẩm> [số_lượng]" });

  const prefix = `pkshop_${userId}_${Date.now()}`;
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`${prefix}_pokeball`).setLabel("Poké (50g)").setEmoji("🔴").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${prefix}_greatball`).setLabel("Great (150g)").setEmoji("🔵").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`${prefix}_ultraball`).setLabel("Ultra (350g)").setEmoji("🟡").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`${prefix}_masterball`).setLabel("Master (2500g)").setEmoji("🟣").setStyle(ButtonStyle.Danger)
  );
  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`${prefix}_hyper_potion`).setLabel("Potion (90g)").setEmoji("🧪").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${prefix}_rare_candy`).setLabel("Rare Candy (180g)").setEmoji("🍬").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`${prefix}_mega_stone`).setLabel("Mega Stone (1200g)").setEmoji("💎").setStyle(ButtonStyle.Primary)
  );

  const msg = await message.reply({ embeds: [embed], components: [row1, row2] });
  const collector = msg.createMessageComponentCollector({
    filter: (i) => i.user.id === userId && i.customId.startsWith(prefix),
    time: 45000,
  });

  collector.on("collect", async (i) => {
    const key = i.customId.slice(prefix.length + 1);
    const prod = allProducts[key];
    if (!prod) return;
    await i.deferReply({ flags: 64 }).catch(() => {});
    const curBal = await getBalance(userId);
    if (curBal < prod.price) {
      return i.editReply({ content: `❌ Không đủ **${prod.price} Xu** (hiện có ${curBal} Xu).` }).catch(() => {});
    }
    const trainer = await getTrainer(userId);
    await addBalance(userId, -prod.price);
    if (BALLS[key]) trainer.balls[key] = (trainer.balls[key] || 0) + 1;
    else trainer.items[key] = (trainer.items[key] || 0) + 1;
    await saveTrainer(trainer);
    await i.editReply({ content: `✅ Đã mua **1x ${prod.name}** (-${prod.price} Xu)!` }).catch(() => {});
  });

  collector.on("end", () => msg.edit({ components: [] }).catch(() => {}));
}

function teamDots(team, activeIdx) {
  return team
    .map((f, idx) => (f.hp <= 0 ? "💀" : idx === activeIdx ? "🔵" : "🟢"))
    .join(" ");
}

async function handleBattlePve(message) {
  const userId = message.author.id;
  if (activeBattles.has(userId)) {
    return message.reply("⚔️ Bạn đang ở trong một trận đấu rồi!");
  }
  const trainer = await getTrainer(userId);
  if (!trainer.starterPicked || !trainer.pokemon.length) {
    return message.reply("🎒 Bạn chưa có Pokémon đồng hành! Hãy dùng `/poke start` trước.");
  }

  activeBattles.add(userId);
  try {
    const teamInsts = getBattleTeam(trainer);
    const gymIdx = Math.min(trainer.badges || 0, GYM_LEADERS.length - 1);
    const gym = GYM_LEADERS[gymIdx];

    const playerTeam = teamInsts.map((inst) => createFighter(inst, message.author.username));
    const enemyTeam = gym.team.map((slot) =>
      createFighter(createPokemonInstance(slot.dexId, slot.level, false, 22), gym.name)
    );
    let pIdx = 0;
    let eIdx = 0;
    let logs = [`🏟️ **${gym.name}** tung ra **${enemyTeam[0].name}** (Lv.${enemyTeam[0].level})! (${enemyTeam.length}v${playerTeam.length})`];
    let potionsUsed = 0;

    const prefix = `pkpve_${userId}_${Date.now()}`;
    const buildBattleEmbed = (ended = false, won = false) => {
      const playerF = playerTeam[pIdx];
      const enemyF = enemyTeam[eIdx];
      return new EmbedBuilder()
        .setColor(ended ? (won ? 0x22c55e : 0xef4444) : 0x3b82f6)
        .setTitle(`⚔️ KHIÊU CHIẾN GYM ${playerTeam.length}v${enemyTeam.length} — ${gym.name}`)
        .setDescription(
          `👤 **Đội bạn:** ${teamDots(playerTeam, pIdx)}\n` +
            `🔹 **${playerF.name}** (Lv.${playerF.level} • ${formatTypes(playerF.types)})\n${renderHpBar(playerF.hp, playerF.maxHp)}\n\n` +
            `🤖 **Đội Gym:** ${teamDots(enemyTeam, eIdx)}\n` +
            `🔸 **${enemyF.name}** (Lv.${enemyF.level} • ${formatTypes(enemyF.types)})\n${renderHpBar(enemyF.hp, enemyF.maxHp)}\n\n` +
            `📜 **Diễn biến:**\n${logs.slice(-4).join("\n")}`
        )
        .setThumbnail(playerF.aniBack)
        .setImage(enemyF.ani);
    };

    const buildRows = () => {
      const playerF = playerTeam[pIdx];
      const row1 = new ActionRowBuilder();
      playerF.moves.forEach((m, idx) => {
        row1.addComponents(
          new ButtonBuilder()
            .setCustomId(`${prefix}_m_${idx}`)
            .setLabel(`${m.name} (${m.power})`)
            .setEmoji(TYPE_EMOJI[m.type] || "⚔️")
            .setStyle(ButtonStyle.Primary)
        );
      });
      const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${prefix}_potion`)
          .setLabel(`Hyper Potion (${trainer.items.hyper_potion || 0})`)
          .setEmoji("🧪")
          .setStyle(ButtonStyle.Success)
          .setDisabled((trainer.items.hyper_potion || 0) <= 0 || potionsUsed >= 2 || playerF.hp >= playerF.maxHp),
        new ButtonBuilder().setCustomId(`${prefix}_run`).setLabel("Rút lui").setEmoji("🏃").setStyle(ButtonStyle.Secondary)
      );

      const rows = [row1, row2];
      const switchOpts = playerTeam
        .map((f, idx) => ({ f, idx }))
        .filter((x) => x.idx !== pIdx && x.f.hp > 0)
        .map((x) => ({
          label: `🔄 Đổi sang ${x.f.name} (Lv.${x.f.level})`,
          description: `HP ${x.f.hp}/${x.f.maxHp} • ${x.f.types.join("/")}`,
          value: String(x.idx),
        }));
      if (switchOpts.length > 0) {
        rows.push(
          new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`${prefix}_switch`)
              .setPlaceholder("🔄 Đổi Pokémon khác (tốn 1 lượt)...")
              .addOptions(switchOpts)
          )
        );
      }
      return rows;
    };

    const msg = await message.reply({ embeds: [buildBattleEmbed()], components: buildRows() });

    const outcome = await new Promise((resolve) => {
      const collector = msg.createMessageComponentCollector({
        filter: (i) => i.user.id === userId && i.customId.startsWith(prefix),
        time: 120000,
      });

      collector.on("collect", async (i) => {
        const rest = i.customId.slice(prefix.length + 1);
        if (rest === "run") {
          await i.update({ content: "🏃 Bạn đã rút lui khỏi trận đấu Gym.", components: [] }).catch(() => {});
          collector.stop("run");
          return resolve("run");
        }

        let playerF = playerTeam[pIdx];
        let enemyF = enemyTeam[eIdx];

        if (rest === "switch") {
          const nextIdx = Number(i.values[0]);
          if (!playerTeam[nextIdx] || playerTeam[nextIdx].hp <= 0) {
            return i.reply({ content: "❌ Pokémon này đã gục!", flags: 64 }).catch(() => {});
          }
          pIdx = nextIdx;
          playerF = playerTeam[pIdx];
          logs.push(`🔄 Bạn thu hồi và tung ra **${playerF.name}**!`);
          const eMove = enemyF.moves[Math.floor(Math.random() * enemyF.moves.length)];
          const eRes = executeAttack(enemyF, playerF, eMove);
          logs.push(eRes.log);
        } else if (rest === "potion") {
          if ((trainer.items.hyper_potion || 0) <= 0 || potionsUsed >= 2) {
            return i.reply({ content: "❌ Không thể dùng thêm Hyper Potion!", flags: 64 }).catch(() => {});
          }
          trainer.items.hyper_potion -= 1;
          potionsUsed += 1;
          const heal = Math.round(playerF.maxHp * 0.55);
          playerF.hp = Math.min(playerF.maxHp, playerF.hp + heal);
          logs.push(`🧪 Bạn dùng **Hyper Potion** hồi **+${heal} HP** cho ${playerF.name}!`);
          const eMove = enemyF.moves[Math.floor(Math.random() * enemyF.moves.length)];
          const eRes = executeAttack(enemyF, playerF, eMove);
          logs.push(eRes.log);
        } else {
          const moveIdx = Number(rest.split("_")[1]);
          const pMove = playerF.moves[moveIdx] || playerF.moves[0];
          const eMove = enemyF.moves[Math.floor(Math.random() * enemyF.moves.length)];

          const turnOrder =
            playerF.stats.spd >= enemyF.stats.spd
              ? [
                  { a: playerF, d: enemyF, m: pMove },
                  { a: enemyF, d: playerF, m: eMove },
                ]
              : [
                  { a: enemyF, d: playerF, m: eMove },
                  { a: playerF, d: enemyF, m: pMove },
                ];

          for (const step of turnOrder) {
            if (step.a.hp <= 0 || step.d.hp <= 0) break;
            const res = executeAttack(step.a, step.d, step.m);
            logs.push(res.log);
          }
        }

        // Handle KO & auto-advance next alive Pokemon
        if (enemyF.hp <= 0) {
          logs.push(`💥 **${enemyF.name}** đã bị hạ gục!`);
          const nextEnemy = enemyTeam.findIndex((f) => f.hp > 0);
          if (nextEnemy < 0) {
            await i.update({ embeds: [buildBattleEmbed(true, true)], components: [] }).catch(() => {});
            collector.stop("finished");
            return resolve("win");
          }
          eIdx = nextEnemy;
          logs.push(`🏟️ **${gym.name}** tung ra **${enemyTeam[eIdx].name}** (Lv.${enemyTeam[eIdx].level})!`);
        }

        if (playerF.hp <= 0) {
          logs.push(`💀 **${playerF.name}** đã gục ngã!`);
          const nextPlayer = playerTeam.findIndex((f) => f.hp > 0);
          if (nextPlayer < 0) {
            await i.update({ embeds: [buildBattleEmbed(true, false)], components: [] }).catch(() => {});
            collector.stop("finished");
            return resolve("lose");
          }
          pIdx = nextPlayer;
          logs.push(`🔄 Bạn tung ra **${playerTeam[pIdx].name}** (Lv.${playerTeam[pIdx].level})!`);
        }

        await i.update({ embeds: [buildBattleEmbed()], components: buildRows() }).catch(() => {});
      });

      collector.on("end", (_, reason) => {
        if (reason === "time") resolve("timeout");
      });
    });

    if (outcome === "win") {
      const firstBadge = trainer.badges <= gymIdx;
      if (firstBadge) trainer.badges = gymIdx + 1;
      trainer.wins += 1;
      trainer.elo += 15;
      const evoNotes = [];
      const perMonXp = Math.max(25, Math.round(gym.rewardXp / teamInsts.length));
      for (const inst of teamInsts) {
        const xpRes = addPokemonXp(trainer, inst, perMonXp);
        if (xpRes.evolvedTo) evoNotes.push(`🌟 **${xpRes.evolvedFrom} đã tiến hóa thành ${xpRes.evolvedTo}!**`);
      }
      await saveTrainer(trainer);
      await addBalance(userId, gym.rewardXu);
      await trackStat(userId, "gamesPlayed", 1);
      await trackStat(userId, "gamesWon", 1);

      let note = `🏆 **CHIẾN THẮNG ${gym.name}!**\n• Nhận: **+${gym.rewardXu} Xu**, **+${gym.rewardXp} XP** (chia đều đội hình), **+15 Elo**`;
      if (firstBadge) note += `\n🎖️ Mở khóa **${gym.badge}** (${trainer.badges}/${GYM_LEADERS.length})!`;
      if (evoNotes.length) note += `\n${evoNotes.join("\n")}`;
      await msg.edit({ content: note });
    } else if (outcome === "lose") {
      trainer.losses += 1;
      trainer.elo = Math.max(600, trainer.elo - 8);
      addPokemonXp(trainer, teamInsts[0], Math.round(gym.rewardXp * 0.25));
      await saveTrainer(trainer);
      await msg.edit({ content: `💥 Cả đội đã thất bại trước **${gym.name}**! Hãy dùng Rare Candy hoặc săn thêm Pokémon để đủ đội 3v3 mạnh mẽ.` });
    } else {
      await saveTrainer(trainer);
    }
  } finally {
    activeBattles.delete(userId);
  }
}

async function handlePvp(message, targetUser, betAmount = 0) {
  const p1Id = message.author.id;
  if (!targetUser || targetUser.bot || targetUser.id === p1Id) {
    return message.reply("❌ Hãy tag một người chơi hợp lệ để thách đấu PvP! (VD: `/poke pvp user:@Bạn`)");
  }
  const p2Id = targetUser.id;
  if (activeBattles.has(p1Id) || activeBattles.has(p2Id)) {
    return message.reply("⏳ Một trong hai người đang ở trong trận đấu Pokémon khác!");
  }

  const t1 = await getTrainer(p1Id);
  const t2 = await getTrainer(p2Id);
  if (!t1.starterPicked || !t1.pokemon.length) {
    return message.reply("🎒 Bạn chưa có Pokémon! Dùng `/poke start` trước.");
  }
  if (!t2.starterPicked || !t2.pokemon.length) {
    return message.reply(`🎒 <@${p2Id}> chưa chọn Pokémon khởi đầu (\`/poke start\`)!`);
  }

  if (betAmount > 0) {
    const b1 = await getBalance(p1Id);
    const b2 = await getBalance(p2Id);
    if (b1 < betAmount) return message.reply(`❌ Bạn không đủ ${betAmount} Xu để cược.`);
    if (b2 < betAmount) return message.reply(`❌ <@${p2Id}> không đủ ${betAmount} Xu để nhận kèo.`);
  }

  const invitePrefix = `pkpvp_inv_${p1Id}_${Date.now()}`;
  const invRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`${invitePrefix}_accept`).setLabel("Chấp nhận").setEmoji("⚔️").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`${invitePrefix}_decline`).setLabel("Từ chối").setEmoji("❌").setStyle(ButtonStyle.Danger)
  );

  const msg = await message.reply({
    content: `⚔️ <@${p2Id}>, bạn nhận được lời thách đấu Pokémon PvP từ <@${p1Id}>${betAmount > 0 ? ` (Cược **${betAmount} Xu**)` : ""}!`,
    components: [invRow],
  });

  const accepted = await new Promise((resolve) => {
    const col = msg.createMessageComponentCollector({
      filter: (i) => i.user.id === p2Id && i.customId.startsWith(invitePrefix),
      time: 30000,
      max: 1,
    });
    col.on("collect", async (i) => {
      const act = i.customId.split("_").pop();
      await i.deferUpdate().catch(() => {});
      resolve(act === "accept");
    });
    col.on("end", (c) => {
      if (c.size === 0) resolve(false);
    });
  });

  if (!accepted) {
    return msg.edit({ content: "❌ Lời thách đấu PvP đã bị từ chối hoặc hết hạn.", components: [] });
  }

  activeBattles.add(p1Id);
  activeBattles.add(p2Id);
  if (betAmount > 0) {
    await addBalance(p1Id, -betAmount);
    await addBalance(p2Id, -betAmount);
  }

  try {
    const team1 = getBattleTeam(t1).map((inst) => createFighter(inst, message.author.username));
    const team2 = getBattleTeam(t2).map((inst) => createFighter(inst, targetUser.username));
    let i1 = 0;
    let i2 = 0;
    const logs = [`⚔️ Trận đấu PvP ${team1.length}v${team2.length}: **${team1[0].name}** vs **${team2[0].name}**!`];

    let turnOwner = team1[0].stats.spd >= team2[0].stats.spd ? p1Id : p2Id;
    const prefix = `pkpvp_${p1Id}_${Date.now()}`;

    const buildPvpEmbed = () => {
      const f1 = team1[i1];
      const f2 = team2[i2];
      const activeF = turnOwner === p1Id ? f1 : f2;
      const waitF = turnOwner === p1Id ? f2 : f1;
      return new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle(`⚔️ POKÉMON PvP ${team1.length}v${team2.length}: ${message.author.username} vs ${targetUser.username}`)
        .setDescription(
          `👤 **${f1.ownerName}** ${teamDots(team1, i1)} — **${f1.name}** (Lv.${f1.level})\n${renderHpBar(f1.hp, f1.maxHp)}\n\n` +
            `👤 **${f2.ownerName}** ${teamDots(team2, i2)} — **${f2.name}** (Lv.${f2.level})\n${renderHpBar(f2.hp, f2.maxHp)}\n\n` +
            `🎯 **Lượt của:** <@${turnOwner}>\n\n` +
            `📜 **Diễn biến:**\n${logs.slice(-4).join("\n")}`
        )
        .setThumbnail(activeF.aniBack)
        .setImage(waitF.ani);
    };

    const buildPvpRows = () => {
      const activeTeam = turnOwner === p1Id ? team1 : team2;
      const activeIdx = turnOwner === p1Id ? i1 : i2;
      const activeFighter = activeTeam[activeIdx];
      const row1 = new ActionRowBuilder();
      activeFighter.moves.forEach((m, idx) => {
        row1.addComponents(
          new ButtonBuilder()
            .setCustomId(`${prefix}_m_${idx}`)
            .setLabel(`${m.name} (${m.power})`)
            .setEmoji(TYPE_EMOJI[m.type] || "⚔️")
            .setStyle(ButtonStyle.Primary)
        );
      });
      const rows = [row1];
      const switchOpts = activeTeam
        .map((f, idx) => ({ f, idx }))
        .filter((x) => x.idx !== activeIdx && x.f.hp > 0)
        .map((x) => ({
          label: `🔄 Đổi sang ${x.f.name} (Lv.${x.f.level})`,
          description: `HP ${x.f.hp}/${x.f.maxHp}`,
          value: String(x.idx),
        }));
      if (switchOpts.length > 0) {
        rows.push(
          new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`${prefix}_switch`)
              .setPlaceholder("🔄 Đổi Pokémon khác (tốn 1 lượt)...")
              .addOptions(switchOpts)
          )
        );
      }
      return rows;
    };

    await msg.edit({ content: null, embeds: [buildPvpEmbed()], components: buildPvpRows() });

    const winnerId = await new Promise((resolve) => {
      const col = msg.createMessageComponentCollector({
        filter: (i) => i.customId.startsWith(prefix) && (i.user.id === p1Id || i.user.id === p2Id),
        time: 120000,
      });

      col.on("collect", async (i) => {
        if (i.user.id !== turnOwner) {
          return i.reply({ content: "⏳ Chưa tới lượt của bạn!", flags: 64 }).catch(() => {});
        }
        const rest = i.customId.slice(prefix.length + 1);
        if (rest === "switch") {
          const nextIdx = Number(i.values[0]);
          if (turnOwner === p1Id) {
            i1 = nextIdx;
            logs.push(`🔄 **${message.author.username}** đổi sang **${team1[i1].name}**!`);
          } else {
            i2 = nextIdx;
            logs.push(`🔄 **${targetUser.username}** đổi sang **${team2[i2].name}**!`);
          }
        } else {
          const moveIdx = Number(rest.split("_").pop());
          const attacker = turnOwner === p1Id ? team1[i1] : team2[i2];
          const defender = turnOwner === p1Id ? team2[i2] : team1[i1];
          const move = attacker.moves[moveIdx] || attacker.moves[0];

          const res = executeAttack(attacker, defender, move);
          logs.push(res.log);

          if (defender.hp <= 0) {
            logs.push(`💀 **${defender.name}** đã gục ngã!`);
            const defTeam = turnOwner === p1Id ? team2 : team1;
            const nextDef = defTeam.findIndex((f) => f.hp > 0);
            if (nextDef < 0) {
              await i.update({ embeds: [buildPvpEmbed()], components: [] }).catch(() => {});
              col.stop("ko");
              return resolve(turnOwner);
            }
            if (turnOwner === p1Id) i2 = nextDef;
            else i1 = nextDef;
            logs.push(`🔄 Tung ra **${defTeam[nextDef].name}** (Lv.${defTeam[nextDef].level})!`);
          }
        }

        turnOwner = turnOwner === p1Id ? p2Id : p1Id;
        await i.update({ embeds: [buildPvpEmbed()], components: buildPvpRows() }).catch(() => {});
      });

      col.on("end", (_, reason) => {
        if (reason !== "ko") resolve(null);
      });
    });

    if (!winnerId) {
      if (betAmount > 0) {
        await addBalance(p1Id, betAmount);
        await addBalance(p2Id, betAmount);
      }
      return msg.edit({ content: "⏰ Trận PvP hết thời gian! Đã hoàn tiền cược.", components: [] });
    }

    const loserId = winnerId === p1Id ? p2Id : p1Id;
    const winTrainer = winnerId === p1Id ? t1 : t2;
    const loseTrainer = winnerId === p1Id ? t2 : t1;
    winTrainer.wins += 1;
    winTrainer.elo += 24;
    loseTrainer.losses += 1;
    loseTrainer.elo = Math.max(600, loseTrainer.elo - 18);
    addPokemonXp(winTrainer, getPartner(winTrainer), 65);
    await saveTrainer(winTrainer);
    await saveTrainer(loseTrainer);

    const prize = betAmount > 0 ? betAmount * 2 : 60;
    await addBalance(winnerId, prize);

    await msg.edit({
      content: `🏆 <@${winnerId}> đã giành chiến thắng PvP trước <@${loserId}>! Nhận **+${prize} Xu** & **+24 Elo**!`,
      components: [],
    });
  } finally {
    activeBattles.delete(p1Id);
    activeBattles.delete(p2Id);
  }
}

async function handleDaily(message) {
  const userId = message.author.id;
  const trainer = await getTrainer(userId);
  const now = Date.now();
  const rem = trainer.lastDaily + DAILY_COOLDOWN_MS - now;
  if (rem > 0) {
    const hrs = Math.floor(rem / 3600000);
    const mins = Math.floor((rem % 3600000) / 60000);
    return message.reply(`⏳ Bạn đã nhận tiếp tế Pokémon hôm nay rồi! Quay lại sau **${hrs}h ${mins}m**.`);
  }
  trainer.lastDaily = now;
  trainer.balls.pokeball = (trainer.balls.pokeball || 0) + 3;
  trainer.balls.greatball = (trainer.balls.greatball || 0) + 1;
  trainer.items.hyper_potion = (trainer.items.hyper_potion || 0) + 1;
  await saveTrainer(trainer);
  await addBalance(userId, 50);

  return message.reply({
    embeds: [
      new EmbedBuilder()
        .setColor(0x22c55e)
        .setTitle("🎁 TIẾP TẾ HUẤN LUYỆN VIÊN HẰNG NGÀY")
        .setThumbnail(BALLS.greatball.img)
        .setDescription(
          "Bạn đã nhận được phần quà tiếp tế:\n" +
            "• **+3x 🔴 Poké Ball**\n" +
            "• **+1x 🔵 Great Ball**\n" +
            "• **+1x 🧪 Hyper Potion**\n" +
            "• **+50 Xu**"
        ),
    ],
  });
}

async function handleGift(message, targetUser) {
  const senderId = message.author.id;
  if (!targetUser || targetUser.bot || targetUser.id === senderId) {
    return message.reply("❌ Hãy tag một người chơi hợp lệ để tặng Pokémon đồng hành! (VD: `/poke gift user:@Bạn`)");
  }
  const sender = await getTrainer(senderId);
  if (sender.pokemon.length <= 1) {
    return message.reply("❌ Bạn phải giữ lại ít nhất 1 Pokémon cho mình!");
  }
  const receiver = await getTrainer(targetUser.id);
  const giftPkm = getPartner(sender);
  const sp = getSpecies(giftPkm.dexId);

  const idx = sender.pokemon.findIndex((p) => p.uid === giftPkm.uid);
  sender.pokemon.splice(idx, 1);
  sender.partnerUid = sender.pokemon[0].uid;
  receiver.pokemon.push(giftPkm);
  if (!receiver.starterPicked) {
    receiver.starterPicked = true;
    receiver.partnerUid = giftPkm.uid;
  }
  if (!receiver.pokedex.includes(giftPkm.dexId)) receiver.pokedex.push(giftPkm.dexId);

  await saveTrainer(sender);
  await saveTrainer(receiver);

  return message.reply({
    embeds: [
      new EmbedBuilder()
        .setColor(0xec4899)
        .setTitle("🎀 TẶNG POKÉMON THÀNH CÔNG!")
        .setDescription(
          `<@${senderId}> đã tặng **${giftPkm.shiny ? "✨ " : ""}${sp?.name} (Lv.${giftPkm.level})** cho <@${targetUser.id}>!`
        )
        .setThumbnail(getAnimatedUrl(sp, giftPkm.shiny)),
    ],
  });
}

async function handleDex(message, query) {
  const sp = findSpeciesByQuery(query || "pikachu");
  if (!sp) {
    return message.reply("❌ Không tìm thấy Pokémon này trong Pokédex!");
  }
  const trainer = await getTrainer(message.author.id);
  const owned = trainer.pokemon.filter((p) => p.dexId === sp.id).length;
  const rar = RARITY_INFO[sp.rarity] || RARITY_INFO.common;
  const megaId = canMegaEvolve(sp.id);
  const evoText = sp.evolveTo
    ? `Tiến hóa thành **${getSpecies(sp.evolveTo)?.name}** ở **Lv.${sp.evolveLv}**`
    : megaId
    ? `Có thể Tiến hóa Mega thành **${getSpecies(megaId)?.name}**`
    : "Cấp tiến hóa cuối";

  const embed = new EmbedBuilder()
    .setColor(rar.color)
    .setTitle(`📖 Pokédex #${sp.id} — ${sp.name}`)
    .setDescription(
      `• Độ hiếm: **${rar.label}** | Hệ: ${formatTypes(sp.types)}\n` +
        `• Tiến hóa: ${evoText}\n` +
        `• Bạn đang sở hữu: **${owned}** con\n\n` +
        `**📊 Chỉ số gốc:** HP \`${sp.base.hp}\` • ATK \`${sp.base.atk}\` • DEF \`${sp.base.def}\` • SPD \`${sp.base.spd}\`\n` +
        `**⚔️ Bộ chiêu:** ${sp.moves.map((m) => `\`${MOVES[m]?.name || m}\``).join(", ")}`
    )
    .setThumbnail(getAnimatedUrl(sp, false))
    .setImage(getSpriteUrl(sp.id, false));
  return message.reply({ embeds: [embed] });
}

async function handleTop(message) {
  const top = await getTopTrainers(10);
  if (!top.length) {
    return message.reply("📊 Chưa có Nhà Huấn Luyện nào! Hãy dùng `/poke start` để mở màn.");
  }
  const lines = top.map((t, idx) => {
    const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `\`#${idx + 1}\``;
    return `${medal} <@${t.userId}> — ${getPokeRankTitle(t.elo)} (**${t.elo} Elo** • ${t.badges}/${GYM_LEADERS.length} Huy hiệu • ${t.pokedex.length} Dex)`;
  });
  const embed = new EmbedBuilder()
    .setColor(0xfacc15)
    .setTitle("👑 BẢNG XẾP HẠNG NHÀ HUẤN LUYỆN POKÉMON")
    .setThumbnail(getAnimatedUrl(150, false))
    .setDescription(lines.join("\n"));
  return message.reply({ embeds: [embed] });
}

module.exports = {
  name: "poke",
  aliases: ["pokemon", "pkm"],
  category: "games",
  run: async (client, message, args) => {
    const sub = (args[0] || "help").toLowerCase();

    if (sub === "start" || sub === "s") return handleStart(message);
    if (sub === "hunt" || sub === "catch" || sub === "h") return handleHunt(message);
    if (sub === "bag" || sub === "team" || sub === "box" || sub === "b") return handleBag(message);
    if (sub === "shop" || sub === "buy" || sub === "sh") return handleShop(message, args.slice(1));
    if (sub === "battle" || sub === "gym" || sub === "pve" || sub === "g") return handleBattlePve(message);
    if (sub === "pvp") {
      const target = message.mentions?.users?.first();
      const bet = Math.max(0, parseInt(args[2] || args[1], 10) || 0);
      return handlePvp(message, target, bet);
    }
    if (sub === "daily" || sub === "d") return handleDaily(message);
    if (sub === "gift" || sub === "trade" || sub === "gf") {
      const target = message.mentions?.users?.first();
      return handleGift(message, target);
    }
    if (sub === "dex" || sub === "pokedex" || sub === "dx") return handleDex(message, args.slice(1).join(" "));
    if (sub === "top" || sub === "rank" || sub === "t") return handleTop(message);

    const helpEmbed = new EmbedBuilder()
      .setColor(0xef4444)
      .setTitle("🔴 THẾ GIỚI POKÉMON — Lệnh rút gọn siêu nhanh")
      .setThumbnail(getAnimatedUrl(6, false))
      .setImage(getSpriteUrl(10034, false))
      .setDescription(
        `Thu phục **${POKEMON_LIST.length} loài Pokémon** (kèm ✨ Shiny & **10 Tiến hóa Mega**), khiêu chiến ${GYM_LEADERS.length} Gym Leader và đấu PvP!\n\n` +
          "**⚡ Lệnh rút gọn (Prefix `mi` / Slash `/`):**\n" +
          "• `miph` (`/ph`) — Đi săn Pokémon hoang dã\n" +
          "• `mipb` (`/pb`) — Xem túi, dùng 🍬 Rare Candy & Tiến hóa 💎 Mega\n" +
          "• `mipg` (`/pg`) — Khiêu chiến 8 Gym Leader\n" +
          "• `mipvp @user [bet]` (`/pvp`) — Thách đấu PvP theo lượt\n" +
          "• `mips` (`/ps`) — Cửa hàng Poké Mart\n" +
          "• `mipd <tên/id>` (`/pd`) — Tra cứu Pokédex\n\n" +
          "**📌 Lệnh bổ sung:**\n" +
          "• `mipoke start` — Chọn Pokémon khởi đầu\n" +
          "• `mipoke daily` — Nhận tiếp tế hằng ngày\n" +
          "• `mipoke gift @user` — Tặng Pokémon cho bạn bè\n" +
          "• `mipoke top` — Bảng xếp hạng Huấn Luyện Viên"
      );
    return message.reply({ embeds: [helpEmbed] });
  },
};
