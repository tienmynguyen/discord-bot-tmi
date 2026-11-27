const { createReminder } = require("../../utility/reminderManager");

function parseDurationMs(str) {
  if (!str) return null;
  const match = str.trim().toLowerCase().match(/^(\d+)(s|m|h|d)$/);
  if (!match) return null;
  const val = parseInt(match[1], 10);
  if (val <= 0) return null;
  const unit = match[2];
  const mult = unit === "s" ? 1000 : unit === "m" ? 60000 : unit === "h" ? 3600000 : 86400000;
  return val * mult;
}

module.exports = {
  name: "remind",
  aliases: ["nhac", "hen"],
  category: "utility",
  run: async (client, message, args) => {
    const timeArg = args[0];
    const delayMs = parseDurationMs(timeArg);
    const text = args.slice(1).join(" ").trim();

    if (!delayMs || !text) {
      return message.reply(
        "❗ Cú pháp: `miremind <thời gian> <nội dung>` (VD: `miremind 15m tắt bếp đi` hoặc `miremind 2h học bài`)"
      );
    }

    const reminder = await createReminder(client, {
      userId: message.author.id,
      channelId: message.channel.id,
      text,
      delayMs,
    });

    const unix = Math.floor(reminder.dueAt / 1000);
    return message.reply(`⏰ Đã đặt nhắc nhở! Tao sẽ tag bạn vào <t:${unix}:F> (<t:${unix}:R>).`);
  },
};

