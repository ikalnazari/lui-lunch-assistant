import React from 'react';
import { Info, MapPin, Plus, Trash2 } from 'lucide-react';
import SettingsSection from './SettingsSection.jsx';

export default function LocationSettings({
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
        id: `lokasi-${Date.now()}`,
        nama: '',
        keterangan: '',
        aktif: true
      }
    ]);
  }

  function removeItem(id) {
    onChange(items.filter(item => item.id !== id));
  }

  function requestRemove(item, index) {
    const label = item.nama || `Lokasi ${index + 1}`;
    const run = () => removeItem(item.id);
    if (!onRequestConfirm) {
      run();
      return;
    }
    onRequestConfirm({
      title: 'Hapus lokasi pengambilan?',
      description: `Lokasi "${label}" akan dihapus dari daftar. Perubahan baru diterapkan setelah Anda menekan Simpan Pengaturan.`,
      confirmLabel: 'Hapus lokasi',
      onConfirm: run
    });
  }

  return (
    <SettingsSection
      icon={<MapPin size={18} />}
      title="Lokasi Pengambilan"
      subtitle="Atur daftar lokasi yang bisa dipakai saat pesanan siap diambil. Karyawan tidak perlu memilih lokasi."
      tone="green"
    >
      <div className="settings-info">
        <Info size={15} />
        <p>
          Semua lokasi yang aktif akan ditampilkan pada placeholder {'{{lokasi}}'}.
          Jika hanya satu lokasi aktif, hanya lokasi itu yang tampil. Keterangan
          opsional ditampilkan dalam tanda kurung setelah nama lokasi. Minimal
          satu lokasi harus aktif.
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
            <strong>Belum ada lokasi</strong>
            <small>Tambahkan lokasi pengambilan pertama di bawah ini.</small>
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
                    <strong>{item.nama || `Lokasi baru ${index + 1}`}</strong>
                    <small>Atur nama, keterangan, dan status aktif lokasi.</small>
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
                    title="Hapus lokasi"
                    aria-label="Hapus lokasi"
                    onClick={() => requestRemove(item, index)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="settings-item-grid">
                <div className={`settings-field ${itemErrors.nama ? 'has-error' : ''}`}>
                  <label className="field-label" htmlFor={`lokasi-nama-${item.id}`}>
                    Nama lokasi
                  </label>
                  <input
                    id={`lokasi-nama-${item.id}`}
                    type="text"
                    maxLength={80}
                    value={item.nama}
                    aria-invalid={Boolean(itemErrors.nama)}
                    placeholder="Contoh: longe"
                    onChange={event =>
                      updateItem(item.id, 'nama', event.target.value)
                    }
                  />
                  {itemErrors.nama ? (
                    <p className="field-error">{itemErrors.nama}</p>
                  ) : null}
                </div>
                <div
                  className={`settings-field ${itemErrors.keterangan ? 'has-error' : ''}`}
                >
                  <label className="field-label" htmlFor={`lokasi-ket-${item.id}`}>
                    Keterangan (opsional)
                  </label>
                  <input
                    id={`lokasi-ket-${item.id}`}
                    type="text"
                    maxLength={160}
                    value={item.keterangan}
                    aria-invalid={Boolean(itemErrors.keterangan)}
                    placeholder="Contoh: Lounge lantai 2"
                    onChange={event =>
                      updateItem(item.id, 'keterangan', event.target.value)
                    }
                  />
                  {itemErrors.keterangan ? (
                    <p className="field-error">{itemErrors.keterangan}</p>
                  ) : null}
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
                  <small>Tampilkan lokasi ini di pesan pengambilan.</small>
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
          <Plus size={16} /> Tambah Lokasi
        </button>
      </div>
    </SettingsSection>
  );
}
