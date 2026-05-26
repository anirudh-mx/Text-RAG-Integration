const express = require('express');
const multer = require('multer');
const path = require('path');

const config = require('./config');
const { pool, initSchema } = require('./db');
const { ingestBuffer } = require('./ingest');
const { answerQuestion } = require('./rag');
const { SUPPORTED } = require('./extract');

// Files are held in memory and parsed straight from the buffer (no temp files).
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileMb * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (SUPPORTED.includes(ext)) return cb(null, true);
    cb(new Error(`Unsupported file type: ${ext}. Supported: ${SUPPORTED.join(', ')}`));
  },
});

const app = express();
app.use(express.json());

// --- CORS ---------------------------------------------------------------
// Allow the React dev server (and any origin) to call this API directly.
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// --- Health -------------------------------------------------------------
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      db: 'connected',
      embedModel: config.embedModel,
      llmModel: config.llmModel,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});

// --- Ingest (one or many files) ----------------------------------------
// form-data: field name "files" (.pdf .docx .xlsx .txt .md)
app.post('/ingest', upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res
        .status(400)
        .json({ error: 'No files uploaded. Send form-data with field "files".' });
    }
    const ingested = [];
    for (const file of req.files) {
      ingested.push(await ingestBuffer(file.buffer, file.originalname, file.mimetype));
    }
    res.json({ ingested });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Query --------------------------------------------------------------
// JSON body: { "question": "...", "topK": 5 }
app.post('/query', async (req, res) => {
  try {
    const { question, topK } = req.body || {};
    if (!question || !String(question).trim()) {
      return res.status(400).json({ error: 'Missing "question" in request body' });
    }
    const result = await answerQuestion(String(question), Number(topK) || config.topK);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Document management ------------------------------------------------
app.get('/documents', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, title, source_type, num_chunks, created_at
       FROM documents ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/documents/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM documents WHERE id = $1', [
      req.params.id,
    ]);
    if (rowCount === 0) return res.status(404).json({ error: 'Document not found' });
    res.json({ deleted: Number(req.params.id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Chunk management ---------------------------------------------------
// List chunks (never returns the embedding vector — it's large and not useful
// in a table). Optional ?documentId= filter, plus ?limit= / ?offset= paging.
app.get('/chunks', async (req, res) => {
  try {
    const documentId = req.query.documentId ? Number(req.query.documentId) : null;
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const filters = [];
    if (documentId) filters.push(documentId);
    const where = documentId ? `WHERE c.document_id = $1` : '';

    const totalRes = await pool.query(
      `SELECT COUNT(*)::int AS total FROM chunks c ${where}`,
      filters
    );

    const { rows } = await pool.query(
      `SELECT c.id, c.document_id, c.chunk_index, c.content,
              length(c.content) AS content_length,
              d.title AS document_title
       FROM chunks c
       JOIN documents d ON d.id = c.document_id
       ${where}
       ORDER BY c.document_id, c.chunk_index
       LIMIT $${filters.length + 1} OFFSET $${filters.length + 2}`,
      [...filters, limit, offset]
    );

    res.json({ chunks: rows, total: totalRes.rows[0].total, limit, offset });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a single chunk and keep its document's num_chunks count in sync.
app.delete('/chunks/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const del = await client.query(
      'DELETE FROM chunks WHERE id = $1 RETURNING document_id',
      [req.params.id]
    );
    if (del.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Chunk not found' });
    }
    const documentId = del.rows[0].document_id;
    await client.query(
      'UPDATE documents SET num_chunks = GREATEST(num_chunks - 1, 0) WHERE id = $1',
      [documentId]
    );
    await client.query('COMMIT');
    res.json({ deleted: Number(req.params.id), documentId });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// --- Multer / fallback error handler -----------------------------------
app.use((err, req, res, next) => {
  res.status(400).json({ error: err.message });
});

async function start() {
  await initSchema();
  app.listen(config.port, () => {
    console.log(`RAG API listening on http://localhost:${config.port}`);
    console.log(`  embed: ${config.embedModel}  |  llm: ${config.llmModel}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});

module.exports = app;
