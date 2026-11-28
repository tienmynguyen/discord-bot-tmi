const { getAudioUrl } = require("google-tts-api");
const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    StreamType,
} = require("@discordjs/voice");
const { PermissionsBitField } = require("discord.js");
const { Readable } = require("stream");
const { request } = require("../../utils/http");

module.exports = {
    name: "tts",
    category: "voice",
    run: async (client, message, args) => {
        const { channel } = message.member.voice;
        if (!args[0]) return message.channel.send("?");
        if (!channel) return message.reply("r noi' o dau??");

        const permissions = channel.permissionsFor(message.guild.members.me);
        if (!permissions?.has(PermissionsBitField.Flags.Connect) || !permissions?.has(PermissionsBitField.Flags.Speak)) {
            return message.reply("❌ Tao không có quyền vào hoặc nói trong kênh thoại này.");
        }

        const string = args.join(" ");
        if (string.length > 200) {
            return message.channel.send("Viết ngắn ngắn thôi (<200 kí tự)");
        }

        let connection;
        try {
            const audioURL = getAudioUrl(string, {
                lang: "vi",
                slow: false,
                host: "https://translate.google.com",
                timeout: 10000,
            });

            const response = await request(audioURL);
            if (!response.ok) throw new Error("Không thể tải âm thanh từ Google");

            const audioBuffer = await response.buffer();
            const stream = Readable.from(audioBuffer);

            connection = joinVoiceChannel({
                channelId: channel.id,
                guildId: channel.guild.id,
                adapterCreator: channel.guild.voiceAdapterCreator,
            });

            const player = createAudioPlayer();
            const resource = createAudioResource(stream, {
                inputType: StreamType.Arbitrary,
            });

            connection.subscribe(player);
            player.play(resource);

            player.on(AudioPlayerStatus.Idle, () => {
                try { connection.destroy(); } catch {}
            });

            player.on("error", (err) => {
                console.error("TTS Player Error:", err);
                try { connection.destroy(); } catch {}
            });
        } catch (error) {
            console.error("TTS Error:", error);
            if (connection) {
                try { connection.destroy(); } catch {}
            }
            message.channel.send("Có lỗi xảy ra khi phát TTS.");
        }
    },
};
