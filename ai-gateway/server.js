"use strict";
// MindHive AI gateway: the only door to the model server (Ollama) on the
// local AI machine. The MindHive backend sends OpenAI-style chat requests
// here with a secret token; the gateway checks them and passes them on to
// Ollama, which itself listens only on 127.0.0.1.
//
//   POST /v1/chat/completions  token, size, rate and model checks, then
//                              forwarded unchanged (response_format included)
//   GET  /health               200 when Ollama answers and every allowed model
//                              is installed, 503 otherwise; no token needed
//
// Logs one JSON line per request: time, status, duration, model and sizes,
// never the request or answer text. No dependencies beyond Node 22.
// Setup: README.md in this folder.

const http = require("node:http");
const crypto = require("node:crypto");

class HttpError extends Error {
  constructor(status, message, headers = {}) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

function readConfig(env = process.env) {
  const token = env.GATEWAY_TOKEN || "";
  if (token.length < 32) {
    throw new Error(
      "GATEWAY_TOKEN must be a random string of at least 32 characters (openssl rand -hex 32)."
    );
  }
  const allowedModels = (env.ALLOWED_MODELS || "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  if (!allowedModels.length) {
    throw new Error("ALLOWED_MODELS must list at least one model, e.g. mistral-small3.1:24b.");
  }
  return {
    token,
    allowedModels,
    host: env.HOST || "127.0.0.1",
    port: Number(env.PORT) || 8080,
    ollamaUrl: (env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/+$/, ""),
    maxBodyBytes: Number(env.MAX_BODY_BYTES) || 512 * 1024,
    requestsPerMinute: Number(env.REQUESTS_PER_MINUTE) || 30,
    upstreamTimeoutMs: Number(env.UPSTREAM_TIMEOUT_MS) || 120_000,
  };
}

// Compares hashes, so the check takes the same time whatever the token.
function tokenMatches(authorization, token) {
  const given = /^Bearer (.+)$/.exec(authorization || "")?.[1] || "";
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(token).digest();
  return crypto.timingSafeEqual(a, b);
}

// At most `perMinute` requests in any 60-second window.
function createRateLimiter(perMinute, now = Date.now) {
  const times = [];
  return function allow() {
    const t = now();
    while (times.length && t - times[0] >= 60_000) times.shift();
    if (times.length >= perMinute) return false;
    times.push(t);
    return true;
  };
}

// Ollama lists untagged models as "<name>:latest".
const withTag = (name) => (name.includes(":") ? name : `${name}:latest`);

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    if (Number(req.headers["content-length"]) > limit) {
      req.resume();
      reject(new HttpError(413, `Request body is over ${limit} bytes.`));
      return;
    }
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size <= limit) chunks.push(chunk);
    });
    req.on("end", () =>
      size > limit
        ? reject(new HttpError(413, `Request body is over ${limit} bytes.`))
        : resolve(Buffer.concat(chunks))
    );
    req.on("error", reject);
  });
}

function sendJson(res, status, value, headers = {}) {
  const body = JSON.stringify(value);
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(body);
  return Buffer.byteLength(body);
}

function createGateway(config, { log = (line) => console.log(JSON.stringify(line)) } = {}) {
  const allow = createRateLimiter(config.requestsPerMinute);

  async function health(entry) {
    try {
      const response = await fetch(`${config.ollamaUrl}/api/tags`, {
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) throw new Error(`Ollama answered ${response.status}`);
      const installed = new Set(((await response.json()).models || []).map((m) => m.name));
      const missing = config.allowedModels.filter((name) => !installed.has(withTag(name)));
      if (missing.length) {
        entry.error = `missing models: ${missing.join(", ")}`;
        return [503, { status: "degraded", ollama: "up", missingModels: missing }];
      }
      return [200, { status: "ok", ollama: "up" }];
    } catch (err) {
      entry.error = err.message;
      return [503, { status: "down", ollama: "down" }];
    }
  }

  async function chat(req, entry) {
    if (!tokenMatches(req.headers.authorization, config.token)) {
      req.resume();
      throw new HttpError(401, "Missing or wrong token.");
    }
    if (!allow()) {
      req.resume();
      throw new HttpError(429, "Too many requests; try again in a minute.", {
        "retry-after": "60",
      });
    }
    const raw = await readBody(req, config.maxBodyBytes);
    entry.bytesIn = raw.length;
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new HttpError(400, "The request body must be JSON.");
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new HttpError(400, "The request body must be a JSON object.");
    }
    entry.model = typeof body.model === "string" ? body.model : null;
    if (!config.allowedModels.includes(body.model)) {
      throw new HttpError(
        400,
        `Model not allowed here. Allowed: ${config.allowedModels.join(", ")}.`
      );
    }
    if (body.stream) {
      throw new HttpError(400, "Streaming is not supported; send stream: false.");
    }

    let upstream;
    try {
      upstream = await fetch(`${config.ollamaUrl}/v1/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: raw,
        signal: AbortSignal.timeout(config.upstreamTimeoutMs),
      });
    } catch (err) {
      if (err.name === "TimeoutError") {
        throw new HttpError(504, `The model gave no answer within ${config.upstreamTimeoutMs} ms.`);
      }
      throw new HttpError(502, "The model server is not reachable.");
    }
    const answer = Buffer.from(await upstream.arrayBuffer());
    return [upstream.status, answer, upstream.headers.get("content-type") || "application/json"];
  }

  return http.createServer(async (req, res) => {
    const started = Date.now();
    const path = (req.url || "").split("?")[0];
    const entry = { time: new Date(started).toISOString(), method: req.method, path };
    try {
      if (req.method === "GET" && path === "/health") {
        const [status, value] = await health(entry);
        entry.status = status;
        entry.bytesOut = sendJson(res, status, value);
      } else if (req.method === "POST" && path === "/v1/chat/completions") {
        const [status, answer, contentType] = await chat(req, entry);
        res.writeHead(status, { "content-type": contentType });
        res.end(answer);
        entry.status = status;
        entry.bytesOut = answer.length;
      } else {
        req.resume();
        throw new HttpError(404, "Not found.");
      }
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status >= 500) entry.error = err.message;
      entry.status = status;
      entry.bytesOut = sendJson(
        res,
        status,
        { error: { message: err instanceof HttpError ? err.message : "Gateway error." } },
        err.headers
      );
    } finally {
      entry.durationMs = Date.now() - started;
      log(entry);
    }
  });
}

module.exports = { readConfig, createGateway, createRateLimiter, tokenMatches };

if (require.main === module) {
  let config;
  try {
    config = readConfig();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  const server = createGateway(config);
  // Answers can take a while; let a request live a little longer than the
  // model call itself.
  server.requestTimeout = config.upstreamTimeoutMs + 10_000;
  server.listen(config.port, config.host, () => {
    console.log(
      JSON.stringify({
        time: new Date().toISOString(),
        event: "listening",
        host: config.host,
        port: config.port,
        models: config.allowedModels,
      })
    );
  });
  process.on("SIGTERM", () => server.close(() => process.exit(0)));
}
