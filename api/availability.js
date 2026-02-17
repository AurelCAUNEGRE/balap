const { Redis } = require("@upstash/redis");

const redis = Redis.fromEnv();
const LIST_KEY = "balap:availability";

function sanitizeText(input, maxLength) {
  return String(input || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function isKvConfigured() {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

module.exports = async function handler(req, res) {
  if (!isKvConfigured()) {
    res.status(503).json({
      error: "KV_NOT_CONFIGURED",
      message: "Stockage non configure."
    });
    return;
  }

  if (req.method === "GET") {
    try {
      const items = await redis.lrange(LIST_KEY, 0, 299);
      res.status(200).json({
        items: Array.isArray(items) ? items : []
      });
      return;
    } catch (_error) {
      res.status(500).json({ error: "READ_FAILED" });
      return;
    }
  }

  if (req.method === "POST") {
    const fullName = sanitizeText(req.body && req.body.fullName, 80);
    const goal = sanitizeText(req.body && req.body.goal, 240);

    if (!fullName || !goal) {
      res.status(400).json({ error: "INVALID_INPUT" });
      return;
    }

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      fullName,
      goal,
      createdAt: new Date().toISOString()
    };

    try {
      await redis.lpush(LIST_KEY, entry);
      await redis.ltrim(LIST_KEY, 0, 299);
      res.status(201).json({ ok: true });
      return;
    } catch (_error) {
      res.status(500).json({ error: "WRITE_FAILED" });
      return;
    }
  }

  res.setHeader("Allow", "GET, POST");
  res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
};
