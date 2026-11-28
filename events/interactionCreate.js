const { Collection } = require("discord.js");

function buildArgsAndMentions(interaction) {
  const cmdName = interaction.commandName;
  const users = new Collection();
  const members = new Collection();
  const channels = new Collection();

  for (const opt of interaction.options.data) {
    if (opt.user) {
      users.set(opt.user.id, opt.user);
      if (opt.member) members.set(opt.user.id, opt.member);
    }
    if (opt.channel) {
      channels.set(opt.channel.id, opt.channel);
    }
  }

  let args = [];

  if (cmdName === "covua") {
    const opp = interaction.options.getUser("opponent");
    const botLevel = interaction.options.getString("bot_level");
    const bet = interaction.options.getInteger("bet");
    if (botLevel) {
      args.push(botLevel, "bot");
      if (bet !== null) args.push(String(bet));
    } else if (opp) {
      args.push(`<@${opp.id}>`);
      if (bet !== null) args.push(String(bet));
    }
  } else if (cmdName === "say") {
    const ch = interaction.options.getChannel("channel");
    const content = interaction.options.getString("content") || "";
    if (ch) args.push(`<#${ch.id}>`);
    args.push(...content.trim().split(/\s+/).filter(Boolean));
  } else if (cmdName === "info") {
    const scope = interaction.options.getString("scope");
    const user = interaction.options.getUser("user");
    if (scope === "server") args.push("server");
    else if (user) args.push(`<@${user.id}>`);
  } else if (cmdName === "quiz") {
    const topic = interaction.options.getString("topic");
    const count = interaction.options.getInteger("count");
    if (topic) args.push(...topic.trim().split(/\s+/).filter(Boolean));
    if (count !== null) args.push(String(count));
  } else if (cmdName === "dnd") {
    const action = interaction.options.getString("action");
    const detail = interaction.options.getString("detail");
    const user = interaction.options.getUser("user");
    if (action) args.push(action);
    if (detail) args.push(...detail.trim().split(/\s+/).filter(Boolean));
    if (user) args.push(`<@${user.id}>`);
  } else {
    for (const opt of interaction.options.data) {
      if (opt.user) {
        args.push(`<@${opt.user.id}>`);
      } else if (opt.channel) {
        args.push(`<#${opt.channel.id}>`);
      } else if (opt.value !== undefined && opt.value !== null) {
        args.push(...String(opt.value).trim().split(/\s+/).filter(Boolean));
      }
    }
  }

  return { args, mentions: { users, members, channels } };
}

module.exports = async (client, interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (!interaction.guild) {
    return interaction.reply({ content: "❌ Lệnh chỉ hoạt động trong server.", ephemeral: true });
  }

  const cmdName = interaction.commandName;
  const command = client.commands.get(cmdName);
  if (!command || typeof command.run !== "function") {
    return interaction.reply({ content: "❌ Lệnh này hiện chưa sẵn sàng.", ephemeral: true });
  }

  await interaction.deferReply().catch(() => {});

  const { args, mentions } = buildArgsAndMentions(interaction);
  let usedInitialReply = false;

  const channelProxy = new Proxy(interaction.channel, {
    get(target, prop) {
      if (prop === "sendTyping") return async () => {};
      const val = target[prop];
      return typeof val === "function" ? val.bind(target) : val;
    },
  });

  const fakeMessage = {
    id: interaction.id,
    author: interaction.user,
    member: interaction.member,
    guild: interaction.guild,
    channel: channelProxy,
    client: interaction.client,
    content: `${client.prefix || "mi"}${cmdName}${args.length ? " " + args.join(" ") : ""}`,
    mentions,
    deletable: false,
    delete: async () => {},
    react: async () => {},
    reply: async (payload) => {
      if (!usedInitialReply) {
        usedInitialReply = true;
        return await interaction.editReply(payload);
      }
      return await interaction.channel.send(payload);
    },
  };

  try {
    await command.run(client, fakeMessage, args);
    if (!usedInitialReply) {
      await interaction.deleteReply().catch(() => {});
    }
  } catch (error) {
    console.error(`Lỗi khi chạy slash /${cmdName}:`, error);
    const errPayload = { content: "❌ Đã xảy ra lỗi khi thực thi lệnh này." };
    if (!usedInitialReply) {
      await interaction.editReply(errPayload).catch(() => {});
    } else {
      await interaction.channel.send(errPayload).catch(() => {});
    }
  }
};

