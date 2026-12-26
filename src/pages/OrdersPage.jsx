import React, { useState } from 'react';
import { Utensils } from 'lucide-react';
import Empty from '../components/shared/Empty.jsx';
import Status from '../components/shared/Status.jsx';
import { money } from '../utils/format.js';

export default function Orders({
  orders,
  employeeById,
  saveOrderPrice,
  completeOrder
}) {
  const [prices, setPrices] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [filter, setFilter] = useState('Semua');

  const visible = orders.filter(
    order => filter === 'Semua' || order.status === filter
  );

  async function handleSavePrice(orderId) {
    if (busyId) return;
    setBusyId(orderId);
    const ok = await saveOrderPrice(orderId, prices[orderId]);
    setBusyId(null);
    if (ok) setEditingId(null);
  }

  async function handleComplete(orderId) {
    if (busyId) return;
    setBusyId(orderId);
    await completeOrder(orderId);
    setBusyId(null);
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Daftar pesanan</h2>
          <p>
            Enter harga memotong saldo. Tombol Selesai mengirim info pengambilan.
          </p>
        </div>

        <div className="filter-pills">
          {['Semua', 'Menunggu harga', 'Diproses', 'Selesai'].map(status => (
            <button
              className={filter === status ? 'active' : ''}
              onClick={() => setFilter(status)}
              key={status}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {visible.length ? (
        visible.map(order => (
          <div className="full-order" key={order.id}>
            <div className="order-avatar">
              <Utensils size={18} />
            </div>

            <div className="full-order-info">
              <strong>{employeeById(order.employeeId)?.name}</strong>
              <p>{order.menu}</p>
              <small>Masuk pukul {order.time}</small>
            </div>

            <div className="price-editor">
              {order.status === 'Selesai' ? (
                <>
                  <strong>{money(order.price)}</strong>
                  <Status value="Selesai" />
                </>
              ) : order.status === 'Diproses' ? (
                <>
                  <strong>{money(order.price)}</strong>
                  <Status value="Diproses" />
                  <div className="order-actions">
                    <button
                      className="primary-btn compact"
                      onClick={() => handleComplete(order.id)}
                      disabled={busyId === order.id}
                    >
                      {busyId === order.id ? 'Memproses...' : 'Selesai'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <label>Harga makanan (Rp)</label>

                  {editingId === order.id ? (
                    <div className="price-input">
                      <input
                        type="number"
                        min="1"
                        placeholder="Contoh: 20000"
                        value={prices[order.id] || ''}
                        onChange={event =>
                          setPrices({
                            ...prices,
                            [order.id]: event.target.value
                          })
                        }
                        autoFocus
                      />
                      <button
                        onClick={() => handleSavePrice(order.id)}
                        disabled={busyId === order.id}
                      >
                        {busyId === order.id ? '...' : 'Simpan'}
                      </button>
                      <button
                        className="price-cancel-btn"
                        onClick={() => setEditingId(null)}
                        disabled={busyId === order.id}
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div className="order-actions">
                      <button
                        className="secondary-btn compact"
                        onClick={() => {
                          setEditingId(order.id);
                          setPrices({
                            ...prices,
                            [order.id]: order.price > 0 ? order.price : ''
                          });
                        }}
                        disabled={Boolean(busyId)}
                      >
                        {order.price > 0 ? 'Ubah Harga' : 'Enter Harga'}
                      </button>
                      <button
                        className="primary-btn compact"
                        disabled
                        title="Simpan harga terlebih dahulu"
                      >
                        Selesai
                      </button>
                    </div>
                  )}

                  <Status value={order.status} />
                </>
              )}
            </div>
          </div>
        ))
      ) : (
        <Empty text="Tidak ada pesanan pada filter ini." />
      )}
    </section>
  );
}
