require('dotenv').config();

// Central place for every tunable. Edit values in .env, not here.
const config = {
  port: parseInt(process.env.PORT || '3000', 10),

  // Ollama
  ollamaUrl: (process.env.OLLAMA_URL || 'http://localhost:11434').replace(/\/$/, ''),
  embedModel: process.env.EMBED_MODEL || 'nomic-embed-text',
  llmModel: process.env.LLM_MODEL || 'gemma3:4b',
  embedDim: parseInt(process.env.EMBED_DIM || '768', 10), // nomic-embed-text -> 768
  // How long Ollama keeps models loaded in RAM after a request. "-1" = forever
  // until Ollama restarts. Avoids the slow cold-load on every query (important
  // on CPU-only machines). "30m" / "1h" also work.
  keepAlive: process.env.OLLAMA_KEEP_ALIVE || '30m',

  // Postgres
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgres://postgres:postgres@localhost:5432/ragdb',

  // Retrieval / chunking
  chunkSize: parseInt(process.env.CHUNK_SIZE || '1000', 10), // chars per chunk
  chunkOverlap: parseInt(process.env.CHUNK_OVERLAP || '200', 10),
  topK: parseInt(process.env.TOP_K || '5', 10),

  // Uploads
  maxFileMb: parseInt(process.env.MAX_FILE_MB || '25', 10),
};

module.exports = config;
