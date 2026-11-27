const { EmbedBuilder } = require("discord.js");
const { isConfigured, generateImage } = require("../../ai/provider");

module.exports = {
    name: "draw",
    category: "fun",
    run: async (client, message, args) => {
        if (!isConfigured()) {
            return message.reply("🛠️ Tính năng vẽ AI (`midraw`) đang tạm bảo trì để chuyển sang mô hình mới.");
        }

        const prompt = args.join(" ").trim();
        if (!prompt) {
            return message.reply("❗ Hãy nhập mô tả bức ảnh bạn muốn vẽ.");
        }

        try {
            await message.channel.sendTyping();
            const imageUrl = await generateImage(prompt);

            if (!imageUrl) {
                return message.reply("❌ Không nhận được ảnh từ AI.");
            }

            const embed = new EmbedBuilder()
                .setColor("Blue")
                .setTitle(`Tuyệt tác về: ${prompt.slice(0, 200)}`)
                .setImage(imageUrl)
                .setFooter({ text: "100 điểm" });

            await message.channel.send({ embeds: [embed] });
        } catch (error) {
            console.error("❌ Lỗi AI Draw:", error);
            await message.reply("❌ Có lỗi xảy ra khi tạo ảnh.");
        }
    },
};