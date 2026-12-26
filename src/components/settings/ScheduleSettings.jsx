import React from 'react';
import { Clock, Info, Plus, Trash2 } from 'lucide-react';
import SettingsSection from './SettingsSection.jsx';

export default function ScheduleSettings({
  items,
  errors = { form: '', items: {} },
  onChange,
  onRequestConfirm
}) {
  function updateItem(id, key, value) {
    onChange(items.map(item => (item.id === id ? { ...item, [key]: value } : item)));
  }

  function addItem() {
    onChange([
      ...items,
      {
        id: `jadwal-${Date.now()}`,
        judul: `Jadwal ${items.length + 1}`,
        jam_buka: '08:00',
        jam_tutup: '13:00',
        aktif: true
      }
    ]);
  }

  function removeItem(id) {
    onChange(items.filter(item => item.id !== id));
  }

  function requestRemove(item, index) {
    const label = item.judul || `Jadwal ${index + 1}`;
    const run = () => removeItem(item.id);
    if (!onRequestConfirm) {
      run();
      return;
    }
    onRequestConfirm({
      title: 'Hapus jadwal pemesanan?',
      description: `Jadwal "${label}" akan dihapus. Perubahan baru diterapkan setelah Anda menekan Simpan Pengaturan.`,
      confirmLabel: 'Hapus jadwal',
      onConfirm: run
    });
  }

  return (
    <SettingsSection
      icon={<Clock size={18} />}
      title="Jadwal Pemesanan"
      subtitle="Atur jam buka dan jam tutup pemesanan. Tidak perlu memilih hari atau tanggal."
      tone="amber"
    >
      <div className="settings-info">
        <Info size={15} />
        <p>
          Pesanan diterima jika waktu sekarang berada di salah satu jadwal aktif.
          Jika semua jadwal kosong, pemesanan tidak dibatasi jam. Jika semua
          jadwal dinonaktifkan, pemesanan ditutup sepanjang hari.
        </p>
      </div>

      {errors.form ? (
        <p className="settings-form-error" role="alert">
          {errors.form}
        </p>
      ) : null}

      <div className="settings-list">
        {!items.length ? (
          <div className="settings-empty">
            <strong>Belum ada jadwal</strong>
            <small>Tambahkan jadwal pemesanan di bawah ini.</small>
          </div>
        ) : null}

        {items.map((item, index) => {
          const itemErrors = errors.items?.[item.id] || {};
          return (
            <div className="settings-item-card" key={item.id}>
              <div className="settings-item-head">
                <div className="settings-item-title">
                  <span className="settings-item-index">{index + 1}</span>
                  <div>
                    <strong>{item.judul || `Jadwal baru ${index + 1}`}</strong>
                    <small>Atur judul dan rentang jam pemesanan.</small>
                  </div>
                </div>
                <div className="settings-item-actions">
                  <span
                    className={`settings-status-pill ${item.aktif ? 'is-active' : 'is-inactive'}`}
                  >
                    {item.aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                  <button
                    className="icon-danger-btn"
                    type="button"
                    title="Hapus jadwal"
                    aria-label="Hapus jadwal"
                    onClick={() => requestRemove(item, index)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="settings-item-grid settings-item-grid-3">
                <div className={`settings-field ${itemErrors.judul ? 'has-error' : ''}`}>
                  <label className="field-label" htmlFor={`jadwal-judul-${item.id}`}>
                    Judul jadwal
                  </label>
                  <input
                    id={`jadwal-judul-${item.id}`}
                    type="text"
                    maxLength={100}
                    value={item.judul}
                    aria-invalid={Boolean(itemErrors.judul)}
                    placeholder="Contoh: Makan siang"
                    onChange={event =>
                      updateItem(item.id, 'judul', event.target.value)
                    }
                  />
                  {itemErrors.judul ? (
                    <p className="field-error">{itemErrors.judul}</p>
                  ) : null}
                </div>
                <div
                  className={`settings-field ${itemErrors.jam_buka ? 'has-error' : ''}`}
                >
                  <label className="field-label" htmlFor={`jadwal-buka-${item.id}`}>
                    Jam buka
                  </label>
                  <input
                    id={`jadwal-buka-${item.id}`}
                    type="time"
                    value={item.jam_buka}
                    aria-invalid={Boolean(itemErrors.jam_buka)}
                    onChange={event =>
                      updateItem(item.id, 'jam_buka', event.target.value)
                    }
                  />
                  {itemErrors.jam_buka ? (
                    <p className="field-error">{itemErrors.jam_buka}</p>
                  ) : null}
                </div>
                <div
                  className={`settings-field ${itemErrors.jam_tutup ? 'has-error' : ''}`}
                >
                  <label className="field-label" htmlFor={`jadwal-tutup-${item.id}`}>
                    Jam tutup
                  </label>
                  <input
                    id={`jadwal-tutup-${item.id}`}
                    type="time"
                    value={item.jam_tutup}
                    aria-invalid={Boolean(itemErrors.jam_tutup)}
                    onChange={event =>
                      updateItem(item.id, 'jam_tutup', event.target.value)
                    }
                  />
                  {itemErrors.jam_tutup ? (
                    <p className="field-error">{itemErrors.jam_tutup}</p>
                  ) : (
                    <p className="settings-help">Harus setelah jam buka.</p>
                  )}
                </div>
              </div>

              <label className="settings-toggle settings-toggle-inline">
                <input
                  type="checkbox"
                  checked={Boolean(item.aktif)}
                  onChange={event =>
                    updateItem(item.id, 'aktif', event.target.checked)
                  }
                />
                <span>
                  <strong>Aktif</strong>
                  <small>Gunakan jadwal ini untuk mengecek apakah pemesanan dibuka.</small>
                </span>
              </label>
            </div>
          );
        })}
      </div>

      <div className="settings-add-row">
        <button
          className="secondary-btn settings-add-btn"
          type="button"
          onClick={addItem}
        >
          <Plus size={16} /> Tambah Jadwal
        </button>
      </div>
    </SettingsSection>
  );
}
