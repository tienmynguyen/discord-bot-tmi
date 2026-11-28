// 100 Danh hiệu ẩn mở khóa tự động khi đạt thành tựu thật
// p = { balance, cpElo, streak, titles, stats }

const s = (p, k) => (p.stats && p.stats[k]) || 0;

const HIDDEN_TITLES = [
  // --- XU / TÀI CHÍNH (12) ---
  { id: "h001", name: "💸 Vô Sản Chính Hiệu", rarity: "Hiếm", check: (p) => p.balance === 0 },
  { id: "h002", name: "🪙 Khởi Nghiệp 1K", rarity: "Thường", check: (p) => p.balance >= 1000 },
  { id: "h003", name: "💵 Tiểu Phú Nông", rarity: "Thường", check: (p) => p.balance >= 2500 },
  { id: "h004", name: "💰 Triệu Phú Tập Sự", rarity: "Hiếm", check: (p) => p.balance >= 5000 },
  { id: "h005", name: "🏦 Chủ Ngân Hàng", rarity: "Hiếm", check: (p) => p.balance >= 10000 },
  { id: "h006", name: "💎 Tài Phiệt Kênh Chat", rarity: "Sử Thi", check: (p) => p.balance >= 25000 },
  { id: "h007", name: "🤑 Tỷ Phú Ngầm", rarity: "Sử Thi", check: (p) => p.balance >= 50000 },
  { id: "h008", name: "👑 Vua Tiền Tệ", rarity: "Huyền Thoại", check: (p) => p.balance >= 100000 },
  { id: "h009", name: "🌌 Thần Tài Tái Thế", rarity: "Thần Thoại", check: (p) => p.balance >= 500000 },
  { id: "h010", name: "🤝 Nhà Hảo Tâm", rarity: "Thường", check: (p) => s(p, "giveCount") >= 1 },
  { id: "h011", name: "🎁 Mạnh Thường Quân", rarity: "Hiếm", check: (p) => s(p, "giveCount") >= 5 },
  { id: "h012", name: "🕊️ Bồ Tát Sống", rarity: "Sử Thi", check: (p) => s(p, "giveCount") >= 15 },

  // --- ĐIỂM DANH / CHĂM CHỈ (7) ---
  { id: "h013", name: "📅 Ngày Đầu Chào Sân", rarity: "Thường", check: (p) => p.streak >= 1 },
  { id: "h014", name: "🔥 Kiên Trì 3 Ngày", rarity: "Thường", check: (p) => p.streak >= 3 },
  { id: "h015", name: "🗓️ Tuần Lễ Vàng", rarity: "Hiếm", check: (p) => p.streak >= 7 },
  { id: "h016", name: "⚡ Chăm Chỉ 14 Ngày", rarity: "Hiếm", check: (p) => p.streak >= 14 },
  { id: "h017", name: "🌙 Chiến Binh 30 Ngày", rarity: "Sử Thi", check: (p) => p.streak >= 30 },
  { id: "h018", name: "☀️ Huyền Thoại 60 Ngày", rarity: "Huyền Thoại", check: (p) => p.streak >= 60 },
  { id: "h019", name: "♾️ Bất Tử 100 Ngày", rarity: "Thần Thoại", check: (p) => p.streak >= 100 },

  // --- THẾ CỜ ELO & CỜ VUA (17) ---
  { id: "h020", name: "💀 Kỳ Thủ 0 Elo", rarity: "Sử Thi", check: (p) => p.cpElo === 0 },
  { id: "h021", name: "🤡 Đáy Xã Hội Cờ Vua", rarity: "Hiếm", check: (p) => p.cpElo <= 400 },
  { id: "h022", name: "🥉 Tập Sự Bàn Cờ", rarity: "Thường", check: (p) => p.cpElo >= 900 },
  { id: "h023", name: "🥈 Kỳ Thủ 1000 Elo", rarity: "Hiếm", check: (p) => p.cpElo >= 1000 },
  { id: "h024", name: "🥇 Cao Thủ 1200 Elo", rarity: "Sử Thi", check: (p) => p.cpElo >= 1200 },
  { id: "h025", name: "🧠 Kiện Tướng 1500 Elo", rarity: "Huyền Thoại", check: (p) => p.cpElo >= 1500 },
  { id: "h026", name: "👁️ Thần Cờ 2000 Elo", rarity: "Thần Thoại", check: (p) => p.cpElo >= 2000 },
  { id: "h027", name: "🧩 Phá Thế Đầu Tiên", rarity: "Thường", check: (p) => s(p, "cpWins") >= 1 },
  { id: "h028", name: "♟️ Sát Thủ Mate", rarity: "Hiếm", check: (p) => s(p, "cpWins") >= 10 },
  { id: "h029", name: "⚔️ Bậc Thầy Chiếu Hết", rarity: "Sử Thi", check: (p) => s(p, "cpWins") >= 30 },
  { id: "h030", name: "🤕 Kẻ Thích Đâm Đầu", rarity: "Thường", check: (p) => s(p, "cpLosses") >= 5 },
  { id: "h031", name: "😭 Nạn Nhân Thế Cờ", rarity: "Hiếm", check: (p) => s(p, "cpLosses") >= 20 },
  { id: "h032", name: "🤖 Thắng Máy Dễ", rarity: "Thường", check: (p) => s(p, "chessWinEasy") >= 1 },
  { id: "h033", name: "⚙️ Thắng Máy Trung Bình", rarity: "Hiếm", check: (p) => s(p, "chessWinMedium") >= 1 },
  { id: "h034", name: "🔥 Hạ Gục Stockfish Khó", rarity: "Sử Thi", check: (p) => s(p, "chessWinHard") >= 1 },
  { id: "h035", name: "🧬 Kẻ Đánh Bại Stockfish GM", rarity: "Thần Thoại", check: (p) => s(p, "chessWinGm") >= 1 },
  { id: "h036", name: "🏆 Chiến Thần Cờ Vua", rarity: "Sử Thi", check: (p) => s(p, "chessWins") >= 10 },

  // --- ĐỐ VUI AI & WORDLE & ĐOÁN SỐ (12) ---
  { id: "h037", name: "💡 Tia Chớp Đố Vui", rarity: "Thường", check: (p) => s(p, "quizWins") >= 1 },
  { id: "h038", name: "📚 Giáo Sư Biết Tuốt", rarity: "Hiếm", check: (p) => s(p, "quizWins") >= 10 },
  { id: "h039", name: "🎓 Tiến Sĩ Google", rarity: "Sử Thi", check: (p) => s(p, "quizWins") >= 30 },
  { id: "h040", name: "🧠 Bách Khoa Toàn Thư", rarity: "Huyền Thoại", check: (p) => s(p, "quizWins") >= 60 },
  { id: "h041", name: "🔤 Dân Chơi Wordle", rarity: "Thường", check: (p) => s(p, "wordleWins") >= 1 },
  { id: "h042", name: "🇬🇧 Thánh Từ Vựng", rarity: "Hiếm", check: (p) => s(p, "wordleWins") >= 10 },
  { id: "h043", name: "📖 Từ Điển Sống", rarity: "Sử Thi", check: (p) => s(p, "wordleWins") >= 25 },
  { id: "h044", name: "⚡ Đoán 1 Phát Trúng", rarity: "Hiếm", check: (p) => s(p, "wordleFast") >= 1 },
  { id: "h045", name: "🔢 Thầy Bói Số Học", rarity: "Thường", check: (p) => s(p, "doansoWins") >= 1 },
  { id: "h046", name: "🎯 Bắn Tỉa Con Số", rarity: "Hiếm", check: (p) => s(p, "doansoWins") >= 5 },
  { id: "h047", name: "🔮 Nhà Tiên Tri Số", rarity: "Sử Thi", check: (p) => s(p, "doansoWins") >= 15 },
  { id: "h048", name: "🗣️ Thánh Nối Từ", rarity: "Thường", check: (p) => s(p, "noituWords") >= 10 },

  // --- DÒ MÌN, 2048, TETRIS, SUDOKU (16) ---
  { id: "h049", name: "💎 Rút Tiền An Toàn", rarity: "Thường", check: (p) => s(p, "dominCashouts") >= 1 },
  { id: "h050", name: "💣 Chuyên Gia Gỡ Mìn", rarity: "Hiếm", check: (p) => s(p, "dominCashouts") >= 10 },
  { id: "h051", name: "💥 Kẻ Đạp Bom Tập Sự", rarity: "Thường", check: (p) => s(p, "dominBooms") >= 1 },
  { id: "h052", name: "☠️ Thánh Đạp Mìn", rarity: "Hiếm", check: (p) => s(p, "dominBooms") >= 10 },
  { id: "h053", name: "🔥 Phá Đảo Bàn Mìn", rarity: "Huyền Thoại", check: (p) => s(p, "dominClears") >= 1 },
  { id: "h054", name: "🔢 Chạm Mốc 512", rarity: "Thường", check: (p) => s(p, "g2048Max") >= 512 },
  { id: "h055", name: "⭐ Chạm Mốc 1024", rarity: "Hiếm", check: (p) => s(p, "g2048Max") >= 1024 },
  { id: "h056", name: "👑 Chinh Phục 2048", rarity: "Sử Thi", check: (p) => s(p, "g2048Max") >= 2048 },
  { id: "h057", name: "🌟 Quái Vật 4096", rarity: "Huyền Thoại", check: (p) => s(p, "g2048Max") >= 4096 },
  { id: "h058", name: "🧱 Xếp Hình Tân Binh", rarity: "Thường", check: (p) => s(p, "tetrisLines") >= 5 },
  { id: "h059", name: "🟦 Kiến Trúc Sư Tetris", rarity: "Hiếm", check: (p) => s(p, "tetrisLines") >= 25 },
  { id: "h060", name: "🟪 Bậc Thầy Xếp Gạch", rarity: "Sử Thi", check: (p) => s(p, "tetrisLines") >= 100 },
  { id: "h061", name: "🧩 Người Giải Sudoku", rarity: "Thường", check: (p) => s(p, "sudokuWins") >= 1 },
  { id: "h062", name: "📐 Kỹ Sư 9×9", rarity: "Hiếm", check: (p) => s(p, "sudokuWins") >= 5 },
  { id: "h063", name: "🧮 Thần Đồng Toán Học", rarity: "Sử Thi", check: (p) => s(p, "sudokuHardWins") >= 1 },
  { id: "h064", name: "🏅 Kẻ Phá Giải Mọi Ô", rarity: "Huyền Thoại", check: (p) => s(p, "sudokuWins") >= 15 },

  // --- BẦU CUA, XÌ DÁCH, XO, KBB (12) ---
  { id: "h065", name: "🎲 Tay Mơ Bầu Cua", rarity: "Thường", check: (p) => s(p, "baucuaPlays") >= 1 },
  { id: "h066", name: "🦀 Con Nghiện Bầu Cua", rarity: "Hiếm", check: (p) => s(p, "baucuaPlays") >= 30 },
  { id: "h067", name: "🍀 Trúng Đậm x3 Bầu Cua", rarity: "Sử Thi", check: (p) => s(p, "baucuaJackpots") >= 1 },
  { id: "h068", name: "🃏 Tay Bài Xì Dách", rarity: "Thường", check: (p) => s(p, "xidachWins") >= 1 },
  { id: "h069", name: "🎰 Thần Bài Xì Dách", rarity: "Hiếm", check: (p) => s(p, "xidachWins") >= 10 },
  { id: "h070", name: "🔥 Nổ Xì Bàng / Xì Dách", rarity: "Sử Thi", check: (p) => s(p, "xidachSpecials") >= 1 },
  { id: "h071", name: "❌ Vua Cờ Caro", rarity: "Thường", check: (p) => s(p, "xoWins") >= 1 },
  { id: "h072", name: "⭕ Bất Bại 3×3", rarity: "Hiếm", check: (p) => s(p, "xoWins") >= 10 },
  { id: "h073", name: "✊ Bàn Tay Vàng KBB", rarity: "Thường", check: (p) => s(p, "kbbWins") >= 1 },
  { id: "h074", name: "✌️ Thánh Kéo Búa Bao", rarity: "Hiếm", check: (p) => s(p, "kbbWins") >= 10 },
  { id: "h075", name: "🏳️ Kẻ Hay Đầu Hàng", rarity: "Thường", check: (p) => s(p, "surrenders") >= 3 },
  { id: "h076", name: "💔 Đen Tình Đỏ Bạc", rarity: "Hiếm", check: (p) => s(p, "baucuaWins") >= 15 },

  // --- NÔNG TRẠI, TRỘM VẶT, CÂU CÁ (12) ---
  { id: "h077", name: "🌱 Nông Dân Chăm Chỉ", rarity: "Thường", check: (p) => s(p, "farmHarvests") >= 1 },
  { id: "h078", name: "🌾 Chủ Trang Trại Lớn", rarity: "Hiếm", check: (p) => s(p, "farmHarvests") >= 20 },
  { id: "h079", name: "🚜 Địa Chủ Làng Discord", rarity: "Sử Thi", check: (p) => s(p, "farmHarvests") >= 100 },
  { id: "h080", name: "🥷 Đạo Tặc Vườn Rau", rarity: "Thường", check: (p) => s(p, "steals") >= 1 },
  { id: "h081", name: "🦊 Siêu Trộm Nông Sản", rarity: "Hiếm", check: (p) => s(p, "steals") >= 10 },
  { id: "h082", name: "🚨 Kẻ Bị Chó Rượt", rarity: "Thường", check: (p) => s(p, "stealCaught") >= 1 },
  { id: "h083", name: "🎣 Cần Thủ Tập Sự", rarity: "Thường", check: (p) => s(p, "fishCaught") >= 1 },
  { id: "h084", name: "🐟 Ngư Dân Lão Luyện", rarity: "Hiếm", check: (p) => s(p, "fishCaught") >= 25 },
  { id: "h085", name: "🦈 Kẻ Săn Cá Mập", rarity: "Sử Thi", check: (p) => s(p, "fishCaught") >= 100 },
  { id: "h086", name: "🐉 Câu Được Rồng Biển", rarity: "Huyền Thoại", check: (p) => s(p, "legendaryFish") >= 1 },
  { id: "h087", name: "🔱 Thần Biển Cả", rarity: "Huyền Thoại", check: (p) => s(p, "rodLevel") >= 4 },
  { id: "h088", name: "🗑️ Thánh Câu Toàn Rác", rarity: "Thường", check: (p) => s(p, "trashFish") >= 5 },

  // --- D&D, AI, XƯNG TỘI, VẼ & SHOP (12) ---
  { id: "h089", name: "🐉 Nhà Thám Hiểm D&D", rarity: "Thường", check: (p) => s(p, "dndTurns") >= 1 },
  { id: "h090", name: "🛡️ Anh Hùng Hầm Ngục", rarity: "Hiếm", check: (p) => s(p, "dndTurns") >= 20 },
  { id: "h091", name: "⚔️ Huyền Thoại D&D", rarity: "Sử Thi", check: (p) => s(p, "dndTurns") >= 60 },
  { id: "h092", name: "🕯️ Con Chiên Tội Lỗi", rarity: "Thường", check: (p) => s(p, "xungtoiCount") >= 1 },
  { id: "h093", name: "😈 Khách Quen Tòa Giải Tội", rarity: "Hiếm", check: (p) => s(p, "xungtoiCount") >= 10 },
  { id: "h094", name: "✝️ Sứ Giả Sám Hối", rarity: "Sử Thi", check: (p) => s(p, "xungtoiCount") >= 30 },
  { id: "h095", name: "🎨 Họa Sĩ AI", rarity: "Thường", check: (p) => s(p, "drawCount") >= 1 },
  { id: "h096", name: "🖼️ Nghệ Sĩ Đương Đại", rarity: "Hiếm", check: (p) => s(p, "drawCount") >= 10 },
  { id: "h097", name: "💬 Bạn Thân Kimi AI", rarity: "Thường", check: (p) => s(p, "ptCount") >= 10 },
  { id: "h098", name: "🛒 Tín Đồ Shopping", rarity: "Thường", check: (p) => s(p, "shopBought") >= 1 },
  { id: "h099", name: "🎖️ Nhà Sưu Tầm 25 Danh Hiệu", rarity: "Huyền Thoại", check: (p) => (p.titles || []).length >= 25 },
  { id: "h100", name: "👑 Độc Cô Cầu Bại 50 Danh Hiệu", rarity: "Thần Thoại", check: (p) => (p.titles || []).length >= 50 },
];

module.exports = { HIDDEN_TITLES };
