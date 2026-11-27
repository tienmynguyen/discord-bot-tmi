module.exports = {
  name: "say",
  category: "fun",
  run: async (client, message, args) => {
    if (message.deletable) {
      await message.delete().catch(() => {});
    }

    // Kiểm tra xem có mention kênh nào không
    const mentionedChannel = message.mentions.channels.first();
    let targetChannel = message.channel;
    let content = args.join(" ");

    if (mentionedChannel && args[0] === `<#${mentionedChannel.id}>`) {
      targetChannel = mentionedChannel;
      content = args.slice(1).join(" ");
    }

    if (!content.trim()) {
      return message.channel.send("Bạn chưa nhập nội dung để bot nói!");
    }

    try {
      await targetChannel.send(content);
    } catch (error) {
      console.error(error);
      message.channel.send("Không thể gửi tin nhắn tới kênh được chọn!");
    }
  },
};
