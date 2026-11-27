const ytSearch = require("yt-search");
const { PermissionsBitField } = require("discord.js");
const { getYtdl, getOrCreateQueue, playNext } = require("../../voice/musicManager");

module.exports = {
    name: "ms",
    aliases: ["play"],
    category: "voice",
    description: "Phát nhạc YouTube trong kênh thoại",
    run: async (client, message, args) => {
        const voiceChannel = message.member.voice.channel;
        if (!voiceChannel) {
            return message.reply("❌ Bạn cần vào một kênh thoại trước!");
        }

        const permissions = voiceChannel.permissionsFor(message.guild.members.me);
        if (!permissions?.has(PermissionsBitField.Flags.Connect)) {
            return message.reply("❌ Tao không có quyền vào kênh thoại này.");
        }
        if (!permissions?.has(PermissionsBitField.Flags.Speak)) {
            return message.reply("❌ Tao không có quyền nói trong kênh thoại này.");
        }

        if (!args.length) {
            return message.reply("❗ Hãy nhập tên bài hát hoặc link YouTube.");
        }

        if (!getYtdl()) {
            return message.reply(
                "❌ Thiếu thư viện `@distube/ytdl-core`. Hãy chạy `npm install @distube/ytdl-core` để bật tính năng phát nhạc."
            );
        }

        const query = args.join(" ");
        const result = await ytSearch(query);
        const video = result?.videos?.[0];

        if (!video) {
            return message.reply("❌ Không tìm thấy bài hát nào phù hợp.");
        }

        const queue = getOrCreateQueue(message.guild, voiceChannel, message.channel);
        queue.songs.push({
            title: video.title,
            url: video.url,
            duration: video.timestamp,
        });

        if (!queue.playing) {
            playNext(message.guild.id);
        } else {
            await message.reply(`➕ Đã thêm vào hàng đợi: **${video.title}** (${video.timestamp})`);
        }
    },
};