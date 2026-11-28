const {
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

const CATEGORIES = {
  economy: {
    id: "economy",
    label: "Kinh tế & Cửa hàng",
    emoji: "💰",
    color: "#ffd700",
    desc: "Kiếm xu mỗi ngày, mua danh hiệu và đua top đại gia.",
    commands: [
      { name: "midiemdanh", usage: "midiemdanh", aliases: "midaily, midd", info: "Điểm danh mỗi ngày nhận **500 xu** (+300 xu mỗi mốc 7 ngày)." },
      { name: "mixu", usage: "mixu [@user]", aliases: "mibal, mibalance", info: "Xem số dư xu hiện tại (mặc định **500 xu**)." },
      { name: "mitop", usage: "mitop", aliases: "milb, mirich", info: "Bảng xếp hạng Top 10 đại gia xu." },
      { name: "migive", usage: "migive @user <xu>", aliases: "mitransfer", info: "Chuyển xu cho thành viên khác." },
      { name: "mishop", usage: "mishop", aliases: "micuahang", info: "Mua danh hiệu cơ bản bằng xu." },
      { name: "midanhhieu", usage: "midanhhieu", aliases: "mititles, mititle", info: "Xem 100 danh hiệu ẩn thành tựu & chọn danh hiệu để đeo." },
    ],
  },
  chess: {
    id: "chess",
    label: "Cờ Vua & Thế Cờ",
    emoji: "♟️",
    color: "#2b2d31",
    desc: "Đấu cờ với bạn bè, Stockfish 19 hoặc giải 500 thế cờ tính Elo.",
    commands: [
      { name: "micovua", usage: "micovua @user [cược]", aliases: "michess, micv", info: "Đấu Cờ Vua 2D vô hạn thời gian với người khác." },
      { name: "micovua bot", usage: "micovua <easy|medium|hard|gm> bot [cược]", aliases: "-", info: "Đấu với máy **Stockfish 19** (4 cấp độ từ Dễ đến Đại Kiện Tướng)." },
      { name: "micp", usage: "micp [cược]", aliases: "mipuzzle, mitheco", info: "Random 1 trong 500 thế cờ Mate 3/4/5 (tính điểm Elo, mặc định cược 100 xu)." },
    ],
  },
  games: {
    id: "games",
    label: "Mini-games & D&D",
    emoji: "🎮",
    color: "#8b5cf6",
    desc: "Trò chơi nhiều người trong chat và phiêu lưu nhập vai D&D.",
    commands: [
      { name: "midnd", usage: "midnd [help|create|start|shop|profile|resume]", aliases: "miphieuluu, mirpg", info: "Phiêu lưu D&D do **Kimi K3.1 Pro** dẫn truyện, lưu MongoDB." },
      { name: "miroll", usage: "miroll [1d20|2d6+3]", aliases: "midice, mixucxac", info: "Tung xúc xắc chuẩn D&D." },
      { name: "mibaucua", usage: "mibaucua [stop]", aliases: "mibc", info: "Sòng Bầu Cua tự động 24/7 mỗi 1 phút (**100 xu**/lượt)." },
      { name: "mixidach", usage: "mixidach [cược]", aliases: "mibj, miblackjack", info: "Sòng Xì Dách nhiều người dùng nút bấm." },
      { name: "mixo", usage: "mixo @user [cược]", aliases: "micaro, mittt", info: "Cờ Caro 3×3 vô hạn thời gian." },
      { name: "mikbb", usage: "mikbb @user [cược]", aliases: "mirps, mioantuti", info: "Oẳn Tù Tì chọn bí mật bằng nút bấm." },
      { name: "miquiz", usage: "miquiz [chủ đề] [số câu]", aliases: "miquizz, midovui", info: "Đố vui AI trắc nghiệm 4 nút (**+80 xu**/câu)." },
      { name: "midoanso", usage: "midoanso [giới hạn]", aliases: "miguess", info: "Đua đoán số bí mật trong chat (thắng **+100 xu**)." },
      { name: "minoitu", usage: "minoitu [từ mở đầu]", aliases: "minoichu", info: "Nối từ 2 tiếng (2 ngày/lượt, không thưởng xu)." },
      { name: "midomin", usage: "midomin [cược] [số bom]", aliases: "mimines", info: "Dò Mìn 4×5 nhân thưởng xu." },
      { name: "mi2048", usage: "mi2048", aliases: "mig2048", info: "Game 2048 lưu tiến trình trên MongoDB." },
      { name: "mitetris", usage: "mitetris", aliases: "mixephinh", info: "Xếp hình Tetris (+15 xu/hàng)." },
      { name: "misudoku", usage: "misudoku [easy|medium|hard]", aliases: "misdk", info: "Sudoku 9×9 ảnh PNG lưu tiến trình (+150..400 xu)." },
      { name: "minongtrai", usage: "minongtrai", aliases: "mifarm, mint", info: "Trồng cây theo giờ thực & mở rộng đất." },
      { name: "mitrom", usage: "mitrom @user", aliases: "misteal", info: "Hái trộm cây đã chín của bạn bè." },
      { name: "micau", usage: "micau", aliases: "mifish, micauca", info: "Câu cá kiếm xu & nâng cấp cần câu." },
      { name: "miwordle", usage: "miwordle", aliases: "miwd", info: "Đoán từ tiếng Anh 5 chữ cái trong 6 lượt (+80 xu)." },
      { name: "mipoke", usage: "mipoke <start|daily|gift|top>", aliases: "mipokemon, mipkm", info: "Hệ thống Pokémon (78+ loài, GIF 3D & Tiến hóa Mega)." },
      { name: "miph / mipb / mipg", usage: "miph | mipb | mipg | mips | mipd | mipvp", aliases: "miphunt, mipbag, mipgym", info: "Lệnh rút gọn Pokémon: Săn (ph), Túi (pb), Gym (pg), Shop (ps), Dex (pd), PvP (pvp)." },
      { name: "migta", usage: "migta <create|start|info|stop>", aliases: "migta6, mivice", info: "Nhập vai GTA 6: Leonida cùng AI Game Master & xúc xắc d20 (giống D&D)." },
    ],
  },
  ai: {
    id: "ai",
    label: "AI & Giải trí",
    emoji: "🤖",
    color: "#00b0f4",
    desc: "Trò chuyện, vẽ ảnh AI và giải trí cùng bạn bè.",
    commands: [
      { name: "mixungtoi", usage: "mixungtoi <lời xưng tội>", aliases: "mixt, miconfess", info: "Xưng tội với Cha sứ giả troll (**Kimi K3.1 Pro**)." },
      { name: "mipt", usage: "mipt <câu hỏi>", aliases: "migpt, miai", info: "Chat trực tiếp với **Kimi K3.1 Pro**." },
      { name: "midraw", usage: "midraw <mô tả>", aliases: "mive", info: "Vẽ ảnh AI (**30 xu**/lần • Gemini 3.1 Flash Image)." },
      { name: "misay", usage: "misay [#kênh] <nội dung>", aliases: "-", info: "Xóa tin nhắn của bạn và cho bot nói lại." },
      { name: "misadboi", usage: "misadboi", aliases: "miimg", info: "Gửi ảnh meme sadboi." },
    ],
  },
  info: {
    id: "info",
    label: "Thông tin & Tiện ích",
    emoji: "ℹ️",
    color: "#00cc66",
    desc: "Tra cứu hồ sơ, trạng thái hệ thống và tiện ích server.",
    commands: [
      { name: "miinfo", usage: "miinfo [@user | server]", aliases: "miuserinfo, misvinfo", info: "Xem thông tin chi tiết user (xu, danh hiệu, Elo, role) hoặc server." },
      { name: "miavt", usage: "miavt [@user]", aliases: "miavatar", info: "Xem ảnh đại diện chất lượng cao." },
      { name: "miping", usage: "miping", aliases: "mistatus", info: "Đo độ trễ bot, Discord API và MongoDB Atlas." },
      { name: "mipoll", usage: "mipoll <Câu hỏi> | <A> | <B>", aliases: "mibinhchon, mivote", info: "Tạo bình chọn nút bấm kèm thanh %." },
      { name: "miremind", usage: "miremind <10m/2h> <nội dung>", aliases: "minhac, mihen", info: "Hẹn giờ bot tag nhắc việc (lưu MongoDB)." },
      { name: "mihelp", usage: "mihelp [tên lệnh]", aliases: "micmds", info: "Xem menu lệnh hoặc chi tiết 1 lệnh cụ thể." },
    ],
  },
  admin: {
    id: "admin",
    label: "Voice & Quản trị",
    emoji: "🛡️",
    color: "#ff5555",
    desc: "Đọc văn bản, phát nhạc và công cụ quản lý server.",
    commands: [
      { name: "mitts", usage: "mitts <nội dung>", aliases: "-", info: "Đọc văn bản tiếng Việt vào kênh thoại (< 200 ký tự)." },
      { name: "mims", usage: "mims <tên/link>", aliases: "miplay", info: "Phát nhạc YouTube trong voice." },
      { name: "miskip / mistop", usage: "miskip | mistop", aliases: "minext, mileave", info: "Bỏ qua bài hiện tại hoặc dừng phát nhạc." },
      { name: "mimute", usage: "mimute @user <10m/1h/0> [lý do]", aliases: "mitimeout, miunmute", info: "Timeout thành viên (nhập `0` để gỡ)." },
      { name: "miclear", usage: "miclear <1-100>", aliases: "mipurge, micls", info: "Xóa hàng loạt tin nhắn trong kênh." },
      { name: "mikick", usage: "mikick @user", aliases: "-", info: "Kick thành viên khỏi server." },
      { name: "miban", usage: "miban @user [lý do]", aliases: "-", info: "Ban thành viên khỏi server." },
      { name: "miwelcome", usage: "miwelcome [#kênh | off]", aliases: "michaomung", info: "Bật/tắt tin nhắn chào mừng thành viên mới." },
    ],
  },
};

function buildHomeEmbed(client, requesterName) {
  const fields = Object.values(CATEGORIES).map((cat) => ({
    name: `${cat.emoji} ${cat.label}`,
    value: `${cat.commands.length} lệnh • *${cat.desc.split(",")[0]}*`,
    inline: true,
  }));

  return new EmbedBuilder()
    .setColor("#00ccff")
    .setTitle("📖 TRUNG TÂM LỆNH BOT (Slash `/` & Prefix `mi`)")
    .setDescription(
      `Tổng cộng **${client.commands.size} lệnh** sẵn sàng! Bạn có thể gõ **\`/\`** để chọn nhanh hoặc dùng prefix **\`mi\`**.\n` +
      `• Chọn một nhóm ở menu bên dưới để xem chi tiết.\n` +
      `• Hoặc gõ \`/help <tên lệnh>\` (VD: \`/help covua\`, \`/help dnd\`) để tra nhanh.\n\n` +
      `🔥 **Gợi ý cho người mới:** \`/diemdanh\` → \`/cp\` → \`/quiz\` → \`/dnd create\``
    )
    .addFields(fields)
    .setFooter({ text: `Yêu cầu bởi ${requesterName}` })
    .setTimestamp();
}

function buildCategoryEmbed(cat, requesterName) {
  const embed = new EmbedBuilder()
    .setColor(cat.color)
    .setTitle(`${cat.emoji} ${cat.label.toUpperCase()}`)
    .setDescription(`${cat.desc}\n`);

  for (const cmd of cat.commands) {
    const aliasText = cmd.aliases && cmd.aliases !== "-" ? ` *(Alias: ${cmd.aliases})*` : "";
    embed.addFields({
      name: `\`${cmd.usage}\``,
      value: `${cmd.info}${aliasText}`,
      inline: false,
    });
  }

  embed.setFooter({ text: `Dùng menu bên dưới để chuyển trang • ${requesterName}` });
  return embed;
}

function findCommandDetail(query) {
  const clean = query.toLowerCase().replace(/^mi/, "");
  for (const cat of Object.values(CATEGORIES)) {
    for (const cmd of cat.commands) {
      const base = cmd.name.replace(/^mi/, "").split(" ")[0];
      const aliases = (cmd.aliases || "")
        .split(",")
        .map((a) => a.trim().replace(/^mi/, ""))
        .filter(Boolean);
      if (base === clean || aliases.includes(clean)) {
        return { cat, cmd };
      }
    }
  }
  return null;
}

function buildComponents(selectedId = null, disabled = false) {
  const select = new StringSelectMenuBuilder()
    .setCustomId("help_select")
    .setPlaceholder("📂 Chọn nhóm lệnh muốn xem...")
    .setDisabled(disabled)
    .addOptions(
      Object.values(CATEGORIES).map((cat) => ({
        label: cat.label,
        value: cat.id,
        emoji: cat.emoji,
        description: cat.desc.slice(0, 90),
        default: cat.id === selectedId,
      }))
    );

  const homeBtn = new ButtonBuilder()
    .setCustomId("help_home")
    .setLabel("Trang chủ")
    .setEmoji("🏠")
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(disabled || !selectedId);

  return [
    new ActionRowBuilder().addComponents(select),
    new ActionRowBuilder().addComponents(homeBtn),
  ];
}

module.exports = {
  name: "help",
  category: "info",
  aliases: ["hlep", "cmds"],
  run: async (client, message, args) => {
    const requesterName = message.member?.displayName || message.author.username;

    // Tra cứu nhanh 1 lệnh: mihelp <tên lệnh>
    if (args[0]) {
      const found = findCommandDetail(args[0]);
      if (!found) {
        return message.reply(`❓ Không tìm thấy lệnh \`${args[0]}\`. Gõ \`mihelp\` để mở menu tổng hợp.`);
      }
      const { cat, cmd } = found;
      const detailEmbed = new EmbedBuilder()
        .setColor(cat.color)
        .setTitle(`${cat.emoji} Chi tiết lệnh: \`${cmd.name}\``)
        .addFields(
          { name: "📌 Cú pháp", value: `\`${cmd.usage}\``, inline: false },
          { name: "📝 Mô tả", value: cmd.info, inline: false },
          { name: "🏷️ Tên gọi khác (Alias)", value: cmd.aliases || "Không có", inline: true },
          { name: "📂 Nhóm", value: `${cat.emoji} ${cat.label}`, inline: true }
        );
      return message.reply({ embeds: [detailEmbed] });
    }

    const msg = await message.reply({
      embeds: [buildHomeEmbed(client, requesterName)],
      components: buildComponents(null, false),
    });

    const collector = msg.createMessageComponentCollector({ time: 120000 });

    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== message.author.id) {
        return interaction.reply({
          content: "❌ Hãy gõ `mihelp` riêng để tự điều khiển menu nhé!",
          ephemeral: true,
        });
      }

      if (interaction.customId === "help_home") {
        return interaction.update({
          embeds: [buildHomeEmbed(client, requesterName)],
          components: buildComponents(null, false),
        });
      }

      if (interaction.customId === "help_select") {
        const catId = interaction.values[0];
        const cat = CATEGORIES[catId];
        if (!cat) return;
        return interaction.update({
          embeds: [buildCategoryEmbed(cat, requesterName)],
          components: buildComponents(catId, false),
        });
      }
    });

    collector.on("end", () => {
      msg.edit({ components: buildComponents(null, true) }).catch(() => {});
    });
  },
};
