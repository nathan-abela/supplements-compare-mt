import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join } from "node:path";

const root = join(import.meta.dirname, "../../../dist/client");
const base = "/supplements-compare-mt/";
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = join(root, path.replace(base, "/"));
  if (
    await stat(file).then(
      (s) => s.isDirectory(),
      () => false,
    )
  )
    file = join(file, "index.html");
  const body = await readFile(file).catch(() => null);
  res.writeHead(body ? 200 : 404, {
    "content-type": body ? (types[extname(file)] ?? "application/octet-stream") : "text/html",
  });
  res.end(body ?? (await readFile(join(root, "404.html"))));
}).listen(4391, "127.0.0.1", () => console.log("serving on 4391"));
