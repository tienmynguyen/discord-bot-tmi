const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");
const { isConfigured, generateChat } = require("../../ai/provider");
const { addBalance, trackStat } = require("../../economy/db");

const activeChannels = new Set();
const LABELS = ["A", "B", "C", "D"];
const EMOJIS = ["🇦", "🇧", "🇨", "🇩"];
const RANDOM_TOPICS = [
  "kiến thức tổng hợp thú vị",
  "đố mẹo hài hước Việt Nam",
  "anime và manga nổi tiếng",
  "khoa học vũ trụ",
  "lịch sử thế giới và Việt Nam",
  "game và công nghệ",
  "địa lý thế giới",
  "âm nhạc và điện ảnh",
];

const REWARD_WIN = 80;

async function fetchQuizQuestion(topic, askedQuestions = []) {
  const avoidText = askedQuestions.length
    ? `\nKhông lặp lại các câu hỏi đã hỏi: ${askedQuestions.slice(-5).join(" | ")}.`
    : "";

  const prompt = `Tạo 1 câu hỏi trắc nghiệm bằng tiếng Việt về chủ đề: "${topic}".${avoidText}
Yêu cầu:
- Câu hỏi rõ ràng, thú vị, có 4 đáp án ngắn gọn (dưới 55 ký tự mỗi đáp án), chỉ có 1 đáp án đúng duy nhất.
- Trả về DUY NHẤT 1 JSON hợp lệ theo mẫu sau (không viết thêm chữ nào ngoài JSON):
{
  "question": "Nội dung câu hỏi?",
  "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
  "correctIndex": 0,
  "explanation": "Giải thích ngắn gọn 1 câu tại sao đúng."
}`;

  const raw = await generateChat(
    [
      { role: "system", content: "Bạn là người ra đề đố vui trắc nghiệm thông minh, chính xác, trả về JSON chuẩn." },
      { role: "user", content: prompt },
    ],
    { temperature: 0.9 }
  );

  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const jsonStr = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;
  const parsed = JSON.parse(jsonStr);

  if (
    typeof parsed.question !== "string" ||
    !Array.isArray(parsed.options) ||
    parsed.options.length !== 4 ||
    typeof parsed.correctIndex !== "number" ||
    parsed.correctIndex < 0 ||
    parsed.correctIndex > 3
  ) {
    throw new Error("Invalid quiz JSON");
  }

  return {
    question: parsed.question.trim(),
    options: parsed.options.map((o) => String(o).slice(0, 75)),
    correctIndex: parsed.correctIndex,
    explanation: typeof parsed.explanation === "string" ? parsed.explanation.trim() : "",
  };
}

function buildOptionRow(disabled = false, correctIndex = -1) {
  return new ActionRowBuilder().addComponents(
    LABELS.map((lbl, idx) => {
      let style = ButtonStyle.Secondary;
      if (disabled && correctIndex !== -1) {
        style = idx === correctIndex ? ButtonStyle.Success : ButtonStyle.Secondary;
      }
      return new ButtonBuilder()
        .setCustomId(`quiz_${idx}`)
        .setLabel(lbl)
        .setEmoji(EMOJIS[idx])
        .setStyle(style)
        .setDisabled(disabled);
    })
  );
}

