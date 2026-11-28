const { EmbedBuilder } = require("discord.js");

module.exports = {
    name: "help",
    category: "info",
    aliases: ["hlep", "cmds"],
    run: (client, message, args) => {
        const embed = new EmbedBuilder()
            .setColor("#00ccff")
            .setTitle("📖 Danh sách lệnh của Bot (Prefix: mi)")
            .setDescription("Dưới đây là toàn bộ các lệnh hiện có:")
            .addFields(
                {
                    name: "💰 Kinh tế & Cửa hàng (Economy)",
                    value:
                        "`midiemdanh` - Điểm danh mỗi ngày nhận **500 xu** (+300 xu mỗi mốc 7 ngày)\n" +
                        "`mixu [@user]` - Xem số dư xu (mặc định **500 xu**)\n" +
                        "`mitop` - Bảng xếp hạng Top 10 đại gia xu\n" +
                        "`migive @user <xu>` - Chuyển xu cho người khác\n" +
                        "`mishop` - Mua & trang bị danh hiệu (hiện trong `miinfo`)",
                },
                {
                    name: "🎮 Mini-games nhiều người (Chat)",
                    value:
                        "`midnd [help|create|start]` - Phiêu lưu D&D với Kimi AI (lưu MongoDB)\n" +
                        "`miroll [1d20|2d6+3]` - Tung xúc xắc D&D\n" +
                        "`mibaucua [stop]` - Bầu Cua tự động 24/7 mỗi 1 phút (**100 xu**/lượt)\n" +
                        "`mixidach [cược]` - Sòng Xì Dách nhiều người (nút bấm)\n" +
                        "`mixo @user [cược]` - Cờ Caro 3x3 vô hạn thời gian\n" +
                        "`micovua @user [cược]` hoặc `micovua <easy|medium|hard|gm> bot [cược]` - Cờ Vua đấu người/Stockfish\n" +
                        "`micp [cược]` - Giải thế cờ vua (Mate 3/4/5, random 500 thế, tính điểm Elo)\n" +
                        "`mikbb @user [cược]` - Oẳn Tù Tì thách đấu\n" +
                        "`miquiz [chủ đề] [số câu]` - Đố vui AI trắc nghiệm (**+80 xu**/câu)\n" +
                        "`midoanso [giới hạn]` - Đua đoán số (thắng **+100 xu**)\n" +
                        "`minoitu [từ mở đầu]` - Nối từ (2 ngày/lượt, không thưởng xu)",
                },
                {
                    name: "ℹ️ Thông tin & Tiện ích (Info / Utility)",
                    value:
                        "`miinfo [@user | server]` - Xem thông tin chi tiết user, xu, danh hiệu hoặc server\n" +
                        "`miavt [@user]` - Xem avatar\n" +
                        "`miping` - Kiểm tra độ trễ bot & MongoDB Atlas\n" +
                        "`mipoll <Câu hỏi> | <A> | <B>` - Tạo bình chọn nút bấm\n" +
                        "`miremind <10m/2h> <nội dung>` - Đặt hẹn giờ nhắc nhở\n" +
                        "`mihelp` - Xem bảng lệnh này",
                },
                {
                    name: "🎉 Giải trí & AI (Fun)",
                    value:
                        "`misay [#kênh] <nội dung>` - Nhờ bot nói hộ\n" +
                        "`misadboi` - Gửi ảnh meme sadboi\n" +
                        "`mixungtoi <tội lỗi>` - Xưng tội với Cha sứ giả troll (Kimi K3.1 Pro)\n" +
                        "`mipt <câu hỏi>` - Chat với AI (Kimi K3.1 Pro)\n" +
                        "`midraw <mô tả>` - Vẽ ảnh AI (**30 xu**/lần • Gemini 3.1 Flash Image)",
                },
                {
                    name: "🔊 Âm thanh (Voice)",
                    value:
                        "`mitts <nội dung>` - Đọc văn bản tiếng Việt vào voice\n" +
                        "`mims <tên/link>` (hoặc `miplay`) - Phát nhạc YouTube\n" +
                        "`miskip` / `mistop` - Bỏ qua hoặc dừng nhạc",
                },
                {
                    name: "🛡️ Quản trị (Moderation)",
                    value:
                        "`miban @user [lý do]` - Ban thành viên\n" +
                        "`mikick @user` - Kick thành viên\n" +
                        "`mimute @user <10m/1h/0> [lý do]` - Timeout thật (0 để gỡ)\n" +
                        "`miclear <1-100>` - Xóa hàng loạt tin nhắn\n" +
                        "`miwelcome [#kênh | off]` - Bật/tắt chào mừng thành viên mới",
                }
            )
            .setFooter({ text: `Yêu cầu bởi ${message.member.displayName}` })
            .setTimestamp();

        message.channel.send({ embeds: [embed] });
    },
};
