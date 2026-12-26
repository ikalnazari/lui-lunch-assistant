import React from 'react';
import { MessageCircle, Pencil } from 'lucide-react';
import Empty from '../components/shared/Empty.jsx';
import { money } from '../utils/format.js';

export default function EmployeeTable({
  employees, updateAttendance, openEditEmployee, showToast
}) {
  function openWhatsApp(employee) {
    const phone = String(employee.phone || '').replace(/\D/g, '');

    if (!/^62[0-9]{8,13}$/.test(phone)) {
      showToast(
        `Nomor WhatsApp ${employee.name} belum valid.`
      );
      return;
    }

    const message =
      `Halo ${employee.name}, selamat pagi!\n\n` +
      `Mau mengingatkan nih, pemesanan makan siang hari ini ` +
      `sudah dibuka. Kalau mau pesan, langsung kabari melalui ` +
      `chat ini ya.\n\nTerima kasih!`;

    const url =
      `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

    window.open(url, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Karyawan</th>
            <th>Nomor WhatsApp</th>
            <th>Kehadiran</th>
            <th>Saldo deposit</th>
            <th>Aksi</th>
          </tr>
        </thead>

        <tbody>
          {employees.map(e => (
            <tr key={e.id}>
              <td>
                <div className="person-cell">
                  <div className="avatar small">
                    {e.name
                      .split(' ')
                      .slice(0, 2)
                      .map(x => x[0])
                      .join('')}
                  </div>
                  <strong>{e.name}</strong>
                </div>
              </td>

              <td>
                {e.phone || (
                  <span className="muted">Belum diisi</span>
                )}
              </td>

              <td>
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
              </td>

              <td className="amount">{money(e.balance)}</td>

              <td>
                <div className="row-actions">
                  <button
                    className="secondary-btn compact"
                    onClick={() => openEditEmployee(e)}
                  >
                    <Pencil size={13} /> Edit
                  </button>
                  <button
                    className="whatsapp-btn"
                    onClick={() => openWhatsApp(e)}
                    disabled={!e.phone}
                  >
                    <MessageCircle size={14} /> WhatsApp
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {!employees.length && (
        <Empty text="Karyawan tidak ditemukan." />
      )}
    </div>
  );
}

