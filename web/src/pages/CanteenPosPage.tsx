import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { ApiProblemError, canteenApi } from '../api/client';
import { ProblemBanner } from '../components/ProblemBanner';
import type {
  Menu,
  MenuCategory,
  Order,
  PaginationMeta,
  ProblemDetails,
  Stall,
} from '../types/canteen';
import { categoryLabel, formatRupiah } from '../utils/format';

interface CartLine {
  menu: Menu;
  quantity: number;
  notes: string;
}

interface MenuFormState {
  mode: 'create' | 'edit';
  menuId?: number;
  etag?: string;
  stall_id: string;
  name: string;
  category: MenuCategory;
  price: string;
  stock: string;
  is_available: boolean;
}

const SORT_OPTIONS = [
  { value: 'created_at:desc,id:asc', label: 'Terbaru (tie-breaker id:asc)' },
  { value: 'price:asc,id:asc', label: 'Harga Termurah (price:asc,id:asc)' },
  { value: 'price:desc,id:asc', label: 'Harga Termahal (price:desc,id:asc)' },
  { value: 'stock:desc,id:asc', label: 'Stok Terbanyak (stock:desc,id:asc)' },
  { value: 'name:asc,id:asc', label: 'Nama A–Z (name:asc,id:asc)' },
];

