// Run: node --test ai-gateway/server.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const { readConfig, createGateway, createRateLimiter, tokenMatches } = require("./server");

const TOKEN = "t".repeat(40);
const SECRET_TEXT = "Student proposal about Alice Example";

// A stand-in for Ollama that records what it was sent.
async function startFakeOllama({ models = ["mistral-small3.1:24b"], delayMs = 0 } = {}) {
  const received = [];
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      if (req.url === "/api/tags") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ models: models.map((name) => ({ name })) }));
        return;
      }
      received.push(body);
      setTimeout(() => {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ model: "mistral-small3.1:24b", choices: [{ message: { content: "1. Answer" } }] }));
      }, delayMs);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, received, url: `http://127.0.0.1:${server.address().port}` };
}

async function startGateway(overrides = {}) {
  const logs = [];
  const config = {
    ...readConfig({ GATEWAY_TOKEN: TOKEN, ALLOWED_MODELS: "mistral-small3.1:24b" }),
    ...overrides,
  };
  const server = createGateway(config, { log: (line) => logs.push(line) });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, logs, url: `http://127.0.0.1:${server.address().port}` };
}

const chatBody = (extra = {}) =>
  JSON.stringify({
    model: "mistral-small3.1:24b",
    stream: false,
    messages: [{ role: "user", content: SECRET_TEXT }],
    response_format: { type: "json_schema", json_schema: { name: "x", schema: { type: "object" } } },
    ...extra,
  });

const post = (url, body, token = TOKEN) =>
  fetch(`${url}/v1/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body,
  });

test("readConfig refuses a short token or no models", () => {
  assert.throws(() => readConfig({ GATEWAY_TOKEN: "short", ALLOWED_MODELS: "m" }), /GATEWAY_TOKEN/);
  assert.throws(() => readConfig({ GATEWAY_TOKEN: TOKEN }), /ALLOWED_MODELS/);
  const config = readConfig({ GATEWAY_TOKEN: TOKEN, ALLOWED_MODELS: " a , b:7b ," });
  assert.deepEqual(config.allowedModels, ["a", "b:7b"]);
  assert.equal(config.host, "127.0.0.1");
});

test("tokenMatches needs the exact Bearer token", () => {
  assert.equal(tokenMatches(`Bearer ${TOKEN}`, TOKEN), true);
  assert.equal(tokenMatches(`Bearer ${TOKEN}x`, TOKEN), false);
  assert.equal(tokenMatches(TOKEN, TOKEN), false);
  assert.equal(tokenMatches(undefined, TOKEN), false);
});

test("rate limiter allows N per rolling minute", () => {
  let t = 0;
  const allow = createRateLimiter(2, () => t);
  assert.equal(allow(), true);
  assert.equal(allow(), true);
  assert.equal(allow(), false);
  t = 60_000;
  assert.equal(allow(), true);
});

test("forwards an allowed request unchanged and logs no text", async (t) => {
  const ollama = await startFakeOllama();
  const gw = await startGateway({ ollamaUrl: ollama.url });
  t.after(() => { gw.server.close(); ollama.server.close(); });

  const body = chatBody();
  const response = await post(gw.url, body);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).choices[0].message.content, "1. Answer");
  assert.equal(ollama.received[0], body, "body reaches Ollama byte for byte, response_format included");

  const line = JSON.stringify(gw.logs);
  assert.equal(gw.logs[0].status, 200);
  assert.equal(gw.logs[0].model, "mistral-small3.1:24b");
  assert.ok(!line.includes("Alice"), "logs never contain request or answer text");
  assert.ok(!line.includes("1. Answer"));
});

test("rejects bad requests before they reach the model", async (t) => {
  const ollama = await startFakeOllama();
  const gw = await startGateway({ ollamaUrl: ollama.url, maxBodyBytes: 2000 });
  t.after(() => { gw.server.close(); ollama.server.close(); });

  assert.equal((await post(gw.url, chatBody(), "wrong")).status, 401);
  assert.equal((await post(gw.url, "not json")).status, 400);
  assert.equal((await post(gw.url, chatBody({ model: "llama3:70b" }))).status, 400);
  assert.equal((await post(gw.url, chatBody({ stream: true }))).status, 400);
  assert.equal((await post(gw.url, chatBody({ pad: "x".repeat(3000) }))).status, 413);
  assert.equal((await fetch(`${gw.url}/api/tags`)).status, 404, "Ollama's own API is not exposed");
  assert.equal(ollama.received.length, 0);
});

test("answers 429 once the minute's quota is used", async (t) => {
  const ollama = await startFakeOllama();
  const gw = await startGateway({ ollamaUrl: ollama.url, requestsPerMinute: 2 });
  t.after(() => { gw.server.close(); ollama.server.close(); });

  assert.equal((await post(gw.url, chatBody())).status, 200);
  assert.equal((await post(gw.url, chatBody())).status, 200);
  const third = await post(gw.url, chatBody());
  assert.equal(third.status, 429);
  assert.equal(third.headers.get("retry-after"), "60");
});

test("502 when Ollama is down, 504 when it is too slow", async (t) => {
  const down = await startGateway({ ollamaUrl: "http://127.0.0.1:9" });
  const slowOllama = await startFakeOllama({ delayMs: 500 });
  const slow = await startGateway({ ollamaUrl: slowOllama.url, upstreamTimeoutMs: 100 });
  t.after(() => { down.server.close(); slow.server.close(); slowOllama.server.close(); });

  assert.equal((await post(down.url, chatBody())).status, 502);
  assert.equal((await post(slow.url, chatBody())).status, 504);
});

test("health: ok, missing model, Ollama down", async (t) => {
  const ollama = await startFakeOllama({ models: ["mistral-small3.1:24b", "gemma3:latest"] });
  const ok = await startGateway({ ollamaUrl: ollama.url, allowedModels: ["mistral-small3.1:24b", "gemma3"] });
  const missing = await startGateway({ ollamaUrl: ollama.url, allowedModels: ["qwen3:32b"] });
  const down = await startGateway({ ollamaUrl: "http://127.0.0.1:9" });
  t.after(() => { ok.server.close(); missing.server.close(); down.server.close(); ollama.server.close(); });

  const okResponse = await fetch(`${ok.url}/health`);
  assert.equal(okResponse.status, 200);
  assert.deepEqual(await okResponse.json(), { status: "ok", ollama: "up" });

  const missingResponse = await fetch(`${missing.url}/health`);
  assert.equal(missingResponse.status, 503);
  assert.deepEqual((await missingResponse.json()).missingModels, ["qwen3:32b"]);

  assert.equal((await fetch(`${down.url}/health`)).status, 503);
});
