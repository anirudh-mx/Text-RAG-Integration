// Generates "Local-Text-RAG-Documentation.docx" from the helpers + content below.
// Run: node build-docx.mjs   (or: npm run build)
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType,
  Footer, PageNumber,
} from 'docx';
import { writeFileSync } from 'node:fs';

const INDIGO = '4F46E5';
const INDIGO_DK = '3730A3';
const DARK = '0F172A';
const GRAY = '64748B';
const CODEBG = 'F1F5F9';
const BORDER = 'E2E8F0';

// ---------- helpers ----------
const runs = (c) => (typeof c === 'string' ? [new TextRun({ text: c })] : c);

const p = (c, opts = {}) =>
  new Paragraph({ spacing: { after: 120, line: 276 }, children: runs(c), ...opts });

const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const h3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });

const bullet = (c, level = 0) =>
  new Paragraph({ bullet: { level }, spacing: { after: 60 }, children: runs(c) });

const mono = (t) => new TextRun({ text: t, font: 'Consolas', size: 20, color: 'B91C1C' });
const b = (t) => new TextRun({ text: t, bold: true });

const code = (text) => {
  const lines = String(text).replace(/\t/g, '  ').replace(/\r/g, '').split('\n');
  return new Paragraph({
    style: 'CodeBlock',
    children: lines.map((ln, i) => new TextRun({ text: ln.length ? ln : ' ', break: i === 0 ? undefined : 1 })),
  });
};

const spacer = () => new Paragraph({ spacing: { after: 80 }, children: [] });

const allBorders = (color = BORDER) => {
  const s = { style: BorderStyle.SINGLE, size: 4, color };
  return { top: s, bottom: s, left: s, right: s, insideHorizontal: s, insideVertical: s };
};

const cell = (content, { header = false, width } = {}) => {
  const children = typeof content === 'string'
    ? [new TextRun({ text: content, bold: header, color: header ? 'FFFFFF' : DARK, size: 20 })]
    : content;
  return new TableCell({
    width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined,
    shading: header ? { type: ShadingType.CLEAR, fill: INDIGO } : undefined,
    margins: { top: 60, bottom: 60, left: 110, right: 110 },
    children: [new Paragraph({ spacing: { after: 0 }, children })],
  });
};

const table = (headers, rows, widths) =>
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: allBorders(),
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((hh, i) => cell(hh, { header: true, width: widths?.[i] })) }),
      ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, { width: widths?.[i] })) })),
    ],
  });

// ---------- content ----------
const body = [];
const push = (...items) => body.push(...items);

// Cover
push(
  new Paragraph({ style: 'Title', spacing: { before: 1400, after: 0 }, children: [new TextRun('Local Text RAG')] }),
  new Paragraph({ style: 'Subtitle', children: [new TextRun('Complete Technical Documentation')] }),
  new Paragraph({ style: 'Subtitle', spacing: { after: 600 }, children: [new TextRun('Retrieval-Augmented Generation with Postgres + pgvector and Ollama')] }),
  table(
    ['Field', 'Value'],
    [
      ['Document version', '1.0'],
      ['Date', '25 May 2026'],
      ['Applies to', 'Text RAG — backend (Express) + frontend (React/Vite)'],
      ['Embedding model', 'nomic-embed-text (768 dimensions)'],
      ['LLM (generation)', 'Gemma via Ollama (e.g. gemma3:4b / gemma4:e2b)'],
      ['Vector store', 'PostgreSQL 18.x + pgvector (HNSW, cosine)'],
    ],
    [30, 70]
  ),
  new Paragraph({ pageBreakBefore: true, children: [] }),
);

// Contents
push(h1('Contents'));
[
  '1. Overview',
  '2. Architecture & Data Flow',
  '3. Technology Stack & Models',
  '4. Repository Structure',
  '5. Prerequisites',
  '6. Installing pgvector on Windows with Visual Studio',
  '7. Creating the pgvector Extension in the Database',
  '8. Database Schema',
  '9. Configuration (.env)',
  '10. How the Local RAG Works',
  '11. Backend API Reference',
  '12. Frontend (React UI)',
  '13. Running the Application',
  '14. Tuning',
  '15. Troubleshooting',
  '16. Appendix — Environment on This Machine',
].forEach((t) => push(bullet(t)));
push(new Paragraph({ pageBreakBefore: true, children: [] }));

