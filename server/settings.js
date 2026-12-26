import {
  CHAT_TEMPLATES,
  DEFAULT_CHAT_TEMPLATES
} from '../src/shared/chatTemplates.js';

export const SETTINGS_JSON_KEYS = [
  'lokasi_pengambilan_list',
  'jadwal_pemesanan_list',
  'opsi_balasan_list'
];

export const MAX_SETTINGS_JSON_LENGTH = 45000;

const RESERVED_TRIGGERS = new Set([
  'PING',
  'BANTU',
  'HELP',
  'MENU',
  'BATAL',
  'EDIT',
  'UBAH',
  'GAS',
  'YA',
  'Y',
  'OK',
  'OKE',
  'LANJUT',
  'SIMPAN',
  'PESAN',
  'TAMBAH',
  'SALDO',
  'PESANAN'
]);

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

export function normalizeTimeHHMM(value) {
  const match = String(value || '')
    .trim()
    .match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/);

  if (!match) return null;
  return `${String(match[1]).padStart(2, '0')}:${match[2]}`;
}

export function timeToMinutes(value) {
  const normalized = normalizeTimeHHMM(value);
  if (!normalized) return null;
  const [hour, minute] = normalized.split(':').map(Number);
  return hour * 60 + minute;
}

function toBoolean(value, fallback) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;
  const text = String(value).trim().toLowerCase();
  if (text === 'true' || text === '1') return true;
  if (text === 'false' || text === '0') return false;
  return fallback;
}

