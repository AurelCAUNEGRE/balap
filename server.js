const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const host = "localhost";
let currentPort = Number(process.env.PORT || 5173);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

function safeResolve(requestPath) {
  const decoded = decodeURIComponent(requestPath.split("?")[0]);
  const cleanPath = decoded === "/" ? "/index.html" : decoded;
  const fullPath = path.normalize(path.join(root, cleanPath));

  if (!fullPath.startsWith(root)) {
    return null;
  }
  return fullPath;
}

const server = http.createServer((req, res) => {
  const fullPath = safeResolve(req.url || "/");
  if (!fullPath) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.stat(fullPath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = mimeTypes[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });

    const stream = fs.createReadStream(fullPath);
    stream.on("error", () => {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Internal Server Error");
    });
    stream.pipe(res);
  });
});

server.on("error", (error) => {
  if (error && error.code === "EADDRINUSE") {
    currentPort += 1;
    console.log(`Port in use, retrying on http://${host}:${currentPort}`);
    server.listen(currentPort, host);
    return;
  }
  throw error;
});

server.listen(currentPort, host, () => {
  console.log(`Dev server running on http://${host}:${currentPort}`);
});
