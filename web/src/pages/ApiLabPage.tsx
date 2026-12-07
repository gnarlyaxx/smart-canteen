import { useState } from 'react';
import { ApiProblemError, apiRequest, canteenApi } from '../api/client';
import type { HttpTraceEntry } from '../types/canteen';

interface LabRunOutput {
  scenarioTitle: string;
  summary: string;
  passedExpectation: boolean;
  steps: Array<{
    label: string;
    trace: HttpTraceEntry;
  }>;
}

export function ApiLabPage() {
  const [runningId, setRunningId] = useState<string | null>(null);
  const [output, setOutput] = useState<LabRunOutput | null>(null);

  async function runConditionalGetDemo() {
    setRunningId('conditional');
    const steps: LabRunOutput['steps'] = [];
    try {
      const listRes = await canteenApi.listMenus({ page: 1, limit: 1 });
      const targetMenu = listRes.payload.data[0];
      if (!targetMenu) return;

      const firstGet = await canteenApi.getMenu(targetMenu.id);
      const etag = firstGet.etag ?? `"v${firstGet.payload.version}"`;
      steps.push({
        label: `1. GET pertama menu #${targetMenu.id} → HTTP 200 + ETag ${etag}`,
        trace: firstGet.trace,
      });

      const secondGet = await apiRequest(`/api/v1/menus/${targetMenu.id}`, {
        method: 'GET',
        ifNoneMatch: etag,
      });
      steps.push({
        label: `2. GET ulang dengan If-None-Match: ${etag} → HTTP ${secondGet.status} (tanpa body)`,
        trace: secondGet.trace,
      });

      setOutput({
        scenarioTitle: 'Demo Conditional GET & Cache Validation (Pertemuan 3 & 4)',
        summary:
          secondGet.status === 304
            ? `Server mengenali ETag ${etag} belum berubah dan mengembalikan 304 Not Modified tanpa mengirim ulang body JSON, menghemat bandwidth.`
            : `Server mengembalikan status ${secondGet.status}.`,
        passedExpectation: secondGet.status === 304,
        steps,
      });
    } finally {
      setRunningId(null);
    }
  }

  async function runEtagConflictDemo() {
    setRunningId('etag');
    const steps: LabRunOutput['steps'] = [];
    try {
      const listRes = await canteenApi.listMenus({ page: 1, limit: 1 });
      const targetMenu = listRes.payload.data[0];
      if (!targetMenu) {
        setOutput({
          scenarioTitle: 'ETag & Optimistic Locking (412)',
          summary: 'Belum ada data menu di database. Jalankan npm run seed terlebih dahulu.',
          passedExpectation: false,
          steps,
        });
        return;
      }

      const getRes = await canteenApi.getMenu(targetMenu.id);
      steps.push({
        label: `1. GET detail menu #${targetMenu.id} → server mengirim ETag ${getRes.etag ?? `"v${getRes.payload.version}"`}`,
        trace: getRes.trace,
      });

      try {
        await canteenApi.patchMenu(targetMenu.id, { price: targetMenu.price + 500 }, '"v0"');
      } catch (err) {
        if (err instanceof ApiProblemError) {
          steps.push({
            label: '2. PATCH dengan If-Match: "v0" (usang) → ditolak 412 Precondition Failed',
            trace: err.trace,
          });
          setOutput({
            scenarioTitle: 'Demo ETag & If-Match Optimistic Locking (Pertemuan 4)',
            summary: `Server membandingkan If-Match "v0" dengan versi saat ini (${getRes.etag}) dan menolak update dengan HTTP 412 agar tidak terjadi lost update.`,
            passedExpectation: err.problem.status === 412,
            steps,
          });
        }
      }
    } finally {
      setRunningId(null);
    }
  }

  async function runTransactionRollbackDemo() {
    setRunningId('rollback');
    const steps: LabRunOutput['steps'] = [];
    try {
      const listRes = await canteenApi.listMenus({ page: 1, limit: 10 });
      const availableMenus = listRes.payload.data.filter(
        (menu) => menu.is_available && menu.stock >= 2,
      );
      if (availableMenus.length < 2) {
        setOutput({
          scenarioTitle: 'Transaksi Database & Rollback (400)',
          summary:
            'Dibutuhkan minimal 2 menu dengan stok >= 2 untuk mendemonstrasikan rollback lintas item.',
          passedExpectation: false,
          steps,
        });
        return;
      }

      const firstMenu = availableMenus[0];
      const secondMenu = availableMenus[1];

      const beforeRes = await canteenApi.getMenu(firstMenu.id);
      const stockBefore = beforeRes.payload.stock;
      steps.push({
        label: `1. Cek stok awal "${firstMenu.name}" = ${stockBefore} porsi`,
        trace: beforeRes.trace,
      });

      try {
        await canteenApi.createOrder({
          customer_name: 'Simulasi Rollback',
          table_number: 'LAB-01',
          items: [
            { menu_id: firstMenu.id, quantity: 2 },
            { menu_id: secondMenu.id, quantity: 9999 },
          ],
        });
      } catch (err) {
        if (err instanceof ApiProblemError) {
          steps.push({
            label: `2. POST /orders (item #1 qty 2 cukup, item #2 qty 9999 kurang) → HTTP ${err.problem.status} + ROLLBACK`,
            trace: err.trace,
          });
        }
      }

      const afterRes = await canteenApi.getMenu(firstMenu.id);
      const stockAfter = afterRes.payload.stock;
      steps.push({
        label: `3. Verifikasi stok "${firstMenu.name}" setelah gagal = ${stockAfter} porsi (harus tetap ${stockBefore})`,
        trace: afterRes.trace,
      });

      setOutput({
        scenarioTitle: 'Demo Transaksi ACID Commit & Rollback (Pertemuan 6)',
        summary:
          stockBefore === stockAfter
            ? `TERBUKTI ATOMIK: Stok "${firstMenu.name}" sebelum (${stockBefore}) dan sesudah (${stockAfter}) tetap utuh. QueryRunner.rollbackTransaction() membatalkan potongan stok item pertama.`
            : 'Stok berubah! Transaksi tidak ter-rollback.',
        passedExpectation: stockBefore === stockAfter,
        steps,
      });
    } finally {
      setRunningId(null);
    }
  }

  async function runValidationErrorDemo() {
    setRunningId('validation');
    const steps: LabRunOutput['steps'] = [];
    try {
      const stallsRes = await canteenApi.listStalls();
      const stallId = stallsRes.payload[0]?.id ?? 1;
      await apiRequest('/api/v1/menus', {
        method: 'POST',
        body: {
          stall_id: stallId,
          name: 'Menu Uji Harga Negatif',
          category: 'snack',
          price: -5000,
          stock: 10,
        },
      });
    } catch (err) {
      if (err instanceof ApiProblemError) {
        steps.push({
          label: 'POST /api/v1/menus dengan price: -5000 → ditolak ValidationPipe (400)',
          trace: err.trace,
        });
        setOutput({
          scenarioTitle: 'Demo Validasi DTO & Problem Details (Pertemuan 5 & 6)',
          summary: `ValidationPipe menolak harga negatif sebelum menyentuh database dan ProblemDetailsExceptionFilter memformatnya sebagai application/problem+json.`,
          passedExpectation: err.problem.status === 400,
          steps,
        });
      }
    } finally {
      setRunningId(null);
    }
  }

  async function runDuplicateConflictDemo() {
    setRunningId('conflict');
    const steps: LabRunOutput['steps'] = [];
    try {
      const listRes = await canteenApi.listMenus({ page: 1, limit: 1 });
      const existing = listRes.payload.data[0];
      if (!existing) return;

      await canteenApi.createMenu({
        stall_id: existing.stall_id,
        name: existing.name,
        category: existing.category,
        price: existing.price,
        stock: 5,
        is_available: true,
      });
    } catch (err) {
      if (err instanceof ApiProblemError) {
        steps.push({
          label: 'POST /api/v1/menus dengan nama yang sudah terdaftar → 409 Conflict',
          trace: err.trace,
        });
        setOutput({
          scenarioTitle: 'Demo Constraint UNIQUE & 409 Conflict (Pertemuan 6)',
          summary:
            'Server mendeteksi duplikasi nama menu dan mengembalikan status 409 Conflict dengan struktur RFC 9457.',
          passedExpectation: err.problem.status === 409,
          steps,
        });
      }
    } finally {
      setRunningId(null);
    }
  }

  async function runNotFoundDemo() {
    setRunningId('notfound');
    const steps: LabRunOutput['steps'] = [];
    try {
      await canteenApi.getMenu(99999);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        steps.push({
          label: 'GET /api/v1/menus/99999 → 404 Not Found',
          trace: err.trace,
        });
        setOutput({
          scenarioTitle: 'Demo Resource Tidak Ditemukan (Pertemuan 2 & 6)',
          summary:
            'ID 99999 tidak ada di PostgreSQL; server mengembalikan 404 Not Found dalam format Problem Details.',
          passedExpectation: err.problem.status === 404,
          steps,
        });
      }
    } finally {
      setRunningId(null);
    }
  }

  return (
    <div className="lab-layout">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Lab Pengujian Kontrak REST API</h2>
            <p className="muted">
              Jalankan skenario evaluasi Pertemuan 2–7 langsung ke backend NestJS +
              PostgreSQL saat presentasi.
            </p>
          </div>
          <a
            href="http://localhost:3000/api/docs"
            target="_blank"
            rel="noreferrer"
            className="btn-secondary btn-sm"
          >
            Buka Swagger UI ↗
          </a>
        </div>

        <div className="scenario-list">
          <div className="scenario-row">
            <div>
              <div className="scenario-head">
                <span className="status-chip status-ok mono">304</span>
                <strong>Conditional GET (If-None-Match &amp; Cache Validation)</strong>
              </div>
              <p className="muted">
                GET detail menu lalu ulangi dengan header{' '}
                <code className="mono">If-None-Match</code> yang cocok agar server membalas
                304 tanpa body.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary btn-sm"
              disabled={runningId !== null}
              onClick={() => void runConditionalGetDemo()}
            >
              {runningId === 'conditional' ? 'Menjalankan...' : 'Jalankan Uji'}
            </button>
          </div>

          <div className="scenario-row">
            <div>
              <div className="scenario-head">
                <span className="status-chip status-warn mono">412</span>
                <strong>ETag &amp; If-Match Optimistic Locking</strong>
              </div>
              <p className="muted">
                Ambil ETag terbaru via GET, lalu kirim PATCH dengan header{' '}
                <code className="mono">If-Match: &quot;v0&quot;</code>.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary btn-sm"
              disabled={runningId !== null}
              onClick={() => void runEtagConflictDemo()}
            >
              {runningId === 'etag' ? 'Menjalankan...' : 'Jalankan Uji'}
            </button>
          </div>

          <div className="scenario-row">
            <div>
              <div className="scenario-head">
                <span className="status-chip status-warn mono">400 + ROLLBACK</span>
                <strong>Transaksi Database Atomik (QueryRunner)</strong>
              </div>
              <p className="muted">
                Pesan 2 menu sekaligus (item ke-2 melebihi stok), lalu buktikan stok item
                ke-1 tidak berkurang karena rollback.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary btn-sm"
              disabled={runningId !== null}
              onClick={() => void runTransactionRollbackDemo()}
            >
              {runningId === 'rollback' ? 'Menjalankan...' : 'Jalankan Uji'}
            </button>
          </div>

          <div className="scenario-row">
            <div>
              <div className="scenario-head">
                <span className="status-chip status-warn mono">400</span>
                <strong>Validasi DTO &amp; ValidationPipe</strong>
              </div>
              <p className="muted">
                Kirim payload menu dengan <code className="mono">price: -5000</code>{' '}
                untuk melihat respons RFC 9457 Problem Details.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={runningId !== null}
              onClick={() => void runValidationErrorDemo()}
            >
              {runningId === 'validation' ? 'Menjalankan...' : 'Jalankan Uji'}
            </button>
          </div>

          <div className="scenario-row">
            <div>
              <div className="scenario-head">
                <span className="status-chip status-warn mono">409</span>
                <strong>Konflik Data Duplikat (UNIQUE Constraint)</strong>
              </div>
              <p className="muted">
                Daftarkan ulang nama menu yang sudah ada di database.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={runningId !== null}
              onClick={() => void runDuplicateConflictDemo()}
            >
              {runningId === 'conflict' ? 'Menjalankan...' : 'Jalankan Uji'}
            </button>
          </div>

          <div className="scenario-row">
            <div>
              <div className="scenario-head">
                <span className="status-chip status-warn mono">404</span>
                <strong>Resource Tidak Ditemukan</strong>
              </div>
              <p className="muted">
                Akses <code className="mono">GET /api/v1/menus/99999</code>.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={runningId !== null}
              onClick={() => void runNotFoundDemo()}
            >
              {runningId === 'notfound' ? 'Menjalankan...' : 'Jalankan Uji'}
            </button>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Hasil Eksekusi Langsung</h2>
          {output && (
            <span
              className={`status-chip mono ${
                output.passedExpectation ? 'status-ok' : 'status-err'
              }`}
            >
              {output.passedExpectation ? 'SESUAI KONTRAK' : 'PERLU PERIKSA'}
            </span>
          )}
        </div>

        {!output ? (
          <p className="empty-state">
            Klik salah satu skenario di sebelah kiri untuk menampilkan jejak HTTP
            request dan response dari server.
          </p>
        ) : (
          <div className="lab-output">
            <h3>{output.scenarioTitle}</h3>
            <p className="lab-summary">{output.summary}</p>

            {output.steps.map((step, index) => (
              <div key={step.trace.id ?? index} className="lab-step">
                <div className="lab-step-title">
                  <span>{step.label}</span>
                  <span className="mono muted">{step.trace.durationMs} ms</span>
                </div>
                <pre className="code-block mono">
                  {JSON.stringify(
                    {
                      request: {
                        method: step.trace.method,
                        url: step.trace.url,
                        headers: step.trace.requestHeaders,
                        ...(step.trace.requestBody !== undefined
                          ? { body: step.trace.requestBody }
                          : {}),
                      },
                      response: {
                        status: step.trace.status,
                        headers: step.trace.responseHeaders,
                        body: step.trace.responseBody,
                      },
                    },
                    null,
                    2,
                  )}
                </pre>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