// 1. Overview
push(
  h1('1. Overview'),
  p('Text RAG is a fully local Retrieval-Augmented Generation (RAG) application. You upload documents (PDF, DOCX, XLSX, TXT, or Markdown); the system extracts their text, splits it into overlapping chunks, converts each chunk into a numeric embedding vector, and stores those vectors in PostgreSQL using the pgvector extension. When you ask a question, the question is embedded the same way, the most semantically similar chunks are retrieved with a vector similarity search, and a local large language model (LLM) writes an answer grounded only on those retrieved chunks.'),
  p([
    b('Everything runs on your own machine. '),
    new TextRun('The embedding model and the LLM are served locally by Ollama, and the vectors live in your local Postgres database. No document text or question ever leaves the computer, which makes the system suitable for private or sensitive data.'),
  ]),
  h3('Key capabilities'),
  bullet('Ingest one or many files at once and automatically chunk + embed them.'),
  bullet('Ask natural-language questions and receive answers grounded on your own documents, with citations to the source chunks.'),
  bullet('Browse and delete ingested documents (deleting a document cascades to its chunks).'),
  bullet('Browse, filter, paginate, inspect, and delete individual chunks.'),
  bullet('A React web UI plus a documented REST API for automation.'),
);

// 2. Architecture
push(
  h1('2. Architecture & Data Flow'),
  p('The project has two independently runnable parts that talk over HTTP:'),
  bullet([b('backend/'), new TextRun(' — a Node.js + Express REST API. It handles uploads, text extraction, chunking, embedding, vector search, and LLM generation, and owns the Postgres connection.')]),
  bullet([b('frontend/'), new TextRun(' — a Vite + React single-page app that calls the backend API and provides the upload / ask / documents / chunks interface.')]),
  p('Two external services the backend depends on:'),
  bullet([b('PostgreSQL + pgvector'), new TextRun(' — stores documents, chunks, and the embedding vectors; performs cosine similarity search.')]),
  bullet([b('Ollama'), new TextRun(' — a local model server that produces embeddings (nomic-embed-text) and generates answers (a Gemma LLM).')]),
  h3('Component diagram'),
  code(
`        ┌─────────────────────┐        HTTP        ┌──────────────────────────┐
        │   Frontend (React)  │  ───────────────▶  │     Backend (Express)    │
        │  Vite dev :5173     │  ◀───────────────  │          :3000           │
        └─────────────────────┘                    └────────────┬─────────────┘
                                                                 │
                                   embeddings / chat             │  SQL (pg)
                                ┌────────────────────────────────┼───────────────┐
                                ▼                                 ▼
                       ┌─────────────────┐              ┌──────────────────────┐
                       │   Ollama :11434 │              │ PostgreSQL + pgvector │
                       │ nomic-embed-text│              │  documents / chunks   │
                       │ gemma (LLM)     │              │  vector(768) + HNSW   │
                       └─────────────────┘              └──────────────────────┘`
  ),
  h3('Ingestion flow (upload)'),
  p([mono('POST /ingest'), new TextRun('  →  extract text  →  chunk  →  embed each chunk  →  store document + chunks (one DB transaction).')]),
  h3('Query flow (ask)'),
  p([mono('POST /query'), new TextRun('  →  embed the question  →  cosine top-K vector search  →  build a grounded prompt from the retrieved chunks  →  LLM generates the answer  →  return answer + sources.')]),
);

