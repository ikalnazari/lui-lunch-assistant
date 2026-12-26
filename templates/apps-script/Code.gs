/**
 * LUI Lunch Assistant — Google Apps Script API
 *
 * Endpoint baca:
 *   GET ?key=...&action=health
 *   GET ?key=...&action=employees
 *   GET ?key=...&action=attendance
 *   GET ?key=...&action=orders
 *   GET ?key=...&action=transactions
 *   GET ?key=...&action=settings
 *
 * Endpoint tulis:
 *   POST ?key=...&action=create_order      { nama, nomorWhatsApp, items, waMessageId }
 *   POST ?key=...&action=add_order_items   { id, items }
 *   POST ?key=...&action=cancel_order      { id }
 *   POST ?key=...&action=set_order_price   { id, harga }
 *   POST ?key=...&action=orders_complete   { id }
 *   POST ?key=...&action=deposit           { nama, nominal, metode, bukti }
 *   POST ?key=...&action=mark_welcomed     { nama }
 *   POST ?key=...&action=mark_reminded     { nama, tanggal }
 *   POST ?key=...&action=save_settings     { ...pengaturan }
 *   POST ?key=...&action=create_employee   { nama, nomorWhatsApp }
 *   POST ?key=...&action=update_employee   { id, nama, nomorWhatsApp }
 *
 * Script ini harus terikat (bound) ke spreadsheet yang memiliki sheet:
 *   Karyawan, Kehadiran, Pesanan
 *
 * API key disimpan di Project Settings -> Script Properties dengan nama: API_KEY
 */

function doGet(e) {
  try {
    if (!isAuthorized_(e)) {
      return json_({ success: false, message: 'API key tidak valid.' });
    }

    const action = String(
      (e && e.parameter && e.parameter.action) || ''
    ).trim();

    switch (action) {
      case 'health':
        return json_({
          success: true,
          message: 'LUI Lunch Assistant API aktif.'
        });

      case 'employees': {
        const karyawan = getEmployees_();
        return json_({
          success: true,
          totalKaryawan: karyawan.length,
          karyawan
        });
      }

      case 'attendance':
        return json_({
          success: true,
          kehadiran: getAttendance_()
        });

      case 'orders':
        return json_({
          success: true,
          pesanan: getOrders_()
        });

      case 'transactions':
        return json_({
          success: true,
          transaksi: getTransactions_()
        });

      case 'settings':
        return json_({
          success: true,
          pengaturan: getSettings_()
        });

      default:
        return json_({
          success: false,
          message: 'Action tidak dikenal.'
        });
    }
  } catch (error) {
    console.error(error);
    return json_({
      success: false,
      message: error.message || 'Terjadi kesalahan di Apps Script.'
    });
  }
}

function doPost(e) {
  try {
    if (!isAuthorized_(e)) {
      return json_({ success: false, message: 'API key tidak valid.' });
    }

    const action = String(
      (e && e.parameter && e.parameter.action) || ''
    ).trim();

    let body = {};
    try {
      body = JSON.parse(
        (e && e.postData && e.postData.contents) || '{}'
      );
    } catch (error) {
      return json_({ success: false, message: 'Format JSON tidak valid.' });
    }

    switch (action) {
      case 'create_order':
        return json_(createOrder_(body));

      case 'add_order_items':
        return json_(addOrderItems_(body));

      case 'cancel_order':
        return json_(cancelOrder_(body));

      case 'set_order_price':
        return json_(setOrderPrice_(body));

      case 'orders_complete':
        return json_(completeOrder_(body));

      case 'deposit':
        return json_(deposit_(body));

      case 'mark_welcomed':
        return json_(markWelcomed_(body));

      case 'mark_reminded':
        return json_(markReminded_(body));

      case 'save_settings':
        return json_(saveSettings_(body));

      case 'create_employee':
        return json_(createEmployee_(body));

      case 'update_employee':
        return json_(updateEmployee_(body));

      default:
        return json_({
          success: false,
          message: 'Action tidak dikenal.'
        });
    }
  } catch (error) {
    console.error(error);
    return json_({
      success: false,
      message: error.message || 'Terjadi kesalahan di Apps Script.'
    });
  }
}

function isAuthorized_(e) {
  const expected = PropertiesService
    .getScriptProperties()
    .getProperty('API_KEY');
  const provided = String(
    (e && e.parameter && e.parameter.key) || ''
  );

  return Boolean(expected) && provided === expected;
}

function json_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSpreadsheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();

  if (!spreadsheet) {
    throw new Error(
      'Spreadsheet tidak ditemukan. Pastikan script terikat ke spreadsheet.'
    );
  }

  return spreadsheet;
}

function getSheet_(name) {
  const sheet = getSpreadsheet_().getSheetByName(name);

  if (!sheet) {
    throw new Error('Sheet "' + name + '" tidak ditemukan.');
  }

  return sheet;
}

function readObjects_(sheetName) {
  const sheet = getSheet_(sheetName);
  const values = sheet.getDataRange().getValues();

  if (values.length < 2) return [];

  const headers = values[0].map(function (header) {
    return String(header || '').trim();
  });

  const objects = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const hasValue = row.some(function (cell) {
      return cell !== '' && cell !== null && cell !== undefined;
    });

    if (!hasValue) continue;

    const object = {};

    headers.forEach(function (header, index) {
      if (header) object[header] = row[index];
    });

    objects.push(object);
  }

  return objects;
}

