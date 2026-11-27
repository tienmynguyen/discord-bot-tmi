const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState,
} = require("@discordjs/voice");

const queues = new Map();

function getYtdl() {
  try {
    return require("@distube/ytdl-core");
  } catch {
    try {
      return require("ytdl-core");
    } catch {
      return null;
    }
  }
}

function getOrCreateQueue(guild, voiceChannel, textChannel) {
  let queue = queues.get(guild.id);
  if (queue) {
    queue.textChannel = textChannel;
    return queue;
  }

  const player = createAudioPlayer();
  const connection = joinVoiceChannel({
    channelId: voiceChannel.id,
    guildId: guild.id,
    adapterCreator: guild.voiceAdapterCreator,
  });

  connection.subscribe(player);

  queue = {
    guildId: guild.id,
    voiceChannel,
    textChannel,
    connection,
    player,
    songs: [],
    playing: false,
  };

  player.on(AudioPlayerStatus.Idle, () => {
    queue.songs.shift();
    playNext(guild.id);
  });

  player.on("error", (error) => {
    console.error("Music player error:", error);
    queue.textChannel?.send("❌ Lỗi khi phát bài hát, đang chuyển sang bài tiếp theo...").catch(() => {});
    queue.songs.shift();
    playNext(guild.id);
  });

  connection.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      await Promise.race([
        entersState(connection, VoiceConnectionStatus.Signalling, 5000),
        entersState(connection, VoiceConnectionStatus.Connecting, 5000),
      ]);
    } catch {
      destroyQueue(guild.id);
    }
  });

  queues.set(guild.id, queue);
  return queue;
}

function playNext(guildId) {
  const queue = queues.get(guildId);
  if (!queue) return;

  const song = queue.songs[0];
  if (!song) {
    queue.playing = false;
    destroyQueue(guildId);
    return;
  }

  const ytdl = getYtdl();
  if (!ytdl) {
    queue.textChannel?.send(
      "❌ Thiếu thư viện stream YouTube (`@distube/ytdl-core`). Hãy chạy `npm install @distube/ytdl-core` để phát nhạc."
    ).catch(() => {});
    destroyQueue(guildId);
    return;
  }

  try {
    const stream = ytdl(song.url, {
      filter: "audioonly",
      highWaterMark: 1 << 25,
      quality: "highestaudio",
    });
    const resource = createAudioResource(stream, { inlineVolume: true });
    resource.volume?.setVolume(0.5);

    queue.playing = true;
    queue.player.play(resource);
    queue.textChannel?.send(`🎶 Đang phát: **${song.title}**`).catch(() => {});
  } catch (err) {
    console.error("Stream error:", err);
    queue.songs.shift();
    playNext(guildId);
  }
}

function skipSong(guildId) {
  const queue = queues.get(guildId);
  if (!queue || !queue.playing) return false;
  queue.player.stop(true);
  return true;
}

function destroyQueue(guildId) {
  const queue = queues.get(guildId);
  if (!queue) return false;
  queue.songs = [];
  queue.playing = false;
  try {
    queue.player.stop(true);
    queue.connection.destroy();
  } catch {}
  queues.delete(guildId);
  return true;
}

module.exports = {
  queues,
  getYtdl,
  getOrCreateQueue,
  playNext,
  skipSong,
  destroyQueue,
};