// 3. Stack & models
push(
  h1('3. Technology Stack & Models'),
  table(
    ['Layer', 'Technology', 'Role'],
    [
      ['API', 'Express 4', 'REST endpoints, routing, error handling'],
      ['Vector store', 'PostgreSQL + pgvector', 'vector(768) column, cosine search, HNSW index'],
      ['DB driver', 'pg (node-postgres)', 'Connection pool, parameterised queries'],
      ['Model server', 'Ollama', 'Local embeddings + LLM over HTTP'],
      ['Uploads', 'multer (memory storage)', 'Parses multipart files straight from buffers'],
      ['Extraction', 'pdf-parse / mammoth / exceljs', 'PDF / DOCX / XLSX → plain text'],
      ['Frontend', 'React 18 + Vite 5', 'Single-page UI, dev server, build tooling'],
    ],
    [18, 32, 50]
  ),
  spacer(),
  h2('Models used'),
  h3('Embedding model — nomic-embed-text'),
  bullet([b('Output: '), new TextRun('768-dimensional float vectors. This is why the database column is '), mono('vector(768)'), new TextRun(' and why '), mono('EMBED_DIM=768'), new TextRun('.')]),
  bullet([b('Task prefixes: '), new TextRun('nomic-embed-text is trained with prefixes that improve retrieval. The backend prepends '), mono('search_document: '), new TextRun('to text being stored and '), mono('search_query: '), new TextRun('to the question being searched, so documents and queries are embedded in compatible but role-aware ways.')]),
  bullet([b('Served by Ollama '), new TextRun('via the '), mono('/api/embeddings'), new TextRun(' endpoint.')]),
  h3('LLM (answer generation) — Gemma family'),
  bullet([b('Configurable: '), new TextRun('the example default is '), mono('gemma3:4b'), new TextRun('; the model actually configured on the current machine is '), mono('gemma4:e2b'), new TextRun('. Any chat model available in '), mono('ollama list'), new TextRun(' can be used by changing '), mono('LLM_MODEL'), new TextRun('.')]),
  bullet([b('Served by Ollama '), new TextRun('via the '), mono('/api/chat'), new TextRun(' endpoint, non-streaming, with '), mono('temperature: 0.2'), new TextRun(' for focused, low-variance answers.')]),
  bullet([b('Grounding: '), new TextRun('a strict system prompt instructs the model to answer using only the supplied context, to say it does not know when the context lacks the answer, and to cite sources by bracketed number (e.g. [2]).')]),
  bullet([b('keep_alive: '), new TextRun('requests pass '), mono('keep_alive=30m'), new TextRun(' so Ollama keeps the model resident in RAM, avoiding a slow cold load on every call.')]),
);

// 4. Repo structure
push(
  h1('4. Repository Structure'),
  code(
`Text-RAG/
├── backend/                 Express + pgvector + Ollama REST API
│   ├── src/
│   │   ├── config.js        env-driven configuration (all tunables)
│   │   ├── db.js            pg pool + schema/index initialisation
│   │   ├── ollama.js        embed() + generate() via the Ollama HTTP API
│   │   ├── chunk.js         sentence-aware chunking with overlap
│   │   ├── extract.js       PDF / DOCX / XLSX / TXT / MD -> text
│   │   ├── vector.js        JS array -> pgvector literal "[...]"
│   │   ├── ingest.js        extract -> chunk -> embed -> store
│   │   ├── search.js        embed query -> cosine top-K
│   │   ├── rag.js           retrieve -> grounded prompt -> generate
│   │   └── server.js        Express app + all routes
│   ├── package.json
│   ├── .env                 (gitignored) live configuration
│   └── sample.txt
└── frontend/                Vite + React UI
    ├── src/
    │   ├── api.js           thin fetch wrapper around the REST API
    │   ├── App.jsx          tabs + cross-tab coordination
    │   └── components/      Header, UploadPanel, QueryPanel,
    │                        DocumentsTable, ChunksTable, Modal, Toasts
    ├── public/favicon.svg
    ├── index.html
    └── vite.config.js`
  ),
);

// 5. Prerequisites
push(
  h1('5. Prerequisites'),
  p('Install the following before setting up the project:'),
  table(
    ['Requirement', 'Notes'],
    [
      ['Node.js 18+', 'Provides the global fetch() the backend relies on. v24 is used on this machine.'],
      ['PostgreSQL 14+', 'PostgreSQL 18.x is used here. Note the install path (e.g. C:\\Program Files\\PostgreSQL\\18).'],
      ['Visual Studio (C++)', 'Required to compile pgvector on Windows — see Section 6. The “Desktop development with C++” workload is needed.'],
      ['Ollama', 'Local model server at http://localhost:11434, with the embedding + LLM models pulled.'],
    ],
    [26, 74]
  ),
  spacer(),
  h3('Pull the Ollama models'),
  code(
`ollama pull nomic-embed-text
ollama pull gemma3:4b        # or the model you set in LLM_MODEL (e.g. gemma4:e2b)
ollama list                  # confirm both models appear`
  ),
);