module.exports = {
  name: "quiz",
  aliases: ["quizz", "dovui"],
  category: "games",
  run: async (client, message, args) => {
    if (!isConfigured()) {
      return message.reply("❌ Chưa cấu hình `API_KEY` cho Kimi AI trong `.env`.");
    }

    if (activeChannels.has(message.channel.id)) {
      return message.reply("⚠️ Kênh này đang có lượt Đố Vui diễn ra!");
    }

    let count = 1;
    const lastArg = args[args.length - 1];
    let topicArgs = args;
    if (lastArg && /^\d+$/.test(lastArg)) {
      count = Math.max(1, Math.min(10, parseInt(lastArg, 10)));
      topicArgs = args.slice(0, -1);
    }

    const topic =
      topicArgs.join(" ").trim() ||
      RANDOM_TOPICS[Math.floor(Math.random() * RANDOM_TOPICS.length)];

    activeChannels.add(message.channel.id);

    try {
      const scores = new Map();
      const asked = [];

      for (let qIdx = 1; qIdx <= count; qIdx++) {
        await message.channel.sendTyping();

        let quiz;
        try {
          quiz = await fetchQuizQuestion(topic, asked);
        } catch (err) {
          console.error("❌ Lỗi tạo câu hỏi quiz:", err);
          await message.channel.send("❌ AI tạo câu hỏi bị lỗi, đang bỏ qua câu này...");
          continue;
        }

        asked.push(quiz.question);

        const optionsText = quiz.options
          .map((opt, i) => `${EMOJIS[i]} **${LABELS[i]}.** ${opt}`)
          .join("\n");

        const embed = new EmbedBuilder()
          .setColor("#5865F2")
          .setTitle(`🧠 ĐỐ VUI AI${count > 1 ? ` (Câu ${qIdx}/${count})` : ""} — ${topic}`)
          .setDescription(
            `**${quiz.question}**\n\n${optionsText}\n\n⏳ *Có **20 giây** — Ai bấm đúng đầu tiên nhận **+${REWARD_WIN} xu**!*`
          );

        const qMsg = await message.channel.send({
          embeds: [embed],
          components: [buildOptionRow(false)],
        });

        const answeredUsers = new Set();
        let winnerId = null;

        await new Promise((resolve) => {
          const collector = qMsg.createMessageComponentCollector({ time: 20000 });

          collector.on("collect", async (interaction) => {
            const uid = interaction.user.id;
            if (answeredUsers.has(uid)) {
              return interaction.reply({
                content: "⏳ Bạn đã trả lời câu này rồi!",
                ephemeral: true,
              });
            }

            answeredUsers.add(uid);
            const picked = parseInt(interaction.customId.replace("quiz_", ""), 10);

            if (picked === quiz.correctIndex) {
              winnerId = uid;
              collector.stop("answered_correct");
              await interaction.deferUpdate().catch(() => {});
            } else {
              await interaction.reply({
                content: `❌ Sai rồi! Đáp án **${LABELS[picked]}** chưa chính xác.`,
                ephemeral: true,
              });
            }
          });

          collector.on("end", () => resolve());
        });

        const correctLabel = `${EMOJIS[quiz.correctIndex]} **${LABELS[quiz.correctIndex]}. ${quiz.options[quiz.correctIndex]}**`;
        let resultFooter = "";

        if (winnerId) {
          const newBal = await addBalance(winnerId, REWARD_WIN);
          await trackStat(winnerId, "quizWins", 1);
          scores.set(winnerId, (scores.get(winnerId) || 0) + 1);
          resultFooter = `🎉 <@${winnerId}> trả lời đúng nhanh nhất! (**+${REWARD_WIN} xu** • Tổng: **${newBal} xu**)`;
        } else {
          resultFooter = "⏰ Hết giờ! Không có ai trả lời đúng câu này.";
        }

        const doneEmbed = new EmbedBuilder()
          .setColor(winnerId ? "#00cc66" : "#ff5555")
          .setTitle(`🧠 KẾT QUẢ${count > 1 ? ` (Câu ${qIdx}/${count})` : ""}`)
          .setDescription(
            `**${quiz.question}**\n\n` +
            `✅ Đáp án đúng: ${correctLabel}\n` +
            (quiz.explanation ? `💡 *${quiz.explanation}*\n\n` : "\n") +
            resultFooter
          );

        await qMsg.edit({
          embeds: [doneEmbed],
          components: [buildOptionRow(true, quiz.correctIndex)],
        }).catch(() => {});

        if (qIdx < count) {
          await new Promise((r) => setTimeout(r, 2500));
        }
      }

      if (count > 1) {
        const ranking = [...scores.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([id, pts], i) => `${i + 1}. <@${id}> — **${pts}** câu đúng`)
          .join("\n");

        await message.channel.send({
          embeds: [
            new EmbedBuilder()
              .setColor("#ffd700")
              .setTitle("🏆 TỔNG KẾT ĐỐ VUI AI")
              .setDescription(ranking || "Chưa có ai ghi điểm trong loạt câu hỏi này."),
          ],
        }).catch(() => {});
      }
    } finally {
      activeChannels.delete(message.channel.id);
    }
  },
};

