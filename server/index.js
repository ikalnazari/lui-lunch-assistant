
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// ==================================================
// LOAD ENVIRONMENT VARIABLES
// ==================================================

const envPath = path.resolve(process.cwd(), '.env');

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');

  for (const line of envContent.split(/\r?\n/)) {
    const match = line.match(
      /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/
    );

    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

// ==================================================
// CONFIGURATION
// ==================================================

const PORT = Number(process.env.API_PORT || 3001);
const APPS_SCRIPT_URL = process.env.APPS_SCRIPT_URL;
const API_KEY = process.env.API_KEY;

const FRONTEND_ORIGIN =
  process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

// ==================================================
// JSON RESPONSE
// ==================================================

function sendJson(res, status, data) {
  res.writeHead(status);
  res.end(JSON.stringify(data));
}

// ==================================================
// CONNECT TO GOOGLE APPS SCRIPT
// ==================================================


  async function callAppsScript({
    method = 'GET',
    action,
    body
  }) {
  if (!APPS_SCRIPT_URL || !API_KEY) {
    throw new Error(
      'APPS_SCRIPT_URL atau API_KEY belum diatur di file .env'
    );
  }

  const url = new URL(APPS_SCRIPT_URL);

  url.searchParams.set('key', API_KEY);
  url.searchParams.set('action', action);

  const options = {
    method,
    redirect: 'follow',
    headers: {}
  };

  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);
  const responseText = await response.text();

  let payload;

  try {
    payload = JSON.parse(responseText);
  } catch {
    // Apps Script terkadang mengembalikan HTML
    // setelah proses POST berhasil dijalankan.
    if (method === 'POST' && response.ok) {
      return {
        success: true,
        message: 'Permintaan berhasil dikirim ke Apps Script.'
      };
    }

    throw new Error(
      'Respons Apps Script bukan JSON. Periksa deployment Web App.'
    );
  }

  if (!response.ok || payload.success === false) {
    throw new Error(
      payload.message ||
      `Apps Script merespons HTTP ${response.status}`
    );
  }

  return payload;
}


// ==================================================
// LOCAL API SERVER
// ==================================================

const server = http.createServer(async (req, res) => {

  // CORS CONFIGURATION
  res.setHeader(
    'Content-Type',
    'application/json; charset=utf-8'
  );

  res.setHeader(
    'Access-Control-Allow-Origin',
    FRONTEND_ORIGIN
  );

  res.setHeader('Vary', 'Origin');

  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, OPTIONS'
  );

  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type'
  );

  // Handle browser preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const requestUrl = new URL(
    req.url,
    `http://${req.headers.host || '127.0.0.1'}`
  );

  const pathname = requestUrl.pathname;

  try {

    // ==================================================
    // GET EMPLOYEES
    // ==================================================

    if (
      pathname === '/api/employees' &&
      req.method === 'GET'
    ) {
      const payload = await callAppsScript({
        method: 'GET',
        action: 'employees'
      });

      return sendJson(res, 200, payload);
    }

    // ==================================================
    // GET ATTENDANCE
    // ==================================================

    if (
      pathname === '/api/attendance' &&
      req.method === 'GET'
    ) {
      const payload = await callAppsScript({
        method: 'GET',
        action: 'attendance'
      });

      return sendJson(res, 200, payload);
    }
    
    // ========================================
    // GET ORDERS
    // ========================================

    if (
      pathname === '/api/orders' &&
      req.method === 'GET'
    ) {
      const payload = await callAppsScript({
        method: 'GET',
        action: 'orders'
      });

  return sendJson(res, 200, payload);
}
    // ==================================================
    // POST DEPOSIT
    // ==================================================

    if (
      pathname === '/api/deposits' &&
      req.method === 'POST'
    ) {
      let rawBody = '';

      for await (const chunk of req) {
        rawBody += chunk;
        if (rawBody.length > 1000000) {
          return sendJson(res, 413, {
            success: false,
            message: 'Ukuran request terlalu besar.'
          });
        }
      }

      let body;
      try {
        body = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, {
          success: false,
          message: 'Format JSON tidak valid.'
        });
      }

      const nama = String(body.nama || '').trim();
      const nominal = Number(body.nominal);
      const metode = String(body.metode || 'Transfer').trim();

      if (!nama || !Number.isFinite(nominal) || nominal <= 0) {
        return sendJson(res, 400, {
          success: false,
          message: 'Nama karyawan dan nominal deposit wajib valid.'
        });
      }

      if (!['Transfer', 'Cash'].includes(metode)) {
        return sendJson(res, 400, {
          success: false,
          message: 'Metode deposit harus Transfer atau Cash.'
        });
      }

      const payload = await callAppsScript({
        method: 'POST',
        action: 'deposit',
        body: { nama, nominal, metode }
      });

      return sendJson(res, 200, payload);
    }

    // ==================================================
    // POST ATTENDANCE
    // ==================================================

    if (
      pathname === '/api/attendance' &&
      req.method === 'POST'
    ) {

      let rawBody = '';

      for await (const chunk of req) {
        rawBody += chunk;

        if (rawBody.length > 1000000) {
          return sendJson(res, 413, {
            success: false,
            message: 'Ukuran request terlalu besar.'
          });
        }
      }

      let body;

      try {
        body = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, {
          success: false,
          message: 'Format JSON tidak valid.'
        });
      }

      const nama = String(body.nama || '').trim();
      const status = String(body.status || '').trim();

      if (!nama || !status) {
        return sendJson(res, 400, {
          success: false,
          message: 'Nama dan status wajib diisi.'
        });
      }

      const payload = await callAppsScript({
        method: 'POST',
        action: 'attendance',
        body: {
          nama,
          status
        }
      });

      return sendJson(res, 200, payload);
    }

    // ======================================
// POST COMPLETE ORDER
// ======================================

if (
  pathname === '/api/orders/complete' &&
  req.method === 'POST'
) {
  let rawBody = '';

  for await (const chunk of req) {
    rawBody += chunk;
  }

  let body;

  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    return sendJson(res, 400, {
      success: false,
      message: 'Format JSON tidak valid.'
    });
  }

  const id = Number(body.id);
  const harga = Number(body.harga);

  if (!Number.isInteger(id) || id < 1 || !Number.isFinite(harga) || harga <= 0) {
    return sendJson(res, 400, {
      success: false,
      message: 'ID pesanan atau harga tidak valid.'
    });
  }

  const payload = await callAppsScript({
    method: 'POST',
    action: 'orders_complete',
    body: { id, harga }
  });

  return sendJson(res, 200, payload);
}

    // ==================================================
    // UNKNOWN ENDPOINT
    // ==================================================

    return sendJson(res, 404, {
      success: false,
      message: 'Endpoint tidak ditemukan.'
    });

  } catch (error) {

    // ==================================================
    // ERROR HANDLING
    // ==================================================

    return sendJson(res, 502, {
      success: false,
      message:
        error.message ||
        'Terjadi kesalahan saat menghubungi Apps Script.'
    });
  }
});

// ==================================================
// START SERVER
// ==================================================

server.listen(PORT, '127.0.0.1', () => {
  console.log(
    `LUI local API berjalan di http://127.0.0.1:${PORT}`
  );
});
