const { connectMongo } = require("../database/mongo");
const { resumeAll } = require("../games/baucuaManager");

module.exports = async (client) => {
  console.log("Bot is ready!");
  client.user.setPresence({
    activities: [{ name: "đùa tình cảm" }],
    status: "online",
  });
  await connectMongo();
  await resumeAll(client);
};