function parseJson(value, fallback) {
  if (typeof value !== 'string' || !value.trim()) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function splitTriggers(value) {
  return String(value || '')
    .split(',')
    .map(item => item.trim().toLowerCase())
    .filter(Boolean);
}

function normalizeStoredLocations(raw) {
  const parsed = parseJson(raw.lokasi_pengambilan_list, null);
  if (Array.isArray(parsed)) {
    const items = parsed
      .map((item, index) => ({
        id: String(item?.id || `lokasi-${index + 1}`).trim(),
        nama: String(item?.nama ?? '').trim().slice(0, 80),
        keterangan: String(item?.keterangan ?? '').trim().slice(0, 160),
        aktif: toBoolean(item?.aktif, true)
      }))
      .filter(item => item.nama);

    if (items.length) return items;
  }

  const legacyName =
    String(raw.lokasi_pengambilan ?? '').trim().slice(0, 80) || 'longe';

  return [
    {
      id: 'lokasi-utama',
      nama: legacyName,
      keterangan: '',
      aktif: true
    }
  ];
}

function normalizeStoredSchedules(raw) {
  const parsed = parseJson(raw.jadwal_pemesanan_list, null);

  if (Array.isArray(parsed)) {
    return parsed
      .map((item, index) => {
        const jamBuka = normalizeTimeHHMM(item?.jam_buka);
        const jamTutup = normalizeTimeHHMM(item?.jam_tutup);
        if (!jamBuka || !jamTutup) return null;
        return {
          id: String(item?.id || `jadwal-${index + 1}`).trim(),
          judul: String(item?.judul ?? '').trim().slice(0, 100) || `Jadwal ${index + 1}`,
          jam_buka: jamBuka,
          jam_tutup: jamTutup,
          aktif: toBoolean(item?.aktif, true)
        };
      })
      .filter(Boolean);
  }

  const legacyCutoff = normalizeTimeHHMM(raw.jam_tutup_pesanan);
  if (!legacyCutoff) return [];

  return [
    {
      id: 'jadwal-harian',
      judul: 'Jadwal harian',
      jam_buka: '00:00',
      jam_tutup: legacyCutoff,
      aktif: true
    }
  ];
}

function normalizeStoredCustomReplies(raw) {
  const parsed = parseJson(raw.opsi_balasan_list, []);
  if (!Array.isArray(parsed)) return [];

  return parsed
    .map((item, index) => {
      const judul = String(item?.judul ?? '').trim().slice(0, 100);
      const pemicu = String(item?.pemicu ?? '').trim().slice(0, 200);
      const balasan = String(item?.balasan ?? '')
        .replace(/\r\n/g, '\n')
        .trim()
        .slice(0, 5000);

      if (!judul || !pemicu || !balasan) return null;

      return {
        id: String(item?.id || `opsi-${index + 1}`).trim(),
        judul,
        pemicu,
        balasan,
        aktif: toBoolean(item?.aktif, true)
      };
    })
    .filter(Boolean);
}

export function resolveTemplates(raw = {}) {
  const templates = {};

  for (const definition of CHAT_TEMPLATES) {
    const stored = String(raw[`template_${definition.id}`] ?? '')
      .replace(/\r\n/g, '\n')
      .trim();
    templates[definition.id] = stored || DEFAULT_CHAT_TEMPLATES[definition.id];
  }

  return templates;
}

export function closingTimesText(settings) {
  const schedules = Array.isArray(settings?.jadwal) ? settings.jadwal : [];
  const active = schedules
    .filter(item => item.aktif)
    .sort((a, b) => timeToMinutes(a.jam_buka) - timeToMinutes(b.jam_buka));

  if (schedules.length) {
    const times = [...new Set(active.map(item => item.jam_tutup).filter(Boolean))];
    return times.join(' / ');
  }

  return String(settings?.jamTutup || '');
}

function formatLocationName(item) {
  const keterangan = String(item?.keterangan ?? '').trim();
  return keterangan ? `${item.nama} (${keterangan})` : item.nama;
}

export function activeLocationsText(settings) {
  const locations = Array.isArray(settings?.lokasi) ? settings.lokasi : [];
  const names = locations
    .filter(item => item.aktif && item.nama)
    .map(formatLocationName);

  return names.join(', ') || String(settings?.lokasiPengambilan || '') || 'longe';
}

export function normalizeStoredSettings(raw = {}) {
  const templates = resolveTemplates(raw);
  const lokasi = normalizeStoredLocations(raw);
  const jadwal = normalizeStoredSchedules(raw);
  const opsiBalasan = normalizeStoredCustomReplies(raw);

  const settings = {
    jamTutup: String(raw.jam_tutup_pesanan ?? '').trim(),
    timezone: String(raw.zona_waktu || 'Asia/Jakarta').trim() || 'Asia/Jakarta',
    autoWelcome: toBoolean(raw.auto_welcome, true),
    jamPengingat: String(raw.jam_pengingat ?? '').trim(),
    autoPengingat: toBoolean(raw.auto_pengingat, true),
    lokasiPengambilan:
      String(raw.lokasi_pengambilan ?? 'longe').trim() || 'longe',
    templates,
    lokasi,
    jadwal,
    opsiBalasan
  };

  settings.lokasiPengambilan = activeLocationsText(settings);
  const closingText = closingTimesText(settings);
  if (closingText) settings.jamTutup = closingText;

  return settings;
}

export function orderingStatus(settings, nowMinutes) {
  const schedules = Array.isArray(settings?.jadwal) ? settings.jadwal : [];

  if (!schedules.length) {
    const cutoff = timeToMinutes(settings?.jamTutup);
    if (cutoff === null) return { open: true, schedule: null };
    return { open: nowMinutes < cutoff, schedule: null };
  }

  const active = schedules
    .filter(item => item.aktif)
    .sort((a, b) => timeToMinutes(a.jam_buka) - timeToMinutes(b.jam_buka));

  if (!active.length) return { open: false, schedule: null };

  const matched = active.find(item => {
    const start = timeToMinutes(item.jam_buka);
    const end = timeToMinutes(item.jam_tutup);
    return nowMinutes >= start && nowMinutes < end;
  });

  if (matched) return { open: true, schedule: matched };

  const upcoming = active.find(item => nowMinutes < timeToMinutes(item.jam_buka));
  return { open: false, schedule: upcoming || active[active.length - 1] };
}

export function closedScheduleText(settings, nowMinutes) {
  const status = orderingStatus(settings, nowMinutes);
  if (status.schedule?.jam_tutup) return status.schedule.jam_tutup;
  const closing = closingTimesText(settings);
  return closing || settings?.jamTutup || '-';
}

export function findCustomReply(settings, text) {
  const incoming = String(text || '').trim().toLowerCase();
  if (!incoming) return null;

  for (const option of settings?.opsiBalasan || []) {
    if (!option.aktif) continue;
    const triggers = splitTriggers(option.pemicu);
    if (triggers.some(trigger => incoming === trigger || incoming.includes(trigger))) {
      return option;
    }
  }

  return null;
}

function validateLocations(value) {
  if (!Array.isArray(value)) {
    throw badRequest('Daftar lokasi tidak valid.');
  }
  if (value.length > 20) {
    throw badRequest('Maksimal 20 lokasi pengambilan.');
  }

  const seenNames = new Set();
  const seenIds = new Set();
  const result = value.map((item, index) => {
    const nama = String(item?.nama ?? '').trim();
    if (!nama) throw badRequest(`Nama lokasi ke-${index + 1} wajib diisi.`);
    if (nama.length > 80) {
      throw badRequest(`Nama lokasi ke-${index + 1} terlalu panjang (maks 80 karakter).`);
    }
    const key = nama.toLowerCase();
    if (seenNames.has(key)) {
      throw badRequest(`Lokasi "${nama}" duplikat.`);
    }
    seenNames.add(key);

    let id = String(item?.id || `lokasi-${index + 1}`).trim();
    if (!id || seenIds.has(id)) id = `lokasi-${index + 1}-${Date.now()}`;
    seenIds.add(id);

    return {
      id,
      nama,
      keterangan: String(item?.keterangan ?? '').trim().slice(0, 160),
      aktif: toBoolean(item?.aktif, true)
    };
  });

  if (!result.length) {
    throw badRequest('Minimal satu lokasi pengambilan harus diisi.');
  }
  if (!result.some(item => item.aktif)) {
    throw badRequest('Minimal satu lokasi pengambilan harus aktif.');
  }

  return result;
}

function validateSchedules(value) {
  if (!Array.isArray(value)) {
    throw badRequest('Daftar jadwal pemesanan tidak valid.');
  }
  if (value.length > 20) {
    throw badRequest('Maksimal 20 jadwal pemesanan.');
  }

  const seenIds = new Set();
  return value.map((item, index) => {
    const judul =
      String(item?.judul ?? '').trim().slice(0, 100) || `Jadwal ${index + 1}`;
    const jamBuka = normalizeTimeHHMM(item?.jam_buka);
    const jamTutup = normalizeTimeHHMM(item?.jam_tutup);

    if (!jamBuka) {
      throw badRequest(`Jam buka jadwal "${judul}" harus berformat HH:mm.`);
    }
    if (!jamTutup) {
      throw badRequest(`Jam tutup jadwal "${judul}" harus berformat HH:mm.`);
    }
    if (timeToMinutes(jamTutup) <= timeToMinutes(jamBuka)) {
      throw badRequest(`Jam tutup jadwal "${judul}" harus setelah jam buka.`);
    }

    let id = String(item?.id || `jadwal-${index + 1}`).trim();
    if (!id || seenIds.has(id)) id = `jadwal-${index + 1}-${Date.now()}`;
    seenIds.add(id);

    return {
      id,
      judul,
      jam_buka: jamBuka,
      jam_tutup: jamTutup,
      aktif: toBoolean(item?.aktif, true)
    };
  });
}

function validateCustomReplies(value) {
  if (!Array.isArray(value)) {
    throw badRequest('Daftar opsi balasan tidak valid.');
  }
  if (value.length > 50) {
    throw badRequest('Maksimal 50 opsi balasan tambahan.');
  }

  const seenIds = new Set();
  return value.map((item, index) => {
    const judul = String(item?.judul ?? '').trim();
    if (!judul) throw badRequest(`Judul opsi balasan ke-${index + 1} wajib diisi.`);
    if (judul.length > 100) {
      throw badRequest(`Judul opsi balasan ke-${index + 1} terlalu panjang (maks 100 karakter).`);
    }

    const pemicu = String(item?.pemicu ?? '').trim();
    const triggers = splitTriggers(pemicu);
    if (!triggers.length) {
      throw badRequest(`Kata kunci opsi "${judul}" wajib diisi.`);
    }
    if (pemicu.length > 200) {
      throw badRequest(`Kata kunci opsi "${judul}" terlalu panjang (maks 200 karakter).`);
    }
    for (const trigger of triggers) {
      if (RESERVED_TRIGGERS.has(trigger.toUpperCase())) {
        throw badRequest(
          `Kata kunci "${trigger}" pada opsi "${judul}" adalah perintah bawaan bot dan tidak boleh dipakai.`
        );
      }
    }

    const balasan = String(item?.balasan ?? '').replace(/\r\n/g, '\n').trim();
    if (!balasan) {
      throw badRequest(`Isi balasan opsi "${judul}" wajib diisi.`);
    }
    if (balasan.length > 5000) {
      throw badRequest(`Balasan opsi "${judul}" terlalu panjang (maks 5000 karakter).`);
    }

    let id = String(item?.id || `opsi-${index + 1}`).trim();
    if (!id || seenIds.has(id)) id = `opsi-${index + 1}-${Date.now()}`;
    seenIds.add(id);

    return {
      id,
      judul,
      pemicu: triggers.join(', '),
      balasan,
      aktif: toBoolean(item?.aktif, true)
    };
  });
}

export function buildSettingsUpdates(body = {}) {
  const updates = {};

  if (Object.prototype.hasOwnProperty.call(body, 'zona_waktu')) {
    const timezone = String(body.zona_waktu ?? '').trim() || 'Asia/Jakarta';
    const allowedTimezones = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];
    if (!allowedTimezones.includes(timezone)) {
      throw badRequest('Zona waktu tidak valid.');
    }
    updates.zona_waktu = timezone;
  }

  for (const key of ['jam_tutup_pesanan', 'jam_pengingat']) {
    if (!Object.prototype.hasOwnProperty.call(body, key)) continue;
    const raw = String(body[key] ?? '').trim();
    if (!raw) {
      updates[key] = '';
      continue;
    }
    const normalized = normalizeTimeHHMM(raw);
    if (!normalized) {
      throw badRequest(`Format ${key} harus HH:mm.`);
    }
    updates[key] = normalized;
  }

  for (const key of ['auto_welcome', 'auto_pengingat']) {
    if (!Object.prototype.hasOwnProperty.call(body, key)) continue;
    updates[key] = toBoolean(body[key], false) ? 'true' : 'false';
  }

  if (Object.prototype.hasOwnProperty.call(body, 'lokasi_pengambilan')) {
    const location = String(body.lokasi_pengambilan ?? '').trim();
    updates.lokasi_pengambilan = location.slice(0, 160) || 'longe';
  }

  for (const definition of CHAT_TEMPLATES) {
    const storageKey = `template_${definition.id}`;
    const hasNested =
      body.templates &&
      typeof body.templates === 'object' &&
      Object.prototype.hasOwnProperty.call(body.templates, definition.id);
    const hasFlat = Object.prototype.hasOwnProperty.call(body, storageKey);
    if (!hasNested && !hasFlat) continue;

    const rawValue = hasNested ? body.templates[definition.id] : body[storageKey];
    const template = String(rawValue ?? '').replace(/\r\n/g, '\n').trim();
    if (template.length > 5000) {
      throw badRequest(
        `Template "${definition.title}" terlalu panjang (maks 5000 karakter).`
      );
    }
    updates[storageKey] = template;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'lokasi')) {
    const lokasi = validateLocations(body.lokasi);
    const json = JSON.stringify(lokasi);
    if (json.length > MAX_SETTINGS_JSON_LENGTH) {
      throw badRequest('Data lokasi terlalu besar.');
    }
    updates.lokasi_pengambilan_list = json;
    updates.lokasi_pengambilan =
      lokasi
        .filter(item => item.aktif)
        .map(formatLocationName)
        .join(', ') || 'longe';
  }

  if (Object.prototype.hasOwnProperty.call(body, 'jadwal')) {
    const jadwal = validateSchedules(body.jadwal);
    const json = JSON.stringify(jadwal);
    if (json.length > MAX_SETTINGS_JSON_LENGTH) {
      throw badRequest('Data jadwal terlalu besar.');
    }
    updates.jadwal_pemesanan_list = json;
    const active = jadwal
      .filter(item => item.aktif)
      .sort((a, b) => timeToMinutes(a.jam_buka) - timeToMinutes(b.jam_buka));
    updates.jam_tutup_pesanan = active[0]?.jam_tutup || '';
  }

  if (Object.prototype.hasOwnProperty.call(body, 'opsi_balasan')) {
    const opsi = validateCustomReplies(body.opsi_balasan);
    const json = JSON.stringify(opsi);
    if (json.length > MAX_SETTINGS_JSON_LENGTH) {
      throw badRequest('Data opsi balasan terlalu besar.');
    }
    updates.opsi_balasan_list = json;
  }

  if (!Object.keys(updates).length) {
    throw badRequest('Tidak ada pengaturan yang dikirim.');
  }

  return updates;
}

export function toPublicSettings(raw = {}) {
  const settings = normalizeStoredSettings(raw);

  return {
    jam_tutup_pesanan: String(raw.jam_tutup_pesanan ?? '').trim(),
    jam_pengingat: settings.jamPengingat,
    auto_welcome: settings.autoWelcome,
    auto_pengingat: settings.autoPengingat,
    zona_waktu: settings.timezone,
    lokasi_pengambilan: settings.lokasiPengambilan,
    templates: settings.templates,
    lokasi: settings.lokasi,
    jadwal: settings.jadwal,
    opsi_balasan: settings.opsiBalasan
  };
}
