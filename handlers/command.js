const { readdirSync } = require("fs");
const path = require("path");

module.exports = (client) => {
  let count = 0;
  const commandsRoot = path.join(__dirname, "..", "commands");
  readdirSync(commandsRoot).forEach((dir) => {
    const dirPath = path.join(commandsRoot, dir);
    const commands = readdirSync(dirPath).filter((file) =>
      file.endsWith(".js")
    );
    for (const file of commands) {
      const pull = require(path.join(dirPath, file));
      if (pull.name) {
        count++;
        client.commands.set(pull.name, pull);
      } else {
        continue;
      }
      if (pull.aliases && Array.isArray(pull.aliases))
        pull.aliases.forEach((alias) => client.aliases.set(alias, pull.name));
    }
  });

  console.log(`${count} lệnh đã sẵn sàng!`);
};