// 6. pgvector via Visual Studio
push(
  h1('6. Installing pgvector on Windows with Visual Studio'),
  p('pgvector is the PostgreSQL extension that adds the vector data type and similarity search. On Windows it is not bundled with Postgres, so it must be compiled from source using the Microsoft C++ build tools that ship with Visual Studio. The steps below build and install it against your existing PostgreSQL.'),
  h3('Step 1 — Install the C++ build tools in Visual Studio'),
  bullet('Open the Visual Studio Installer (Visual Studio 2019 or 2022, any edition including the free Community edition).'),
  bullet([new TextRun('Click '), b('Modify'), new TextRun(' on your installation and enable the '), b('“Desktop development with C++”'), new TextRun(' workload, then install. This provides '), mono('nmake'), new TextRun(', the MSVC compiler, and '), mono('vcvars64.bat'), new TextRun('.')]),
  h3('Step 2 — Open a build environment (x64)'),
  p([new TextRun('Open the '), b('“x64 Native Tools Command Prompt for VS 2022”'), new TextRun(' from the Start menu. (Alternatively, open a normal Command Prompt and run the '), mono('vcvars64.bat'), new TextRun(' below — adjust the path to match your VS version/edition.)')]),
  code(
`call "C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat"`
  ),
  h3('Step 3 — Point the build at your PostgreSQL'),
  p([new TextRun('Set '), mono('PGROOT'), new TextRun(' to your PostgreSQL install directory. For PostgreSQL 18 the default is:')]),
  code(`set "PGROOT=C:\\Program Files\\PostgreSQL\\18"`),
  h3('Step 4 — Clone and build pgvector'),
  p([new TextRun('Clone a tagged release (use the latest stable tag; '), mono('v0.8.0'), new TextRun(' shown here) and build it with '), mono('nmake'), new TextRun(' using the Windows makefile:')]),
  code(
`cd %TEMP%
git clone --branch v0.8.0 https://github.com/pgvector/pgvector.git
cd pgvector
nmake /F Makefile.win
nmake /F Makefile.win install`
  ),
  p([new TextRun('The '), b('install'), new TextRun(' step copies '), mono('vector.dll'), new TextRun(' into '), mono('PGROOT\\lib'), new TextRun(' and the extension control/SQL files into '), mono('PGROOT\\share\\extension'), new TextRun('. The extension is now available to every database in that PostgreSQL instance, but is not yet enabled in any database (see Section 7).')]),
  h3('Step 5 — Restart PostgreSQL (recommended)'),
  p('Restart the PostgreSQL service so it picks up the new library files cleanly (Services app, or from an elevated prompt):'),
  code(`net stop postgresql-x64-18 & net start postgresql-x64-18`),
  h3('Build troubleshooting'),
  bullet([mono('nmake'), new TextRun(' is not recognised → you are not in a VS native-tools prompt; run '), mono('vcvars64.bat'), new TextRun(' (Step 2) first.')]),
  bullet([new TextRun('“Cannot open include file ... postgres.h” or link errors → '), mono('PGROOT'), new TextRun(' is wrong or points at a Postgres without the dev headers. Confirm '), mono('%PGROOT%\\include\\server\\postgres.h'), new TextRun(' exists.')]),
  bullet('Access denied on the install step → run the command prompt as Administrator (it writes into Program Files).'),
  bullet('Always match the build to your Postgres bitness (x64 prompt for a 64-bit Postgres, which is standard).'),
);

// 7. Create extension
push(
  h1('7. Creating the pgvector Extension in the Database'),
  p('Building pgvector (Section 6) makes it available; you still have to enable it inside the specific database the app uses. The database name comes from the DATABASE_URL in .env (the dev database here is named testdb).'),
  h3('Step 1 — Create the database (if it does not exist)'),
  p('Using psql from the “SQL Shell (psql)” shortcut, or the bundled createdb tool:'),
  code(
`-- inside psql, connected as a superuser (e.g. postgres):
CREATE DATABASE testdb;`
  ),
  h3('Step 2 — Enable the extension in that database'),
  p('Connect to the target database and create the extension:'),
  code(
`psql -U postgres -d testdb

-- then, at the testdb=# prompt:
CREATE EXTENSION IF NOT EXISTS vector;`
  ),
  h3('Step 3 — Verify it is installed'),
  code(
`-- list installed extensions; "vector" should appear:
\\dx

-- or check the version explicitly:
SELECT extname, extversion FROM pg_extension WHERE extname = 'vector';`
  ),
  p([new TextRun('You should see the '), mono('vector'), new TextRun(' extension and a version like '), mono('0.8.0'), new TextRun('.')]),
  h3('Note — the app does this automatically'),
  p([new TextRun('On startup the backend runs '), mono('CREATE EXTENSION IF NOT EXISTS vector'), new TextRun(' and then creates the '), mono('documents'), new TextRun(' and '), mono('chunks'), new TextRun(' tables and the HNSW index if they are missing (see '), mono('backend/src/db.js'), new TextRun('). So once pgvector is compiled and installed (Section 6) and the database exists, simply starting the server is enough — the manual '), mono('CREATE EXTENSION'), new TextRun(' above is mainly for verification or for enabling it ahead of time. The database role in DATABASE_URL must have permission to create extensions (superuser, or granted CREATE on the database with the extension trusted).')]),
);

