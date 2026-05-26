const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool({ connectionString: config.databaseUrl });

// Creates the extension, tables and the vector index if they don't exist.
// Safe to run on every startup.
async function initSchema() {
  const client = await pool.connect();
  try {
    await client.query('CREATE EXTENSION IF NOT EXISTS vector');

    await client.query(`
      CREATE TABLE IF NOT EXISTS documents (
        id          SERIAL PRIMARY KEY,
        title       TEXT NOT NULL,
        source_type TEXT,
        num_chunks  INT DEFAULT 0,
        created_at  TIMESTAMPTZ DEFAULT now()
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS chunks (
        id          SERIAL PRIMARY KEY,
        document_id INT REFERENCES documents(id) ON DELETE CASCADE,
        chunk_index INT NOT NULL,
        content     TEXT NOT NULL,
        embedding   vector(${config.embedDim})
      )
    `);

    // HNSW gives fast approximate cosine search. Requires pgvector >= 0.5.
    // If your pgvector is older, the app still works (sequential scan).
    try {
      await client.query(`
        CREATE INDEX IF NOT EXISTS chunks_embedding_idx
        ON chunks USING hnsw (embedding vector_cosine_ops)
      `);
    } catch (err) {
      console.warn(
        `[db] Could not create HNSW index (${err.message}). ` +
          `Search will still work without it.`
      );
    }
  } finally {
    client.release();
  }
}

module.exports = { pool, initSchema };
