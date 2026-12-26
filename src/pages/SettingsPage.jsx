import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquareText,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  TriangleAlert
} from 'lucide-react';
import SettingsSection from '../components/settings/SettingsSection.jsx';
import TemplateSettings from '../components/settings/TemplateSettings.jsx';
import LocationSettings from '../components/settings/LocationSettings.jsx';
import ScheduleSettings from '../components/settings/ScheduleSettings.jsx';
import CustomReplySettings from '../components/settings/CustomReplySettings.jsx';
import ConfirmDialog from '../components/settings/ConfirmDialog.jsx';
import {
  CHAT_TEMPLATES,
  DEFAULT_CHAT_TEMPLATES
} from '../shared/chatTemplates.js';
import { validateSettingsForm } from '../shared/validateSettings.js';

const NAV_ITEMS = [
  {
    id: 'bagian-umum',
    label: 'Umum & Pesan Otomatis',
    shortLabel: 'Umum & Pesan Otomatis',
    icon: Bell
  },
  {
    id: 'bagian-jadwal',
    label: 'Jadwal Pemesanan',
    shortLabel: 'Jadwal Pemesanan',
    icon: Clock
  },
  {
    id: 'bagian-lokasi',
    label: 'Lokasi Pengambilan',
    shortLabel: 'Lokasi Pengambilan',
    icon: MapPin
  },
  {
    id: 'bagian-balasan',
    label: 'Opsi Balasan',
    shortLabel: 'Opsi Balasan',
    icon: MessageCircle
  },
  {
    id: 'bagian-template',
    label: 'Template Chat',
    shortLabel: 'Template Chat',
    icon: MessageSquareText
  }
];

const TIMEZONE_OPTIONS = [
  { value: 'Asia/Jakarta', label: 'WIB — Asia/Jakarta (UTC+7)' },
  { value: 'Asia/Makassar', label: 'WITA — Asia/Makassar (UTC+8)' },
  { value: 'Asia/Jayapura', label: 'WIT — Asia/Jayapura (UTC+9)' }
];