// 8. Schema
push(
  h1('8. Database Schema'),
  p('Two tables, created automatically on first startup.'),
  h3('documents'),
  table(
    ['Column', 'Type', 'Notes'],
    [
      ['id', 'SERIAL PRIMARY KEY', 'Auto-incrementing document id'],
      ['title', 'TEXT NOT NULL', 'Original file name'],
      ['source_type', 'TEXT', 'MIME type / “file”'],
      ['num_chunks', 'INT DEFAULT 0', 'Number of chunks (kept in sync on chunk delete)'],
      ['created_at', 'TIMESTAMPTZ DEFAULT now()', 'Ingestion timestamp'],
    ],
    [22, 34, 44]
  ),
  spacer(),
  h3('chunks'),
  table(
    ['Column', 'Type', 'Notes'],
    [
      ['id', 'SERIAL PRIMARY KEY', 'Auto-incrementing chunk id'],
      ['document_id', 'INT REFERENCES documents(id) ON DELETE CASCADE', 'Deleting a document removes its chunks'],
      ['chunk_index', 'INT NOT NULL', 'Order of the chunk within the document'],
      ['content', 'TEXT NOT NULL', 'The chunk text'],
      ['embedding', 'vector(768)', 'nomic-embed-text embedding'],
    ],
    [20, 40, 40]
  ),
  spacer(),
  h3('Vector index'),
  p([new TextRun('An HNSW index enables fast approximate cosine search:')]),
  code(
`CREATE INDEX chunks_embedding_idx
  ON chunks USING hnsw (embedding vector_cosine_ops);`
  ),
  p([new TextRun('HNSW requires pgvector ≥ 0.5. If the index cannot be created the app still works, falling back to an exact sequential scan. Similarity search uses pgvector’s cosine-distance operator '), mono('<=>'), new TextRun(', and similarity is reported as '), mono('1 - distance'), new TextRun('.')]),
);

// 9. Config
push(
  h1('9. Configuration (.env)'),
  p([new TextRun('All tunables live in '), mono('backend/.env'), new TextRun(' (copy '), mono('.env.example'), new TextRun(' to start). The backend reads them in '), mono('src/config.js'), new TextRun('.')]),
  table(
    ['Variable', 'Default', 'Meaning'],
    [
      ['PORT', '3000', 'Backend HTTP port'],
      ['OLLAMA_URL', 'http://localhost:11434', 'Ollama server base URL'],
      ['EMBED_MODEL', 'nomic-embed-text', 'Embedding model name'],
      ['LLM_MODEL', 'gemma3:4b', 'Generation model (gemma4:e2b on this machine)'],
      ['EMBED_DIM', '768', 'Embedding size; must match the model + schema'],
      ['OLLAMA_KEEP_ALIVE', '30m', 'How long Ollama keeps models in RAM'],
      ['DATABASE_URL', 'postgres://USER:PASS@localhost:5432/DB', 'Postgres connection string'],
      ['CHUNK_SIZE', '1000', 'Target characters per chunk'],
      ['CHUNK_OVERLAP', '200', 'Characters carried between chunks'],
      ['TOP_K', '5', 'Chunks retrieved per query'],
      ['MAX_FILE_MB', '25', 'Max upload size per file'],
    ],
    [26, 34, 40]
  ),
);

