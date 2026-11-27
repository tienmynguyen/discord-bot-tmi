module.exports = async (client, message) => {
  if (message.author.bot || !message.guild) return;

  const prefix = client.prefix || "mi";
  if (!message.content.toLowerCase().startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/\s+/);
  const cmd = args.shift()?.toLowerCase();
  if (!cmd) return;

  const command =
    client.commands.get(cmd) || client.commands.get(client.aliases.get(cmd));
  if (!command || typeof command.run !== "function") return;

  try {
    await command.run(client, message, args);
  } catch (error) {
    console.error(`Lỗi khi chạy lệnh ${cmd}:`, error);
    await message.reply("❌ Đã xảy ra lỗi khi thực thi lệnh này.").catch(() => {});
  }
};
