// Sentence-aware chunking with character overlap.
// Keeps related sentences together and carries a small tail of the previous
// chunk into the next one so context isn't lost at boundaries.
function chunkText(text, chunkSize = 1000, overlap = 200) {
  const clean = text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!clean) return [];

  // Split into sentence-ish segments (also treat newlines as boundaries).
  const segments = clean.match(/[^.!?\n]+[.!?]*\s*|\n+/g) || [clean];

  const chunks = [];
  let current = '';

  for (const seg of segments) {
    if (current.length > 0 && (current + seg).length > chunkSize) {
      chunks.push(current.trim());
      const tail = current.slice(Math.max(0, current.length - overlap));
      current = tail + seg;
    } else {
      current += seg;
    }
  }
  if (current.trim()) chunks.push(current.trim());

  // Hard-split anything still oversized (e.g. a giant table row with no
  // sentence punctuation) so no single chunk blows past the embedder limit.
  const result = [];
  for (const c of chunks) {
    if (c.length <= chunkSize * 1.5) {
      result.push(c);
    } else {
      for (let i = 0; i < c.length; i += chunkSize - overlap) {
        result.push(c.slice(i, i + chunkSize).trim());
      }
    }
  }
  return result.filter((c) => c.length > 0);
}

module.exports = { chunkText };
