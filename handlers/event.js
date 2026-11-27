const { readdirSync } = require("fs");
const path = require("path");

module.exports = (client) => {
  let count = 0;
  const eventsRoot = path.join(__dirname, "..", "events");
  const files = readdirSync(eventsRoot);
  for (const f of files) {
    if (!f.endsWith(".js")) continue;
    const eventName = f.substring(0, f.indexOf(".js"));
    const event = require(path.join(eventsRoot, f));
    client.on(eventName, event.bind(null, client));
    count++;
  }
  console.log(`${count} event đã sẵn sàng!`);
};
