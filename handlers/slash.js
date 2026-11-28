const { SlashCommandBuilder } = require("discord.js");

function buildSlashDefinitions() {
  const defs = [
    // Economy
    new SlashCommandBuilder().setName("diemdanh").setDescription("Điểm danh mỗi ngày nhận 500 xu (+300 xu mốc 7 ngày)"),
    new SlashCommandBuilder()
      .setName("xu")
      .setDescription("Xem số dư xu")
      .addUserOption((o) => o.setName("user").setDescription("Người muốn xem xu (bỏ trống để xem của bạn)")),
    new SlashCommandBuilder().setName("top").setDescription("Bảng xếp hạng Top 10 đại gia xu"),
    new SlashCommandBuilder()
      .setName("give")
      .setDescription("Chuyển xu cho người chơi khác")
      .addUserOption((o) => o.setName("user").setDescription("Người nhận xu").setRequired(true))
      .addIntegerOption((o) => o.setName("amount").setDescription("Số xu muốn chuyển").setRequired(true).setMinValue(1)),
    new SlashCommandBuilder().setName("shop").setDescription("Mở cửa hàng danh hiệu"),
    new SlashCommandBuilder().setName("danhhieu").setDescription("Xem và đeo các danh hiệu & thành tựu ẩn đã mở"),

    // Chess
    new SlashCommandBuilder()
      .setName("covua")
      .setDescription("Chơi Cờ Vua với bạn bè hoặc máy Stockfish 19")
      .addUserOption((o) => o.setName("opponent").setDescription("Tag đối thủ (bỏ trống nếu đánh với máy)"))
      .addStringOption((o) =>
        o
          .setName("bot_level")
          .setDescription("Chọn cấp độ nếu đánh với máy")
          .addChoices(
            { name: "🟢 Dễ (Easy)", value: "easy" },
            { name: "🟡 Trung bình (Stockfish)", value: "medium" },
            { name: "🔴 Khó (Stockfish)", value: "hard" },
            { name: "💀 Đại Kiện Tướng (Stockfish Max)", value: "gm" }
          )
      )
      .addIntegerOption((o) => o.setName("bet").setDescription("Số xu cược (mặc định 0)").setMinValue(0)),
    new SlashCommandBuilder()
      .setName("cp")
      .setDescription("Giải thế cờ vua random (Mate 3/4/5, tính điểm Elo)")
      .addIntegerOption((o) => o.setName("bet").setDescription("Số xu cược (mặc định 100)").setMinValue(1)),

    // Games & D&D
    new SlashCommandBuilder()
      .setName("dnd")
      .setDescription("Phiêu lưu D&D với Kimi AI Dungeon Master")
      .addStringOption((o) =>
        o
          .setName("action")
          .setDescription("Hành động (help, create, start, profile, shop, resume, stop)")
          .addChoices(
            { name: "📖 Hướng dẫn (help)", value: "help" },
            { name: "🧙 Tạo nhân vật (create)", value: "create" },
            { name: "🚀 Bắt đầu chiến dịch (start)", value: "start" },
            { name: "🛡️ Xem hồ sơ (profile)", value: "profile" },
            { name: "🏪 Cửa hàng D&D (shop)", value: "shop" },
            { name: "📜 Tiếp tục chiến dịch (resume)", value: "resume" },
            { name: "🏁 Kết thúc chiến dịch (stop)", value: "stop" }
          )
      )
      .addStringOption((o) => o.setName("detail").setDescription("Bối cảnh (khi dùng start) hoặc @user"))
      .addUserOption((o) => o.setName("user").setDescription("Xem hồ sơ D&D của người khác")),
    new SlashCommandBuilder()
      .setName("roll")
      .setDescription("Tung xúc xắc chuẩn D&D")
      .addStringOption((o) => o.setName("dice").setDescription("Công thức (VD: 1d20, 2d6+3)")),
    new SlashCommandBuilder()
      .setName("baucua")
      .setDescription("Bật hoặc tắt sòng Bầu Cua tự động 24/7 mỗi 1 phút")
      .addStringOption((o) =>
        o
          .setName("mode")
          .setDescription("Chọn tắt nếu muốn dừng sòng")
          .addChoices({ name: "🛑 Tắt sòng (stop)", value: "stop" })
      ),
    new SlashCommandBuilder()
      .setName("xidach")
      .setDescription("Mở sòng Xì Dách (Blackjack) nhiều người")
      .addIntegerOption((o) => o.setName("bet").setDescription("Số xu cược mỗi người (mặc định 100)").setMinValue(1)),
    new SlashCommandBuilder()
      .setName("xo")
      .setDescription("Chơi Cờ Caro 3x3 vô hạn thời gian")
      .addUserOption((o) => o.setName("opponent").setDescription("Người chơi muốn thách đấu").setRequired(true))
      .addIntegerOption((o) => o.setName("bet").setDescription("Số xu cược").setMinValue(0)),
    new SlashCommandBuilder()
      .setName("kbb")
      .setDescription("Chơi Oẳn Tù Tì thách đấu")
      .addUserOption((o) => o.setName("opponent").setDescription("Người chơi muốn thách đấu").setRequired(true))
      .addIntegerOption((o) => o.setName("bet").setDescription("Số xu cược").setMinValue(0)),
    new SlashCommandBuilder()
      .setName("quiz")
      .setDescription("Đố vui AI trắc nghiệm nhiều người (+80 xu/câu)")
      .addStringOption((o) => o.setName("topic").setDescription("Chủ đề (VD: anime, bóng đá, lịch sử)"))
      .addIntegerOption((o) => o.setName("count").setDescription("Số câu hỏi (1-10)").setMinValue(1).setMaxValue(10)),
    new SlashCommandBuilder()
      .setName("doanso")
      .setDescription("Đua đoán số bí mật trong chat (+100 xu)")
      .addIntegerOption((o) => o.setName("max").setDescription("Giới hạn lớn nhất (10-10000, mặc định 100)").setMinValue(10).setMaxValue(10000)),
    new SlashCommandBuilder()
      .setName("noitu")
      .setDescription("Bắt đầu trò nối từ 2 tiếng (2 ngày/lượt)")
      .addStringOption((o) => o.setName("word").setDescription("Cụm 2 tiếng mở đầu (tùy chọn)")),
    new SlashCommandBuilder()
      .setName("domin")
      .setDescription("Chơi Dò Mìn nhân thưởng xu")
      .addIntegerOption((o) => o.setName("bet").setDescription("Số xu cược (mặc định 100)").setMinValue(1))
      .addIntegerOption((o) => o.setName("mines").setDescription("Số bom (1-15, mặc định 4)").setMinValue(1).setMaxValue(15)),
    new SlashCommandBuilder().setName("2048").setDescription("Chơi game 2048 bằng nút bấm (tự động lưu tiến trình)"),
    new SlashCommandBuilder().setName("tetris").setDescription("Chơi xếp hình Tetris bằng nút bấm (+15 xu/hàng)"),
    new SlashCommandBuilder()
      .setName("sudoku")
      .setDescription("Chơi Sudoku 9x9 ảnh PNG (tự động lưu tiến trình)")
      .addStringOption((o) =>
        o
          .setName("difficulty")
          .setDescription("Độ khó (hoặc bỏ trống để chơi tiếp ván cũ)")
          .addChoices(
            { name: "🟢 Dễ (+150 xu)", value: "easy" },
            { name: "🟡 Trung bình (+250 xu)", value: "medium" },
            { name: "🔴 Khó (+400 xu)", value: "hard" }
          )
      ),
    new SlashCommandBuilder().setName("nongtrai").setDescription("Mở nông trại trồng cây theo giờ thực"),
    new SlashCommandBuilder()
      .setName("trom")
      .setDescription("Sang vườn bạn bè hái trộm cây đã chín")
      .addUserOption((o) => o.setName("user").setDescription("Chủ vườn muốn trộm").setRequired(true)),
    new SlashCommandBuilder().setName("cau").setDescription("Thả cần câu cá kiếm xu & nâng cấp cần"),
    new SlashCommandBuilder().setName("wordle").setDescription("Đoán từ tiếng Anh 5 chữ cái trong 6 lượt (+80 xu)"),
    new SlashCommandBuilder()
      .setName("poke")
      .setDescription("Hệ thống Pokémon: Săn bắt, tiến hóa, đấu Gym & PvP")
      .addStringOption((o) =>
        o
          .setName("mode")
          .setDescription("Chức năng Pokémon")
          .addChoices(
            { name: "🎒 Chọn Pokémon khởi đầu (start)", value: "start" },
            { name: "🌿 Đi săn Pokémon (hunt)", value: "hunt" },
            { name: "📦 Túi & Đội hình (bag)", value: "bag" },
            { name: "🏟️ Khiêu chiến Gym (battle)", value: "battle" },
            { name: "⚔️ Thách đấu PvP (pvp)", value: "pvp" },
            { name: "🛒 Cửa hàng Poké Ball (shop)", value: "shop" },
            { name: "📖 Tra cứu Pokédex (dex)", value: "dex" },
            { name: "🎁 Tiếp tế hằng ngày (daily)", value: "daily" },
            { name: "🎀 Tặng Pokémon (gift)", value: "gift" },
            { name: "👑 BXH Huấn Luyện Viên (top)", value: "top" },
            { name: "❓ Hướng dẫn (help)", value: "help" }
          )
      )
      .addUserOption((o) => o.setName("user").setDescription("Đối thủ PvP (dùng với chế độ pvp)"))
      .addIntegerOption((o) => o.setName("bet").setDescription("Tiền cược Xu (dùng với pvp)").setMinValue(0))
      .addStringOption((o) => o.setName("query").setDescription("Tên hoặc số Pokédex (dùng với dex)")),
    new SlashCommandBuilder().setName("ph").setDescription("Đi săn Pokémon hoang dã (rút gọn của /poke hunt)"),
    new SlashCommandBuilder().setName("pb").setDescription("Mở túi Pokémon & tiến hóa Mega (rút gọn của /poke bag)"),
    new SlashCommandBuilder().setName("pg").setDescription("Khiêu chiến Gym Leader (rút gọn của /poke battle)"),
    new SlashCommandBuilder()
      .setName("ps")
      .setDescription("Mở cửa hàng Poké Mart (rút gọn của /poke shop)")
      .addStringOption((o) => o.setName("item").setDescription("Tên vật phẩm muốn mua nhanh"))
      .addIntegerOption((o) => o.setName("qty").setDescription("Số lượng").setMinValue(1)),
    new SlashCommandBuilder()
      .setName("pd")
      .setDescription("Tra cứu Pokédex (rút gọn của /poke dex)")
      .addStringOption((o) => o.setName("query").setDescription("Tên hoặc số Pokédex")),
    new SlashCommandBuilder()
      .setName("pvp")
      .setDescription("Thách đấu Pokémon PvP (rút gọn của /poke pvp)")
      .addUserOption((o) => o.setName("user").setDescription("Đối thủ muốn thách đấu").setRequired(true))
      .addIntegerOption((o) => o.setName("bet").setDescription("Tiền cược Xu").setMinValue(0)),
    new SlashCommandBuilder()
      .setName("gta")
      .setDescription("GTA 6: Leonida — Phiêu lưu cốt truyện AI Game Master (giống D&D)")
      .addStringOption((o) =>
        o
          .setName("action")
          .setDescription("Hành động muốn thực hiện")
          .addChoices(
            { name: "🌴 Bắt đầu / Chơi tiếp (start)", value: "start" },
            { name: "👤 Tạo nhân vật mới (create)", value: "create" },
            { name: "📋 Xem hồ sơ nhân vật (info)", value: "info" },
            { name: "🛑 Kết thúc chiến dịch (stop)", value: "stop" },
            { name: "❓ Hướng dẫn (help)", value: "help" }
          )
      )
      .addStringOption((o) => o.setName("setting").setDescription("Bối cảnh tự chọn (dùng với start)")),

    // AI & Fun
    new SlashCommandBuilder()
      .setName("xungtoi")
      .setDescription("Xưng tội với Cha sứ giả troll (Kimi K3.1 Pro)")
      .addStringOption((o) => o.setName("confession").setDescription("Lời xưng tội của bạn").setRequired(true)),
    new SlashCommandBuilder()
      .setName("pt")
      .setDescription("Chat với AI (Kimi K3.1 Pro)")
      .addStringOption((o) => o.setName("prompt").setDescription("Câu hỏi hoặc nội dung").setRequired(true)),
    new SlashCommandBuilder()
      .setName("draw")
      .setDescription("Vẽ ảnh AI bằng Gemini 3.1 Flash Image (30 xu/lần)")
      .addStringOption((o) => o.setName("prompt").setDescription("Mô tả bức ảnh bạn muốn vẽ").setRequired(true)),
    new SlashCommandBuilder()
      .setName("say")
      .setDescription("Nhờ bot gửi một tin nhắn")
      .addStringOption((o) => o.setName("content").setDescription("Nội dung muốn bot nói").setRequired(true))
      .addChannelOption((o) => o.setName("channel").setDescription("Kênh muốn gửi (tùy chọn)")),
    new SlashCommandBuilder().setName("sadboi").setDescription("Gửi ảnh meme sadboi"),

    // Info & Utility
    new SlashCommandBuilder()
      .setName("help")
      .setDescription("Mở bảng hướng dẫn lệnh tương tác")
      .addStringOption((o) => o.setName("command").setDescription("Tên lệnh muốn xem chi tiết")),
    new SlashCommandBuilder()
      .setName("info")
      .setDescription("Xem thông tin chi tiết user hoặc server")
      .addUserOption((o) => o.setName("user").setDescription("Người muốn xem thông tin"))
      .addStringOption((o) =>
        o
          .setName("scope")
          .setDescription("Chọn server nếu muốn xem thông tin server")
          .addChoices({ name: "🏠 Thông tin Server", value: "server" })
      ),
    new SlashCommandBuilder()
      .setName("avatar")
      .setDescription("Xem avatar của một thành viên")
      .addUserOption((o) => o.setName("user").setDescription("Người muốn xem avatar")),
    new SlashCommandBuilder().setName("ping").setDescription("Kiểm tra độ trễ bot, Discord API và MongoDB"),
    new SlashCommandBuilder()
      .setName("poll")
      .setDescription("Tạo bình chọn nút bấm")
      .addStringOption((o) =>
        o.setName("content").setDescription("Cú pháp: Câu hỏi | Lựa chọn 1 | Lựa chọn 2 ...").setRequired(true)
      ),
    new SlashCommandBuilder()
      .setName("remind")
      .setDescription("Đặt hẹn giờ nhắc nhở")
      .addStringOption((o) => o.setName("time").setDescription("Thời gian (VD: 10m, 2h, 1d)").setRequired(true))
      .addStringOption((o) => o.setName("text").setDescription("Nội dung nhắc nhở").setRequired(true)),

    // Voice & Admin
    new SlashCommandBuilder()
      .setName("tts")
      .setDescription("Đọc văn bản tiếng Việt vào kênh thoại")
      .addStringOption((o) => o.setName("text").setDescription("Nội dung cần đọc (< 200 ký tự)").setRequired(true)),
    new SlashCommandBuilder()
      .setName("ms")
      .setDescription("Phát nhạc YouTube trong kênh thoại")
      .addStringOption((o) => o.setName("query").setDescription("Tên bài hát hoặc link YouTube").setRequired(true)),
    new SlashCommandBuilder().setName("skip").setDescription("Bỏ qua bài hát hiện tại"),
    new SlashCommandBuilder().setName("stop").setDescription("Dừng phát nhạc và rời kênh thoại"),
    new SlashCommandBuilder()
      .setName("mute")
      .setDescription("Timeout thành viên")
      .addUserOption((o) => o.setName("user").setDescription("Thành viên cần timeout").setRequired(true))
      .addStringOption((o) => o.setName("duration").setDescription("Thời gian (VD: 10m, 1h, 0 để gỡ)").setRequired(true))
      .addStringOption((o) => o.setName("reason").setDescription("Lý do")),
    new SlashCommandBuilder()
      .setName("clear")
      .setDescription("Xóa hàng loạt tin nhắn trong kênh")
      .addIntegerOption((o) => o.setName("amount").setDescription("Số lượng (1-100)").setRequired(true).setMinValue(1).setMaxValue(100)),
    new SlashCommandBuilder()
      .setName("kick")
      .setDescription("Kick thành viên khỏi server")
      .addUserOption((o) => o.setName("user").setDescription("Thành viên cần kick").setRequired(true)),
    new SlashCommandBuilder()
      .setName("ban")
      .setDescription("Ban thành viên khỏi server")
      .addUserOption((o) => o.setName("user").setDescription("Thành viên cần ban").setRequired(true))
      .addStringOption((o) => o.setName("reason").setDescription("Lý do")),
    new SlashCommandBuilder()
      .setName("welcome")
      .setDescription("Bật/tắt tin nhắn chào mừng thành viên mới")
      .addChannelOption((o) => o.setName("channel").setDescription("Kênh chào mừng"))
      .addStringOption((o) =>
        o
          .setName("mode")
          .setDescription("Chọn tắt nếu muốn tắt chào mừng")
          .addChoices({ name: "🔕 Tắt chào mừng (off)", value: "off" })
      ),
  ];

  return defs.map((d) => d.toJSON());
}

async function registerSlashCommands(client) {
  const payload = buildSlashDefinitions();
  let registeredGuilds = 0;

  // Đăng ký theo từng guild để Slash Commands hiện NGAY LẬP TỨC (0 giây)
  for (const guild of client.guilds.cache.values()) {
    try {
      await guild.commands.set(payload);
      registeredGuilds++;
    } catch (err) {
      console.error(`⚠️ Không thể đăng ký slash cho guild ${guild.name}:`, err.message);
    }
  }

  console.log(`⚡ Đã đăng ký ${payload.length} Slash Commands cho ${registeredGuilds} server!`);
}

module.exports = {
  buildSlashDefinitions,
  registerSlashCommands,
};

