const poke = require("./pokemon");

module.exports = {
  name: "ps",
  aliases: ["pshop"],
  category: "games",
  run: (client, message, args) => poke.run(client, message, ["shop", ...args]),
};

