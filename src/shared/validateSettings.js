import { CHAT_TEMPLATES } from './chatTemplates.js';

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

const ALLOWED_TIMEZONES = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];
const TIME_PATTERN = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/;

function timeToMinutes(value) {
  const match = String(value || '').trim().match(TIME_PATTERN);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function cleanErrors(map) {
  return Object.fromEntries(
    Object.entries(map).filter(([, value]) => value)
  );
}

export function validateSettingsForm(form = {}) {
  const errors = {
    zona_waktu: '',
    lokasi: { form: '', items: {} },
    jadwal: { form: '', items: {} },
    opsi_balasan: { form: '', items: {} },
    templates: {}
  };

  const timezone = String(form.zona_waktu || '').trim();
  if (!ALLOWED_TIMEZONES.includes(timezone)) {
    errors.zona_waktu = 'Pilih zona waktu yang tersedia.';
  }

  const locations = Array.isArray(form.lokasi) ? form.lokasi : [];
  if (!locations.length) {
    errors.lokasi.form = 'Minimal satu lokasi pengambilan harus ditambahkan.';
  }

  const seenNames = new Set();
  let activeLocations = 0;

  for (const item of locations) {
    const itemErrors = {};
    const nama = String(item.nama || '').trim();
    if (!nama) {
      itemErrors.nama = 'Nama lokasi wajib diisi.';
    } else if (nama.length > 80) {
      itemErrors.nama = 'Nama lokasi maksimal 80 karakter.';
    } else if (seenNames.has(nama.toLowerCase())) {
      itemErrors.nama = `Nama lokasi "${nama}" sudah dipakai.`;
    } else {
      seenNames.add(nama.toLowerCase());
    }

    if (String(item.keterangan || '').length > 160) {
      itemErrors.keterangan = 'Keterangan maksimal 160 karakter.';
    }
    if (item.aktif) activeLocations += 1;

    const cleaned = cleanErrors(itemErrors);
    if (Object.keys(cleaned).length) errors.lokasi.items[item.id] = cleaned;
  }

  if (locations.length && !activeLocations) {
    errors.lokasi.form = 'Minimal satu lokasi pengambilan harus aktif.';
  }

  const schedules = Array.isArray(form.jadwal) ? form.jadwal : [];
  for (const item of schedules) {
    const itemErrors = {};
    const judul = String(item.judul || '').trim();
    if (judul.length > 100) {
      itemErrors.judul = 'Judul jadwal maksimal 100 karakter.';
    }

    const start = timeToMinutes(item.jam_buka);
    const end = timeToMinutes(item.jam_tutup);

    if (start === null) {
      itemErrors.jam_buka = 'Jam buka wajib diisi dengan format HH:mm.';
    }
    if (end === null) {
      itemErrors.jam_tutup = 'Jam tutup wajib diisi dengan format HH:mm.';
    } else if (start !== null && end <= start) {
      itemErrors.jam_tutup = 'Jam tutup harus setelah jam buka.';
    }

    const cleaned = cleanErrors(itemErrors);
    if (Object.keys(cleaned).length) errors.jadwal.items[item.id] = cleaned;
  }

  const replies = Array.isArray(form.opsi_balasan) ? form.opsi_balasan : [];
  for (const item of replies) {
    const itemErrors = {};
    const judul = String(item.judul || '').trim();
    const pemicu = String(item.pemicu || '').trim();
    const balasan = String(item.balasan || '').trim();

    if (!judul) {
      itemErrors.judul = 'Judul opsi wajib diisi.';
    } else if (judul.length > 100) {
      itemErrors.judul = 'Judul opsi maksimal 100 karakter.';
    }

    const triggers = pemicu
      .split(',')
      .map(token => token.trim())
      .filter(Boolean);

    if (!triggers.length) {
      itemErrors.pemicu = 'Kata kunci pemicu wajib diisi.';
    } else if (pemicu.length > 200) {
      itemErrors.pemicu = 'Kata kunci pemicu maksimal 200 karakter.';
    } else {
      const reserved = triggers.find(token =>
        RESERVED_TRIGGERS.has(token.toUpperCase())
      );
      if (reserved) {
        itemErrors.pemicu = `Kata kunci "${reserved}" adalah perintah bawaan bot dan tidak bisa dipakai.`;
      }
    }

    if (!balasan) {
      itemErrors.balasan = 'Isi balasan wajib diisi.';
    } else if (balasan.length > 5000) {
      itemErrors.balasan = 'Isi balasan maksimal 5000 karakter.';
    }

    const cleaned = cleanErrors(itemErrors);
    if (Object.keys(cleaned).length) errors.opsi_balasan.items[item.id] = cleaned;
  }

  const templates = form.templates || {};
  for (const definition of CHAT_TEMPLATES) {
    const value = String(templates[definition.id] || '').replace(/\r\n/g, '\n');
    if (value.trim().length > 5000) {
      errors.templates[definition.id] = 'Template maksimal 5000 karakter.';
    }
  }

  const messages = [];
  if (errors.zona_waktu) messages.push(errors.zona_waktu);
  if (errors.lokasi.form) messages.push(errors.lokasi.form);
  for (const itemErrors of Object.values(errors.lokasi.items)) {
    messages.push(...Object.values(itemErrors));
  }
  if (errors.jadwal.form) messages.push(errors.jadwal.form);
  for (const itemErrors of Object.values(errors.jadwal.items)) {
    messages.push(...Object.values(itemErrors));
  }
  if (errors.opsi_balasan.form) messages.push(errors.opsi_balasan.form);
  for (const itemErrors of Object.values(errors.opsi_balasan.items)) {
    messages.push(...Object.values(itemErrors));
  }
  messages.push(...Object.values(errors.templates));

  return {
    ...errors,
    hasErrors: messages.length > 0,
    count: messages.length,
    firstError: messages[0] || ''
  };
}
