const poke = require("./pokemon");

module.exports = {
  name: "pg",
  aliases: ["pgym"],
  category: "games",
  run: (client, message, args) => poke.run(client, message, ["battle", ...args]),
};

