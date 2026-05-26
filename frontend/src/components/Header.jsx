import { useEffect, useState } from 'react';
import { api } from '../api';

export function Header() {
  const [health, setHealth] = useState({ state: 'pending' });

  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const h = await api.health();
        if (alive) setHealth({ state: 'ok', ...h });
      } catch (err) {
        if (alive) setHealth({ state: 'bad', error: err.message });
      }
    };
    check();
    const id = setInterval(check, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const label =
    health.state === 'ok' ? 'Backend connected' : health.state === 'bad' ? 'Backend offline' : 'Checking…';

  return (
    <header className="app-header">
      <div className="brand">
        <div className="logo">🔎</div>
        <div>
          <h1>Text RAG</h1>
          <p className="subtitle">Upload · ask · manage documents & chunks</p>
        </div>
      </div>
      <div className="health">
        {health.state === 'ok' && health.embedModel && (
          <span className="models" title="Configured Ollama models">
            embed: {health.embedModel} · llm: {health.llmModel}
          </span>
        )}
        <span className="pill" title={health.error || api.baseUrl}>
          <span className={`dot ${health.state}`} />
          {label}
        </span>
      </div>
    </header>
  );
}
