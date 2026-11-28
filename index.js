const path = require("path");
const {
    Client,
    GatewayIntentBits,
    Partials,
    Collection,
} = require("discord.js");

require("dotenv").config({ path: path.join(__dirname, ".env") });

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessageReactions,
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

client.prefix = "mi";
client.commands = new Collection();
client.aliases = new Collection();
client.categories = new Collection();

["command", "event"].forEach((handler) =>
    require(`./handlers/${handler}`)(client)
);

process.on("unhandledRejection", (err) => {
    console.error("Unhandled Rejection:", err);
});

process.on("uncaughtException", (err) => {
    console.error("Uncaught Exception:", err);
});

client.login(process.env.TOKEN);