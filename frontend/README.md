# Text RAG — Frontend

A Vite + React UI for the Text RAG backend. It lets you:

- **Upload** PDF / DOCX / XLSX / TXT / MD files (drag & drop or browse).
- **Ask** questions and see the grounded answer plus its source chunks.
- **Documents** — view every ingested document and delete it (cascades to its chunks).
- **Chunks** — view all chunks (filter by document, paginate, read full content) and delete individual chunks.

## Prerequisites

The backend must be running (see `../backend`). By default it listens on
`http://localhost:3000`.

## Setup

```bash
cd frontend
npm install
```

Optionally copy the env file to point at a non-default backend URL:

```bash
cp .env.example .env      # edit VITE_API_URL if your backend isn't on :3000
```

## Run (dev)

```bash
npm run dev               # http://localhost:5173
```

The dev server talks to the backend at `VITE_API_URL` (default
`http://localhost:3000`). The backend sends permissive CORS headers, so
cross-origin requests work out of the box. A Vite proxy in `vite.config.js` is
also configured as a same-origin fallback.

## Build (production)

```bash
npm run build             # outputs to dist/
npm run preview           # serve the build locally
```

## How it maps to the backend

| UI tab     | Backend endpoint(s)                          |
| ---------- | -------------------------------------------- |
| Upload     | `POST /ingest`                               |
| Ask        | `POST /query`                                |
| Documents  | `GET /documents`, `DELETE /documents/:id`    |
| Chunks     | `GET /chunks`, `DELETE /chunks/:id`          |
| Header     | `GET /health` (polled every 15s)             |

`GET /chunks` supports `?documentId=`, `?limit=` and `?offset=` query params and
never returns the embedding vector.
