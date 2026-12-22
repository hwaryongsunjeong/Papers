import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../dist/index.html", import.meta.url));
createServer((request, response) => {
  if (
    !["GET", "HEAD"].includes(request.method) ||
    request.url.split("?")[0] !== "/"
  ) {
    response.writeHead(404).end();
    return;
  }
  response
    .writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    })
    .end(html);
}).listen(6007, "127.0.0.1", () => console.log("http://127.0.0.1:6007"));
