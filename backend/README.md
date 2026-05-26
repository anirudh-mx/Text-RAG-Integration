# Text RAG — pgvector + Ollama (Node.js)

A local Retrieval-Augmented Generation API. Upload **PDF / DOCX / XLSX** (also
`.txt` / `.md`) files; they're chunked, embedded with **nomic-embed-text**, and
stored in **Postgres + pgvector**. Ask questions and **gemma3:4b** answers using
only the retrieved chunks.

## Stack
- **Express** — REST API
- **pg + pgvector** — vector storage & cosine search (`vector(768)`, HNSW index)
- **Ollama** — `nomic-embed-text` (embeddings) + `gemma3:4b` (generation)
- **multer** — file uploads (in-memory)
- **pdf-parse / mammoth / exceljs** — PDF / DOCX / XLSX text extraction

## Prerequisites
- Node 18+ (tested on v24)
- Ollama running with both models pulled:
  ```
  ollama pull nomic-embed-text
  ollama pull gemma3:4b
  ```
- Postgres with the `vector` extension available.

## Setup
1. `npm install`
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to your Postgres.
3. `npm run dev` (auto-restart) or `npm start`

The server creates the `vector` extension, the `documents` / `chunks` tables,
and the HNSW index automatically on first start.

## API

### `GET /health`
Checks DB connectivity and reports the configured models.

### `POST /ingest`
`multipart/form-data`, field name **`files`** (up to 10 files).
```bash
curl -F "files=@./report.pdf" -F "files=@./data.xlsx" http://localhost:3000/ingest
```
Response: `{ "ingested": [{ "documentId": 1, "title": "report.pdf", "chunks": 12 }] }`

### `POST /query`
`application/json`
```bash
curl -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d '{"question":"What was Q3 revenue?","topK":5}'
```
Response:
```json
{
  "answer": "...",
  "sources": [
    { "ref": 1, "title": "report.pdf", "documentId": 1, "chunkIndex": 4, "similarity": 0.83 }
  ]
}
```

### `GET /documents`
List ingested documents.

### `DELETE /documents/:id`
Delete a document and all its chunks (cascade).

> On Windows PowerShell, use `Invoke-RestMethod` instead of `curl`, e.g.
> `Invoke-RestMethod -Uri http://localhost:3000/query -Method Post -ContentType "application/json" -Body '{"question":"..."}'`

## Project layout
```
src/
  config.js    env-driven configuration
  db.js        pg pool + schema/index init
  ollama.js    embed() + generate() via Ollama HTTP API
  chunk.js     sentence-aware chunking with overlap
  extract.js   PDF / DOCX / XLSX / TXT / MD -> text
  vector.js    JS array -> pgvector literal
  ingest.js    extract -> chunk -> embed -> store
  search.js    embed query -> cosine top-K
  rag.js       retrieve -> grounded prompt -> generate
  server.js    Express app + routes
```

## Tuning (in `.env`)
- `CHUNK_SIZE` / `CHUNK_OVERLAP` — chunk granularity.
- `TOP_K` — how many chunks feed the LLM.
- `EMBED_MODEL` / `LLM_MODEL` — swap models (keep `EMBED_DIM` in sync with the
  embedder's output size if you change the embedding model).