// 10. How it works
push(
  h1('10. How the Local RAG Works'),
  p('RAG combines retrieval (finding relevant text in your own data) with generation (an LLM writing a fluent answer). Grounding the LLM on retrieved text keeps answers factual and tied to your documents instead of the model’s training data.'),
  h2('10.1 Ingestion pipeline'),
  p([b('Trigger: '), mono('POST /ingest'), new TextRun(' with one or more files. Implemented in '), mono('ingest.js'), new TextRun('.')]),
  p([b('1. Extract — '), new TextRun('('), mono('extract.js'), new TextRun(') pdf-parse reads PDFs, mammoth reads DOCX, exceljs flattens XLSX sheets to text, and TXT/MD are read as UTF-8.')]),
  p([b('2. Chunk — '), new TextRun('('), mono('chunk.js'), new TextRun(') text is normalised and split sentence-by-sentence into ~1000-character chunks with a 200-character overlap carried into the next chunk, so meaning is not lost at boundaries. Oversized fragments (e.g. a giant table row) are hard-split as a safety net.')]),
  p([b('3. Embed — '), new TextRun('('), mono('ollama.js'), new TextRun(') each chunk is sent to Ollama with the '), mono('search_document:'), new TextRun(' prefix and returned as a 768-float vector. Embedding happens before the DB write so the transaction stays short.')]),
  p([b('4. Store — '), new TextRun('one transaction inserts the '), mono('documents'), new TextRun(' row (with '), mono('num_chunks'), new TextRun(') and every '), mono('chunks'), new TextRun(' row, casting each vector via '), mono('$n::vector'), new TextRun('. On any error the whole transaction rolls back.')]),
  h2('10.2 Query pipeline'),
  p([b('Trigger: '), mono('POST /query'), new TextRun(' with '), mono('{ question, topK }'), new TextRun('. Implemented in '), mono('rag.js'), new TextRun(' + '), mono('search.js'), new TextRun('.')]),
  p([b('1. Embed the question — '), new TextRun('with the '), mono('search_query:'), new TextRun(' prefix, producing a comparable 768-float vector.')]),
  p([b('2. Retrieve top-K — '), new TextRun('a single SQL query orders chunks by cosine distance ('), mono('embedding <=> $1'), new TextRun(') and returns the closest '), mono('TOP_K'), new TextRun(', joined to their document titles, with '), mono('similarity = 1 - distance'), new TextRun('.')]),
  p([b('3. Build a grounded prompt — '), new TextRun('the retrieved chunks are numbered [1], [2], … and concatenated as context, followed by the question.')]),
  p([b('4. Generate — '), new TextRun('Ollama’s chat endpoint is called with a strict system prompt (use only the context; say “I don’t know” otherwise; cite [n]) at '), mono('temperature 0.2'), new TextRun('.')]),
  p([b('5. Respond — '), new TextRun('the API returns '), mono('{ answer, sources }'), new TextRun(', where each source carries its ref number, title, documentId, chunkIndex, and similarity score.')]),
  code(
`Question
   │  embed (search_query:)
   ▼
[ query vector ] ──cosine search ( <=> )──▶ top-K chunks  (from pgvector)
                                                  │
                          grounded prompt = system rules + [1..K] context + question
                                                  ▼
                                          Ollama LLM (chat)
                                                  ▼
                                     answer + cited sources`
  ),
);

// 11. API
const apiRow = (m, path, desc) => [m, path, desc];
push(
  h1('11. Backend API Reference'),
  p([new TextRun('Base URL '), mono('http://localhost:3000'), new TextRun('. All responses are JSON. CORS is enabled (any origin; GET/POST/DELETE/OPTIONS) so the React dev server can call the API directly.')]),
  table(
    ['Method', 'Path', 'Purpose'],
    [
      apiRow('GET', '/health', 'DB connectivity + configured models'),
      apiRow('POST', '/ingest', 'Upload & ingest files (multipart/form-data)'),
      apiRow('POST', '/query', 'RAG question answering'),
      apiRow('GET', '/documents', 'List ingested documents'),
      apiRow('DELETE', '/documents/:id', 'Delete a document and its chunks (cascade)'),
      apiRow('GET', '/chunks', 'List chunks (?documentId= &limit= &offset=)'),
      apiRow('DELETE', '/chunks/:id', 'Delete one chunk; decrements its doc’s count'),
    ],
    [14, 28, 58]
  ),
  spacer(),
  h3('POST /ingest'),
  bullet([new TextRun('multipart/form-data, field name '), mono('files'), new TextRun(' (up to 10). Allowed: .pdf .docx .xlsx .txt .md; max '), mono('MAX_FILE_MB'), new TextRun(' each.')]),
  code(`curl -F "files=@./report.pdf" http://localhost:3000/ingest`),
  p([new TextRun('Response: '), mono('{ "ingested": [{ "documentId": 1, "title": "report.pdf", "chunks": 12 }] }')]),
  h3('POST /query'),
  code(
`curl -X POST http://localhost:3000/query \\
  -H "Content-Type: application/json" \\
  -d '{"question":"What was Q3 revenue?","topK":5}'`
  ),
  p([new TextRun('Response: '), mono('{ "answer": "...", "sources": [{ "ref":1, "title":"report.pdf", "documentId":1, "chunkIndex":4, "similarity":0.83 }] }')]),
  h3('GET /chunks'),
  bullet([new TextRun('Query params: '), mono('documentId'), new TextRun(' (filter), '), mono('limit'), new TextRun(' (default 50, max 200), '), mono('offset'), new TextRun('. Never returns the embedding vector.')]),
  p([new TextRun('Response: '), mono('{ "chunks": [...], "total": 72, "limit": 50, "offset": 0 }')]),
  h3('DELETE /chunks/:id'),
  p([new TextRun('Deletes a single chunk inside a transaction and decrements its document’s '), mono('num_chunks'), new TextRun('. Returns '), mono('{ "deleted": id, "documentId": n }'), new TextRun(' or 404.')]),
);

