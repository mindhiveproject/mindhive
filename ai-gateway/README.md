# MindHive AI gateway

A small service for the local AI computer. It lets the MindHive backend use
the model on that computer, and nothing else.

**Full setup, from a bare machine to the first answer on the website:**
[docs/local-ai-server.md](../docs/local-ai-server.md).

```
MindHive backend ──Tailscale──▶ gateway :8080 ──▶ Ollama 127.0.0.1:11434
  (Keystone)          (token, limits, model list)     (no login of its own)
```

## Endpoints

- `POST /v1/chat/completions`: OpenAI-style chat request. Needs
  `Authorization: Bearer <GATEWAY_TOKEN>`, a model from `ALLOWED_MODELS`,
  `stream: false`, a body under `MAX_BODY_BYTES`, and at most
  `REQUESTS_PER_MINUTE`. The request goes to Ollama unchanged, including
  `response_format` for structured answers. Ollama's other endpoints
  (downloading or deleting models) are not reachable through the gateway.
- `GET /health`: 200 when Ollama answers and every allowed model is installed,
  503 otherwise. No token needed.

Logs one JSON line per request (time, status, duration, model, sizes) to the
journal. It never logs request or answer text.

## Files

| File | Goes to |
|---|---|
| `server.js` | `/opt/mindhive-ai-gateway/server.js`. One file, Node 22 built-ins only: no `npm install` |
| `gateway.env.example` | `/etc/mindhive-ai-gateway.env` (mode 640, `root:mindhive-ai`) |
| `mindhive-ai-gateway.service` | `/etc/systemd/system/` |

## Settings

| Variable | Default | |
|---|---|---|
| `GATEWAY_TOKEN` | required | at least 32 characters: `openssl rand -hex 32` |
| `ALLOWED_MODELS` | required | comma-separated, as `ollama list` names them |
| `HOST` | `127.0.0.1` | set to the machine's Tailscale address |
| `PORT` | `8080` | |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | |
| `MAX_BODY_BYTES` | `524288` | |
| `REQUESTS_PER_MINUTE` | `30` | |
| `UPSTREAM_TIMEOUT_MS` | `120000` | |

## Tests

`node --test ai-gateway/server.test.js` (uses a fake Ollama; no model needed).