export default function SettingsPage({
  settings,
  saveSettings,
  isSavingSettings
}) {
  const [form, setForm] = useState(settings);
  const [activeSection, setActiveSection] = useState('bagian-umum');
  const [saveFeedback, setSaveFeedback] = useState(null);
  const [pendingConfirm, setPendingConfirm] = useState(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;

    const sections = NAV_ITEMS.map(item =>
      document.getElementById(item.id)
    ).filter(Boolean);
    if (!sections.length) return undefined;

    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: '-12% 0px -68% 0px', threshold: [0, 0.1, 0.5] }
    );

    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const validation = useMemo(() => validateSettingsForm(form), [form]);
  const isDirty = JSON.stringify(form) !== JSON.stringify(settings);
  const activeLocations = (form.lokasi || []).filter(item => item.aktif).length;
  const activeSchedules = (form.jadwal || []).filter(item => item.aktif).length;
  const activeReplies = (form.opsi_balasan || []).filter(item => item.aktif).length;
  const customizedTemplates = CHAT_TEMPLATES.filter(
    template =>
      String(form.templates?.[template.id] ?? '') !==
      DEFAULT_CHAT_TEMPLATES[template.id]
  ).length;

  function markChanged() {
    if (saveFeedback) setSaveFeedback(null);
  }

  function updateField(key, value) {
    markChanged();
    setForm(previous => ({ ...previous, [key]: value }));
  }

  function updateTemplate(id, value) {
    markChanged();
    setForm(previous => ({
      ...previous,
      templates: {
        ...(previous.templates || {}),
        [id]: value
      }
    }));
  }

  function updateList(key, items) {
    markChanged();
    setForm(previous => ({ ...previous, [key]: items }));
  }

  function requestConfirm(config) {
    setPendingConfirm(config);
  }

  function scrollToSection(id) {
    setActiveSection(id);
    const element = document.getElementById(id);
    if (!element) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    element.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start'
    });
  }

  function handleNavClick(event, id) {
    event.preventDefault();
    scrollToSection(id);
  }

  function handleDiscard() {
    requestConfirm({
      title: 'Batalkan semua perubahan?',
      description:
        'Perubahan yang belum disimpan akan hilang dan pengaturan kembali ke versi terakhir yang tersimpan.',
      confirmLabel: 'Ya, batalkan perubahan',
      onConfirm: () => {
        setForm(settings);
        setSaveFeedback(null);
      }
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (validation.hasErrors) {
      setSaveFeedback({
        type: 'error',
        message: `Periksa ${validation.count} isian yang belum valid sebelum menyimpan.`
      });
      return;
    }

    setSaveFeedback(null);
    const saved = await saveSettings(form);
    if (saved) {
      setSaveFeedback({
        type: 'success',
        message: 'Pengaturan berhasil disimpan dan siap dipakai bot.'
      });
    } else {
      setSaveFeedback({
        type: 'error',
        message: 'Gagal menyimpan pengaturan. Periksa koneksi lalu coba lagi.'
      });
    }
  }

  const navCount = {
    'bagian-jadwal': activeSchedules,
    'bagian-lokasi': activeLocations,
    'bagian-balasan': activeReplies,
    'bagian-template': CHAT_TEMPLATES.length
  };

  let statusTone = 'saved';
  let statusTitle = 'Semua perubahan sudah tersimpan';
  let statusDescription = `Pengaturan aktif: ${activeLocations} lokasi, ${activeSchedules} jadwal, ${activeReplies} opsi balasan.`;

  if (validation.hasErrors) {
    statusTone = 'error';
    statusTitle = `Periksa ${validation.count} isian yang belum valid`;
    statusDescription = validation.firstError;
  } else if (saveFeedback?.type === 'error') {
    statusTone = 'error';
    statusTitle = 'Pengaturan gagal disimpan';
    statusDescription = saveFeedback.message;
  } else if (isDirty) {
    statusTone = 'dirty';
    statusTitle = 'Ada perubahan yang belum disimpan';
    statusDescription =
      'Tekan Simpan Pengaturan agar perubahan diterapkan ke bot.';
  } else if (saveFeedback?.type === 'success') {
    statusTone = 'success';
    statusTitle = 'Pengaturan berhasil disimpan';
    statusDescription = saveFeedback.message;
  }

  return (
    <form className="panel settings-panel" onSubmit={handleSubmit} noValidate>
      <div className="settings-hero">
        <div className="settings-hero-main">
          <span className="settings-hero-icon">
            <Settings size={24} />
          </span>
          <div>
            <span className="settings-eyebrow">
              <Sparkles size={12} /> PUSAT KONFIGURASI BOT
            </span>
            <h2>Pengaturan Bot WhatsApp</h2>
            <p>
              Kelola jadwal pemesanan, lokasi pengambilan, balasan otomatis, dan
              seluruh template chat dari satu tempat.
            </p>
          </div>
        </div>

        <div className="settings-hero-stats">
          <div className="settings-stat">
            <span>Pengingat</span>
            <strong>{form.jam_pengingat || 'Nonaktif'}</strong>
          </div>
          <div className="settings-stat">
            <span>Lokasi aktif</span>
            <strong>{activeLocations}</strong>
          </div>
          <div className="settings-stat">
            <span>Jadwal aktif</span>
            <strong>{activeSchedules}</strong>
          </div>
          <div className="settings-stat">
            <span>Template diubah</span>
            <strong>{customizedTemplates}</strong>
          </div>
        </div>
      </div>

      <div className="settings-layout">
        <aside className="settings-sidebar">
          <span className="settings-sidebar-label">Bagian Pengaturan</span>
          <nav className="settings-sidebar-nav" aria-label="Navigasi pengaturan">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={`settings-sidebar-link ${isActive ? 'is-active' : ''}`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={event => handleNavClick(event, item.id)}
                >
                  <span className="settings-sidebar-link-icon">
                    <Icon size={16} />
                  </span>
                  <span>{item.label}</span>
                  {navCount[item.id] !== undefined ? (
                    <em>{navCount[item.id]}</em>
                  ) : null}
                </a>
              );
            })}
          </nav>
          <div className="settings-sidebar-note">
            <strong>Catatan</strong>
            <p>
              Semua perubahan disimpan sekaligus. Selama belum menekan tombol
              simpan, bot masih memakai pengaturan yang lama.
            </p>
          </div>
        </aside>

        <div className="settings-content">
          <div className="settings-mobile-nav">
            <label htmlFor="settings-section-select">Lompat ke bagian</label>
            <div className="settings-select-wrap">
              <select
                id="settings-section-select"
                value={activeSection}
                onChange={event => scrollToSection(event.target.value)}
              >
                {NAV_ITEMS.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.shortLabel}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </div>
          </div>

          <div id="bagian-umum" className="settings-anchor">
            <div className="settings-grid">
              <SettingsSection
                icon={<Clock size={18} />}
                title="Jadwal Pengingat & Zona Waktu"
                subtitle="Atur kapan bot mengirim pengingat dan zona waktu yang dipakai."
                tone="blue"
              >
                <label className="field-label" htmlFor="jam-pengingat">
                  Jam pengingat harian
                </label>
                <input
                  id="jam-pengingat"
                  type="time"
                  value={form.jam_pengingat || ''}
                  onChange={event =>
                    updateField('jam_pengingat', event.target.value)
                  }
                />
                <p className="settings-help">
                  Pengingat dikirim sekali per hari. Kosongkan untuk menonaktifkan
                  jadwal pengingat.
                </p>

                <div className={`settings-field ${validation.zona_waktu ? 'has-error' : ''}`}>
                  <label className="field-label" htmlFor="zona-waktu">
                    Zona waktu
                  </label>
                  <div className="settings-select-wrap">
                    <select
                      id="zona-waktu"
                      value={form.zona_waktu || 'Asia/Jakarta'}
                      aria-invalid={Boolean(validation.zona_waktu)}
                      onChange={event =>
                        updateField('zona_waktu', event.target.value)
                      }
                    >
                      {TIMEZONE_OPTIONS.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={16} />
                  </div>
                  {validation.zona_waktu ? (
                    <p className="field-error">{validation.zona_waktu}</p>
                  ) : (
                    <p className="settings-help">
                      Dipakai untuk jadwal pemesanan, pengingat, dan pengecekan
                      hari ini.
                    </p>
                  )}
                </div>
              </SettingsSection>

              <SettingsSection
                icon={<Bell size={18} />}
                title="Pesan Otomatis"
                subtitle="Aktifkan atau nonaktifkan pesan otomatis yang dikirim bot."
                tone="green"
              >
                <label className="settings-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(form.auto_welcome)}
                    onChange={event =>
                      updateField('auto_welcome', event.target.checked)
                    }
                  />
                  <span>
                    <strong>Sambutan karyawan baru</strong>
                    <small>
                      Kirim panduan bot otomatis saat karyawan baru ditambahkan.
                    </small>
                  </span>
                </label>

                <label className="settings-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(form.auto_pengingat)}
                    onChange={event =>
                      updateField('auto_pengingat', event.target.checked)
                    }
                  />
                  <span>
                    <strong>Pengingat harian</strong>
                    <small>
                      Kirim pengingat otomatis pada jam pengingat harian.
                    </small>
                  </span>
                </label>
              </SettingsSection>
            </div>
          </div>

          <div className="settings-stack">
            <div id="bagian-jadwal" className="settings-anchor">
              <ScheduleSettings
                items={form.jadwal || []}
                errors={validation.jadwal}
                onChange={items => updateList('jadwal', items)}
                onRequestConfirm={requestConfirm}
              />
            </div>

            <div id="bagian-lokasi" className="settings-anchor">
              <LocationSettings
                items={form.lokasi || []}
                errors={validation.lokasi}
                onChange={items => updateList('lokasi', items)}
                onRequestConfirm={requestConfirm}
              />
            </div>

            <div id="bagian-balasan" className="settings-anchor">
              <CustomReplySettings
                items={form.opsi_balasan || []}
                errors={validation.opsi_balasan}
                onChange={items => updateList('opsi_balasan', items)}
                onRequestConfirm={requestConfirm}
              />
            </div>

            <div id="bagian-template" className="settings-anchor">
              <TemplateSettings
                templates={form.templates || {}}
                errors={validation.templates}
                onChange={updateTemplate}
                onRequestConfirm={requestConfirm}
              />
            </div>
          </div>
        </div>
      </div>

      <div className={`settings-savebar is-${statusTone}`}>
        <div className="settings-savebar-info" role="status" aria-live="polite">
          <span className="settings-save-dot">
            {statusTone === 'success' ? <CheckCircle2 size={13} /> : null}
            {statusTone === 'error' ? <TriangleAlert size={13} /> : null}
          </span>
          <div>
            <strong>{statusTitle}</strong>
            <small>{statusDescription}</small>
          </div>
        </div>
        <div className="settings-savebar-actions">
          {isDirty ? (
            <button
              className="secondary-btn"
              type="button"
              onClick={handleDiscard}
              disabled={isSavingSettings}
            >
              <RotateCcw size={14} /> Batalkan perubahan
            </button>
          ) : null}
          <button
            className="primary-btn"
            type="submit"
            disabled={isSavingSettings || validation.hasErrors}
          >
            {isSavingSettings ? (
              <Loader2 size={15} className="settings-spin" />
            ) : (
              <Save size={15} />
            )}{' '}
            {isSavingSettings ? 'Menyimpan...' : 'Simpan pengaturan'}
          </button>
        </div>
      </div>

      {pendingConfirm ? (
        <ConfirmDialog
          title={pendingConfirm.title}
          description={pendingConfirm.description}
          confirmLabel={pendingConfirm.confirmLabel}
          cancelLabel="Batal"
          onCancel={() => setPendingConfirm(null)}
          onConfirm={() => {
            const action = pendingConfirm.onConfirm;
            setPendingConfirm(null);
            action?.();
          }}
        />
      ) : null}
    </form>
  );
}
