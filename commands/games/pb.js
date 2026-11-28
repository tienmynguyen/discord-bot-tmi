const poke = require("./pokemon");

module.exports = {
  name: "pb",
  aliases: ["pbag"],
  category: "games",
  run: (client, message, args) => poke.run(client, message, ["bag", ...args]),
};

