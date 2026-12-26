import {
  CHAT_TEMPLATES,
  DEFAULT_CHAT_TEMPLATES
} from './chatTemplates.js';

const defaultLocations = [
  { id: 'lokasi-utama', nama: 'longe', keterangan: '', aktif: true }
];

const defaultSchedules = [
  {
    id: 'jadwal-harian',
    judul: 'Jadwal harian',
    jam_buka: '00:00',
    jam_tutup: '13:00',
    aktif: true
  }
];

export const defaultSettings = {
  jam_tutup_pesanan: '13:00',
  jam_pengingat: '08:00',
  auto_welcome: true,
  auto_pengingat: true,
  zona_waktu: 'Asia/Jakarta',
  lokasi_pengambilan: 'longe',
  templates: { ...DEFAULT_CHAT_TEMPLATES },
  lokasi: defaultLocations,
  jadwal: defaultSchedules,
  opsi_balasan: []
};

function toBool(value, fallback) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;
  const text = String(value).trim().toLowerCase();
  if (text === 'true' || text === '1') return true;
  if (text === 'false' || text === '0') return false;
  return fallback;
}

function normalizeTemplates(pengaturan = {}) {
  const source =
    pengaturan.templates && typeof pengaturan.templates === 'object'
      ? pengaturan.templates
      : null;
  const templates = {};

  for (const definition of CHAT_TEMPLATES) {
    const raw = source
      ? source[definition.id]
      : pengaturan[`template_${definition.id}`];
    templates[definition.id] =
      String(raw ?? '').replace(/\r\n/g, '\n') ||
      DEFAULT_CHAT_TEMPLATES[definition.id];
  }

  return templates;
}

export function normalizeSettings(pengaturan = {}) {
  const rawLocations = Array.isArray(pengaturan.lokasi)
    ? pengaturan.lokasi
    : null;
  const lokasi = rawLocations
    ? rawLocations
        .map((item, index) => ({
          id: String(item?.id || `lokasi-${index + 1}`),
          nama: String(item?.nama ?? '').trim(),
          keterangan: String(item?.keterangan ?? '').trim(),
          aktif: toBool(item?.aktif, true)
        }))
        .filter(item => item.nama)
    : null;

  const rawSchedules = Array.isArray(pengaturan.jadwal)
    ? pengaturan.jadwal
    : null;
  const jadwal = rawSchedules
    ? rawSchedules
        .map((item, index) => ({
          id: String(item?.id || `jadwal-${index + 1}`),
          judul: String(item?.judul ?? '').trim() || `Jadwal ${index + 1}`,
          jam_buka: String(item?.jam_buka ?? '').trim(),
          jam_tutup: String(item?.jam_tutup ?? '').trim(),
          aktif: toBool(item?.aktif, true)
        }))
        .filter(item => item.jam_buka && item.jam_tutup)
    : null;

  const rawReplies = Array.isArray(pengaturan.opsi_balasan)
    ? pengaturan.opsi_balasan
    : [];

  const legacyLocations =
    lokasi && lokasi.length
      ? lokasi
      : [
          {
            id: 'lokasi-utama',
            nama:
              String(pengaturan.lokasi_pengambilan ?? 'longe').trim() ||
              'longe',
            keterangan: '',
            aktif: true
          }
        ];

  const legacySchedules =
    jadwal && jadwal.length
      ? jadwal
      : pengaturan.jam_tutup_pesanan
        ? [
            {
              id: 'jadwal-harian',
              judul: 'Jadwal harian',
              jam_buka: '00:00',
              jam_tutup: String(pengaturan.jam_tutup_pesanan).trim(),
              aktif: true
            }
          ]
        : [];

  return {
    jam_tutup_pesanan: String(pengaturan.jam_tutup_pesanan ?? '').trim(),
    jam_pengingat: String(pengaturan.jam_pengingat ?? '').trim(),
    auto_welcome: toBool(pengaturan.auto_welcome, true),
    auto_pengingat: toBool(pengaturan.auto_pengingat, true),
    zona_waktu:
      String(pengaturan.zona_waktu || 'Asia/Jakarta').trim() || 'Asia/Jakarta',
    lokasi_pengambilan:
      String(pengaturan.lokasi_pengambilan ?? 'longe').trim() || 'longe',
    templates: normalizeTemplates(pengaturan),
    lokasi: legacyLocations,
    jadwal: legacySchedules,
    opsi_balasan: rawReplies
      .map((item, index) => ({
        id: String(item?.id || `opsi-${index + 1}`),
        judul: String(item?.judul ?? '').trim(),
        pemicu: String(item?.pemicu ?? '').trim(),
        balasan: String(item?.balasan ?? '').replace(/\r\n/g, '\n'),
        aktif: toBool(item?.aktif, true)
      }))
      .filter(item => item.judul && item.pemicu && item.balasan)
  };
}
