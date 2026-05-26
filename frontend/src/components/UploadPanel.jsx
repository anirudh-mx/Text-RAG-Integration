import { useRef, useState } from 'react';
import { api } from '../api';

const ACCEPT = '.pdf,.docx,.xlsx,.txt,.md';

function humanSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function UploadPanel({ notify, onIngested }) {
  const [files, setFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  const addFiles = (incoming) => {
    const arr = Array.from(incoming);
    // de-dupe by name+size, cap at 10 (the backend limit)
    setFiles((prev) => {
      const merged = [...prev];
      for (const f of arr) {
        if (!merged.some((m) => m.name === f.name && m.size === f.size)) merged.push(f);
      }
      return merged.slice(0, 10);
    });
  };

  const removeFile = (i) => setFiles((prev) => prev.filter((_, idx) => idx !== i));

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  };

  const upload = async () => {
    if (!files.length) return;
    setBusy(true);
    setError(null);
    setResults(null);
    try {
      const res = await api.ingest(files);
      setResults(res.ingested || []);
      const totalChunks = (res.ingested || []).reduce((n, d) => n + (d.chunks || 0), 0);
      notify(`Ingested ${res.ingested.length} file(s) · ${totalChunks} chunks`, 'success');
      setFiles([]);
      if (inputRef.current) inputRef.current.value = '';
      onIngested?.();
    } catch (err) {
      setError(err.message);
      notify(err.message, 'error', 6000);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>Upload documents</h2>
          <p className="hint">Files are chunked, embedded, and stored. Up to 10 at a time.</p>
        </div>
      </div>
      <div className="panel-body">
        {error && <div className="alert error">{error}</div>}

        <div
          className={`dropzone ${dragging ? 'drag' : ''}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <div className="big">📄</div>
          <div>
            <strong>Click to browse</strong> or drag &amp; drop files here
          </div>
          <div className="types">Supported: PDF · DOCX · XLSX · TXT · MD</div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT}
            style={{ display: 'none' }}
            onChange={(e) => addFiles(e.target.files)}
          />
        </div>

        {files.length > 0 && (
          <>
            <ul className="file-list">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <span>📎 {f.name}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="meta">{humanSize(f.size)}</span>
                    <button className="btn ghost sm" onClick={() => removeFile(i)} disabled={busy}>
                      Remove
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
              <button className="btn primary" onClick={upload} disabled={busy}>
                {busy ? <span className="spinner" /> : '⬆'} Upload {files.length} file(s)
              </button>
              <button className="btn ghost" onClick={() => setFiles([])} disabled={busy}>
                Clear
              </button>
            </div>
          </>
        )}

        {results && results.length > 0 && (
          <div style={{ marginTop: 22 }}>
            <h3 style={{ fontSize: 14, margin: '0 0 10px' }}>Ingested</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Doc ID</th>
                    <th>Title</th>
                    <th>Chunks</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.documentId}>
                      <td className="id-cell">{r.documentId}</td>
                      <td className="title-cell">{r.title}</td>
                      <td>
                        <span className="badge">{r.chunks}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
