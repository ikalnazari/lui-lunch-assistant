import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSettingsUpdates,
  findCustomReply,
  normalizeStoredSettings,
  orderingStatus,
  toPublicSettings
} from './settings.js';
import { DEFAULT_CHAT_TEMPLATES } from '../src/shared/chatTemplates.js';
import { validateSettingsForm } from '../src/shared/validateSettings.js';

test('pengaturan lama dibaca sebagai template, lokasi, dan jadwal dengan default', () => {
  const settings = normalizeStoredSettings({
    jam_tutup_pesanan: '13:00',
    lokasi_pengambilan: 'longe',
    template_sambutan: 'Halo {{jam_tutup}}'
  });

  assert.equal(settings.templates.sambutan, 'Halo {{jam_tutup}}');
  assert.equal(settings.templates.ping, DEFAULT_CHAT_TEMPLATES.ping);
  assert.equal(settings.lokasi[0].nama, 'longe');
  assert.equal(settings.jadwal[0].jam_buka, '00:00');
  assert.equal(settings.jadwal[0].jam_tutup, '13:00');
  assert.equal(settings.lokasiPengambilan, 'longe');
});

test('jadwal aktif menentukan buka tutup pemesanan', () => {
  const settings = normalizeStoredSettings({
    jadwal_pemesanan_list: JSON.stringify([
      { id: 'pagi', judul: 'Pagi', jam_buka: '08:00', jam_tutup: '10:00', aktif: true },
      { id: 'siang', judul: 'Siang', jam_buka: '11:00', jam_tutup: '13:00', aktif: true },
      { id: 'nonaktif', judul: 'Mati', jam_buka: '14:00', jam_tutup: '15:00', aktif: false }
    ])
  });

  assert.equal(orderingStatus(settings, 9 * 60).open, true);
  assert.equal(orderingStatus(settings, 10 * 60).open, false);
  assert.equal(orderingStatus(settings, 12 * 60).open, true);
  assert.equal(orderingStatus(settings, 14 * 60).open, false);
});

test('semua jadwal nonaktif menutup pemesanan sepanjang hari', () => {
  const settings = normalizeStoredSettings({
    jadwal_pemesanan_list: JSON.stringify([
      { id: 'pagi', judul: 'Pagi', jam_buka: '08:00', jam_tutup: '10:00', aktif: false }
    ])
  });

  assert.equal(orderingStatus(settings, 9 * 60).open, false);
});

test('lokasi aktif digabung pada placeholder lokasi', () => {
  const settings = normalizeStoredSettings({
    lokasi_pengambilan_list: JSON.stringify([
      { id: 'a', nama: 'Longe', keterangan: '', aktif: true },
      { id: 'b', nama: 'Kantin', keterangan: '', aktif: true },
      { id: 'c', nama: 'Lantai 3', keterangan: '', aktif: false }
    ])
  });

  assert.equal(settings.lokasiPengambilan, 'Longe, Kantin');
});

test('opsi balasan cocok tanpa peduli huruf besar kecil', () => {
  const settings = normalizeStoredSettings({
    opsi_balasan_list: JSON.stringify([
      {
        id: 'menu',
        judul: 'Info menu',
        pemicu: 'menu, daftar menu',
        balasan: 'Menu hari ini',
        aktif: true
      },
      {
        id: 'off',
        judul: 'Nonaktif',
        pemicu: 'promo',
        balasan: 'Promo',
        aktif: false
      }
    ])
  });

  assert.equal(findCustomReply(settings, 'Info MENU dong')?.id, 'menu');
  assert.equal(findCustomReply(settings, 'promo'), null);
  assert.equal(findCustomReply(settings, 'halo'), null);
});

test('simpan pengaturan memvalidasi jadwal, lokasi, dan opsi balasan', () => {
  const updates = buildSettingsUpdates({
    templates: { ping: 'Pong baru' },
    lokasi: [
      { id: 'a', nama: 'Longe', keterangan: '', aktif: true },
      { id: 'b', nama: 'Kantin', keterangan: '', aktif: true }
    ],
    jadwal: [
      { id: 's1', judul: 'Makan siang', jam_buka: '8:00', jam_tutup: '13:00', aktif: true }
    ],
    opsi_balasan: [
      { id: 'o1', judul: 'Katalog', pemicu: 'katalog', balasan: 'Halo {{nama}}', aktif: true }
    ]
  });

  assert.equal(updates.template_ping, 'Pong baru');
  assert.equal(updates.jam_tutup_pesanan, '13:00');
  assert.equal(updates.lokasi_pengambilan, 'Longe, Kantin');
  assert.equal(JSON.parse(updates.jadwal_pemesanan_list)[0].jam_buka, '08:00');
  assert.equal(JSON.parse(updates.opsi_balasan_list)[0].pemicu, 'katalog');
});

test('kata kunci perintah bawaan ditolak', () => {
  assert.throws(
    () =>
      buildSettingsUpdates({
        opsi_balasan: [
          { id: 'o1', judul: 'Bentrok', pemicu: 'BATAL', balasan: 'x', aktif: true }
        ]
      }),
    /perintah bawaan/
  );
});

test('jam tutup harus setelah jam buka', () => {
  assert.throws(
    () =>
      buildSettingsUpdates({
        jadwal: [
          { id: 's1', judul: 'Salah', jam_buka: '13:00', jam_tutup: '12:00', aktif: true }
        ]
      }),
    /setelah jam buka/
  );
});

test('minimal satu lokasi aktif', () => {
  assert.throws(
    () =>
      buildSettingsUpdates({
        lokasi: [
          { id: 'a', nama: 'Longe', keterangan: '', aktif: false }
        ]
      }),
    /Minimal satu lokasi/
  );
});

test('zona waktu bisa disimpan dan hanya menerima pilihan yang valid', () => {
  assert.equal(
    buildSettingsUpdates({ zona_waktu: 'Asia/Makassar' }).zona_waktu,
    'Asia/Makassar'
  );
  assert.throws(
    () => buildSettingsUpdates({ zona_waktu: 'Mars/Olympus' }),
    /Zona waktu tidak valid/
  );
});

test('validasi frontend menangkap lokasi, jadwal, dan opsi balasan yang salah', () => {
  const result = validateSettingsForm({
    zona_waktu: 'Asia/Jakarta',
    lokasi: [{ id: 'a', nama: '', keterangan: '', aktif: false }],
    jadwal: [
      { id: 's1', judul: 'Salah', jam_buka: '13:00', jam_tutup: '12:00', aktif: true }
    ],
    opsi_balasan: [
      { id: 'o1', judul: '', pemicu: 'BATAL', balasan: '', aktif: true }
    ],
    templates: {}
  });

  assert.equal(result.hasErrors, true);
  assert.ok(result.lokasi.items.a.nama);
  assert.ok(result.lokasi.form);
  assert.ok(result.jadwal.items.s1.jam_tutup);
  assert.ok(result.opsi_balasan.items.o1.judul);
  assert.ok(result.opsi_balasan.items.o1.pemicu);
  assert.ok(result.opsi_balasan.items.o1.balasan);
});

test('toPublicSettings mengembalikan bentuk terstruktur', () => {
  const publicSettings = toPublicSettings({ jam_pengingat: '08:00' });

  assert.equal(publicSettings.jam_pengingat, '08:00');
  assert.ok(publicSettings.templates.sambutan);
  assert.ok(Array.isArray(publicSettings.lokasi));
  assert.ok(Array.isArray(publicSettings.jadwal));
  assert.ok(Array.isArray(publicSettings.opsi_balasan));
});
