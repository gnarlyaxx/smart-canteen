import { useCallback, useEffect, useState } from 'react';
import { ApiProblemError, canteenApi } from '../api/client';
import { ProblemBanner } from '../components/ProblemBanner';
import type { Order, OrderStatus, ProblemDetails } from '../types/canteen';
import {
  formatRupiah,
  formatTimestamp,
  orderStatusLabel,
} from '../utils/format';

const STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['processing', 'cancelled'],
  processing: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setProblem(null);
    try {
      const res = await canteenApi.listOrders();
      setOrders(res.payload);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  async function handleStatusChange(orderId: number, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    setProblem(null);
    try {
      await canteenApi.updateOrderStatus(orderId, nextStatus);
      await loadOrders();
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setProblem(err.problem);
      }
    } finally {
      setUpdatingId(null);
    }
  }

  const visibleOrders =
    statusFilter === 'all'
      ? orders
      : orders.filter((order) => order.order_status === statusFilter);

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Antrean Pesanan Dapur</h2>
          <p className="muted">
            Resource <code className="mono">/api/v1/orders</code> · pembaruan status via{' '}
            <code className="mono">PATCH /api/v1/orders/:id/status</code>.
          </p>
        </div>

        <div className="header-tools">
          <div className="segmented-control" role="group" aria-label="Filter status pesanan">
            {(
              [
                ['all', 'Semua'],
                ['pending', 'Menunggu'],
                ['processing', 'Dimasak'],
                ['completed', 'Selesai'],
                ['cancelled', 'Batal'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={statusFilter === key ? 'seg-active' : ''}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => void loadOrders()}
          >
            Muat Ulang
          </button>
        </div>
      </div>

      <ProblemBanner problem={problem} onDismiss={() => setProblem(null)} />

      {loading ? (
        <p className="empty-state">Memuat daftar pesanan...</p>
      ) : visibleOrders.length === 0 ? (
        <p className="empty-state">
          Belum ada pesanan pada kategori ini. Buat pesanan dari halaman Kasir & Menu.
        </p>
      ) : (
        <div className="order-list">
          {visibleOrders.map((order) => {
            const nextOptions = STATUS_TRANSITIONS[order.order_status];
            return (
              <article key={order.id} className="order-card">
                <div className="order-card-head">
                  <div>
                    <div className="order-title-row">
                      <span className="mono order-id">ORD-{String(order.id).padStart(4, '0')}</span>
                      <strong>{order.customer_name}</strong>
                      <span className="table-badge mono">Meja {order.table_number}</span>
                    </div>
                    <div className="muted mono order-time">
                      {formatTimestamp(order.created_at)}
                    </div>
                  </div>

                  <div className="order-head-right">
                    <span className={`pill pill-status-${order.order_status}`}>
                      {orderStatusLabel(order.order_status)}
                    </span>
                    <strong className="mono order-total">
                      {formatRupiah(order.total_price)}
                    </strong>
                  </div>
                </div>

                <ul className="order-items-list">
                  {order.items.map((line) => (
                    <li key={line.id} className="order-item-line">
                      <div>
                        <span className="mono">{line.quantity}x</span>{' '}
                        <span>{line.menu?.name ?? `Menu #${line.menu_id}`}</span>
                        {line.notes && (
                          <span className="order-note"> — &ldquo;{line.notes}&rdquo;</span>
                        )}
                      </div>
                      <span className="mono muted">{formatRupiah(line.subtotal)}</span>
                    </li>
                  ))}
                </ul>

                {nextOptions.length > 0 && (
                  <div className="order-actions">
                    {nextOptions.map((targetStatus) => (
                      <button
                        key={targetStatus}
                        type="button"
                        disabled={updatingId === order.id}
                        className={
                          targetStatus === 'cancelled'
                            ? 'btn-danger-ghost btn-sm'
                            : 'btn-secondary btn-sm'
                        }
                        onClick={() => void handleStatusChange(order.id, targetStatus)}
                      >
                        {targetStatus === 'processing' && 'Mulai Masak'}
                        {targetStatus === 'completed' && 'Tandai Selesai'}
                        {targetStatus === 'cancelled' && 'Batalkan'}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
