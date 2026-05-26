import { useState } from 'react';
import { api } from '../api';

export function QueryPanel({ notify, onViewChunks }) {
  const [question, setQuestion] = useState('');
  const [topK, setTopK] = useState(5);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const ask = async () => {
    if (!question.trim()) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await api.query(question.trim(), Number(topK) || 5);
      setResult(res);
    } catch (err) {
      setError(err.message);
      notify(err.message, 'error', 6000);
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') ask();
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>Ask a question</h2>
          <p className="hint">Answers are grounded only on your ingested documents.</p>
        </div>
      </div>
      <div className="panel-body">
        {error && <div className="alert error">{error}</div>}

        <div className="field">
          <label htmlFor="q">Question</label>
          <textarea
            id="q"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="e.g. What was Q3 revenue and who is the CEO?"
          />
        </div>

        <div className="row" style={{ marginTop: 14 }}>
          <div className="field" style={{ width: 120 }}>
            <label htmlFor="topk">Top K</label>
            <input
              id="topk"
              type="number"
              min="1"
              max="20"
              value={topK}
              onChange={(e) => setTopK(e.target.value)}
            />
          </div>
          <div style={{ flex: 1 }} />
          <button className="btn primary" onClick={ask} disabled={busy || !question.trim()}>
            {busy ? <span className="spinner" /> : '✦'} Ask
          </button>
        </div>

        {busy && (
          <p className="muted" style={{ marginTop: 16 }}>
            Retrieving chunks and generating an answer… the first query after the model loads can take
            a while.
          </p>
        )}

        {result && (
          <div style={{ marginTop: 22 }}>
            <h3 style={{ fontSize: 14, margin: '0 0 10px' }}>Answer</h3>
            <div className="answer">{result.answer}</div>

            {result.sources?.length > 0 && (
              <div className="sources">
                <h3 style={{ fontSize: 14, margin: '4px 0' }}>Sources</h3>
                {result.sources.map((s) => (
                  <div className="source-card" key={`${s.documentId}-${s.chunkIndex}-${s.ref}`}>
                    <span className="ref">{s.ref}</span>
                    <span>
                      <button className="linklike" onClick={() => onViewChunks?.(s.documentId)}>
                        {s.title}
                      </button>{' '}
                      <span className="muted">· chunk #{s.chunkIndex}</span>
                    </span>
                    <span className="sim">{Number(s.similarity).toFixed(4)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
