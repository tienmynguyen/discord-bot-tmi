const { EmbedBuilder } = require("discord.js");

module.exports = {
    name: "help",
    category: "info",
    aliases: ["hlep", "cmds"],
    run: (client, message, args) => {
        const embed = new EmbedBuilder()
            .setColor("#00ccff")
            .setTitle(`📖 Danh sách lệnh của Bot (Prefix: mi)`)
            .setDescription("Dưới đây là toàn bộ các lệnh hiện có:")
            .addFields(
                {
                    name: "💰 Kinh tế & Điểm danh (Economy)",
                    value:
                        "`midiemdanh` (hoặc `midaily`) - Điểm danh mỗi ngày nhận **500 xu**\n" +
                        "`mixu [@user]` - Xem số dư xu (mặc định có **500 xu**)",
                },
                {
                    name: "🎮 Mini-games nhiều người (Chat)",
                    value:
                        "`minoitu [từ mở đầu]` - Nối từ (2 ngày/lượt, không thưởng xu)\n" +
                        "`midoanso [giới hạn]` - Đua đoán số (thắng **+100 xu**)\n" +
                        "`mibaucua [stop]` - Bầu Cua tự động 24/7 mỗi 1 phút (**100 xu**/lượt)\n" +
                        "`mixo @user [cược]` - Cờ Caro 3x3 vô hạn thời gian\n" +
                        "`micovua @user [cược]` - Cờ Vua vô hạn thời gian",
                },
                {
                    name: "ℹ️ Thông tin (Info)",
                    value:
                        "`miinfo [@user | server]` - Xem thông tin chi tiết user hoặc server\n" +
                        "`miavt [@user]` - Xem avatar\n" +
                        "`mihelp` - Xem bảng lệnh này",
                },
                {
                    name: "🎉 Giải trí & AI (Fun)",
                    value:
                        "`misay [#kênh] <nội dung>` - Nhờ bot nói hộ\n" +
                        "`misadboi` - Gửi ảnh meme sadboi\n" +
                        "`mixungtoi <tội lỗi>` - Xưng tội với Cha sứ giả troll (Kimi K3.1 Pro)\n" +
                        "`mipt <câu hỏi>` - Chat với AI (Kimi K3.1 Pro)\n" +
                        "`midraw <mô tả>` - Vẽ ảnh AI (Gemini 3.1 Flash Image)",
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
                        "`mimute @user [lý do]` - Mute (troll)",
                }
            )
            .setFooter({ text: `Yêu cầu bởi ${message.member.displayName}` })
            .setTimestamp();

        message.channel.send({ embeds: [embed] });
    },
};