// 12. Frontend
push(
  h1('12. Frontend (React UI)'),
  p([new TextRun('A Vite + React app under '), mono('frontend/'), new TextRun('. It reads the backend base URL from '), mono('VITE_API_URL'), new TextRun(' (default '), mono('http://localhost:3000'), new TextRun('); a Vite dev proxy is configured as a same-origin fallback. A header pill polls '), mono('/health'), new TextRun(' every 15 seconds and shows the configured models. An SVG favicon matching the header logo is included.')]),
  h3('Tabs and their endpoints'),
  table(
    ['Tab', 'What it does', 'Endpoint(s)'],
    [
      ['Upload', 'Drag-and-drop / browse, multi-file ingest with results', 'POST /ingest'],
      ['Ask', 'Question + Top-K; shows answer and clickable sources', 'POST /query'],
      ['Documents', 'Table; view, jump to chunks, delete (cascade)', 'GET /documents, DELETE /documents/:id'],
      ['Chunks', 'Filter by document, paginate, view full text, delete', 'GET /chunks, DELETE /chunks/:id'],
    ],
    [16, 52, 32]
  ),
  spacer(),
  p('Cross-tab behaviour: an upload refreshes both tables; clicking a document’s chunk count opens the Chunks tab filtered to that document; deleting a document refreshes chunks; deleting a chunk refreshes the document’s count. Confirm dialogs guard every delete and toasts report success or failure.'),
);

// 13. Running
push(
  h1('13. Running the Application'),
  p('Run the backend and frontend in two terminals.'),
  h3('Backend (port 3000)'),
  code(
`cd backend
npm install
copy .env.example .env       # then edit DATABASE_URL + models
npm run dev                  # or: npm start`
  ),
  h3('Frontend (port 5173)'),
  code(
`cd frontend
npm install
npm run dev                  # open http://localhost:5173`
  ),
  h3('Automated smoke test (driver)'),
  p([new TextRun('A Node harness drives the full ingest → query → list → delete flow against a live server and cleans up after itself:')]),
  code(`node .claude/skills/run-text-rag/driver.mjs            # full smoke
node .claude/skills/run-text-rag/driver.mjs --health   # boot + /health only`),
);

// 14. Tuning
push(
  h1('14. Tuning'),
  bullet([b('CHUNK_SIZE / CHUNK_OVERLAP — '), new TextRun('smaller chunks = more precise retrieval but more rows; larger overlap preserves cross-boundary context at the cost of duplication.')]),
  bullet([b('TOP_K — '), new TextRun('more chunks give the LLM more context but a longer, slower prompt; 3–8 is typical.')]),
  bullet([b('LLM_MODEL — '), new TextRun('swap to any chat model in '), mono('ollama list'), new TextRun('; larger models answer better but slower on CPU.')]),
  bullet([b('EMBED_MODEL / EMBED_DIM — '), new TextRun('if you change the embedder you must set '), mono('EMBED_DIM'), new TextRun(' to its output size, and the '), mono('vector(N)'), new TextRun(' column must be recreated to match (see Troubleshooting).')]),
  bullet([b('temperature — '), new TextRun('fixed at 0.2 in '), mono('ollama.js'), new TextRun('; lower is more deterministic.')]),
);

