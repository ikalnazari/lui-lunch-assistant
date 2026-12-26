import React from 'react';
import { Info, MessageCircle, Plus, Trash2 } from 'lucide-react';
import SettingsSection from './SettingsSection.jsx';

export default function CustomReplySettings({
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
        id: `opsi-${Date.now()}`,
        judul: '',
        pemicu: '',
        balasan: '',
        aktif: true
      }
    ]);
  }

  function removeItem(id) {
    onChange(items.filter(item => item.id !== id));
  }

  function requestRemove(item, index) {
    const label = item.judul || `Opsi ${index + 1}`;
    const run = () => removeItem(item.id);
    if (!onRequestConfirm) {
      run();
      return;
    }
    onRequestConfirm({
      title: 'Hapus opsi balasan?',
      description: `Opsi "${label}" akan dihapus. Perubahan baru diterapkan setelah Anda menekan Simpan Pengaturan.`,
      confirmLabel: 'Hapus opsi',
      onConfirm: run
    });
  }

  return (
    <SettingsSection
      icon={<MessageCircle size={18} />}
      title="Opsi Balasan Tambahan"
      subtitle="Tambah balasan otomatis berdasarkan kata kunci yang dikirim karyawan."
      tone="violet"
    >
      <div className="settings-info">
        <Info size={15} />
        <p>
          Bot mencocokkan kata kunci tanpa membedakan huruf besar/kecil. Pisahkan
          beberapa kata kunci dengan koma. Perintah bawaan bot (PING, BANTU,
          HELP, MENU, BATAL, EDIT, UBAH, GAS, YA, Y, OK, OKE, LANJUT, SIMPAN,
          PESAN, TAMBAH, SALDO, PESANAN) tetap diprioritaskan dan tidak bisa
          dipakai sebagai kata kunci.
        </p>
      </div>
      <div className="template-placeholder-block">
        <span className="template-placeholder-label">Placeholder tersedia</span>
        <div className="template-placeholder-list">
          {['pesan', 'nama', 'saldo', 'lokasi', 'jam_tutup'].map(item => (
            <code key={item}>{`{{${item}}}`}</code>
          ))}
        </div>
      </div>

      {errors.form ? (
        <p className="settings-form-error" role="alert">
          {errors.form}
        </p>
      ) : null}

      <div className="settings-list">
        {!items.length ? (
          <div className="settings-empty">
            <strong>Belum ada opsi balasan</strong>
            <small>Tambahkan balasan otomatis pertama di bawah ini.</small>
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
                    <strong>{item.judul || `Opsi balasan baru ${index + 1}`}</strong>
                    <small>Atur judul, kata kunci pemicu, dan isi balasan.</small>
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
                    title="Hapus opsi balasan"
                    aria-label="Hapus opsi balasan"
                    onClick={() => requestRemove(item, index)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="settings-item-grid">
                <div className={`settings-field ${itemErrors.judul ? 'has-error' : ''}`}>
                  <label className="field-label" htmlFor={`opsi-judul-${item.id}`}>
                    Judul opsi
                  </label>
                  <input
                    id={`opsi-judul-${item.id}`}
                    type="text"
                    maxLength={100}
                    value={item.judul}
                    aria-invalid={Boolean(itemErrors.judul)}
                    placeholder="Contoh: Info menu hari ini"
                    onChange={event =>
                      updateItem(item.id, 'judul', event.target.value)
                    }
                  />
                  {itemErrors.judul ? (
                    <p className="field-error">{itemErrors.judul}</p>
                  ) : (
                    <p className="settings-help">
                      Hanya untuk nama opsi di pengaturan.
                    </p>
                  )}
                </div>
                <div className={`settings-field ${itemErrors.pemicu ? 'has-error' : ''}`}>
                  <label className="field-label" htmlFor={`opsi-pemicu-${item.id}`}>
                    Kata kunci pemicu
                  </label>
                  <input
                    id={`opsi-pemicu-${item.id}`}
                    type="text"
                    maxLength={200}
                    value={item.pemicu}
                    aria-invalid={Boolean(itemErrors.pemicu)}
                    placeholder="Contoh: katalog, daftar menu"
                    onChange={event =>
                      updateItem(item.id, 'pemicu', event.target.value)
                    }
                  />
                  {itemErrors.pemicu ? (
                    <p className="field-error">{itemErrors.pemicu}</p>
                  ) : (
                    <p className="settings-help">
                      Pisahkan beberapa kata kunci dengan koma.
                    </p>
                  )}
                </div>
              </div>

              <div className={`settings-field ${itemErrors.balasan ? 'has-error' : ''}`}>
                <label className="field-label" htmlFor={`opsi-balasan-${item.id}`}>
                  Isi balasan
                </label>
                <textarea
                  id={`opsi-balasan-${item.id}`}
                  rows={5}
                  value={item.balasan}
                  aria-invalid={Boolean(itemErrors.balasan)}
                  placeholder="Tulis balasan bot di sini..."
                  onChange={event =>
                    updateItem(item.id, 'balasan', event.target.value)
                  }
                />
                {itemErrors.balasan ? (
                  <p className="field-error">{itemErrors.balasan}</p>
                ) : (
                  <p className="settings-help">
                    Balasan boleh memakai placeholder di atas.
                  </p>
                )}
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
                  <small>Gunakan opsi balasan ini saat kata kunci cocok.</small>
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
          <Plus size={16} /> Tambah Opsi Balasan
        </button>
      </div>
    </SettingsSection>
  );
}
