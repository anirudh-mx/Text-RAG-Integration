import { useCallback, useState } from 'react';
import { Header } from './components/Header';
import { UploadPanel } from './components/UploadPanel';
import { QueryPanel } from './components/QueryPanel';
import { DocumentsTable } from './components/DocumentsTable';
import { ChunksTable } from './components/ChunksTable';
import { Toasts, useToasts } from './components/Toasts';

const TABS = [
  { id: 'upload', label: 'Upload', icon: '⬆' },
  { id: 'ask', label: 'Ask', icon: '✦' },
  { id: 'documents', label: 'Documents', icon: '📄' },
  { id: 'chunks', label: 'Chunks', icon: '🧩' },
];

export default function App() {
  const { toasts, notify, dismiss } = useToasts();
  const [tab, setTab] = useState('upload');
  const [docCount, setDocCount] = useState(null);
  const [chunkCount, setChunkCount] = useState(null);
  const [chunkFilterDocId, setChunkFilterDocId] = useState(null);

  // Bump these to force the corresponding table to reload.
  const [docsToken, setDocsToken] = useState(0);
  const [chunksToken, setChunksToken] = useState(0);
  const reloadDocs = useCallback(() => setDocsToken((t) => t + 1), []);
  const reloadChunks = useCallback(() => setChunksToken((t) => t + 1), []);

  // After an upload, both tables have new rows.
  const onIngested = useCallback(() => {
    reloadDocs();
    reloadChunks();
  }, [reloadDocs, reloadChunks]);

  // Jump to the Chunks tab filtered to one document.
  const viewChunksFor = useCallback((documentId) => {
    setChunkFilterDocId(documentId);
    setTab('chunks');
  }, []);

  return (
    <>
      <Header />

      <nav className="tabs">
        {TABS.map((t) => {
          const count = t.id === 'documents' ? docCount : t.id === 'chunks' ? chunkCount : null;
          return (
            <button
              key={t.id}
              className={`tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <span>{t.icon}</span>
              {t.label}
              {count != null && <span className="count">{count}</span>}
            </button>
          );
        })}
      </nav>

      <main className="content">
        {tab === 'upload' && <UploadPanel notify={notify} onIngested={onIngested} />}

        {tab === 'ask' && <QueryPanel notify={notify} onViewChunks={viewChunksFor} />}

        {tab === 'documents' && (
          <DocumentsTable
            notify={notify}
            reloadToken={docsToken}
            onCountChange={setDocCount}
            onViewChunks={viewChunksFor}
            // a document delete cascades to chunks
            onMutate={reloadChunks}
          />
        )}

        {tab === 'chunks' && (
          <ChunksTable
            notify={notify}
            reloadToken={chunksToken}
            filterDocId={chunkFilterDocId}
            onFilterChange={setChunkFilterDocId}
            onCountChange={setChunkCount}
            // a chunk delete changes its document's num_chunks
            onMutate={reloadDocs}
          />
        )}
      </main>

      <Toasts toasts={toasts} dismiss={dismiss} />
    </>
  );
}
