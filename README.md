# Text RAG

A local Retrieval-Augmented Generation app. Upload **PDF / DOCX / XLSX / TXT / MD**
files; they're chunked, embedded with **nomic-embed-text**, and stored in
**Postgres + pgvector**. Ask questions and an Ollama LLM answers using only the
retrieved chunks.

## Project layout

```
.
├── backend/    Express + pgvector + Ollama REST API (was the project root)
│   └── src/    config, db, ingest, search, rag, server …
└── frontend/   Vite + React UI (upload, ask, manage documents & chunks)
```

## Quick start

Two processes — run each in its own terminal.

### 1. Backend (port 3000)

```bash
cd backend
npm install
cp .env.example .env      # set DATABASE_URL + Ollama models for your machine
npm run dev               # or: npm start
```

Requires Postgres (with the `vector` extension) and Ollama with the configured
models pulled. See `backend/README.md` for full details and tuning.

### 2. Frontend (port 5173)

```bash
cd frontend
npm install
npm run dev               # opens http://localhost:5173
```

The UI calls the backend at `http://localhost:3000` by default (configurable via
`frontend/.env`, `VITE_API_URL`). The backend sends CORS headers so the dev
server can reach it directly.

## API summary

| Method   | Path             | Purpose                                            |
| -------- | ---------------- | -------------------------------------------------- |
| `GET`    | `/health`        | DB connectivity + configured models                |
| `POST`   | `/ingest`        | Upload & ingest files (`multipart/form-data`)       |
| `POST`   | `/query`         | RAG question answering                              |
| `GET`    | `/documents`     | List ingested documents                             |
| `DELETE` | `/documents/:id` | Delete a document and its chunks (cascade)          |
| `GET`    | `/chunks`        | List chunks (`?documentId=`, `?limit=`, `?offset=`) |
| `DELETE` | `/chunks/:id`    | Delete one chunk (decrements its doc's chunk count) |
