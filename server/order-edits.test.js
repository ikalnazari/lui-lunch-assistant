import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOrderEdits,
  formatOrderChanges,
  parseOrderEditText
} from './order-edits.js';

function edit(existing, text) {
  return applyOrderEdits(existing, parseOrderEditText(text));
}

test('edit hanya mengganti menu yang cocok dan mempertahankan menu lain', () => {
  const result = edit(
    [
      { menu: 'ayam goreng', qty: 1, catatan: '' },
      { menu: 'es teh', qty: 1, catatan: '' }
    ],
    'nasi ayam goreng'
  );

  assert.deepEqual(result.items, [
    { menu: 'nasi ayam goreng', qty: 1, catatan: '' },
    { menu: 'es teh', qty: 1, catatan: '' }
  ]);
  assert.deepEqual(result.changes, [
    {
      type: 'update',
      before: { menu: 'ayam goreng', qty: 1, catatan: '' },
      after: { menu: 'nasi ayam goreng', qty: 1, catatan: '' }
    }
  ]);
});

test('jumlah lama dipertahankan jika edit tidak menulis jumlah', () => {
  const renamed = edit(
    [
      { menu: 'ayam goreng', qty: 2, catatan: '' },
      { menu: 'es teh', qty: 1, catatan: '' }
    ],
    'nasi ayam goreng'
  );

  assert.equal(renamed.items[0].qty, 2);

  const qtyChanged = edit(renamed.items, 'nasi ayam goreng 4');
  assert.deepEqual(qtyChanged.items[0], {
    menu: 'nasi ayam goreng',
    qty: 4,
    catatan: ''
  });
});

test('menu yang tidak cocok ditambahkan sebagai menu baru', () => {
  const result = edit(
    [{ menu: 'ayam goreng', qty: 1, catatan: '' }],
    'kerupuk 2'
  );

  assert.deepEqual(result.items, [
    { menu: 'ayam goreng', qty: 1, catatan: '' },
    { menu: 'kerupuk', qty: 2, catatan: '' }
  ]);
  assert.deepEqual(result.changes, [
    {
      type: 'add',
      after: { menu: 'kerupuk', qty: 2, catatan: '' }
    }
  ]);
});

test('HAPUS membuang menu dan mendukung beberapa menu sekaligus', () => {
  const result = edit(
    [
      { menu: 'ayam goreng', qty: 1, catatan: '' },
      { menu: 'es teh', qty: 1, catatan: '' },
      { menu: 'kerupuk', qty: 2, catatan: '' }
    ],
    'HAPUS es teh, kerupuk'
  );

  assert.deepEqual(result.items, [
    { menu: 'ayam goreng', qty: 1, catatan: '' }
  ]);
  assert.equal(result.changes.length, 2);
});

test('HAPUS menu yang tidak ada dan menghapus item terakhir ditolak', () => {
  const existing = [{ menu: 'ayam goreng', qty: 1, catatan: '' }];

  assert.throws(
    () => edit(existing, 'HAPUS es teh'),
    /tidak ditemukan/
  );
  assert.throws(
    () => edit(existing, 'HAPUS ayam goreng'),
    /tidak boleh kosong/
  );
  assert.deepEqual(existing, [
    { menu: 'ayam goreng', qty: 1, catatan: '' }
  ]);
});

test('kandidat ganda ditolak dan tidak mengubah apa pun', () => {
  const existing = [
    { menu: 'ayam goreng', qty: 1, catatan: '' },
    { menu: 'ayam bakar', qty: 1, catatan: '' }
  ];

  assert.throws(
    () => edit(existing, 'ayam'),
    /lebih dari satu menu/
  );

  assert.throws(
    () =>
      applyOrderEdits(existing, [
        { type: 'edit', menu: 'nasi ayam goreng', qty: 1, qtyExplicit: false, catatan: '', noteProvided: false },
        { type: 'remove', menu: 'tidak ada' }
      ]),
    /tidak ditemukan/
  );
});

test('kandidat terpanjang yang cocok dipilih saat mengandung beberapa menu', () => {
  const result = edit(
    [
      { menu: 'ayam goreng', qty: 1, catatan: '' },
      { menu: 'ayam goreng pedas', qty: 2, catatan: '' },
      { menu: 'es teh', qty: 1, catatan: '' }
    ],
    'nasi ayam goreng pedas'
  );

  assert.deepEqual(result.items, [
    { menu: 'ayam goreng', qty: 1, catatan: '' },
    { menu: 'nasi ayam goreng pedas', qty: 2, catatan: '' },
    { menu: 'es teh', qty: 1, catatan: '' }
  ]);
});

test('catatan dipertahankan jika tidak ditulis dan bisa diubah lewat edit', () => {
  const existing = [
    { menu: 'ayam goreng', qty: 1, catatan: 'tanpa sambal' },
    { menu: 'es teh', qty: 1, catatan: '' }
  ];

  const renamed = edit(existing, 'nasi ayam goreng');
  assert.equal(renamed.items[0].catatan, 'tanpa sambal');

  const noted = edit(existing, 'ayam goreng 2 | pedas');
  assert.deepEqual(noted.items[0], {
    menu: 'ayam goreng',
    qty: 2,
    catatan: 'pedas'
  });
});

test('beberapa operasi edit dan hapus dalam satu pesan dijalankan berurutan', () => {
  const result = edit(
    [
      { menu: 'ayam goreng', qty: 1, catatan: '' },
      { menu: 'es teh', qty: 1, catatan: '' }
    ],
    'nasi ayam goreng 3\nHAPUS es teh\nkerupuk'
  );

  assert.deepEqual(result.items, [
    { menu: 'nasi ayam goreng', qty: 3, catatan: '' },
    { menu: 'kerupuk', qty: 1, catatan: '' }
  ]);
  assert.match(formatOrderChanges(result.changes), /ayam goreng → nasi ayam goreng/);
  assert.match(formatOrderChanges(result.changes), /Hapus: es teh/);
  assert.match(formatOrderChanges(result.changes), /Tambah: kerupuk/);
});

test('edit tanpa perubahan nyata tidak menghasilkan catatan perubahan', () => {
  const result = edit(
    [{ menu: 'es teh', qty: 1, catatan: '' }],
    'es teh'
  );

  assert.deepEqual(result.items, [
    { menu: 'es teh', qty: 1, catatan: '' }
  ]);
  assert.deepEqual(result.changes, []);
});

test('perintah HAPUS tanpa nama menu ditolak', () => {
  assert.throws(() => parseOrderEditText('HAPUS'), /contoh: HAPUS es teh/);
});
