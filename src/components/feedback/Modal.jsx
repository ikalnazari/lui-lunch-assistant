import React from 'react';
import { X } from 'lucide-react';
import Status from '../shared/Status.jsx';

export default function Modal({
  type, employees, form, setForm, setModal,
  saveEmployee, addDeposit, isSavingDeposit, isSavingEmployee
}) {
  if (!type) return null;

  const collection = type === 'collection';
  const deposit = type === 'deposit';
  const editingEmployee = type === 'employee' && Boolean(form.id);
  const title = collection
    ? 'Daftar penerima pendataan'
    : deposit
      ? 'Tambah deposit'
      : editingEmployee
        ? 'Edit karyawan'
        : 'Tambah karyawan';
  const description = collection
    ? 'Karyawan dengan status Hadir hari ini.'
    : deposit
      ? 'Catat uang masuk ke saldo karyawan.'
      : editingEmployee
        ? 'Perbarui nama atau nomor WhatsApp karyawan.'
        : 'Masukkan identitas karyawan baru.';
  const presentEmployees = employees.filter(employee => employee.attendance === 'Hadir');

  return (
    <div className="modal-backdrop" onClick={() => setModal(null)}>
      <div className="modal" onClick={event => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <button
            className="icon-btn"
            aria-label="Tutup dialog"
            onClick={() => setModal(null)}
          >
            <X size={18} />
          </button>
        </div>

        {collection ? (
          <>
            <div className="summary-line">
              <span>Total penerima pesan</span>
              <strong>{presentEmployees.length} karyawan</strong>
            </div>
            <div className="attendance-list">
              {presentEmployees.map(employee => (
                <div className="attendance-item" key={employee.id}>
                  <div className="person-cell">
                    <div className="avatar small">
                      {employee.name.split(' ').slice(0, 2).map(part => part[0]).join('')}
                    </div>
                    <div>
                      <strong>{employee.name}</strong>
                      <small>{employee.phone || 'Nomor WhatsApp belum ditambahkan'}</small>
                    </div>
                  </div>
                  <Status value="Hadir" />
                </div>
              ))}
            </div>
            <p className="muted">
              Hanya karyawan berstatus Hadir yang masuk daftar ini. Pengiriman pesan
              akan diaktifkan setelah formulir pemesanan tersedia.
            </p>
            <button className="primary-btn full" onClick={() => setModal(null)}>
              Selesai
            </button>
          </>
        ) : deposit ? (
          <>
            <label className="field-label">Nama karyawan</label>
            <select
              value={form.employeeId || ''}
              onChange={event => setForm({ ...form, employeeId: event.target.value })}
            >
              <option value="">Pilih karyawan</option>
              {employees.map(employee => (
                <option key={employee.id} value={employee.id}>{employee.name}</option>
              ))}
            </select>
            <label className="field-label">Nominal deposit (Rp)</label>
            <input
              type="number"
              min="1"
              placeholder="Contoh: 300000"
              value={form.amount || ''}
              onChange={event => setForm({ ...form, amount: event.target.value })}
            />
            <label className="field-label">Metode pembayaran</label>
            <select
              value={form.method || 'Transfer'}
              onChange={event => setForm({ ...form, method: event.target.value })}
            >
              <option value="Transfer">Transfer</option>
              <option value="Cash">Cash</option>
            </select>
            <label className="field-label">Bukti deposit (wajib)</label>
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
              onChange={event =>
                setForm({
                  ...form,
                  buktiFile: event.target.files?.[0] || null
                })
              }
            />
            <p className="muted">
              Format JPG, PNG, atau PDF. Maksimal 3 MB.
              {form.buktiFile ? ` Dipilih: ${form.buktiFile.name}` : ''}
            </p>
            <button
              className="primary-btn full"
              onClick={addDeposit}
              disabled={isSavingDeposit}
            >
              {isSavingDeposit ? 'Menyimpan...' : 'Simpan deposit'}
            </button>
          </>
        ) : (
          <>
            <label className="field-label">Nama lengkap</label>
            <input
              value={form.name || ''}
              onChange={event => setForm({ ...form, name: event.target.value })}
              placeholder="Nama karyawan"
            />
            <label className="field-label">Nomor WhatsApp</label>
            <input
              value={form.phone || ''}
              onChange={event => setForm({ ...form, phone: event.target.value })}
              placeholder="628xxxxxxxxxx"
            />
            <p className="muted">
              Gunakan format 628xxxxxxxxxx. Saldo awal karyawan baru adalah Rp 0.
            </p>
            <button
              className="primary-btn full"
              onClick={saveEmployee}
              disabled={isSavingEmployee}
            >
              {isSavingEmployee
                ? 'Menyimpan...'
                : editingEmployee
                  ? 'Simpan perubahan'
                  : 'Simpan karyawan'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