function ensureEmployeeHeaders_() {
  const sheet = getSheet_('Karyawan');
  const requiredHeaders = ['Disambut', 'Pengingat Terakhir'];
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet
    .getRange(1, 1, 1, lastColumn)
    .getValues()[0]
    .map(function (header) {
      return String(header || '').trim();
    });

  let nextColumn = lastColumn + 1;

  requiredHeaders.forEach(function (headerName) {
    if (headers.indexOf(headerName) !== -1) return;

    sheet
      .getRange(1, nextColumn)
      .setValue(headerName)
      .setFontWeight('bold')
      .setBackground('#1F4E78')
      .setFontColor('#FFFFFF');
    sheet.setColumnWidth(
      nextColumn,
      headerName === 'Disambut' ? 140 : 170
    );

    headers.push(headerName);
    nextColumn += 1;
  });

  return sheet;
}

function getDefaultSettings_() {
  return {
    jam_tutup_pesanan: '13:00',
    zona_waktu: 'Asia/Jakarta',
    auto_welcome: 'true',
    jam_pengingat: '08:00',
    auto_pengingat: 'true',
    lokasi_pengambilan: 'longe',
    template_sambutan:
      '📢 *Bot Pemesanan Makan Siang LUI*\n\n' +
      'Halo Bapak/Ibu,\n\n' +
      'Pemesanan makan siang sekarang dapat dilakukan melalui WhatsApp bot di nomor ini.\n\n' +
      'Cara pesan:\n' +
      '1. Langsung tulis pesanan seperti biasa, contoh: "nasi goreng pedas 2, es teh"\n' +
      '2. Jumlah tidak wajib—kalau tidak ditulis dihitung 1\n' +
      '3. Cek ringkasan, lalu ketik *EDIT*, *BATAL*, atau *GAS* untuk menyimpan\n\n' +
      'Perintah lain:\n' +
      '• *SALDO* — cek saldo\n' +
      '• *PESANAN* — lihat pesanan hari ini\n' +
      '• *BATAL* — batalkan pesanan\n' +
      '• *BANTU* — panduan lengkap\n\n' +
      'Pemesanan ditutup pukul *{{jam_tutup}} WIB*.\n\n' +
      'Terima kasih.',
    template_pengingat:
      '🍱 *Pemesanan Makan Siang LUI*\n\n' +
      'Pemesanan makan siang hari ini sudah dibuka.\n' +
      'Langsung balas chat ini dengan pesanan kamu, contoh:\n' +
      'nasi goreng pedas 2, es teh\n' +
      'Jumlah tidak wajib—kalau tidak ditulis, dihitung 1.\n' +
      'Pemesanan ditutup pukul *{{jam_tutup}} WIB*.\n\n' +
      '• *SALDO* — cek saldo\n' +
      '• *PESANAN* — lihat pesanan hari ini\n' +
      '• *BANTU* — panduan lengkap',
    template_pesanan_selesai:
      '✅ *Pesanan Siap Diambil*\n\n' +
      'Halo {{nama}}, pesanan makan siang kamu sudah selesai dan bisa diambil di *{{lokasi}}*.\n\n' +
      '{{pesanan}}\n\n' +
      '*Total harga:* {{harga}}\n' +
      '*Sisa saldo:* {{sisa_saldo}}\n\n' +
      'Terima kasih.',
    template_saldo_kurang:
      '⚠️ *Saldo Tidak Cukup*\n\n' +
      'Halo {{nama}}, pesanan kamu belum bisa diproses karena saldo kurang *{{kekurangan}}*.\n\n' +
      '*Total harga:* {{harga}}\n' +
      '*Saldo kamu:* {{saldo}}\n\n' +
      'Silakan top up ke admin terlebih dahulu.',
    lokasi_pengambilan_list: '',
    jadwal_pemesanan_list: '',
    opsi_balasan_list: '[]'
  };
}

function ensureSettingsSheet_() {
  const spreadsheet = getSpreadsheet_();
  let sheet = spreadsheet.getSheetByName('Pengaturan');

  if (!sheet) {
    sheet = spreadsheet.insertSheet('Pengaturan');
    sheet.getRange(1, 1, 1, 2).setValues([['Kunci', 'Nilai']]);
    sheet
      .getRange(1, 1, 1, 2)
      .setFontWeight('bold')
      .setBackground('#1F4E78')
      .setFontColor('#FFFFFF');
    sheet.setColumnWidth(1, 200);
    sheet.setColumnWidth(2, 420);
  }

  const defaultsObject = getDefaultSettings_();
  const defaults = Object.keys(defaultsObject).map(function (key) {
    return [key, defaultsObject[key]];
  });

  const values = sheet.getDataRange().getValues();
  const existingKeys = {};

  for (let i = 1; i < values.length; i++) {
    const key = String(values[i][0] || '').trim();
    if (key) existingKeys[key] = true;
  }

  const missing = defaults.filter(function (pair) {
    return !existingKeys[pair[0]];
  });

  if (missing.length) {
    const startRow = Math.max(sheet.getLastRow(), 1) + 1;
    const range = sheet.getRange(startRow, 2, missing.length, 1);
    range.setNumberFormat('@');
    sheet.getRange(startRow, 1, missing.length, 2).setValues(missing);
  }

  return sheet;
}

function getSettings_() {
  ensureSettingsSheet_();

  const settings = getDefaultSettings_();

  readObjects_('Pengaturan').forEach(function (row) {
    const key = asText_(row['Kunci']);
    if (!key) return;

    settings[key] =
      key === 'jam_tutup_pesanan' || key === 'jam_pengingat'
        ? asTimeHHMM_(row['Nilai'])
        : asText_(row['Nilai']);
  });

  return settings;
}

