const poke = require("./pokemon");

module.exports = {
  name: "ph",
  aliases: ["phunt"],
  category: "games",
  run: (client, message, args) => poke.run(client, message, ["hunt", ...args]),
};