// 15. Troubleshooting
push(
  h1('15. Troubleshooting'),
  table(
    ['Symptom', 'Cause & fix'],
    [
      ['Server exits at startup with ECONNREFUSED', 'Postgres is not running or DATABASE_URL is wrong. Verify the connection string and that the service is up.'],
      ['/query or /ingest returns 500 “Ollama … 404 … not found”', 'The configured EMBED_MODEL/LLM_MODEL is not pulled. Run ollama pull <model> or point .env at a model in ollama list. Note /health does NOT check Ollama.'],
      ['First query is very slow', 'Cold model load + CPU generation. Subsequent calls are fast; OLLAMA_KEEP_ALIVE keeps the model resident.'],
      ['ERROR: type "vector" does not exist', 'pgvector is not installed/enabled in this database. Complete Section 6 and run CREATE EXTENSION vector (Section 7).'],
      ['Could not create HNSW index (warning)', 'pgvector < 0.5. Search still works via sequential scan; upgrade pgvector for the index.'],
      ['Embedding dimension mismatch on insert', 'EMBED_DIM no longer matches the vector(N) column. Drop/recreate the chunks table (or re-create the DB) after changing the embedder.'],
      ['EADDRINUSE :3000', 'A previous server is still bound. Stop it (taskkill) or set a different PORT.'],
      ['UI shows “Backend offline”', 'Backend not running or VITE_API_URL/CORS misconfigured. Confirm the API responds at its base URL.'],
    ],
    [40, 60]
  ),
);

// 16. Appendix
push(
  h1('16. Appendix — Environment on This Machine'),
  table(
    ['Item', 'Value'],
    [
      ['OS', 'Windows 10 Pro'],
      ['Node.js', 'v24.x (global fetch available)'],
      ['PostgreSQL', '18.1 (x86_64-windows)'],
      ['PGROOT (typical)', 'C:\\Program Files\\PostgreSQL\\18'],
      ['Ollama', 'http://localhost:11434'],
      ['Embedding model', 'nomic-embed-text (768-dim)'],
      ['LLM model (.env)', 'gemma4:e2b'],
      ['Database', 'testdb'],
      ['Backend port', '3000'],
      ['Frontend dev port', '5173'],
    ],
    [40, 60]
  ),
  spacer(),
  p([new TextRun('Generated for the Text RAG project. To regenerate this document after code changes, run '), mono('node docs/build-docx.mjs'), new TextRun('.')], { spacing: { before: 200 } }),
);

// ---------- assemble ----------
const doc = new Document({
  creator: 'Text RAG',
  title: 'Local Text RAG — Complete Documentation',
  description: 'Architecture, models, pgvector install, and RAG pipeline for the Text RAG project.',
  styles: {
    default: { document: { run: { font: 'Calibri', size: 22, color: DARK } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { size: 60, bold: true, color: INDIGO }, paragraph: { spacing: { after: 80 } } },
      { id: 'Subtitle', name: 'Subtitle', basedOn: 'Normal', next: 'Normal', run: { size: 26, color: GRAY }, paragraph: { spacing: { after: 60 } } },
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 32, bold: true, color: INDIGO }, paragraph: { spacing: { before: 360, after: 140 } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 27, bold: true, color: INDIGO_DK }, paragraph: { spacing: { before: 280, after: 120 } } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 23, bold: true, color: DARK }, paragraph: { spacing: { before: 220, after: 100 } } },
      { id: 'CodeBlock', name: 'Code Block', basedOn: 'Normal', next: 'Normal', run: { font: 'Consolas', size: 18, color: '134E4A' }, paragraph: { spacing: { before: 80, after: 80, line: 264 }, shading: { type: ShadingType.CLEAR, fill: CODEBG }, border: { top: { style: BorderStyle.SINGLE, size: 4, color: BORDER }, bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER }, left: { style: BorderStyle.SINGLE, size: 4, color: BORDER }, right: { style: BorderStyle.SINGLE, size: 4, color: BORDER } } } },
    ],
  },
  sections: [
    {
      properties: { page: { margin: { top: 1100, bottom: 1100, left: 1200, right: 1200 } } },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({ text: 'Local Text RAG — Documentation     ', color: GRAY, size: 16 }),
                new TextRun({ children: [PageNumber.CURRENT], color: GRAY, size: 16 }),
              ],
            }),
          ],
        }),
      },
      children: body,
    },
  ],
});

const buf = await Packer.toBuffer(doc);
const out = new URL('./Local-Text-RAG-Documentation.docx', import.meta.url);
writeFileSync(out, buf);
console.log(`Wrote ${out.pathname.replace(/^\//, '')}  (${(buf.length / 1024).toFixed(1)} KB)`);
