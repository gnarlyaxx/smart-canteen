import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiProblemError, canteenApi } from '../api/client';
import { ProblemBanner } from '../components/ProblemBanner';
import type { ProblemDetails, Stall } from '../types/canteen';
import { formatTimestamp } from '../utils/format';

type OpenFilter = 'all' | 'open' | 'closed';

export function StallsPage() {
  const [stalls, setStalls] = useState<Stall[]>([]);
  const [openFilter, setOpenFilter] = useState<OpenFilter>('all');
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingStall, setEditingStall] = useState<Stall | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [isOpenInput, setIsOpenInput] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadStalls = useCallback(async (filter: OpenFilter) => {
    setLoading(true);
    setProblem(null);
    try {
      const queryBool =
        filter === 'all' ? undefined : filter === 'open' ? true : false;
      const res = await canteenApi.listStalls(queryBool);
      setStalls(res.payload);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStalls(openFilter);
  }, [loadStalls, openFilter]);

  function resetForm() {
    setEditingStall(null);
    setNameInput('');
    setLocationInput('');
    setIsOpenInput(true);
  }

  function startEdit(stall: Stall) {
    setEditingStall(stall);
    setNameInput(stall.name);
    setLocationInput(stall.location);
    setIsOpenInput(stall.is_open);
    setProblem(null);
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setProblem(null);
    setNotice(null);

    try {
      if (editingStall) {
        const res = await canteenApi.updateStall(editingStall.id, {
          name: nameInput.trim(),
          location: locationInput.trim(),
          is_open: isOpenInput,
        });
        setNotice(`Stan "${res.payload.name}" diperbarui (HTTP 200 OK).`);
      } else {
        const res = await canteenApi.createStall({
          name: nameInput.trim(),
          location: locationInput.trim(),
          is_open: isOpenInput,
        });
        setNotice(`Stan "${res.payload.name}" ditambahkan (HTTP 201 Created).`);
      }
      resetForm();
      await loadStalls(openFilter);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleOpen(stall: Stall) {
    setProblem(null);
    setNotice(null);
    try {
      await canteenApi.updateStall(stall.id, {
        name: stall.name,
        location: stall.location,
        is_open: !stall.is_open,
      });
      await loadStalls(openFilter);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      }
    }
  }

  async function handleDelete(stall: Stall) {
    if (!window.confirm(`Hapus stan "${stall.name}" beserta seluruh menunya?`)) {
      return;
    }
    setProblem(null);
    setNotice(null);
    try {
      await canteenApi.deleteStall(stall.id);
      setNotice(`Stan "${stall.name}" dihapus (HTTP 204 No Content).`);
      if (editingStall?.id === stall.id) {
        resetForm();
      }
      await loadStalls(openFilter);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      }
    }
  }

  return (
    <div className="page-grid-sidebar">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Daftar Stan Kantin</h2>
            <p className="muted">
              Resource <code className="mono">/api/v1/stalls</code> · nama stan bersifat{' '}
              <code className="mono">UNIQUE</code> di PostgreSQL.
            </p>
          </div>
          <div className="segmented-control" role="group" aria-label="Filter status stan">
            {(
              [
                ['all', 'Semua'],
                ['open', 'Buka'],
                ['closed', 'Tutup'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={openFilter === key ? 'seg-active' : ''}
                onClick={() => setOpenFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <ProblemBanner problem={problem} onDismiss={() => setProblem(null)} />
        {notice && <div className="notice-banner">{notice}</div>}

        {loading ? (
          <p className="empty-state">Memuat daftar stan...</p>
        ) : stalls.length === 0 ? (
          <p className="empty-state">Belum ada stan yang cocok dengan filter ini.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama Stan</th>
                  <th>Lokasi</th>
                  <th>Status</th>
                  <th>Diperbarui</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {stalls.map((stall) => (
                  <tr key={stall.id}>
                    <td className="mono">#{stall.id}</td>
                    <td>
                      <strong>{stall.name}</strong>
                    </td>
                    <td>{stall.location}</td>
                    <td>
                      <button
                        type="button"
                        className={`pill ${stall.is_open ? 'pill-open' : 'pill-closed'}`}
                        onClick={() => void handleToggleOpen(stall)}
                        title="Klik untuk ubah status buka/tutup (PUT)"
                      >
                        {stall.is_open ? 'Buka' : 'Tutup'}
                      </button>
                    </td>
                    <td className="muted mono">{formatTimestamp(stall.updated_at)}</td>
                    <td className="text-right actions-cell">
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        onClick={() => startEdit(stall)}
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        className="btn-danger-ghost btn-sm"
                        onClick={() => void handleDelete(stall)}
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel panel-sticky">
        <div className="panel-header">
          <h2>{editingStall ? `Ubah Stan #${editingStall.id}` : 'Tambah Stan Baru'}</h2>
          {editingStall && (
            <button type="button" className="btn-ghost btn-sm" onClick={resetForm}>
              Batal
            </button>
          )}
        </div>

        <form className="form-stack" onSubmit={(e) => void handleSubmit(e)}>
          <label className="field">
            <span>Nama Stan</span>
            <input
              type="text"
              required
              maxLength={150}
              placeholder="Contoh: Warung Soto Pak Joko"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Lokasi di Kampus</span>
            <input
              type="text"
              required
              maxLength={255}
              placeholder="Contoh: Gedung C Lantai 1 - Stan 09"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
            />
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={isOpenInput}
              onChange={(e) => setIsOpenInput(e.target.checked)}
            />
            <span>Stan sedang buka dan melayani pesanan</span>
          </label>

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting
              ? 'Menyimpan...'
              : editingStall
                ? 'Simpan Perubahan (PUT)'
                : 'Daftarkan Stan (POST)'}
          </button>
        </form>
      </section>
    </div>
  );
}
