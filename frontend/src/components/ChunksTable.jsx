import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { ConfirmDialog, Modal } from './Modal';

const PAGE_SIZE = 50;

export function ChunksTable({ notify, reloadToken, filterDocId, onFilterChange, onCountChange, onMutate }) {
  const [chunks, setChunks] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [docs, setDocs] = useState([]);
  const [viewing, setViewing] = useState(null); // chunk shown in modal
  const [pending, setPending] = useState(null); // chunk to delete
  const [deleting, setDeleting] = useState(false);

  // Documents drive the filter dropdown.
  const loadDocs = useCallback(async () => {
    try {
      setDocs(await api.listDocuments());
    } catch {
      /* dropdown is best-effort */
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listChunks({
        documentId: filterDocId || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setChunks(res.chunks);
      setTotal(res.total);
      // The tab badge should show the global chunk count, not a filtered subset.
      if (!filterDocId) onCountChange?.(res.total);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filterDocId, offset, onCountChange]);

  // Reset to the first page whenever the filter changes.
  useEffect(() => {
    setOffset(0);
  }, [filterDocId]);

  useEffect(() => {
    load();
    loadDocs();
  }, [load, loadDocs, reloadToken]);

  const confirmDelete = async () => {
    if (!pending) return;
    setDeleting(true);
    try {
      await api.deleteChunk(pending.id);
      notify(`Deleted chunk #${pending.chunk_index} (id ${pending.id})`, 'success');
      setPending(null);
      // If we just removed the last row on a page, step back a page.
      if (chunks.length === 1 && offset > 0) setOffset((o) => Math.max(o - PAGE_SIZE, 0));
      else await load();
      onMutate?.();
    } catch (err) {
      notify(err.message, 'error', 6000);
    } finally {
      setDeleting(false);
    }
  };

  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + PAGE_SIZE, total);

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>Chunks</h2>
          <p className="hint">Embedded text segments. Deleting one keeps its document but updates its count.</p>
        </div>
        <button className="btn" onClick={load} disabled={loading}>
          {loading ? <span className="spinner" /> : '↻'} Refresh
        </button>
      </div>

      <div className="panel-body" style={{ paddingBottom: 0 }}>
        <div className="toolbar" style={{ marginBottom: 16 }}>
          <div className="field" style={{ minWidth: 260 }}>
            <label htmlFor="docfilter">Filter by document</label>
            <select
              id="docfilter"
              value={filterDocId || ''}
              onChange={(e) => onFilterChange?.(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">All documents</option>
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  #{d.id} — {d.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="panel-body" style={{ padding: 0 }}>
        {error && (
          <div style={{ padding: 20 }}>
            <div className="alert error">{error}</div>
          </div>
        )}

        {loading && !chunks.length ? (
          <div className="loading">
            <span className="spinner lg" />
          </div>
        ) : chunks.length === 0 ? (
          <div className="empty">
            <div className="big">🧩</div>
            {filterDocId ? 'This document has no chunks.' : 'No chunks yet. Upload a document first.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Document</th>
                  <th>#</th>
                  <th>Content</th>
                  <th>Chars</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {chunks.map((c) => (
                  <tr key={c.id}>
                    <td className="id-cell">{c.id}</td>
                    <td className="title-cell" title={c.document_title}>
                      <span className="muted mono">#{c.document_id}</span> {c.document_title}
                    </td>
                    <td className="mono">{c.chunk_index}</td>
                    <td>
                      <div className="content-preview">{c.content}</div>
                    </td>
                    <td className="mono">{c.content_length}</td>
                    <td className="actions">
                      <button className="btn ghost sm" onClick={() => setViewing(c)}>
                        View
                      </button>
                      <button className="btn danger sm" onClick={() => setPending(c)}>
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

      {total > 0 && (
        <div className="panel-body" style={{ paddingTop: 14 }}>
          <div className="toolbar">
            <span className="pagination">
              Showing <strong>{from}</strong>–<strong>{to}</strong> of <strong>{total}</strong>
            </span>
            <div className="spacer" />
            <button className="btn sm" disabled={offset === 0 || loading} onClick={() => setOffset((o) => Math.max(o - PAGE_SIZE, 0))}>
              ← Prev
            </button>
            <button className="btn sm" disabled={to >= total || loading} onClick={() => setOffset((o) => o + PAGE_SIZE)}>
              Next →
            </button>
          </div>
        </div>
      )}

      {viewing && (
        <Modal
          title={`Chunk #${viewing.chunk_index} · ${viewing.document_title}`}
          onClose={() => setViewing(null)}
          footer={
            <button className="btn ghost" onClick={() => setViewing(null)}>
              Close
            </button>
          }
        >
          <p className="muted" style={{ marginTop: 0 }}>
            Chunk id {viewing.id} · document #{viewing.document_id} · {viewing.content_length} chars
          </p>
          <div className="chunk-content">{viewing.content}</div>
        </Modal>
      )}

      {pending && (
        <ConfirmDialog
          title="Delete chunk?"
          message={`Chunk #${pending.chunk_index} (id ${pending.id}) from "${pending.document_title}" will be permanently deleted.`}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}
