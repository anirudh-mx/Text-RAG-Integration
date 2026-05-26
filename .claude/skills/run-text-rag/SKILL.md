---
name: run-text-rag
description: Build, run, and drive the Text-RAG API (Express + Postgres/pgvector + Ollama). Use when asked to start, launch, run, smoke-test, or drive Text-RAG, or to ingest a document and query it end-to-end through the live API.
---

Text-RAG is a local Retrieval-Augmented Generation app: upload
PDF/DOCX/XLSX/TXT/MD, it chunks + embeds with `nomic-embed-text` into
Postgres/pgvector, and answers questions with an Ollama LLM grounded on the
retrieved chunks. Drive it with the committed Node harness
**`.claude/skills/run-text-rag/driver.mjs`**, which launches the Express server
(now `backend/src/server.js`), waits for `/health`, then runs the full
ingest → query → list → delete flow against the live server and cleans up after
itself.

The repo is split into two folders:
- **`backend/`** — the Express + pgvector + Ollama REST API (everything that used
  to live at the unit root: `src/`, `package.json`, `.env`, `sample.txt`).
- **`frontend/`** — a Vite + React UI for the API (upload, query, and view/delete
  documents and chunks). See `frontend/README.md` to run it.

All paths below are relative to the unit root (`D:\MERN\Text-RAG`) unless noted;
backend commands run from `backend/`. This is a **Windows + PowerShell** machine;
the harness is plain Node, so it runs the same from PowerShell or bash.

## Prerequisites

Three things must already be running. These are the exact checks I ran to confirm
them on this machine — run them before anything else:

```bash
node --version                                 # v24.11.1 here (needs Node 18+ for global fetch)
curl -s http://localhost:11434/api/tags        # Ollama must be up and list the models below
```

```bash
# Postgres + pgvector must be reachable at DATABASE_URL (probe via the bundled pg client):
node -e "const {Pool}=require('pg');const p=new Pool({connectionString:'postgres://postgres:Test@localhost:5432/testdb',connectionTimeoutMillis:4000});(async()=>{const c=await p.connect();console.log((await c.query('select version()')).rows[0].version.slice(0,30));await c.query('CREATE EXTENSION IF NOT EXISTS vector');console.log('pgvector OK');c.release();await p.end();})().catch(e=>{console.log('DB ERR',e.message);process.exit(1)})"
# → PostgreSQL 18.1 on x86_64-windows   /   pgvector OK
```

