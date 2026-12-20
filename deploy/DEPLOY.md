# Deploy the demo

The demo runs as three containers:

- `gateway` serves the dashboard and `/api`, checks invite links, and counts each invite's rounds. It is the only service with a published port.
- `llama-base` and `llama-ft` run `llama-server` with the base model and the retrained model (seed 17), both Q4_K_M on the CPU. They sit on an internal network with no route out.

The report, the cases and the agent traces work without an invite. Only the live comparison needs one.

## Before you start

- Docker with Compose v2 (`docker compose version`).
- `models/base-q4_k_m.gguf` and `models/ft-q4_k_m.gguf`. `models/` is not in git. Build the files with `uv run python -m scripts.to_gguf`, or copy them from a machine that has them. Check them against `models/SHA256SUMS`.

Run every command below from the repository root.

## 1. Write the settings

```sh
cp deploy/gateway.config.example.json deploy/gateway.config.json
```

`deploy/gateway.config.json` is not in git. Its fields:

| Field | Meaning |
|---|---|
| `listen` | Address inside the container. Keep `0.0.0.0:8080`. |
| `models` | The two `llama-server` services, `base` first. `label` is the name the page shows. |
| `invites` | One entry per invited company: `name`, `sha256` of its key, `expires_on` (the last day it works, Taipei time, `YYYY-MM-DD`), and optional `revoked`. |
| `daily_limit` | Rounds per invite per day. The count resets at midnight, Taipei time. |
| `max_sessions` | Browsers one invite can use at the same time. |
| `session_idle_s` | Seconds without a request before a session stops counting as active. |
| `queue_max` | Rounds that can wait for one model. More are turned away and not counted. |
| `timeout_s` | Seconds one side may take, waiting and inference together. |
| `max_input_chars` | Longest question, in characters. |
| `secure_cookie` | Set to `true` when the page is served over HTTPS. |

## 2. Add an invite

Make a random key and its SHA-256. The gateway accepts only the hash in lowercase hex.

Bash:

```sh
key=$(openssl rand -hex 16)
printf '%s' "$key" | sha256sum | cut -d' ' -f1
echo "$key"
```

PowerShell (`Get-FileHash` prints uppercase, so the hash is lowered):

```powershell
$key = [guid]::NewGuid().ToString('N')
$bytes = [Text.Encoding]::UTF8.GetBytes($key)
$hash = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($bytes)).Replace('-', '').ToLower()
$hash; $key
```

Add the hash to `invites` in `deploy/gateway.config.json`, for example with an expiry 30 days out:

```json
"invites": [
  { "name": "example-company", "sha256": "<the 64-character hash>", "expires_on": "2027-02-19" }
]
```

The invite link is `https://<your host>/invite/<key>`. Send the link, keep no copy of the key. To revoke an invite, set `"revoked": true` and restart the gateway (`docker compose -f deploy/docker-compose.yml restart gateway`).

A master key has no daily limit and no session limit. Put its hash in `deploy/.env`, which Compose reads and git ignores:

```sh
ADL_MASTER_KEY_SHA256=<the 64-character hash>
```

## 3. Start

```sh
docker compose -f deploy/docker-compose.yml up -d --build
docker compose -f deploy/docker-compose.yml ps
```

The two `llama-server` services show `healthy` after the models load, usually within a minute. Then open `http://127.0.0.1:8080/invite/<key>`. The gateway sets a cookie and opens the analysis screen, where the live comparison is.

The port is published on `127.0.0.1:8080`. To publish it on another address or port, set `ADL_BIND` and `ADL_PORT` in `deploy/.env`. Put the gateway behind a proxy that serves HTTPS, and set `secure_cookie` to `true`.

## Logs

```sh
docker compose -f deploy/docker-compose.yml logs gateway
```

The gateway writes one line per request: method, path without the query, status and time. An invite link is written as `/invite/{token}`. Questions, answers and cookies are never written.

## Stop

```sh
docker compose -f deploy/docker-compose.yml down
```

This removes the containers and the two networks. Nothing else is kept: the gateway counts in memory.

## Limits

- The gateway counts rounds and sessions in memory. A restart clears the day's counts and signs every reader out; invite links still work. An expiry comes from the settings and does not move on restart.
- One gateway only. Several copies would not share the counts.
- Each `llama-server` handles one request at a time (`-np 1`) with 2 threads, limited to 1 CPU and 768 MB.

## Run the gateway without Docker

For work on the gateway or the page:

1. Copy `gateway/config.example.json` to `gateway/config.json` and add an invite as in step 2. This file listens on `127.0.0.1:8080` only.
2. Start the two models on ports 8081 (base) and 8082 (ft), for example with `tools/bin/llama-server -m models/base-q4_k_m.gguf --port 8081 -c 2048 -np 1 -t 2 --jinja --offline`.
3. Build the page (`npm run build` in `dashboard/`), then run `cargo run` in `gateway/`.

`npm run dev` in `dashboard/` sends `/api` and `/invite` to `127.0.0.1:8080`, so the page in development uses the same gateway.

## When the prompt or the schema changes

`gateway/decision.json` holds the system prompt, the decoding schema and the sampling settings the evaluation used. Write it again from the Python code:

```sh
uv run python -c "import json; from src.prompts import SYSTEM_PROMPT; from src.infer_llama import SAMPLING, llama_schema; json.dump({'system_prompt': SYSTEM_PROMPT, 'schema': llama_schema(), 'sampling': SAMPLING}, open('gateway/decision.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=2)"
```

Then rebuild: `docker compose -f deploy/docker-compose.yml up -d --build`.