function saveSettings_(body) {
  const allowedKeys = [
    'jam_tutup_pesanan',
    'zona_waktu',
    'auto_welcome',
    'jam_pengingat',
    'auto_pengingat',
    'lokasi_pengambilan',
    'lokasi_pengambilan_list',
    'jadwal_pemesanan_list',
    'opsi_balasan_list'
  ];
  const updates = {};
  const keysToSave = Object.keys(body || {}).filter(function (key) {
    return (
      allowedKeys.indexOf(key) >= 0 ||
      key.indexOf('template_') === 0
    );
  });

  keysToSave.forEach(function (key) {
    const value = body[key];

    if (key === 'jam_tutup_pesanan' || key === 'jam_pengingat') {
      const raw = asText_(value);

      if (!raw) {
        updates[key] = '';
        return;
      }

      const match = raw.match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/);
      if (!match) {
        throw new Error('Format ' + key + ' harus HH:mm.');
      }

      updates[key] =
        String(match[1]).padStart(2, '0') + ':' + match[2];
      return;
    }

    if (key === 'auto_welcome' || key === 'auto_pengingat') {
      const text =
        value === true
          ? 'true'
          : value === false
            ? 'false'
            : asText_(value).toLowerCase();

      if (text !== 'true' && text !== 'false') {
        throw new Error('Nilai ' + key + ' harus true atau false.');
      }

      updates[key] = text;
      return;
    }

    if (key === 'zona_waktu') {
      updates[key] = asText_(value) || 'Asia/Jakarta';
      return;
    }

    if (key === 'lokasi_pengambilan') {
      updates[key] = asText_(value).slice(0, 160) || 'longe';
      return;
    }

    if (
      key === 'lokasi_pengambilan_list' ||
      key === 'jadwal_pemesanan_list' ||
      key === 'opsi_balasan_list'
    ) {
      const text = String(value === null || value === undefined ? '' : value).trim();
      if (text.length > 45000) {
        throw new Error('Data pengaturan ' + key + ' terlalu besar.');
      }
      if (text) {
        try {
          JSON.parse(text);
        } catch (error) {
          throw new Error('Format JSON untuk ' + key + ' tidak valid.');
        }
      }
      updates[key] = text;
      return;
    }

    if (key.indexOf('template_') === 0) {
      const text = String(value === null || value === undefined ? '' : value)
        .replace(/\r\n/g, '\n')
        .trim();

      if (text.length > 5000) {
        throw new Error('Template ' + key + ' terlalu panjang (maks 5000 karakter).');
      }

      updates[key] = text;
    }
  });

  if (!Object.keys(updates).length) {
    throw new Error('Tidak ada pengaturan yang diubah.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = ensureSettingsSheet_();
    const values = sheet.getDataRange().getValues();

    if (!values.length) {
      throw new Error('Sheet Pengaturan tidak memiliki header.');
    }

    const headers = values[0].map(function (header) {
      return String(header || '').trim();
    });
    const keyIndex = headers.indexOf('Kunci');
    const valueIndex = headers.indexOf('Nilai');

    if (keyIndex < 0 || valueIndex < 0) {
      throw new Error(
        'Kolom Kunci atau Nilai tidak ditemukan di sheet Pengaturan.'
      );
    }

    const width = Math.max(headers.length, valueIndex + 1, keyIndex + 1);
    const rows = values.slice(1).map(function (row) {
      const copy = row.slice();
      while (copy.length < width) copy.push('');
      return copy;
    });
    const rowByKey = {};

    rows.forEach(function (row, index) {
      const key = asText_(row[keyIndex]);
      if (key && !Object.prototype.hasOwnProperty.call(rowByKey, key)) {
        rowByKey[key] = index;
      }
    });

    Object.keys(updates).forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(rowByKey, key)) {
        rows[rowByKey[key]][valueIndex] = updates[key];
        return;
      }

      const newRow = [];
      while (newRow.length < width) newRow.push('');
      newRow[keyIndex] = key;
      newRow[valueIndex] = updates[key];
      rowByKey[key] = rows.length;
      rows.push(newRow);
    });

    if (rows.length) {
      sheet.getRange(2, valueIndex + 1, rows.length, 1).setNumberFormat('@');
      sheet.getRange(2, 1, rows.length, width).setValues(rows);
    }

    const settings = getDefaultSettings_();
    rows.forEach(function (row) {
      const key = asText_(row[keyIndex]);
      if (!key) return;
      settings[key] =
        key === 'jam_tutup_pesanan' || key === 'jam_pengingat'
          ? asTimeHHMM_(row[valueIndex])
          : asText_(row[valueIndex]);
    });

    return {
      success: true,
      message: 'Pengaturan berhasil disimpan.',
      pengaturan: settings
    };
  } finally {
    lock.releaseLock();
  }
}

function timezone_() {
  try {
    return getSpreadsheet_().getSpreadsheetTimeZone();
  } catch (error) {
    return Session.getScriptTimeZone();
  }
}

function asText_(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

function asNumber_(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function normalizePhone_(value) {
  let digits = asText_(value).replace(/\D/g, '');

  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  }

  return digits;
}

function formatDateTime_(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return Utilities.formatDate(value, timezone_(), 'yyyy-MM-dd HH:mm');
  }

  return asText_(value);
}

