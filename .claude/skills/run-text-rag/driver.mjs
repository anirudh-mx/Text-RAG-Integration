#!/usr/bin/env node
// Driver/smoke harness for the Text-RAG API (Express + pgvector + Ollama).
//
// It launches `node src/server.js`, waits for /health, then drives the full
// RAG flow against the LIVE server: ingest a file -> query (real LLM) ->
// list documents -> delete what it ingested. Anything it ingests, it cleans
// up, so it's safe to run repeatedly against a shared dev database.
//
// Usage (run from the unit root, D:\MERN\Text-RAG):
//   node .claude/skills/run-text-rag/driver.mjs                  # full smoke
//   node .claude/skills/run-text-rag/driver.mjs --health         # health only
//   node .claude/skills/run-text-rag/driver.mjs --file ./x.pdf --q "..."
//   node .claude/skills/run-text-rag/driver.mjs --no-launch      # use an already-running server
//
// Exit code 0 = every checked step passed; non-zero = something failed.
// Requires the same prerequisites as the app: Postgres+pgvector reachable at
// DATABASE_URL and Ollama (with the configured models) at OLLAMA_URL.

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import process from 'node:process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// driver lives at <unit>/.claude/skills/run-text-rag/ -> three up is the unit root.
const UNIT_ROOT = path.resolve(__dirname, '..', '..', '..');
// The Express app now lives under backend/ (frontend/ is the React UI alongside it).
const BACKEND_ROOT = path.join(UNIT_ROOT, 'backend');

// --- tiny arg parser -----------------------------------------------------
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const val = (f, d) => {
  const i = args.indexOf(f);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};

const PORT = Number(val('--port', process.env.PORT || '3000'));
const BASE = `http://localhost:${PORT}`;
const FILE = val('--file', path.join(BACKEND_ROOT, 'sample.txt'));
const QUESTION = val('--q', 'What was Acme Q3 2025 revenue and who is the CEO?');
const HEALTH_ONLY = has('--health');
const NO_LAUNCH = has('--no-launch');

// First Ollama call can pay a cold model-load cost; generation on CPU is slow.
const HEALTH_TIMEOUT_MS = 30_000; // server boot + DB schema init
const QUERY_TIMEOUT_MS = 180_000; // embed + LLM generation

let server = null;
let failures = 0;
const log = (...a) => console.log(...a);
const ok = (m) => log(`  ✓ ${m}`);
const bad = (m) => {
  failures++;
  log(`  ✗ ${m}`);
};

async function fetchJson(url, opts = {}, timeoutMs = 15_000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { body = text; }
    return { status: res.status, body };
  } finally {
    clearTimeout(t);
  }
}

function launchServer() {
  log(`Launching server: node src/server.js  (cwd=${BACKEND_ROOT})`);
  server = spawn(process.execPath, ['src/server.js'], {
    cwd: BACKEND_ROOT,
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (d) => process.stdout.write(`  [server] ${d}`));
  server.stderr.on('data', (d) => process.stderr.write(`  [server] ${d}`));
  server.on('exit', (code) => {
    if (code && code !== 0 && code !== null) log(`  [server] exited with code ${code}`);
  });
}

async function waitForHealth() {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const { status, body } = await fetchJson(`${BASE}/health`, {}, 5_000);
      if (status === 200 && body.status === 'ok') return body;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 700));
  }
  throw new Error(`/health never became ready within ${HEALTH_TIMEOUT_MS}ms`);
}

function stopServer() {
  if (!server || server.killed) return;
  server.kill();
  // Windows: a stubborn node child gets force-killed by PID.
  if (process.platform === 'win32' && server.pid) {
    try {
      spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch { /* best effort */ }
  }
}

async function main() {
  log(`=== Text-RAG driver ===`);
  log(`base=${BASE}  file=${FILE}`);

  if (!NO_LAUNCH) launchServer();

  // 1) health
  log('\n[1] Waiting for /health ...');
  const health = await waitForHealth();
  ok(`health ok  (db=${health.db}, embed=${health.embedModel}, llm=${health.llmModel})`);

  if (HEALTH_ONLY) return;

  // 2) ingest
  log('\n[2] POST /ingest ...');
  const { readFile } = await import('node:fs/promises');
  const buf = await readFile(FILE);
  const fd = new FormData();
  fd.append('files', new Blob([buf]), path.basename(FILE));
  const ing = await fetchJson(`${BASE}/ingest`, { method: 'POST', body: fd }, QUERY_TIMEOUT_MS);
  let documentId = null;
  if (ing.status === 200 && Array.isArray(ing.body.ingested) && ing.body.ingested[0]?.documentId) {
    documentId = ing.body.ingested[0].documentId;
    ok(`ingested "${ing.body.ingested[0].title}" -> documentId=${documentId}, chunks=${ing.body.ingested[0].chunks}`);
  } else {
    bad(`ingest failed: ${JSON.stringify(ing.body)}`);
  }

  // 3) query (real retrieval + LLM)
  log('\n[3] POST /query ...');
  const q = await fetchJson(
    `${BASE}/query`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: QUESTION, topK: 3 }),
    },
    QUERY_TIMEOUT_MS,
  );
  if (q.status === 200 && q.body.answer) {
    ok(`answer: ${q.body.answer}`);
    ok(`sources: ${(q.body.sources || []).map((s) => `[${s.ref}] ${s.title} (${s.similarity})`).join(', ')}`);
  } else {
    bad(`query failed: ${JSON.stringify(q.body)}`);
  }

  // 4) list
  log('\n[4] GET /documents ...');
  const docs = await fetchJson(`${BASE}/documents`);
  if (docs.status === 200 && Array.isArray(docs.body)) {
    ok(`${docs.body.length} document(s) listed`);
  } else {
    bad(`list failed: ${JSON.stringify(docs.body)}`);
  }

  // 5) error path — query with no question must be a 400
  log('\n[5] POST /query (no question -> expect 400) ...');
  const err = await fetchJson(`${BASE}/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (err.status === 400) ok(`got 400 as expected: ${err.body.error}`);
  else bad(`expected 400, got ${err.status}: ${JSON.stringify(err.body)}`);

  // 6) cleanup — delete what we ingested
  if (documentId != null) {
    log('\n[6] DELETE /documents/:id (cleanup) ...');
    const del = await fetchJson(`${BASE}/documents/${documentId}`, { method: 'DELETE' });
    if (del.status === 200 && del.body.deleted === documentId) ok(`deleted documentId=${documentId}`);
    else bad(`delete failed: ${JSON.stringify(del.body)}`);
  }
}

main()
  .then(() => {
    log(`\n=== ${failures === 0 ? 'PASS' : `FAIL (${failures} step(s))`} ===`);
    stopServer();
    setTimeout(() => process.exit(failures === 0 ? 0 : 1), 300);
  })
  .catch((e) => {
    log(`\n=== ERROR: ${e.message} ===`);
    stopServer();
    setTimeout(() => process.exit(1), 300);
  });
