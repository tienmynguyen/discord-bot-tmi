const { startChannel, stopChannel } = require("../../games/baucuaManager");

module.exports = {
  name: "baucua",
  aliases: ["bc"],
  category: "games",
  run: async (client, message, args) => {
    const sub = args[0]?.toLowerCase();

    if (sub === "stop" || sub === "off" || sub === "tat") {
      const stopped = await stopChannel(message.channel.id);
      if (!stopped) {
        return message.reply("⚠️ Kênh này hiện không có sòng Bầu Cua nào đang chạy.");
      }
      return message.reply("🛑 Đã tắt sòng Bầu Cua 24/7 ở kênh này.");
    }

    const started = await startChannel(client, message.channel.id);
    if (!started) {
      return message.reply("⚠️ Sòng Bầu Cua 24/7 đang chạy sẵn ở kênh này rồi! (Dùng `mibaucua stop` để tắt)");
    }
  },
};
