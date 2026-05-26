// Thin wrapper around the Text RAG REST API. The base URL comes from
// VITE_API_URL (see .env.example); when empty, requests are same-origin and the
// Vite dev proxy forwards them to the backend.
const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

async function request(path, options) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, options);
  } catch (networkErr) {
    throw new Error(
      `Cannot reach the backend at ${API_URL || '(same origin)'}. Is it running? (${networkErr.message})`
    );
  }

  const text = await res.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!res.ok) {
    const msg = body && body.error ? body.error : `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return body;
}

export const api = {
  baseUrl: API_URL,

  health: () => request('/health'),

  // Documents
  listDocuments: () => request('/documents'),
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),

  // Chunks
  listChunks: ({ documentId, limit = 50, offset = 0 } = {}) => {
    const params = new URLSearchParams();
    if (documentId) params.set('documentId', String(documentId));
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    return request(`/chunks?${params.toString()}`);
  },
  deleteChunk: (id) => request(`/chunks/${id}`, { method: 'DELETE' }),

  // Ingest (one or many files; FileList or array of File)
  ingest: (files) => {
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    return request('/ingest', { method: 'POST', body: fd });
  },

  // Query (RAG)
  query: (question, topK) =>
    request('/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, topK }),
    }),
};
