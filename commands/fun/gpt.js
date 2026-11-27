const { isConfigured, generateChat } = require("../../ai/provider");

module.exports = {
    name: "pt",
    category: "fun",
    aliases: ["gpt", "ai"],
    run: async (client, message, args) => {
        if (!isConfigured()) {
            return message.reply("🛠️ Tính năng AI chat (`mipt`) đang tạm bảo trì để chuyển sang mô hình mới.");
        }

        const prompt = args.join(" ").trim();
        if (!prompt) {
            return message.reply("❗ Hãy nhập câu hỏi hoặc nội dung để trò chuyện.");
        }

        const conversationLog = [
            { role: "system", content: "You are a friendly chatbot." },
        ];

        try {
            await message.channel.sendTyping();
            const prevMessages = await message.channel.messages.fetch({ limit: 15 });
            prevMessages.reverse();

            prevMessages.forEach((msg) => {
                const cleanedContent = msg.content.replace(/^mi(pt|gpt|ai)\b/i, "").trim();
                if (!cleanedContent || msg.content.startsWith("!")) return;
                if (msg.author.id !== client.user.id && msg.author.bot) return;

                if (msg.author.id === client.user.id) {
                    conversationLog.push({
                        role: "assistant",
                        content: cleanedContent,
                    });
                } else if (msg.author.id === message.author.id) {
                    conversationLog.push({
                        role: "user",
                        content: cleanedContent,
                    });
                }
            });

            const replyText = await generateChat(conversationLog);
            if (!replyText) {
                return message.reply("❌ Không nhận được phản hồi từ AI.");
            }

            if (replyText.length > 1950) {
                return message.reply(replyText.slice(0, 1950) + "\n...");
            }

            return message.reply(replyText);
        } catch (error) {
            console.error("❌ Lỗi AI Chat:", error);
            return message.reply("❌ Có lỗi xảy ra khi xử lý yêu cầu. Vui lòng thử lại sau.");
        }
    },
};