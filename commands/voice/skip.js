const { skipSong } = require("../../voice/musicManager");

module.exports = {
    name: "skip",
    aliases: ["next"],
    category: "voice",
    run: async (client, message, args) => {
        if (!message.member.voice.channel) {
            return message.reply("❌ Bạn cần ở trong kênh thoại để bỏ qua bài hát.");
        }
        const ok = skipSong(message.guild.id);
        if (!ok) {
            return message.reply("⚠️ Hiện không có bài hát nào đang phát.");
        }
        await message.reply("⏭️ Đã bỏ qua bài hát hiện tại.");
    },
};