- **Ollama** (http://localhost:11434) with the models named in `.env` pulled. On
  this machine `ollama list` includes `nomic-embed-text:latest`, `gemma4:e2b`,
  `gemma3:4b`, `gemma3:1b`, `mistral:latest`.
- **Postgres** with the `vector` extension available (PG 18.1 here). The app runs
  `CREATE EXTENSION IF NOT EXISTS vector` and creates its tables on startup.

## Setup

`.env` is gitignored, so a fresh clone has none — the app falls back to defaults
in `backend/src/config.js` (`ragdb` / `gemma3:4b`) which won't match this box.
Create it (from `backend/`):

```bash
cd backend
cp .env.example .env     # then edit DATABASE_URL + models to match your machine
```

The `.env` already present on this machine (the values the harness expects):

```
PORT=3000
OLLAMA_URL=http://localhost:11434
EMBED_MODEL=nomic-embed-text
LLM_MODEL=gemma4:e2b
EMBED_DIM=768
DATABASE_URL=postgres://postgres:Test@localhost:5432/testdb
```

Install deps (already present in `backend/node_modules/` here):

```bash
cd backend && npm install
```

No build step for the backend — it's plain CommonJS run directly by Node. The
React UI under `frontend/` does have its own `npm install` + Vite dev/build (see
`frontend/README.md`).

## Run (agent path) — the driver

This is the path to use. From the unit root:

```bash
node .claude/skills/run-text-rag/driver.mjs
```

It launches the server, polls `/health`, ingests `sample.txt`, runs a real
LLM-grounded query, lists documents, checks the 400 error path, deletes what it
ingested, kills the server, and exits **0 on success / non-zero on failure**.
Verified output:

```
[1] Waiting for /health ...
  ✓ health ok  (db=connected, embed=nomic-embed-text, llm=gemma4:e2b)
[2] POST /ingest ...
  ✓ ingested "sample.txt" -> documentId=6, chunks=1
[3] POST /query ...
  ✓ answer: Acme Corporation reported total revenue of 4.2 million dollars in the third quarter of 2025, and the CEO is Jane Whitfield [1].
  ✓ sources: [1] sample.txt (0.7324), [2] EMEA PickList 6 1 (1).xlsx (0.4811), ...
[4] GET /documents ...   ✓ 2 document(s) listed
[5] POST /query (no question -> expect 400) ...   ✓ got 400 as expected
[6] DELETE /documents/:id (cleanup) ...   ✓ deleted documentId=6
=== PASS ===
```

Useful flags:

```bash
node .claude/skills/run-text-rag/driver.mjs --health                    # boot + /health only (fast, no LLM)
node .claude/skills/run-text-rag/driver.mjs --file ./report.pdf --q "What was Q3 revenue?"
node .claude/skills/run-text-rag/driver.mjs --no-launch                 # drive an already-running server
node .claude/skills/run-text-rag/driver.mjs --port 4000                 # launch + drive on another port
```

### Hitting individual endpoints

If you only need one endpoint, launch the server yourself and `curl` it. Start it
in the background (from `backend/`), wait for the ready line, then call endpoints:

```bash
cd backend && node src/server.js &                   # logs "RAG API listening on http://localhost:3000"
curl -s http://localhost:3000/health                 # {"status":"ok","db":"connected",...}
curl -s -F "files=@./sample.txt" http://localhost:3000/ingest
curl -s -X POST http://localhost:3000/query -H "Content-Type: application/json" \
  -d '{"question":"Who is the CEO?","topK":3}'
curl -s http://localhost:3000/documents
curl -s -X DELETE http://localhost:3000/documents/1
curl -s "http://localhost:3000/chunks?limit=20"      # list chunks (no embedding); ?documentId= to filter
curl -s -X DELETE http://localhost:3000/chunks/1     # delete one chunk (decrements its doc's num_chunks)
```

On Windows PowerShell, `curl` is an alias for `Invoke-WebRequest` — either use the
real `curl.exe`, or `Invoke-RestMethod` (see README), or just use the driver, which
sidesteps the difference entirely.

## Run (human path)

```bash
cd backend
npm run dev      # node --watch — auto-restarts on edits, BLOCKS the shell forever
npm start        # node src/server.js — also blocks until Ctrl-C
```

Both block the terminal and never exit on their own — fine for a developer
watching logs, useless for an agent. Use the driver instead.

## Test

There is no test suite (`package.json` has only `start` / `dev`). The driver **is**
the smoke test; its exit code is the signal.

## Gotchas

- **`.env` model ≠ README model.** The README and `.env.example` say
  `LLM_MODEL=gemma3:4b`, but the live `.env` here is `gemma4:e2b`. Whatever
  `LLM_MODEL`/`EMBED_MODEL` resolve to **must exist in `ollama list`**, or
  `/ingest` and `/query` return a 500 like `Ollama /api/chat failed (404)`.
  `/health` does **not** check Ollama — it only checks the DB — so a healthy
  `/health` with a missing model still fails on the first query.
- **First query is slow, the rest are fast.** The first `/query` (or `/ingest`)
  pays Ollama's cold model-load cost and CPU generation time — tens of seconds.
  That's why the driver allows 180s for ingest/query but only 30s for `/health`.
  `OLLAMA_KEEP_ALIVE=30m` keeps the model resident so later calls are quick.
- **`.env` is gitignored.** A fresh clone has no `.env`; the defaults in
  `backend/src/config.js` point at `ragdb` and `gemma3:4b`, which won't match this
  box. Create `backend/.env` before running (see Setup).
- **`EMBED_DIM` is baked into the schema.** The `chunks.embedding` column is
  `vector(768)` (created on first start). Switching to an embedder with a
  different dimension means dropping/recreating that table — changing
  `EMBED_DIM` alone won't migrate it.
- **Server port comes from `.env`, not the driver.** The driver passes `PORT`
  through to the child and defaults to 3000 to match `.env`; if you change
  `.env`'s `PORT`, pass the same `--port` to the driver.
- **Shared dev DB.** The driver deletes only the document it ingests, but
  `/documents` may list rows from earlier manual runs (e.g. the `EMEA PickList`
  xlsx that's already in the DB here) — that's expected, not a leak.

## Troubleshooting

- **`DB ERR ... ECONNREFUSED` / server exits at startup** → Postgres isn't
  running or `DATABASE_URL` is wrong. Re-run the pg probe in Prerequisites.
- **`Cannot reach Ollama at http://localhost:11434`** → Ollama isn't running.
  Start it and confirm with `curl http://localhost:11434/api/tags`.
- **`/query` returns 500 `Ollama /api/chat failed (404 ... not found)`** → the
  `LLM_MODEL` in `.env` isn't pulled. `ollama pull <model>` or point `.env` at a
  model that's listed.
- **`EADDRINUSE :3000`** → a previous server is still bound. The driver kills its
  own child, but a stray `node src/server.js` may linger; on Windows
  `taskkill /IM node.exe /F` (kills all node) or use `--port` to pick another.
- **Driver hangs at `[3] POST /query`** → not hung, just slow cold start; give it
  up to the 180s timeout on the very first query after Ollama (re)starts.
