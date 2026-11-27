const { EmbedBuilder } = require("discord.js");
const { getDB, connectMongo } = require("../../database/mongo");

module.exports = {
  name: "ping",
  aliases: ["status"],
  category: "info",
  run: async (client, message, args) => {
    const start = Date.now();
    const msg = await message.reply("🏓 Đang đo...");
    const msgLatency = Date.now() - start;
    const wsPing = Math.round(client.ws.ping);

    let dbStatus = "Chế độ JSON cục bộ";
    let db = getDB();
    if (!db && process.env.MONGODB_URI) {
      db = await connectMongo();
    }
    if (db) {
      const dbStart = Date.now();
      await db.command({ ping: 1 });
      dbStatus = `MongoDB Atlas: **${Date.now() - dbStart} ms**`;
    }

    const embed = new EmbedBuilder()
      .setColor("#00cc66")
      .setTitle("📡 TRẠNG THÁI HỆ THỐNG")
      .addFields(
        { name: "💬 Phản hồi tin nhắn", value: `**${msgLatency} ms**`, inline: true },
        { name: "🌐 Discord API", value: `**${wsPing} ms**`, inline: true },
        { name: "🗄️ Cơ sở dữ liệu", value: dbStatus, inline: false }
      )
      .setTimestamp();

    await msg.edit({ content: "", embeds: [embed] });
  },
};