function formatDateOnly_(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return Utilities.formatDate(value, timezone_(), 'yyyy-MM-dd');
  }

  return asText_(value);
}

function asTimeHHMM_(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return Utilities.formatDate(value, timezone_(), 'HH:mm');
  }

  return asText_(value);
}

function asDateTimeText_(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return Utilities.formatDate(value, timezone_(), 'yyyy-MM-dd HH:mm');
  }

  return asText_(value);
}

function getEmployees_() {
  ensureEmployeeHeaders_();

  return readObjects_('Karyawan')
    .map(function (row) {
      return {
        id: asNumber_(row['ID']),
        nama: asText_(row['Nama']),
        saldo: asNumber_(row['Saldo (Rp)']),
        nomorWhatsApp: normalizePhone_(row['Nomor WhatsApp']),
        disambut: asDateTimeText_(row['Disambut']),
        pengingatTerakhir: formatDateOnly_(row['Pengingat Terakhir'])
      };
    })
    .filter(function (item) {
      return Boolean(item.nama);
    });
}

function getAttendance_() {
  const byName = {};

  readObjects_('Kehadiran').forEach(function (row) {
    const nama = asText_(row['Nama']);
    const status = asText_(row['Status']);

    if (nama && status) {
      byName[nama] = status;
    }
  });

  return Object.keys(byName).map(function (nama) {
    return {
      nama: nama,
      status: byName[nama]
    };
  });
}

function orderDateKey_(row) {
  const tanggal = formatDateOnly_(row['Tanggal']);
  if (tanggal) return tanggal;

  const waktu = formatDateTime_(row['Waktu']);
  return waktu ? waktu.slice(0, 10) : '';
}

function toOrder_(row) {
  return {
    id: asNumber_(row['ID']),
    nama: asText_(row['Nama']),
    pesanan: asText_(row['Pesanan']),
    status: asText_(row['Status']) || 'Menunggu harga',
    harga: asNumber_(row['Harga (Rp)']),
    waktu: formatDateTime_(row['Waktu']),
    tanggal: orderDateKey_(row)
  };
}

