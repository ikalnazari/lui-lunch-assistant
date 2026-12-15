import React, { useState } from 'react';
import { Utensils } from 'lucide-react';
import Empty from '../components/shared/Empty.jsx';
import Status from '../components/shared/Status.jsx';
import { money } from '../utils/format.js';

  export default function Orders({ orders, employeeById, savePrice, showToast }) {
  const [prices, setPrices] = useState({});
  const [filter, setFilter] = useState('Semua');

  const visible = orders.filter(
    o => filter === 'Semua' || o.status === filter
  );

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Daftar pesanan</h2>
          <p>
            Harga diinput setelah makanan selesai dibelanjakan.
          </p>
        </div>

        <div className="filter-pills">
          {['Semua', 'Menunggu harga', 'Selesai'].map(s => (
            <button
              className={filter === s ? 'active' : ''}
              onClick={() => setFilter(s)}
              key={s}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {visible.length ? (
        visible.map(o => (
          <div className="full-order" key={o.id}>
            <div className="order-avatar">
              <Utensils size={18} />
            </div>

            <div className="full-order-info">
              <strong>
                {employeeById(o.employeeId)?.name}
              </strong>
              <p>{o.menu}</p>
              <small>Masuk pukul {o.time}</small>
            </div>

            <div className="price-editor">
              {o.status === 'Selesai' ? (
                <>
                  <strong>{money(o.price)}</strong>
                  <Status value="Selesai" />
                </>
              ) : (
                <>
                  <label>Harga makanan (Rp)</label>

                  <div className="price-input">
                    <input
                      type="number"
                      min="1"
                      placeholder="Contoh: 20000"
                      value={prices[o.id] || ''}
                      onChange={e =>
                        setPrices({
                          ...prices,
                          [o.id]: e.target.value
                        })
                      }
                    />

                    <button
                      onClick={() => savePrice(o.id, prices[o.id])}
                    >
                      Selesaikan
                    </button>
                  </div>

                  <Status value={o.status} />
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

