# Local AI server for MindHive: setup guide

Status: ready to follow (2026-12-15). For whoever sets up the AI computer at NYU.
You need basic Linux command-line experience; every command is given.

## What you are building

MindHive's backend sends AI requests (for now: feedback help for proposal
reviewers) to a computer at NYU. A model runs there and the answer goes back.
Student text stays on machines we control instead of going to a commercial
AI company.

```
Browser ──▶ MindHive backend ──Tailscale──▶ AI computer at NYU
            (DigitalOcean)     (private       ├─ gateway :8080   token, limits, model list
                                network)      └─ Ollama  127.0.0.1:11434   runs the model
```

- The browser never talks to the AI computer. Only the MindHive backend does.
- **Ollama** runs the model. It has no login, so it only listens on the machine itself.
- The **gateway** (`ai-gateway/` in this repository) is the only door in. It
  checks a secret token, limits size and rate, allows only listed models, and
  logs no text.
- **Tailscale** connects the backend server and the AI computer over a private,
  encrypted network. No port is opened to the internet or to NYU's network.

If the AI computer is off, reviewers get a fixed template instead of AI help,
and the request's record says why. Nothing breaks.

## Contents

0. [Before you start](#0-before-you-start)
1. [Base system](#1-base-system)
2. [Ollama and the model](#2-ollama-and-the-model)
3. [Tailscale](#3-tailscale)
4. [The gateway](#4-the-gateway)
5. [Connect MindHive](#5-connect-mindhive)
6. [Monitoring](#6-monitoring)
7. [Maintenance](#7-maintenance)
8. [Troubleshooting](#8-troubleshooting)

---

## 0. Before you start

### Approvals

Requests contain student proposal text, which can include students' names.
Before real students use it:

- **NYU IT:** confirm a self-run server is allowed on the campus network and
  that Tailscale may be used. Ask before buying or installing anything.
- **IRB / NYU IT security:** review the setup, since it processes data about
  students.
- **DOE data protection agreement:** add this machine as a place where student
  data is processed.

### Hardware

The GPU's memory (VRAM) decides which models fit. A compressed (4-bit) model
needs about 0.6 GB per billion parameters, plus memory for the text it reads
(see [context length](#context-length-and-parallel-requests)).

| GPU memory | Model size that fits | Examples |
|---|---|---|
| 8–12 GB | up to ~8B | `qwen3:8b`, `gemma3:4b` |
| 24 GB | up to ~27–32B | `mistral-small3.1:24b`, `gemma3:27b`, `qwen3:32b` |
| 48 GB+ | up to ~70B | `llama3.3:70b` |

Also needed:

- RAM: at least as much as the GPU memory; 64 GB is comfortable.
- Disk: an SSD with at least 200 GB free. Each model takes 5–45 GB.
- A wired network connection.
- A spot where the machine can run day and night, ideally on a UPS.

Fill in for this machine before continuing:

| | |
|---|---|
| GPU and VRAM | |
| RAM | |
| Disk | |
| Hostname | e.g. `mindhive-ai` |
| Person responsible | |

### Accounts

- **Tailscale:** one account for MindHive, owned by the project (not a
  personal account of someone who might leave). The free plan is enough.
- **SSH access to the MindHive backend server**, for step 5. This is the
  production server; coordinate with whoever runs deploys.

---

## 1. Base system

### 1.1 Install Ubuntu

1. Install **Ubuntu Server 24.04 LTS** from a USB stick
   ([ubuntu.com/download/server](https://ubuntu.com/download/server)).
2. During installation:
   - hostname: e.g. `mindhive-ai`
   - create your admin user with a strong password
   - tick **Install OpenSSH server** (needed until Tailscale is set up)
   - don't install the optional "snaps"
3. After the first boot, log in and update everything:
   ```
   sudo apt update && sudo apt full-upgrade -y
   sudo reboot
   ```

### 1.2 NVIDIA driver

```
sudo ubuntu-drivers install
sudo reboot
```

Check: `nvidia-smi` shows the card, its memory and a driver version. If it
says "command not found" or "no devices", the driver didn't install; run
`ubuntu-drivers devices` to see the recommended one.

### 1.3 Restart after a power cut

In the BIOS/UEFI setup (press Del or F2 while booting), find **Restore on AC
power loss** (sometimes "After power failure") and set it to **Power On**.

### 1.4 Automatic security updates

```
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades    # answer "Yes"
```

Optional, so kernel updates take effect: let it reboot at night. In
`/etc/apt/apt.conf.d/50unattended-upgrades` set:

```
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";
```

### 1.5 Firewall

Block everything incoming except SSH:

```
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw enable
sudo ufw status verbose
```

SSH stays open only until Tailscale SSH works (step 3.4).

---

## 2. Ollama and the model

### 2.1 Install

```
curl -fsSL https://ollama.com/install.sh | sh
```

This creates an `ollama` service that starts at boot and listens only on
`127.0.0.1:11434`. **Keep it that way.** Never set `OLLAMA_HOST=0.0.0.0`:
Ollama has no login, so anyone who can reach it can use the GPU, and download
or delete models.

Check:

```
ollama -v
systemctl status ollama          # "active (running)"
curl http://127.0.0.1:11434/api/version
```

### 2.2 Settings

```
sudo systemctl edit ollama
```

Add these lines in the space the editor shows, then save:

```
[Service]
Environment="OLLAMA_KEEP_ALIVE=24h"
Environment="OLLAMA_CONTEXT_LENGTH=16384"
Environment="OLLAMA_NUM_PARALLEL=2"
```

```
sudo systemctl restart ollama
```

- `OLLAMA_KEEP_ALIVE=24h`: keep the model in GPU memory. By default it
  unloads after 5 idle minutes, and the next request waits while it reloads.
- `OLLAMA_CONTEXT_LENGTH=16384`: see below. **Don't skip this.**
- `OLLAMA_NUM_PARALLEL=2`: answer two requests at the same time.

#### Context length and parallel requests

The context length is how much text (in tokens; one token is about 4
characters) the model can read in one request. **When a request is longer,
Ollama silently cuts it**, with no error, so the model answers about part of
the proposal. MindHive sends the whole proposal, up to about 15,000 tokens for
a long one, so 16384 is the minimum.

Context costs GPU memory, once for each parallel request. Check that
everything fits with the model you chose (2.3):

```
ollama ps        # PROCESSOR should say "100% GPU"
nvidia-smi       # memory used vs. total
```

If `ollama ps` shows a CPU share (e.g. "30%/70% CPU/GPU"), the model doesn't
fit and answers will be several times slower. Lower `OLLAMA_NUM_PARALLEL` to
1, or pick a smaller model. With spare memory you can raise
`OLLAMA_NUM_PARALLEL` to 4 for a whole class reviewing at once.

### 2.3 Download and test a model

Start with one model that fits the GPU (table in step 0), for example:

```
ollama pull mistral-small3.1:24b
ollama run mistral-small3.1:24b "In one sentence, what makes a good research question?"
ollama ps
```

The first answer takes longer while the model loads. Then check `ollama ps`
as described above.

**Choosing a model:** compare two or three candidates on real proposals with
names removed, before students use it. Check that suggestions are specific,
correct about the study design, and kind, and that the wait is acceptable.
The model can be changed later without touching MindHive's code.

**Record versions** in a note kept with this guide's table from step 0. A tag
like `mistral-small3.1:24b` can point to a different model after a later
download:

```
ollama -v
ollama list          # the ID column identifies the exact model
```

---

## 3. Tailscale

### 3.1 Prepare the access rules

In the Tailscale admin console (login.tailscale.com), open **Access
controls** and replace the policy with the following. Put the people who may
administer the AI computer (their Tailscale login emails) in `group:ai-admins`.

```json
{
  "groups": {
    "group:ai-admins": ["admin1@example.edu", "admin2@example.edu"]
  },
  "tagOwners": {
    "tag:ai-server": ["group:ai-admins"],
    "tag:mindhive-backend": ["group:ai-admins"]
  },
  "acls": [
    // The MindHive backend may reach only the gateway port.
    { "action": "accept", "src": ["tag:mindhive-backend"], "dst": ["tag:ai-server:8080"] },
    // Admins may reach the AI computer (SSH, health checks).
    { "action": "accept", "src": ["group:ai-admins"], "dst": ["tag:ai-server:*"] }
  ],
  "ssh": [
    {
      "action": "check",
      "src": ["group:ai-admins"],
      "dst": ["tag:ai-server"],
      "users": ["autogroup:nonroot"]
    }
  ]
}
```

With this policy, nothing else on the Tailscale network can reach either
machine, and the backend can't reach the AI computer's SSH or Ollama.

### 3.2 Install on the AI computer

```
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --ssh --advertise-tags=tag:ai-server
```

Open the link it prints and log in with an `ai-admins` account. Then:

```
tailscale ip -4          # the machine's private address, 100.x.y.z; note it
sudo ufw allow in on tailscale0
```

Tagged machines don't need their Tailscale login renewed, so the connection
won't silently expire.

### 3.3 Install on the MindHive backend server

On the DigitalOcean server that runs Keystone (this is production; it doesn't
restart anything):

```
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --advertise-tags=tag:mindhive-backend
```

No `--ssh` here: the backend keeps its usual SSH access.

### 3.4 Switch the AI computer to Tailscale SSH

From your own computer, with Tailscale installed and logged in as an
`ai-admins` member:

```
ssh <your-user>@mindhive-ai          # or the 100.x.y.z address
```

**Only once that works**, close the normal SSH port on the AI computer:

```
sudo ufw delete allow OpenSSH
sudo ufw status verbose               # only tailscale0 is allowed in
```

From then on the machine accepts nothing from the campus network. People
outside NYU who help with administration need a Tailscale login in
`group:ai-admins`, or can be given this one machine through Tailscale's
machine sharing.

---

## 4. The gateway

### 4.1 Node.js 22

```
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v           # v22.x
```

### 4.2 Code and service account

```
sudo useradd --system --no-create-home --shell /usr/sbin/nologin mindhive-ai
sudo git clone --depth 1 --filter=blob:none --sparse \
  https://github.com/mindhiveproject/mindhive.git /opt/mindhive-src
cd /opt/mindhive-src && sudo git sparse-checkout set ai-gateway
sudo mkdir -p /opt/mindhive-ai-gateway
sudo cp /opt/mindhive-src/ai-gateway/server.js /opt/mindhive-ai-gateway/
```

The gateway is one file using only Node's built-in modules: no `npm install`.

### 4.3 Settings

```
sudo cp /opt/mindhive-src/ai-gateway/gateway.env.example /etc/mindhive-ai-gateway.env
openssl rand -hex 32          # this is the token; copy it
sudo nano /etc/mindhive-ai-gateway.env
```

Fill in:

- `GATEWAY_TOKEN`: the token you just made.
- `ALLOWED_MODELS`: the model(s) from step 2.3, as `ollama list` names them.
- `HOST`: the address from `tailscale ip -4`. Not `0.0.0.0`.

Then make the file readable only by root and the service:

```
sudo chown root:mindhive-ai /etc/mindhive-ai-gateway.env
sudo chmod 640 /etc/mindhive-ai-gateway.env
```

Keep a copy of the token in the project's password manager. It goes into
MindHive's settings in step 5, and never into git.

### 4.4 Start it

```
sudo cp /opt/mindhive-src/ai-gateway/mindhive-ai-gateway.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now mindhive-ai-gateway
systemctl status mindhive-ai-gateway       # "active (running)"
journalctl -u mindhive-ai-gateway -n 20    # a "listening" line
```

Check on the AI computer:

```
curl http://$(tailscale ip -4):8080/health
# {"status":"ok","ollama":"up"}
```

---

## 5. Connect MindHive

### 5.1 Check from the backend server

On the MindHive backend server:

```
curl http://<ai-computer-100.x.y.z>:8080/health

curl http://<ai-computer-100.x.y.z>:8080/v1/chat/completions \
  -H "Authorization: Bearer <token>" -H "content-type: application/json" \
  -d '{"model":"mistral-small3.1:24b","stream":false,"messages":[{"role":"user","content":"Say hi"}]}'
```

The second command should return JSON with the model's answer. Also check
that this fails (Ollama isn't reachable from outside):

```
curl -m 5 http://<ai-computer-100.x.y.z>:11434/api/version     # times out
```

### 5.2 MindHive settings

In `keystone/.env` on the backend server:

```
AI_FEEDBACK_PROVIDER=openai-compatible
AI_FEEDBACK_BASE_URL=http://<ai-computer-100.x.y.z>:8080/v1
AI_FEEDBACK_API_KEY=<token>
AI_FEEDBACK_MODEL=mistral-small3.1:24b
AI_FEEDBACK_TIMEOUT_MS=120000
```

Restart the backend the way deploys normally do.

### 5.3 Test on the website

1. Sign in as an admin and open a project review.
2. Under a review question with a text box, click **Generate feedback help**.
3. Suggestions should appear within about half a minute.
4. In the Keystone admin UI, open **Ai Threads**: the newest entry should
   have status `complete` and the model's name in its result. Status
   `fallback` means the AI computer couldn't be used; the `error` field says
   why (see [Troubleshooting](#8-troubleshooting)).

---

## 6. Monitoring

`/health` is reachable only over Tailscale, so an ordinary website-uptime
service can't check it. Instead, the AI computer reports in: a heartbeat
service (for example healthchecks.io, which has a free plan) expects a ping
every 5 minutes and emails or messages Slack when the pings stop.

1. Create a check at the heartbeat service with a 5-minute period. It gives
   you a ping URL.
2. On the AI computer, `sudo crontab -u mindhive-ai -e` and add:
   ```
   */5 * * * * curl -fsS -m 10 http://100.x.y.z:8080/health && curl -fsS -m 10 <ping-url> > /dev/null
   ```
   (Use the machine's real Tailscale address.)

A ping is sent only when the gateway, Ollama and the models are all fine, so
one alert covers a power cut, a crash and a missing model.

---

## 7. Maintenance

| Task | How |
|---|---|
| See requests | `journalctl -u mindhive-ai-gateway -f` (no text is logged) |
| Update the gateway | `cd /opt/mindhive-src && sudo git pull && sudo cp ai-gateway/server.js /opt/mindhive-ai-gateway/ && sudo systemctl restart mindhive-ai-gateway` |
| Update Ollama | re-run the install command from 2.1; then `ollama -v` and record it |
| Change model | `ollama pull <new>`, add it to `ALLOWED_MODELS`, restart the gateway, change `AI_FEEDBACK_MODEL` on the backend, then `ollama rm <old>` once unused |
| Disk space | `df -h /` ; models are in `/usr/share/ollama/.ollama/models` |
| Change the token | new value in `/etc/mindhive-ai-gateway.env` and in `AI_FEEDBACK_API_KEY` on the backend; restart both |
| GPU health | `nvidia-smi` (temperature, memory) |

Record every model and Ollama change with the date.

---

## 8. Troubleshooting

| What you see | Likely cause | Fix |
|---|---|---|
| `/health` 503, `missingModels` | A model in `ALLOWED_MODELS` isn't downloaded | `ollama pull <model>`, or fix the name |
| `/health` 503, `"ollama":"down"` | Ollama stopped | `sudo systemctl restart ollama`; `journalctl -u ollama -n 50` |
| `curl` to the gateway hangs | Gateway not running, wrong `HOST`, or Tailscale rule | `systemctl status mindhive-ai-gateway`; `tailscale status`; check the access rules (3.1) |
| Gateway won't start after reboot | Tailscale address not ready yet | it retries every 5 s; check `tailscale status` |
| Thread `fallback`, error "401" | Token differs between the two machines | compare `GATEWAY_TOKEN` and `AI_FEEDBACK_API_KEY` |
| Thread `fallback`, error "Model not allowed" | `AI_FEEDBACK_MODEL` not in `ALLOWED_MODELS` | make the names match exactly |
| Thread `fallback`, error "no answer within" | Too slow | `ollama ps`: if part runs on CPU, see 2.2; or raise both timeouts |
| Thread `fallback`, error "429" | More than `REQUESTS_PER_MINUTE` | raise it in the gateway settings |
| Answers ignore the end of long proposals | Context too short | check `OLLAMA_CONTEXT_LENGTH` (2.2) |

---

## Where data goes

- Proposal text and the reviewer's draft travel from the backend to the AI
  computer over Tailscale (encrypted).
- Ollama doesn't store prompts or answers.
- The gateway logs time, status, duration, model and size, never text.
- MindHive's database keeps a record of each request (`AiThread`: the draft
  and the answer, not the full proposal), visible to admins only.
