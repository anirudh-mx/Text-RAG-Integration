const { pool } = require('./db');
const { extractText } = require('./extract');
const { chunkText } = require('./chunk');
const { embed } = require('./ollama');
const { toVectorLiteral } = require('./vector');
const config = require('./config');

// Full ingestion pipeline for one file:
//   extract -> chunk -> embed each chunk -> store document + chunks
async function ingestBuffer(buffer, filename, sourceType) {
  const text = await extractText(buffer, filename);
  if (!text || !text.trim()) {
    throw new Error(`No extractable text found in "${filename}"`);
  }

  const chunks = chunkText(text, config.chunkSize, config.chunkOverlap);
  if (chunks.length === 0) {
    throw new Error(`Could not produce any chunks from "${filename}"`);
  }

  // Embed everything first (these are external Ollama calls) so the DB
  // transaction below stays short.
  const vectors = [];
  for (const chunk of chunks) {
    vectors.push(await embed(chunk, 'document'));
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const docRes = await client.query(
      `INSERT INTO documents (title, source_type, num_chunks)
       VALUES ($1, $2, $3) RETURNING id`,
      [filename, sourceType || 'file', chunks.length]
    );
    const documentId = docRes.rows[0].id;

    for (let i = 0; i < chunks.length; i++) {
      await client.query(
        `INSERT INTO chunks (document_id, chunk_index, content, embedding)
         VALUES ($1, $2, $3, $4::vector)`,
        [documentId, i, chunks[i], toVectorLiteral(vectors[i])]
      );
    }

    await client.query('COMMIT');
    return { documentId, title: filename, chunks: chunks.length };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { ingestBuffer };
