const { EmbedBuilder } = require("discord.js");
const { isConfigured, generateChat } = require("../../ai/provider");
const { trackStat } = require("../../economy/db");

const PRIEST_SYSTEM_PROMPT = `Bạn là một "Cha sứ giả" (linh mục giả mạo, lầy lội, hài hước và hơi troll) đang ngồi trong tòa giải tội trên Discord.
Nhiệm vụ của bạn:
1. Tiếp nhận lời xưng tội của "con chiên" bằng giọng điệu vừa trang nghiêm giả trân ("Ta nhân danh...", "Hỡi con chiên lạc lối...") vừa lầy lội, cà khịa, hài hước tự nhiên bằng tiếng Việt.
2. Đưa ra lời khuyên mang tính troll, châm biếm nhẹ nhàng, bất ngờ nhưng vẫn vui vẻ và thân thiện (không xúc phạm nặng nề hay độc hại).
3. Kết thúc bằng một "hình phạt chuộc tội" ngớ ngẩn, hài hước (ví dụ: tự tát nhẹ vào má 3 cái, uống 1 ly nước lọc, hoặc khen bản thân đẹp trai/xinh gái 5 lần).
4. Trả lời ngắn gọn, súc tích (dưới 1200 ký tự).`;

module.exports = {
  name: "xungtoi",
  aliases: ["xt", "confess"],
  category: "fun",
  run: async (client, message, args) => {
    if (!isConfigured()) {
      return message.reply("❌ Chưa cấu hình `API_KEY` trong `.env` để gọi AI Kimi.");
    }

    const confession = args.join(" ").trim();
    if (!confession) {
      return message.reply(
        "🕯️ Con hãy nói rõ tội lỗi của mình đi... VD: `mixungtoi hôm nay con lỡ ăn vụng mì tôm của bạn`"
      );
    }

    try {
      await message.channel.sendTyping();

      const replyText = await generateChat(
        [
          { role: "system", content: PRIEST_SYSTEM_PROMPT },
          {
            role: "user",
            content: `Con chiên "${message.member?.displayName || message.author.username}" xưng tội: "${confession}"`,
          },
        ],
        { temperature: 0.9 }
      );

      if (!replyText) {
        return message.reply("🕯️ Cha sứ đang bận đi pha trà, con quay lại xưng tội sau nhé.");
      }

      const embed = new EmbedBuilder()
        .setColor("#8b5cf6")
        .setTitle("🕯️ TÒA GIẢI TỘI ONLINE")
        .addFields(
          {
            name: `🙏 Lời xưng tội của ${message.member?.displayName || message.author.username}`,
            value: confession.slice(0, 1000),
          },
          {
            name: "✝️ Phán quyết của Cha sứ giả",
            value: replyText.slice(0, 1024),
          }
        )
        .setFooter({ text: "Kimi K3.1 Pro • Chỉ mang tính chất giải trí" })
        .setTimestamp();

      await message.reply({ embeds: [embed] });
      await trackStat(message.author.id, "xungtoiCount", 1);
    } catch (error) {
      console.error("❌ Lỗi mixungtoi:", error);
      await message.reply("❌ Cha sứ bị mất sóng giữa chừng rồi, con thử xưng tội lại sau nhé!");
    }
  },
};

