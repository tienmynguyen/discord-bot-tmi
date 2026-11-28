const poke = require("./pokemon");

module.exports = {
  name: "pvp",
  aliases: ["ppvp"],
  category: "games",
  run: (client, message, args) => poke.run(client, message, ["pvp", ...args]),
};

