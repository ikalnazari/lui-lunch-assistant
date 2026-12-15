import React, { useState } from 'react';
import { Send } from 'lucide-react';

export default function Attendance({
  employees, updateAttendance, startCollection
}) {
  const [filter, setFilter] = useState('Semua');

  const visible = employees.filter(
    e => filter === 'Semua' || e.attendance === filter
  );

  const counts = [
    'Hadir',
    'Izin',
    'Cuti',
    'Tidak hadir',
    'Belum ditentukan'
  ].map(s => ({
    s,
    n: employees.filter(e => e.attendance === s).length
  }));

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Status kehadiran harian</h2>
          <p>
            Tentukan status sebelum memulai pendataan pesanan.
          </p>
        </div>

        <button
          className="primary-btn"
          onClick={startCollection}
        >
          <Send size={15} /> Mulai pendataan
        </button>
      </div>

      <div className="count-chips">
        {counts.map(c => (
          <button
            className={filter === c.s ? 'active' : ''}
            onClick={() =>
              setFilter(filter === c.s ? 'Semua' : c.s)
            }
            key={c.s}
          >
            {c.s}
            <b>{c.n}</b>
          </button>
        ))}
      </div>

      <div className="attendance-list">
        {visible.map(e => (
          <div className="attendance-item" key={e.id}>
            <div className="person-cell">
              <div className="avatar small">
                {e.name
                  .split(' ')
                  .slice(0, 2)
                  .map(x => x[0])
                  .join('')}
              </div>

              <div>
                <strong>{e.name}</strong>
                <small>
                  {e.phone || 'Nomor WhatsApp belum ditambahkan'}
                </small>
              </div>
            </div>

            <select
              className="inline-select"
              value={e.attendance}
              onChange={ev =>
                updateAttendance(e.id, ev.target.value)
              }
            >
              <option>Belum ditentukan</option>
              <option>Hadir</option>
              <option>Izin</option>
              <option>Cuti</option>
              <option>Tidak hadir</option>
            </select>
          </div>
        ))}
      </div>
    </section>
  );
}