function createEmployee_(body) {
  const nama = asText_(body.nama);
  const phone = normalizePhone_(body.nomorWhatsApp);

  if (!nama) throw new Error('Nama karyawan wajib diisi.');
  if (!/^62[0-9]{8,13}$/.test(phone)) {
    throw new Error('Nomor WhatsApp tidak valid. Gunakan format 628xxxxxxxxxx.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    ensureEmployeeHeaders_();

    const sheet = getSheet_('Karyawan');
    const employees = readObjects_('Karyawan');
    const loweredName = nama.toLowerCase();

    if (
      employees.some(function (employee) {
        return asText_(employee['Nama']).toLowerCase() === loweredName;
      })
    ) {
      throw new Error('Nama karyawan sudah terdaftar.');
    }

    if (
      employees.some(function (employee) {
        return normalizePhone_(employee['Nomor WhatsApp']) === phone;
      })
    ) {
      throw new Error('Nomor WhatsApp sudah dipakai karyawan lain.');
    }

    const id = nextId_(employees);

    appendRowByHeaders_(sheet, {
      'ID': id,
      'Nama': nama,
      'Nomor WhatsApp': phone,
      'Saldo (Rp)': 0,
      'Disambut': '',
      'Pengingat Terakhir': ''
    });

    const phoneColumn = findColumnNumber_(sheet, 'Nomor WhatsApp');
    const newRow = sheet.getLastRow();
    sheet.getRange(newRow, phoneColumn).setNumberFormat('@').setValue(phone);

    return {
      success: true,
      message: 'Karyawan berhasil ditambahkan.',
      employee: {
        id: id,
        nama: nama,
        nomorWhatsApp: phone,
        saldo: 0,
        disambut: '',
        pengingatTerakhir: ''
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function updateEmployee_(body) {
  const id = asNumber_(body.id);
  const nama = asText_(body.nama);
  const phone = normalizePhone_(body.nomorWhatsApp);

  if (!Number.isInteger(id) || id < 1) {
    throw new Error('ID karyawan tidak valid.');
  }
  if (!nama) throw new Error('Nama karyawan wajib diisi.');
  if (!/^62[0-9]{8,13}$/.test(phone)) {
    throw new Error('Nomor WhatsApp tidak valid. Gunakan format 628xxxxxxxxxx.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    ensureEmployeeHeaders_();

    const sheet = getSheet_('Karyawan');
    const employees = readObjects_('Karyawan');
    const employee = employees.find(function (item) {
      return asNumber_(item['ID']) === id;
    });

    if (!employee) throw new Error('Karyawan tidak ditemukan.');

    const oldName = asText_(employee['Nama']);
    const loweredName = nama.toLowerCase();

    if (
      employees.some(function (item) {
        return (
          asNumber_(item['ID']) !== id &&
          asText_(item['Nama']).toLowerCase() === loweredName
        );
      })
    ) {
      throw new Error('Nama karyawan sudah terdaftar.');
    }

    if (
      employees.some(function (item) {
        return (
          asNumber_(item['ID']) !== id &&
          normalizePhone_(item['Nomor WhatsApp']) === phone
        );
      })
    ) {
      throw new Error('Nomor WhatsApp sudah dipakai karyawan lain.');
    }

    if (oldName !== nama) {
      const hasHistory = ['Pesanan', 'Log Deposit', 'Log Pemakaian'].some(
        function (sheetName) {
          return readObjects_(sheetName).some(function (row) {
            return asText_(row['Nama']) === oldName;
          });
        }
      );

      if (hasHistory) {
        throw new Error(
          'Nama tidak bisa diubah karena karyawan sudah memiliki riwayat transaksi.'
        );
      }
    }

    const rowNumber = findRowNumberByValue_(sheet, 'ID', String(id));
    if (rowNumber < 1) throw new Error('Baris karyawan tidak ditemukan.');

    sheet
      .getRange(rowNumber, findColumnNumber_(sheet, 'Nama'))
      .setValue(nama);
    sheet
      .getRange(rowNumber, findColumnNumber_(sheet, 'Nomor WhatsApp'))
      .setNumberFormat('@')
      .setValue(phone);

    return {
      success: true,
      message: 'Data karyawan berhasil diperbarui.'
    };
  } finally {
    lock.releaseLock();
  }
}

function getOrders_() {
  return readObjects_('Pesanan')
    .map(toOrder_)
    .filter(function (item) {
      return (
        item.id > 0 &&
        item.nama &&
        item.pesanan &&
        item.status !== 'Dibatalkan'
      );
    });
}

function normalizeOrderItems_(items) {
  if (!Array.isArray(items)) return [];

  return items
    .map(function (item) {
      return {
        menu: asText_(item && item.menu),
        qty: Math.floor(Number(item && item.qty)),
        catatan: asText_(item && item.catatan)
      };
    })
    .filter(function (item) {
      return (
        item.menu &&
        Number.isFinite(item.qty) &&
        item.qty >= 1 &&
        item.qty <= 50
      );
    });
}

function formatOrderItems_(items, startNumber) {
  const start = startNumber || 1;

  return items
    .map(function (item, index) {
      let line = (start + index) + '. ' + item.qty + 'x ' + item.menu;

      if (item.catatan) {
        line += ' — Catatan: ' + item.catatan;
      }

      return line;
    })
    .join('\n');
}

function appendRowByHeaders_(sheet, data) {
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet
    .getRange(1, 1, 1, lastColumn)
    .getValues()[0]
    .map(function (header) {
      return String(header || '').trim();
    });

  const row = headers.map(function (header) {
    return Object.prototype.hasOwnProperty.call(data, header)
      ? data[header]
      : '';
  });

  sheet.appendRow(row);
}

function findOrderRowNumber_(sheet, id) {
  const lastRow = sheet.getLastRow();
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const values = sheet
    .getRange(1, 1, lastRow, lastColumn)
    .getValues();

  const headers = values[0].map(function (header) {
    return String(header || '').trim();
  });
  const idColumn = headers.indexOf('ID');

  if (idColumn < 0) {
    throw new Error('Kolom ID tidak ditemukan di sheet Pesanan.');
  }

  for (let rowIndex = 1; rowIndex < values.length; rowIndex++) {
    if (asNumber_(values[rowIndex][idColumn]) === id) {
      return rowIndex + 1;
    }
  }

  return -1;
}

function findColumnNumber_(sheet, headerName) {
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet
    .getRange(1, 1, 1, lastColumn)
    .getValues()[0]
    .map(function (header) {
      return String(header || '').trim();
    });
  const index = headers.indexOf(headerName);

  if (index < 0) {
    throw new Error('Kolom "' + headerName + '" tidak ditemukan.');
  }

  return index + 1;
}

function createOrder_(body) {
  const nama = asText_(body.nama);
  const nomorWhatsApp = normalizePhone_(body.nomorWhatsApp);
  const items = normalizeOrderItems_(body.items);
  const waMessageId = asText_(body.waMessageId);

  if (!nama) throw new Error('Nama karyawan wajib diisi.');
  if (!items.length) throw new Error('Pesanan wajib berisi minimal satu menu.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getSheet_('Pesanan');
    const rows = readObjects_('Pesanan');

    if (waMessageId) {
      const duplicate = rows.find(function (row) {
        return asText_(row['ID Pesan WA']) === waMessageId;
      });

      if (duplicate) {
        return {
          success: true,
          duplicate: true,
          order: toOrder_(duplicate)
        };
      }
    }

    const now = new Date();
    const today = Utilities.formatDate(now, timezone_(), 'yyyy-MM-dd');

    const active = rows.find(function (row) {
      return (
        asText_(row['Nama']) === nama &&
        orderDateKey_(row) === today &&
        asText_(row['Status']) === 'Menunggu harga'
      );
    });

    if (active) {
      return {
        success: false,
        code: 'ACTIVE_ORDER_EXISTS',
        message: 'Masih ada pesanan menunggu harga.',
        order: toOrder_(active)
      };
    }

    const lastId = rows.reduce(function (max, row) {
      return Math.max(max, asNumber_(row['ID']));
    }, 0);
    const id = lastId + 1;
    const pesananText = formatOrderItems_(items, 1);

    appendRowByHeaders_(sheet, {
      'ID': id,
      'Tanggal': now,
      'Waktu': now,
      'Nama': nama,
      'Nomor WhatsApp': nomorWhatsApp,
      'Pesanan': pesananText,
      'Status': 'Menunggu harga',
      'Harga (Rp)': 0,
      'Sumber': 'WhatsApp Bot',
      'ID Pesan WA': waMessageId
    });

    return {
      success: true,
      order: {
        id: id,
        nama: nama,
        pesanan: pesananText,
        status: 'Menunggu harga',
        harga: 0,
        waktu: Utilities.formatDate(now, timezone_(), 'yyyy-MM-dd HH:mm'),
        tanggal: today
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function addOrderItems_(body) {
  const id = asNumber_(body.id);
  const items = normalizeOrderItems_(body.items);

  if (!Number.isInteger(id) || id < 1) {
    throw new Error('ID pesanan tidak valid.');
  }
  if (!items.length) {
    throw new Error('Item tambahan wajib berisi minimal satu menu.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getSheet_('Pesanan');
    const rows = readObjects_('Pesanan');
    const row = rows.find(function (item) {
      return asNumber_(item['ID']) === id;
    });

    if (!row) throw new Error('Pesanan tidak ditemukan.');
    if (asText_(row['Status']) !== 'Menunggu harga') {
      throw new Error('Pesanan tidak bisa ditambah karena status sudah berubah.');
    }

    const existingText = asText_(row['Pesanan']);
    const existingLines = existingText ? existingText.split('\n') : [];
    const addedText = formatOrderItems_(items, existingLines.length + 1);
    const newText = existingLines.concat([addedText]).join('\n');

    const sheetRow = findOrderRowNumber_(sheet, id);
    const pesananColumn = findColumnNumber_(sheet, 'Pesanan');
    sheet.getRange(sheetRow, pesananColumn).setValue(newText);

    return {
      success: true,
      order: {
        id: id,
        nama: asText_(row['Nama']),
        pesanan: newText,
        status: asText_(row['Status']),
        harga: asNumber_(row['Harga (Rp)']),
        waktu: formatDateTime_(row['Waktu']),
        tanggal: orderDateKey_(row)
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function cancelOrder_(body) {
  const id = asNumber_(body.id);

  if (!Number.isInteger(id) || id < 1) {
    throw new Error('ID pesanan tidak valid.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getSheet_('Pesanan');
    const rows = readObjects_('Pesanan');
    const row = rows.find(function (item) {
      return asNumber_(item['ID']) === id;
    });

    if (!row) throw new Error('Pesanan tidak ditemukan.');
    if (asText_(row['Status']) !== 'Menunggu harga') {
      throw new Error('Hanya pesanan yang menunggu harga yang bisa dibatalkan.');
    }

    const sheetRow = findOrderRowNumber_(sheet, id);
    const statusColumn = findColumnNumber_(sheet, 'Status');
    sheet.getRange(sheetRow, statusColumn).setValue('Dibatalkan');

    return {
      success: true,
      message: 'Pesanan dibatalkan.'
    };
  } finally {
    lock.releaseLock();
  }
}

function nextId_(rows) {
  return rows.reduce(function (max, row) {
    return Math.max(max, asNumber_(row['ID']));
  }, 0) + 1;
}

function findRowNumberByValue_(sheet, headerName, expected) {
  const lastRow = sheet.getLastRow();
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const values = sheet
    .getRange(1, 1, lastRow, lastColumn)
    .getValues();
  const headers = values[0].map(function (header) {
    return String(header || '').trim();
  });
  const columnIndex = headers.indexOf(headerName);

  if (columnIndex < 0) {
    throw new Error('Kolom "' + headerName + '" tidak ditemukan.');
  }

  const target = String(expected).trim();

  for (let rowIndex = 1; rowIndex < values.length; rowIndex++) {
    if (String(values[rowIndex][columnIndex] || '').trim() === target) {
      return rowIndex + 1;
    }
  }

  return -1;
}

function setOrderPrice_(body) {
  const id = asNumber_(body.id);
  const harga = asNumber_(body.harga);

  if (!Number.isInteger(id) || id < 1) {
    throw new Error('ID pesanan tidak valid.');
  }
  if (!Number.isFinite(harga) || harga <= 0) {
    throw new Error('Harga pesanan harus lebih dari 0.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const orderSheet = getSheet_('Pesanan');
    const rows = readObjects_('Pesanan');
    const row = rows.find(function (item) {
      return asNumber_(item['ID']) === id;
    });

    if (!row) throw new Error('Pesanan tidak ditemukan.');
    if (asText_(row['Status']) === 'Dibatalkan') {
      throw new Error('Pesanan yang dibatalkan tidak bisa diproses.');
    }
    if (asText_(row['Status']) === 'Selesai') {
      throw new Error('Pesanan sudah berstatus Selesai.');
    }
    if (asText_(row['Status']) !== 'Menunggu harga') {
      throw new Error('Harga pesanan sudah diinput atau status tidak sesuai.');
    }

    const nama = asText_(row['Nama']);
    const employeeSheet = getSheet_('Karyawan');
    const employees = readObjects_('Karyawan');
    const employee = employees.find(function (item) {
      return asText_(item['Nama']) === nama;
    });

    if (!employee) {
      throw new Error('Karyawan "' + nama + '" tidak ditemukan di sheet Karyawan.');
    }

    const saldoLama = asNumber_(employee['Saldo (Rp)']);
    const kekurangan = harga - saldoLama;

    if (kekurangan > 0) {
      return {
        success: false,
        code: 'INSUFFICIENT_BALANCE',
        message:
          'Saldo ' + nama + ' tidak cukup. Saldo: ' +
          saldoLama + ', harga: ' + harga + ', kurang: ' + kekurangan + '.',
        nama: nama,
        saldo: saldoLama,
        harga: harga,
        kekurangan: kekurangan,
        order: toOrder_(row)
      };
    }

    const saldoBaru = saldoLama - harga;
    const now = new Date();
    const orderSheetRow = findOrderRowNumber_(orderSheet, id);
    const employeeSheetRow = findRowNumberByValue_(employeeSheet, 'Nama', nama);

    orderSheet
      .getRange(orderSheetRow, findColumnNumber_(orderSheet, 'Status'))
      .setValue('Diproses');
    orderSheet
      .getRange(orderSheetRow, findColumnNumber_(orderSheet, 'Harga (Rp)'))
      .setValue(harga);
    employeeSheet
      .getRange(employeeSheetRow, findColumnNumber_(employeeSheet, 'Saldo (Rp)'))
      .setValue(saldoBaru);

    const usageSheet = getSheet_('Log Pemakaian');
    const usageId = nextId_(readObjects_('Log Pemakaian'));

    appendRowByHeaders_(usageSheet, {
      'ID': usageId,
      'Waktu': now,
      'Nama': nama,
      'Nominal (Rp)': harga,
      'ID Pesanan': id,
      'Keterangan': 'Potong saldo pesanan #' + id
    });

    return {
      success: true,
      message: 'Harga tersimpan dan saldo dipotong.',
      order: {
        id: id,
        nama: nama,
        pesanan: asText_(row['Pesanan']),
        status: 'Diproses',
        harga: harga,
        waktu: formatDateTime_(row['Waktu']),
        tanggal: orderDateKey_(row),
        saldo: saldoBaru
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function completeOrder_(body) {
  const id = asNumber_(body.id);

  if (!Number.isInteger(id) || id < 1) {
    throw new Error('ID pesanan tidak valid.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const orderSheet = getSheet_('Pesanan');
    const rows = readObjects_('Pesanan');
    const row = rows.find(function (item) {
      return asNumber_(item['ID']) === id;
    });

    if (!row) throw new Error('Pesanan tidak ditemukan.');
    if (asText_(row['Status']) === 'Dibatalkan') {
      throw new Error('Pesanan yang dibatalkan tidak bisa diselesaikan.');
    }
    if (asText_(row['Status']) === 'Selesai') {
      throw new Error('Pesanan sudah berstatus Selesai.');
    }
    if (asText_(row['Status']) !== 'Diproses') {
      throw new Error('Isi harga pesanan terlebih dahulu sebelum menyelesaikan.');
    }

    const nama = asText_(row['Nama']);
    const harga = asNumber_(row['Harga (Rp)']);
    const employeeSheet = getSheet_('Karyawan');
    const employees = readObjects_('Karyawan');
    const employee = employees.find(function (item) {
      return asText_(item['Nama']) === nama;
    });

    if (!employee) {
      throw new Error('Karyawan "' + nama + '" tidak ditemukan di sheet Karyawan.');
    }

    const orderSheetRow = findOrderRowNumber_(orderSheet, id);

    orderSheet
      .getRange(orderSheetRow, findColumnNumber_(orderSheet, 'Status'))
      .setValue('Selesai');

    return {
      success: true,
      message: 'Pesanan selesai.',
      order: {
        id: id,
        nama: nama,
        pesanan: asText_(row['Pesanan']),
        status: 'Selesai',
        harga: harga,
        waktu: formatDateTime_(row['Waktu']),
        tanggal: orderDateKey_(row),
        saldo: asNumber_(employee['Saldo (Rp)'])
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function ensureDepositHeaders_() {
  const sheet = getSheet_('Log Deposit');
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet
    .getRange(1, 1, 1, lastColumn)
    .getValues()[0]
    .map(function (header) {
      return String(header || '').trim();
    });

  if (headers.indexOf('Bukti') === -1) {
    const nextColumn = lastColumn + 1;
    sheet
      .getRange(1, nextColumn)
      .setValue('Bukti')
      .setFontWeight('bold')
      .setBackground('#1F4E78')
      .setFontColor('#FFFFFF');
    sheet.setColumnWidth(nextColumn, 280);
  }

  return sheet;
}

function saveDepositProof_(bukti, nama, nominal) {
  if (!bukti || !bukti.base64 || !bukti.fileName) {
    throw new Error('Bukti deposit wajib diunggah.');
  }

  const mime = asText_(bukti.mimeType).toLowerCase();
  const allowed = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'application/pdf': 'pdf'
  };

  if (!allowed[mime]) {
    throw new Error('Format bukti harus JPG, PNG, atau PDF.');
  }

  const base64 = String(bukti.base64).replace(/^data:[^;]+;base64,/, '');
  const bytes = Utilities.base64Decode(base64);

  if (!bytes || bytes.length === 0) {
    throw new Error('File bukti kosong atau tidak valid.');
  }
  if (bytes.length > 3 * 1024 * 1024) {
    throw new Error('Ukuran bukti maksimal 3 MB.');
  }

  const rootName = 'LUI Lunch Assistant';
  const rootIterator = DriveApp.getFoldersByName(rootName);
  const root = rootIterator.hasNext()
    ? rootIterator.next()
    : DriveApp.createFolder(rootName);

  const subName = 'Bukti Deposit';
  const subIterator = root.getFoldersByName(subName);
  const folder = subIterator.hasNext()
    ? subIterator.next()
    : root.createFolder(subName);

  const safeName = nama
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'Karyawan';
  const stamp = Utilities.formatDate(
    new Date(),
    timezone_(),
    'yyyyMMdd_HHmmss'
  );
  const fileName =
    'Deposit_' + stamp + '_' + safeName + '_' + Math.round(nominal) +
    '.' + allowed[mime];

  const blob = Utilities.newBlob(bytes, mime, fileName);
  const file = folder.createFile(blob);
  file.setDescription('Bukti deposit ' + nama + ' Rp ' + nominal);

  return file.getUrl();
}

function deposit_(body) {
  const nama = asText_(body.nama);
  const nominal = asNumber_(body.nominal);
  const metode = asText_(body.metode) || 'Transfer';
  const bukti = body.bukti;

  if (!nama) throw new Error('Nama karyawan wajib diisi.');
  if (!Number.isFinite(nominal) || nominal <= 0) {
    throw new Error('Nominal deposit harus lebih dari 0.');
  }
  if (metode !== 'Transfer' && metode !== 'Cash') {
    throw new Error('Metode deposit harus Transfer atau Cash.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const employeeSheet = getSheet_('Karyawan');
    const employees = readObjects_('Karyawan');
    const employee = employees.find(function (item) {
      return asText_(item['Nama']) === nama;
    });

    if (!employee) {
      throw new Error('Karyawan "' + nama + '" tidak ditemukan.');
    }

    const buktiUrl = saveDepositProof_(bukti, nama, nominal);
    const saldoLama = asNumber_(employee['Saldo (Rp)']);
    const saldoBaru = saldoLama + nominal;
    const now = new Date();
    const employeeRow = findRowNumberByValue_(employeeSheet, 'Nama', nama);

    employeeSheet
      .getRange(employeeRow, findColumnNumber_(employeeSheet, 'Saldo (Rp)'))
      .setValue(saldoBaru);

    const logSheet = ensureDepositHeaders_();
    const depositId = nextId_(readObjects_('Log Deposit'));

    appendRowByHeaders_(logSheet, {
      'ID': depositId,
      'Waktu': now,
      'Nama': nama,
      'Nominal (Rp)': nominal,
      'Metode': metode,
      'Keterangan': 'Deposit via ' + metode,
      'Bukti': buktiUrl
    });

    return {
      success: true,
      message: 'Deposit ' + nama + ' sebesar ' + nominal + ' berhasil disimpan.',
      saldo: saldoBaru,
      bukti: buktiUrl
    };
  } finally {
    lock.releaseLock();
  }
}

function markWelcomed_(body) {
  const nama = asText_(body.nama);

  if (!nama) throw new Error('Nama karyawan wajib diisi.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    ensureEmployeeHeaders_();

    const sheet = getSheet_('Karyawan');
    const employees = readObjects_('Karyawan');
    const employee = employees.find(function (item) {
      return asText_(item['Nama']) === nama;
    });

    if (!employee) {
      throw new Error('Karyawan "' + nama + '" tidak ditemukan.');
    }

    if (asText_(employee['Disambut'])) {
      return {
        success: true,
        already: true,
        disambut: asDateTimeText_(employee['Disambut'])
      };
    }

    const rowNumber = findRowNumberByValue_(sheet, 'Nama', nama);
    const column = findColumnNumber_(sheet, 'Disambut');
    const stamp = Utilities.formatDate(
      new Date(),
      timezone_(),
      'yyyy-MM-dd HH:mm'
    );

    sheet.getRange(rowNumber, column).setValue(stamp);

    return {
      success: true,
      disambut: stamp
    };
  } finally {
    lock.releaseLock();
  }
}

function markReminded_(body) {
  const nama = asText_(body.nama);
  const tanggal = asText_(body.tanggal);

  if (!nama) throw new Error('Nama karyawan wajib diisi.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    ensureEmployeeHeaders_();

    const sheet = getSheet_('Karyawan');
    const employees = readObjects_('Karyawan');
    const employee = employees.find(function (item) {
      return asText_(item['Nama']) === nama;
    });

    if (!employee) {
      throw new Error('Karyawan "' + nama + '" tidak ditemukan.');
    }

    const dateValue =
      tanggal ||
      Utilities.formatDate(new Date(), timezone_(), 'yyyy-MM-dd');
    const rowNumber = findRowNumberByValue_(sheet, 'Nama', nama);
    const column = findColumnNumber_(sheet, 'Pengingat Terakhir');

    sheet.getRange(rowNumber, column).setValue(dateValue);

    return {
      success: true,
      pengingatTerakhir: dateValue
    };
  } finally {
    lock.releaseLock();
  }
}

function getTransactions_() {
  const deposits = readObjects_('Log Deposit')
    .map(function (row) {
      return {
        id: 'D-' + asNumber_(row['ID']),
        waktu: formatDateTime_(row['Waktu']),
        nama: asText_(row['Nama']),
        nominal: asNumber_(row['Nominal (Rp)']),
        jenis: 'Deposit',
        keterangan:
          asText_(row['Keterangan']) ||
          ('Deposit via ' + asText_(row['Metode'])),
        bukti: asText_(row['Bukti'])
      };
    })
    .filter(function (item) {
      return item.nama && item.nominal > 0;
    });

  const usages = readObjects_('Log Pemakaian')
    .map(function (row) {
      return {
        id: 'P-' + asNumber_(row['ID']),
        waktu: formatDateTime_(row['Waktu']),
        nama: asText_(row['Nama']),
        nominal: asNumber_(row['Nominal (Rp)']),
        jenis: 'Pengeluaran',
        keterangan:
          asText_(row['Keterangan']) ||
          ('Potong saldo pesanan #' + asNumber_(row['ID Pesanan']))
      };
    })
    .filter(function (item) {
      return item.nama && item.nominal > 0;
    });

  return deposits
    .concat(usages)
    .sort(function (a, b) {
      return b.waktu.localeCompare(a.waktu);
    });
}
