const { search } = require('./search');
const { generate } = require('./ollama');
const config = require('./config');

const SYSTEM_PROMPT = `You are a helpful assistant that answers questions using ONLY the provided context.
Rules:
- Use only the information in the context. Do not invent facts.
- If the answer is not contained in the context, reply that you don't know based on the available documents.
- Be concise. When useful, refer to the source by its bracketed number, e.g. [2].`;

// Retrieve relevant chunks, build a grounded prompt, and ask the LLM.
async function answerQuestion(question, topK = config.topK) {
  const results = await search(question, topK);

  if (results.length === 0) {
    return {
      answer: "I don't have any documents to answer from yet. Ingest some files first.",
      sources: [],
    };
  }

  const context = results
    .map((r, i) => `[${i + 1}] (from "${r.title}")\n${r.content}`)
    .join('\n\n---\n\n');

  const userPrompt = `Context:\n${context}\n\nQuestion: ${question}\n\nAnswer:`;
  const answer = await generate(SYSTEM_PROMPT, userPrompt);

  const sources = results.map((r, i) => ({
    ref: i + 1,
    title: r.title,
    documentId: r.document_id,
    chunkIndex: r.chunk_index,
    similarity: Number(Number(r.similarity).toFixed(4)),
  }));

  return { answer: answer.trim(), sources };
}

module.exports = { answerQuestion };
