const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const host = "localhost";
let currentPort = Number(process.env.PORT || 5173);
const availabilityFile = path.join(root, "availability.json");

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

function readAvailability() {
  try {
    if (!fs.existsSync(availabilityFile)) {
      return [];
    }
    const raw = fs.readFileSync(availabilityFile, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_error) {
    return [];
  }
}

function writeAvailability(items, callback) {
  const content = JSON.stringify(items, null, 2);
  fs.writeFile(availabilityFile, content, "utf8", callback);
}

function sanitizeText(input, maxLength) {
  return String(input || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function handleAvailabilityApi(req, res) {
  if (req.method === "GET") {
    const items = readAvailability().sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ items }));
    return true;
  }

  if (req.method === "POST") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 32) {
        req.destroy();
      }
    });

    req.on("end", () => {
      let payload;
      try {
        payload = JSON.parse(body);
      } catch (_error) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Invalid JSON payload." }));
        return;
      }

      const fullName = sanitizeText(payload.fullName, 80);
      const goal = sanitizeText(payload.goal, 240);

      if (!fullName || !goal) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "fullName and goal are required." }));
        return;
      }

      const items = readAvailability();
      const nextItems = [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          fullName,
          goal,
          createdAt: new Date().toISOString()
        },
        ...items
      ].slice(0, 300);

      writeAvailability(nextItems, (error) => {
        if (error) {
          res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: "Unable to save entry." }));
          return;
        }

        res.writeHead(201, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true }));
      });
    });

    return true;
  }

  res.writeHead(405, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ error: "Method not allowed." }));
  return true;
}

const server = http.createServer((req, res) => {
  if ((req.url || "").split("?")[0] === "/api/availability") {
    handleAvailabilityApi(req, res);
    return;
  }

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