export function CanteenPosPage() {
  const [stalls, setStalls] = useState<Stall[]>([]);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    total_items: 0,
    item_count: 0,
    items_per_page: 6,
    total_pages: 0,
    current_page: 1,
  });
  const [lastCacheHeader, setLastCacheHeader] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MenuCategory | ''>('');
  const [stallFilter, setStallFilter] = useState<string>('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortOption, setSortOption] = useState('price:asc,id:asc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [cartLines, setCartLines] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [recentOrder, setRecentOrder] = useState<Order | null>(null);

  const [menuForm, setMenuForm] = useState<MenuFormState | null>(null);
  const [savingMenu, setSavingMenu] = useState(false);

  const stallMap = useMemo(() => {
    const map = new Map<number, Stall>();
    stalls.forEach((stall) => map.set(stall.id, stall));
    return map;
  }, [stalls]);

  const loadStalls = useCallback(async () => {
    try {
      const res = await canteenApi.listStalls();
      setStalls(res.payload);
    } catch {
      // Error surfaced via menus fetch if backend is down
    }
  }, []);

  const loadMenus = useCallback(async () => {
    setLoading(true);
    setProblem(null);
    try {
      const res = await canteenApi.listMenus({
        search: searchInput,
        category: categoryFilter,
        stall_id: stallFilter ? Number(stallFilter) : '',
        min_price: minPrice ? Number(minPrice) : '',
        max_price: maxPrice ? Number(maxPrice) : '',
        sort: sortOption,
        page,
        limit: 6,
      });
      setMenus(res.payload.data);
      setMeta(res.payload.meta);
      setLastCacheHeader(res.cacheControl);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      } else {
        setProblem({
          type: 'https://smartcanteen.ac.id/errors/network',
          title: 'Koneksi API Gagal',
          status: 503,
          detail:
            'Tidak dapat terhubung ke backend NestJS di http://localhost:3000. Pastikan server API sudah berjalan (npm run start:dev).',
          instance: '/api/v1/menus',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [
    searchInput,
    categoryFilter,
    stallFilter,
    minPrice,
    maxPrice,
    sortOption,
    page,
  ]);

  useEffect(() => {
    void loadStalls();
  }, [loadStalls]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadMenus();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadMenus]);

  function addToCart(menu: Menu) {
    setRecentOrder(null);
    setCartLines((prev) => {
      const existing = prev.find((line) => line.menu.id === menu.id);
      if (existing) {
        return prev.map((line) =>
          line.menu.id === menu.id
            ? { ...line, menu, quantity: line.quantity + 1 }
            : line,
        );
      }
      return [...prev, { menu, quantity: 1, notes: '' }];
    });
  }

  function updateCartQuantity(menuId: number, delta: number) {
    setCartLines((prev) =>
      prev
        .map((line) =>
          line.menu.id === menuId
            ? { ...line, quantity: line.quantity + delta }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }

  function updateCartNote(menuId: number, notes: string) {
    setCartLines((prev) =>
      prev.map((line) => (line.menu.id === menuId ? { ...line, notes } : line)),
    );
  }

  const cartTotal = cartLines.reduce(
    (sum, line) => sum + line.menu.price * line.quantity,
    0,
  );

  async function handleCheckout(event: FormEvent) {
    event.preventDefault();
    if (cartLines.length === 0) return;

    setSubmittingOrder(true);
    setProblem(null);
    setNotice(null);
    try {
      const res = await canteenApi.createOrder({
        customer_name: customerName.trim(),
        table_number: tableNumber.trim(),
        items: cartLines.map((line) => ({
          menu_id: line.menu.id,
          quantity: line.quantity,
          ...(line.notes.trim() ? { notes: line.notes.trim() } : {}),
        })),
      });
      setRecentOrder(res.payload);
      setCartLines([]);
      setCustomerName('');
      setTableNumber('');
      setNotice(
        `Pesanan #ORD-${String(res.payload.id).padStart(4, '0')} berhasil dibuat (HTTP 201) — stok menu otomatis terpotong secara transaksional.`,
      );
      await loadMenus();
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      }
    } finally {
      setSubmittingOrder(false);
    }
  }

  function openCreateMenu() {
    setProblem(null);
    setNotice(null);
    setMenuForm({
      mode: 'create',
      stall_id: stalls[0] ? String(stalls[0].id) : '',
      name: '',
      category: 'makanan',
      price: '15000',
      stock: '15',
      is_available: true,
    });
  }

  async function openEditMenu(menuId: number) {
    setProblem(null);
    setNotice(null);
    try {
      const res = await canteenApi.getMenu(menuId);
      const freshMenu = res.payload;
      setMenuForm({
        mode: 'edit',
        menuId: freshMenu.id,
        etag: res.etag ?? `"v${freshMenu.version}"`,
        stall_id: String(freshMenu.stall_id),
        name: freshMenu.name,
        category: freshMenu.category,
        price: String(freshMenu.price),
        stock: String(freshMenu.stock),
        is_available: freshMenu.is_available,
      });
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      }
    }
  }

  async function handleSaveMenu(event: FormEvent) {
    event.preventDefault();
    if (!menuForm) return;

    setSavingMenu(true);
    setProblem(null);
    setNotice(null);

    const payload = {
      stall_id: Number(menuForm.stall_id),
      name: menuForm.name.trim(),
      category: menuForm.category,
      price: Number(menuForm.price),
      stock: Number(menuForm.stock),
      is_available: menuForm.is_available,
    };

    try {
      if (menuForm.mode === 'create') {
        const res = await canteenApi.createMenu(payload);
        setNotice(
          `Menu "${res.payload.name}" ditambahkan (HTTP 201, ETag: ${res.etag ?? `"v${res.payload.version}"`}).`,
        );
      } else if (menuForm.menuId) {
        const res = await canteenApi.patchMenu(
          menuForm.menuId,
          payload,
          menuForm.etag,
        );
        setNotice(
          `Menu "${res.payload.name}" diperbarui dengan If-Match ${menuForm.etag} → ETag baru ${res.etag ?? `"v${res.payload.version}"`}.`,
        );
      }
      setMenuForm(null);
      await loadMenus();
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      }
    } finally {
      setSavingMenu(false);
    }
  }

  async function handleDeleteMenu(menu: Menu) {
    if (!window.confirm(`Hapus menu "${menu.name}"?`)) return;
    setProblem(null);
    setNotice(null);
    try {
      await canteenApi.deleteMenu(menu.id);
      setCartLines((prev) => prev.filter((line) => line.menu.id !== menu.id));
      setNotice(`Menu "${menu.name}" dihapus (HTTP 204 No Content).`);
      await loadMenus();
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      }
    }
  }

  return (
    <div className="pos-layout">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Katalog Menu Kantin</h2>
            <p className="muted">
              <code className="mono">GET /api/v1/menus</code> · Offset Pagination,
              Tie-breaker Sort &amp;{' '}
              {lastCacheHeader ? (
                <code className="mono">Cache-Control: {lastCacheHeader}</code>
              ) : (
                'ETag'
              )}
            </p>
          </div>
          <button type="button" className="btn-primary btn-sm" onClick={openCreateMenu}>
            + Menu Baru
          </button>
        </div>

        <div className="filter-bar">
          <input
            type="search"
            placeholder="Cari menu (contoh: nasi, kopi)..."
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />

          <select
            aria-label="Filter kategori"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as MenuCategory | '');
              setPage(1);
            }}
          >
            <option value="">Semua Kategori</option>
            <option value="makanan">Makanan</option>
            <option value="minuman">Minuman</option>
            <option value="snack">Camilan</option>
          </select>

          <select
            aria-label="Filter stan"
            value={stallFilter}
            onChange={(e) => {
              setStallFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua Stan</option>
            {stalls.map((stall) => (
              <option key={stall.id} value={stall.id}>
                {stall.name}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={0}
            step={1000}
            placeholder="Min Rp"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
          />

          <input
            type="number"
            min={0}
            step={1000}
            placeholder="Max Rp"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
          />

          <select
            aria-label="Urutkan menu"
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <ProblemBanner problem={problem} onDismiss={() => setProblem(null)} />
        {notice && <div className="notice-banner">{notice}</div>}

        {menuForm && (
          <form className="inline-form-box" onSubmit={(e) => void handleSaveMenu(e)}>
            <div className="inline-form-head">
              <strong>
                {menuForm.mode === 'create'
                  ? 'Tambah Menu Baru (POST /api/v1/menus)'
                  : `Ubah Menu #${menuForm.menuId} (PATCH + If-Match)`}
              </strong>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setMenuForm(null)}
              >
                Tutup
              </button>
            </div>

            <div className="form-grid-2">
              <label className="field">
                <span>Nama Menu</span>
                <input
                  type="text"
                  required
                  value={menuForm.name}
                  onChange={(e) =>
                    setMenuForm({ ...menuForm, name: e.target.value })
                  }
                />
              </label>

              <label className="field">
                <span>Stan Pemilik</span>
                <select
                  required
                  value={menuForm.stall_id}
                  onChange={(e) =>
                    setMenuForm({ ...menuForm, stall_id: e.target.value })
                  }
                >
                  {stalls.map((stall) => (
                    <option key={stall.id} value={stall.id}>
                      #{stall.id} — {stall.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Kategori</span>
                <select
                  value={menuForm.category}
                  onChange={(e) =>
                    setMenuForm({
                      ...menuForm,
                      category: e.target.value as MenuCategory,
                    })
                  }
                >
                  <option value="makanan">Makanan</option>
                  <option value="minuman">Minuman</option>
                  <option value="snack">Camilan</option>
                </select>
              </label>

              <label className="field">
                <span>Harga (Rupiah, min 1000)</span>
                <input
                  type="number"
                  required
                  value={menuForm.price}
                  onChange={(e) =>
                    setMenuForm({ ...menuForm, price: e.target.value })
                  }
                />
              </label>

              <label className="field">
                <span>Stok Porsi</span>
                <input
                  type="number"
                  required
                  min={0}
                  value={menuForm.stock}
                  onChange={(e) =>
                    setMenuForm({ ...menuForm, stock: e.target.value })
                  }
                />
              </label>

              {menuForm.mode === 'edit' && (
                <label className="field">
                  <span>Header If-Match (ETag — coba ubah untuk uji 412)</span>
                  <input
                    type="text"
                    className="mono"
                    value={menuForm.etag ?? ''}
                    onChange={(e) =>
                      setMenuForm({ ...menuForm, etag: e.target.value })
                    }
                  />
                </label>
              )}
            </div>

            <div className="inline-form-foot">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={menuForm.is_available}
                  onChange={(e) =>
                    setMenuForm({ ...menuForm, is_available: e.target.checked })
                  }
                />
                <span>Menu tersedia untuk dipesan</span>
              </label>

              <button type="submit" className="btn-primary btn-sm" disabled={savingMenu}>
                {savingMenu ? 'Menyimpan...' : 'Simpan Menu'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <p className="empty-state">Memuat katalog menu...</p>
        ) : menus.length === 0 ? (
          <p className="empty-state">
            Tidak ada menu yang cocok dengan filter saat ini.
          </p>
        ) : (
          <div className="menu-list">
            {menus.map((menu) => {
              const stallName = stallMap.get(menu.stall_id)?.name ?? `Stan #${menu.stall_id}`;
              const isOut = !menu.is_available || menu.stock <= 0;
              return (
                <article
                  key={menu.id}
                  className={`menu-row ${isOut ? 'menu-row-muted' : ''}`}
                >
                  <div className="menu-row-main">
                    <div className="menu-row-top">
                      <span className="cat-tag">{categoryLabel(menu.category)}</span>
                      <span className="muted">{stallName}</span>
                      <span className="etag-tag mono">ETag &quot;v{menu.version}&quot;</span>
                    </div>
                    <h3>{menu.name}</h3>
                    <div className="menu-row-meta mono">
                      <strong className="menu-price">{formatRupiah(menu.price)}</strong>
                      <span
                        className={
                          menu.stock === 0
                            ? 'stock-empty'
                            : menu.stock <= 5
                              ? 'stock-low'
                              : 'stock-ok'
                        }
                      >
                        Stok: {menu.stock} porsi
                      </span>
                      {!menu.is_available && (
                        <span className="stock-empty">Nonaktif</span>
                      )}
                    </div>
                  </div>

                  <div className="menu-row-actions">
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      disabled={isOut}
                      onClick={() => addToCart(menu)}
                    >
                      + Pesan
                    </button>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => void openEditMenu(menu.id)}
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      className="btn-danger-ghost btn-sm"
                      onClick={() => void handleDeleteMenu(menu)}
                    >
                      Hapus
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <footer className="pagination-bar">
          <span className="muted mono">
            Menampilkan {meta.item_count} dari {meta.total_items} menu · Halaman{' '}
            {meta.total_pages === 0 ? 0 : meta.current_page}/{meta.total_pages}
          </span>
          <div className="pagination-controls">
            <button
              type="button"
              className="btn-ghost btn-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </button>
            <button
              type="button"
              className="btn-ghost btn-sm"
              disabled={meta.total_pages === 0 || page >= meta.total_pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </button>
          </div>
        </footer>
      </section>

      <aside className="panel panel-sticky receipt-panel">
        <div className="panel-header">
          <div>
            <h2>Struk Pesanan</h2>
            <p className="muted">Transaksi atomik via QueryRunner</p>
          </div>
          {cartLines.length > 0 && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => setCartLines([])}
            >
              Kosongkan
            </button>
          )}
        </div>

        {cartLines.length === 0 ? (
          <div className="receipt-empty">
            <p>Pilih menu dari katalog di samping untuk membuat pesanan baru.</p>
            {recentOrder && (
              <div className="receipt-success-box">
                <div className="mono">
                  ORD-{String(recentOrder.id).padStart(4, '0')} · Meja{' '}
                  {recentOrder.table_number}
                </div>
                <strong>{recentOrder.customer_name}</strong>
                <div className="mono">{formatRupiah(recentOrder.total_price)}</div>
              </div>
            )}
          </div>
        ) : (
          <form className="form-stack" onSubmit={(e) => void handleCheckout(e)}>
            <div className="cart-list">
              {cartLines.map((line) => (
                <div key={line.menu.id} className="cart-line">
                  <div className="cart-line-top">
                    <div>
                      <strong>{line.menu.name}</strong>
                      <div className="muted mono">
                        {formatRupiah(line.menu.price)} × {line.quantity} ={' '}
                        {formatRupiah(line.menu.price * line.quantity)}
                      </div>
                    </div>
                    <div className="qty-stepper">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(line.menu.id, -1)}
                        aria-label="Kurangi jumlah"
                      >
                        −
                      </button>
                      <span className="mono">{line.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(line.menu.id, 1)}
                        aria-label="Tambah jumlah"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    className="cart-note-input"
                    placeholder="Catatan dapur (opsional, misal: tanpa sambal)"
                    value={line.notes}
                    onChange={(e) => updateCartNote(line.menu.id, e.target.value)}
                  />
                </div>
              ))}
            </div>

            <div className="receipt-divider" />

            <label className="field">
              <span>Nama Pemesan</span>
              <input
                type="text"
                required
                placeholder="Contoh: Budi Santoso"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Nomor Meja</span>
              <input
                type="text"
                required
                placeholder="Contoh: A-12"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
              />
            </label>

            <div className="receipt-total-row">
              <span>Total Bayar</span>
              <strong className="mono">{formatRupiah(cartTotal)}</strong>
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={submittingOrder}
            >
              {submittingOrder ? 'Memproses Transaksi...' : 'Buat Pesanan (POST)'}
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}
