const { destroyQueue } = require("../../voice/musicManager");

module.exports = {
    name: "stop",
    aliases: ["leave"],
    category: "voice",
    run: async (client, message, args) => {
        if (!message.member.voice.channel) {
            return message.reply("❌ Bạn cần ở trong kênh thoại để dừng nhạc.");
        }
        const ok = destroyQueue(message.guild.id);
        if (!ok) {
            return message.reply("⚠️ Bot hiện không phát nhạc.");
        }
        await message.reply("⏹️ Đã dừng nhạc và rời kênh thoại.");
    },
};

