const { connectMongo } = require("../database/mongo");
const { resumeAll } = require("../games/baucuaManager");
const { resumeReminders } = require("../utility/reminderManager");
const { registerSlashCommands } = require("../handlers/slash");

module.exports = async (client) => {
  console.log("Bot is ready!");
  client.user.setPresence({
    activities: [{ name: "đang chơi GTA VI | /help" }],
    status: "online",
  });
  await registerSlashCommands(client);
  await connectMongo();
  await resumeAll(client);
  await resumeReminders(client);
};
