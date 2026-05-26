import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { ConfirmDialog } from './Modal';

function formatDate(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DocumentsTable({ notify, reloadToken, onCountChange, onViewChunks, onMutate }) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(null); // document to delete
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await api.listDocuments();
      setDocs(rows);
      onCountChange?.(rows.length);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    load();
  }, [load, reloadToken]);

  const confirmDelete = async () => {
    if (!pending) return;
    setDeleting(true);
    try {
      await api.deleteDocument(pending.id);
      notify(`Deleted "${pending.title}" and its chunks`, 'success');
      setPending(null);
      await load();
      onMutate?.();
    } catch (err) {
      notify(err.message, 'error', 6000);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>Documents</h2>
          <p className="hint">Deleting a document also removes all of its chunks (cascade).</p>
        </div>
        <button className="btn" onClick={load} disabled={loading}>
          {loading ? <span className="spinner" /> : '↻'} Refresh
        </button>
      </div>
      <div className="panel-body" style={{ padding: 0 }}>
        {error && (
          <div style={{ padding: 20 }}>
            <div className="alert error">{error}</div>
          </div>
        )}

        {loading && !docs.length ? (
          <div className="loading">
            <span className="spinner lg" />
          </div>
        ) : docs.length === 0 ? (
          <div className="empty">
            <div className="big">📭</div>
            No documents yet. Upload one to get started.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Chunks</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td className="id-cell">{d.id}</td>
                    <td className="title-cell" title={d.title}>
                      {d.title}
                    </td>
                    <td>
                      <span className="badge gray">{d.source_type || 'file'}</span>
                    </td>
                    <td>
                      <button className="linklike" onClick={() => onViewChunks?.(d.id)}>
                        {d.num_chunks}
                      </button>
                    </td>
                    <td className="muted">{formatDate(d.created_at)}</td>
                    <td className="actions">
                      <button className="btn ghost sm" onClick={() => onViewChunks?.(d.id)}>
                        View chunks
                      </button>
                      <button className="btn danger sm" onClick={() => setPending(d)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pending && (
        <ConfirmDialog
          title="Delete document?"
          message={`"${pending.title}" and its ${pending.num_chunks} chunk(s) will be permanently deleted.`}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}
