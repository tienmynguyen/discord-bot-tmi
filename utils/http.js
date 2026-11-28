const http = require("http");
const https = require("https");

function request(url, { method = "GET", headers = {}, body = null, timeout = 30000 } = {}, redirects = 3) {
  if (typeof globalThis.fetch === "function") {
    return globalThis.fetch(url, { method, headers, body }).then(async (res) => ({
      ok: res.ok,
      status: res.status,
      text: async () => res.text(),
      json: async () => res.json(),
      buffer: async () => Buffer.from(await res.arrayBuffer()),
    }));
  }

  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === "http:" ? http : https;
    const req = lib.request(
      parsed,
      { method, headers, timeout },
      (res) => {
        if (
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location &&
          redirects > 0
        ) {
          const nextUrl = new URL(res.headers.location, url).toString();
          res.resume();
          resolve(request(nextUrl, { method, headers, body, timeout }, redirects - 1));
          return;
        }

        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const buf = Buffer.concat(chunks);
          const status = res.statusCode || 0;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            text: async () => buf.toString("utf8"),
            json: async () => JSON.parse(buf.toString("utf8")),
            buffer: async () => buf,
          });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("Request timeout"));
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

module.exports = { request };

