import { useEffect, useState } from 'react';
import {
  clearHttpTraceHistory,
  getHttpTraceHistory,
  subscribeHttpTraces,
} from '../api/client';
import type { HttpTraceEntry } from '../types/canteen';

function statusTone(status: number): string {
  if (status >= 200 && status < 300) return 'status-ok';
  if (status >= 400 && status < 500) return 'status-warn';
  return 'status-err';
}

export function HttpInspectorBar() {
  const [traces, setTraces] = useState<HttpTraceEntry[]>(() =>
    getHttpTraceHistory(),
  );
  const [isOpen, setIsOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    return subscribeHttpTraces((entry) => {
      setTraces((prev) => [entry, ...prev].slice(0, 40));
    });
  }, []);

  const selectedTrace =
    traces.find((entry) => entry.id === selectedId) ?? traces[0] ?? null;

  return (
    <aside className={`inspector-dock ${isOpen ? 'inspector-open' : ''}`}>
      <div className="inspector-bar">
        <button
          type="button"
          className="inspector-toggle"
          onClick={() => setIsOpen((open) => !open)}
        >
          <span className="mono">HTTP Inspector</span>
          <span className="inspector-count mono">{traces.length} log</span>
          {traces[0] && (
            <span className="inspector-latest mono">
              Terakhir: {traces[0].method} {traces[0].url} →{' '}
              <strong className={statusTone(traces[0].status)}>
                {traces[0].status}
              </strong>{' '}
              ({traces[0].durationMs} ms)
            </span>
          )}
        </button>

        <div className="inspector-actions">
          {isOpen && traces.length > 0 && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => {
                clearHttpTraceHistory();
                setTraces([]);
                setSelectedId(null);
              }}
            >
              Bersihkan
            </button>
          )}
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => setIsOpen((open) => !open)}
          >
            {isOpen ? 'Sembunyikan' : 'Lihat Traffic API'}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="inspector-body">
          <div className="inspector-list">
            {traces.length === 0 ? (
              <p className="muted">Belum ada panggilan API yang terekam.</p>
            ) : (
              traces.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={`inspector-row ${
                    selectedTrace?.id === entry.id ? 'inspector-row-active' : ''
                  }`}
                  onClick={() => setSelectedId(entry.id)}
                >
                  <span className={`method-tag method-${entry.method.toLowerCase()} mono`}>
                    {entry.method}
                  </span>
                  <span className="inspector-url mono">{entry.url}</span>
                  <span className={`status-chip ${statusTone(entry.status)} mono`}>
                    {entry.status}
                  </span>
                  <span className="muted mono">{entry.durationMs}ms</span>
                </button>
              ))
            )}
          </div>

          <div className="inspector-detail">
            {selectedTrace ? (
              <>
                <div className="inspector-detail-head mono">
                  <span>
                    {selectedTrace.timestamp} · {selectedTrace.method}{' '}
                    {selectedTrace.url}
                  </span>
                  <span className={`status-chip ${statusTone(selectedTrace.status)}`}>
                    HTTP {selectedTrace.status}
                  </span>
                </div>
                <div className="inspector-columns">
                  <div>
                    <div className="inspector-label">Request Headers & Body</div>
                    <pre className="code-block mono">
                      {JSON.stringify(
                        {
                          headers: selectedTrace.requestHeaders,
                          ...(selectedTrace.requestBody !== undefined
                            ? { body: selectedTrace.requestBody }
                            : {}),
                        },
                        null,
                        2,
                      )}
                    </pre>
                  </div>
                  <div>
                    <div className="inspector-label">Response Headers & Body</div>
                    <pre className="code-block mono">
                      {JSON.stringify(
                        {
                          headers: selectedTrace.responseHeaders,
                          body:
                            selectedTrace.responseBody !== undefined
                              ? selectedTrace.responseBody
                              : '(204 No Content)',
                        },
                        null,
                        2,
                      )}
                    </pre>
                  </div>
                </div>
              </>
            ) : (
              <p className="muted">Pilih salah satu request untuk melihat detailnya.</p>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
