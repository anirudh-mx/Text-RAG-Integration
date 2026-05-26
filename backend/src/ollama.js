const config = require('./config');

// Node 18+ has global fetch, so no HTTP client dependency is needed.
async function ollamaPost(path, body) {
  let res;
  try {
    res = await fetch(`${config.ollamaUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new Error(
      `Cannot reach Ollama at ${config.ollamaUrl}. Is it running? (${err.message})`
    );
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Ollama ${path} failed (${res.status}): ${text}`);
  }
  return res.json();
}

// nomic-embed-text is trained with task prefixes. Using them noticeably
// improves retrieval quality: documents and queries get different prefixes.
async function embed(text, type = 'document') {
  const prefix = type === 'query' ? 'search_query: ' : 'search_document: ';
  const data = await ollamaPost('/api/embeddings', {
    model: config.embedModel,
    prompt: prefix + text,
    keep_alive: config.keepAlive,
  });
  if (!Array.isArray(data.embedding)) {
    throw new Error('Ollama returned no embedding');
  }
  return data.embedding;
}

// Non-streaming chat completion.
async function generate(systemPrompt, userPrompt) {
  const data = await ollamaPost('/api/chat', {
    model: config.llmModel,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    stream: false,
    keep_alive: config.keepAlive,
    options: { temperature: 0.2 },
  });
  return data.message?.content ?? '';
}

module.exports = { embed, generate };
