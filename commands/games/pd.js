const poke = require("./pokemon");

module.exports = {
  name: "pd",
  aliases: ["pdex"],
  category: "games",
  run: (client, message, args) => poke.run(client, message, ["dex", ...args]),
};

