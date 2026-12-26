import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOrderItemsFromText } from './order-parser.js';

test('menu tanpa jumlah dihitung 1', () => {
  assert.deepEqual(
    parseOrderItemsFromText('nasi goreng pedas\nes teh'),
    [
      { menu: 'nasi goreng pedas', qty: 1, catatan: '' },
      { menu: 'es teh', qty: 1, catatan: '' }
    ]
  );
});

test('jumlah bisa ditulis di belakang, depan, atau dengan x', () => {
  assert.deepEqual(
    parseOrderItemsFromText(
      [
        'nasi goreng pedas 2',
        '2 es teh',
        'ayam geprek 3x',
        'tempe x2',
        'sayur 2 porsi'
      ].join('\n')
    ),
    [
      { menu: 'nasi goreng pedas', qty: 2, catatan: '' },
      { menu: 'es teh', qty: 2, catatan: '' },
      { menu: 'ayam geprek', qty: 3, catatan: '' },
      { menu: 'tempe', qty: 2, catatan: '' },
      { menu: 'sayur', qty: 2, catatan: '' }
    ]
  );
});

test('satu baris dengan koma, dan, sama, atau plus tetap terbaca', () => {
  assert.deepEqual(
    parseOrderItemsFromText(
      [
        'nasi goreng 2, es teh',
        'ayam geprek dan air putih 1',
        'soto 2 sama kerupuk',
        'mie ayam + teh manis'
      ].join('\n')
    ),
    [
      { menu: 'nasi goreng', qty: 2, catatan: '' },
      { menu: 'es teh', qty: 1, catatan: '' },
      { menu: 'ayam geprek', qty: 1, catatan: '' },
      { menu: 'air putih', qty: 1, catatan: '' },
      { menu: 'soto', qty: 2, catatan: '' },
      { menu: 'kerupuk', qty: 1, catatan: '' },
      { menu: 'mie ayam', qty: 1, catatan: '' },
      { menu: 'teh manis', qty: 1, catatan: '' }
    ]
  );
});

test('kalimat pesanan biasa tanpa pemisah tetap terbaca', () => {
  assert.deepEqual(
    parseOrderItemsFromText('saya mau pesan nasi goreng pedas 2 dan es teh'),
    [
      { menu: 'nasi goreng pedas', qty: 2, catatan: '' },
      { menu: 'es teh', qty: 1, catatan: '' }
    ]
  );
  assert.deepEqual(parseOrderItemsFromText('tolong pesan mie ayam'), [
    { menu: 'mie ayam', qty: 1, catatan: '' }
  ]);
});

test('beberapa menu berjumlah dalam satu baris tanpa pemisah', () => {
  assert.deepEqual(
    parseOrderItemsFromText('nasi goreng pedas 2 es teh 1'),
    [
      { menu: 'nasi goreng pedas', qty: 2, catatan: '' },
      { menu: 'es teh', qty: 1, catatan: '' }
    ]
  );
  assert.deepEqual(parseOrderItemsFromText('nasi goreng 2 es teh'), [
    { menu: 'nasi goreng', qty: 2, catatan: '' },
    { menu: 'es teh', qty: 1, catatan: '' }
  ]);
});

test('catatan tetap dipertahankan dan angka di catatan diabaikan', () => {
  assert.deepEqual(
    parseOrderItemsFromText('nasi goreng 2 | tanpa sambal, pakai 2 telur'),
    [
      {
        menu: 'nasi goreng',
        qty: 2,
        catatan: 'tanpa sambal, pakai 2 telur'
      }
    ]
  );
});

test('pemisah baris, titik koma, CRLF, dan penomoran list didukung', () => {
  assert.deepEqual(
    parseOrderItemsFromText('1. nasi goreng 2\r\n2) es teh; - kerupuk'),
    [
      { menu: 'nasi goreng', qty: 2, catatan: '' },
      { menu: 'es teh', qty: 1, catatan: '' },
      { menu: 'kerupuk', qty: 1, catatan: '' }
    ]
  );
});

test('jumlah tidak valid ditolak', () => {
  assert.throws(
    () => parseOrderItemsFromText('nasi goreng 0'),
    /Jumlah harus 1 sampai 10/
  );
  assert.throws(
    () => parseOrderItemsFromText('nasi goreng 11'),
    /Jumlah harus 1 sampai 10/
  );
});

test('pesanan kosong dan menu kosong ditolak', () => {
  assert.throws(() => parseOrderItemsFromText('   '), /masih kosong/);
  assert.throws(() => parseOrderItemsFromText('2'), /Nama menu kosong/);
  assert.throws(() => parseOrderItemsFromText('| pedas'), /Nama menu kosong/);
});

test('maksimal 20 item per pesan', () => {
  assert.throws(
    () =>
      parseOrderItemsFromText(
        Array.from({ length: 21 }, () => 'menu').join('\n')
      ),
    /Maksimal 20 item/
  );
  assert.equal(
    parseOrderItemsFromText(
      Array.from({ length: 20 }, () => 'menu').join('\n')
    ).length,
    20
  );
});
