const { pool } = require('./db');
const { embed } = require('./ollama');
const { toVectorLiteral } = require('./vector');

// Embed the question and return the top-K most similar chunks.
// `<=>` is pgvector's cosine-distance operator; similarity = 1 - distance.
async function search(question, topK = 5) {
  const queryVector = await embed(question, 'query');
  const literal = toVectorLiteral(queryVector);

  const res = await pool.query(
    `SELECT c.id,
            c.content,
            c.document_id,
            c.chunk_index,
            d.title,
            1 - (c.embedding <=> $1::vector) AS similarity
     FROM chunks c
     JOIN documents d ON d.id = c.document_id
     ORDER BY c.embedding <=> $1::vector
     LIMIT $2`,
    [literal, topK]
  );
  return res.rows;
}

module.exports = { search };
