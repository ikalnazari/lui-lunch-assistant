
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseOrderItemsFromText } from './order-parser.js';
import {
  applyOrderEdits,
  formatOrderChanges,
  parseOrderEditText
} from './order-edits.js';
import { DEFAULT_CHAT_TEMPLATES } from '../src/shared/chatTemplates.js';
import {
  buildSettingsUpdates,
  closedScheduleText,
  findCustomReply,
  normalizeStoredSettings,
  orderingStatus,
  timeToMinutes,
  toPublicSettings
} from './settings.js';

dns.setDefaultResultOrder('ipv6first');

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
// WHATSAPP GATEWAY CONFIGURATION
// ==================================================

const WA_GATEWAY_URL = (
  process.env.WA_GATEWAY_URL || 'http://127.0.0.1:5001'
).replace(/\/+$/, '');
const WA_GATEWAY_API_KEY = process.env.WA_GATEWAY_API_KEY || '';
const WA_SESSION = process.env.WA_SESSION || 'lui-lunch';
const WA_WEBHOOK_SECRET = process.env.WA_WEBHOOK_SECRET || '';
const WA_ENABLED = process.env.WA_ENABLED === 'true';
const WA_REQUIRE_ATTENDANCE = process.env.WA_REQUIRE_ATTENDANCE === 'true';
const WA_NOTIFY_ON_COMPLETE = process.env.WA_NOTIFY_ON_COMPLETE !== 'false';
const WA_TIMEZONE = process.env.WA_TIMEZONE || 'Asia/Jakarta';
const WA_WELCOME_POLL_MS = (() => {
  const value = Number(process.env.WA_WELCOME_POLL_MS);
  return Number.isFinite(value) && value >= 10000 ? value : 30000;
})();

function normalizePhone(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  return digits;
}

const WA_ALLOWED_NUMBERS = new Set(
  String(process.env.WA_ALLOWED_NUMBERS || '')
    .split(',')
    .map(normalizePhone)
    .filter(Boolean)
);

function senderPhoneFromWebhook(data) {
  const candidates = [data.from_alt, data.from, data.chat_alt, data.chat];

  for (const candidate of candidates) {
    if (!candidate) continue;

    const jid = String(candidate);

    if (
      jid.endsWith('@g.us') ||
      jid.endsWith('@broadcast') ||
      jid.endsWith('@newsletter') ||
      jid.endsWith('@lid')
    ) {
      continue;
    }

    const phone = normalizePhone(jid);
    if (phone) return phone;
  }

  return '';
}

function verifyWebhookSignature(rawBody, signature) {
  if (!WA_WEBHOOK_SECRET || typeof signature !== 'string') return false;
  if (!signature.startsWith('sha256=')) return false;

  const expected = crypto
    .createHmac('sha256', WA_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  const provided = signature.slice('sha256='.length);

  const expectedBuffer = Buffer.from(expected, 'utf8');
  const providedBuffer = Buffer.from(provided, 'utf8');

  return (
    expectedBuffer.length === providedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, providedBuffer)
  );
}

async function sendWhatsAppText({ to, text }) {
  if (!WA_ENABLED) {
    throw new Error('WhatsApp gateway belum diaktifkan (WA_ENABLED=false).');
  }

  if (!WA_GATEWAY_API_KEY) {
    throw new Error('WA_GATEWAY_API_KEY belum diatur di file .env.');
  }

  const recipient = normalizePhone(to);

  if (!/^62[0-9]{8,13}$/.test(recipient)) {
    throw new Error('Nomor tujuan WhatsApp tidak valid.');
  }

  const response = await fetch(`${WA_GATEWAY_URL}/message/send-text`, {
    method: 'POST',
    headers: {
      key: WA_GATEWAY_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      session: WA_SESSION,
      to: recipient,
      text
    }),
    signal: AbortSignal.timeout(10000)
  });

  const responseText = await response.text();

  let payload = null;
  try {
    payload = JSON.parse(responseText);
  } catch {
    payload = null;
  }

  if (!response.ok || (payload && payload.success === false)) {
    throw new Error(
      (payload && payload.message) ||
      `Gateway WhatsApp merespons HTTP ${response.status}`
    );
  }

  return payload || { success: true };
}

// ==================================================
// WHATSAPP BOT — PESANAN MAKAN SIANG
// ==================================================

const WA_CONVERSATION_TTL_MS = 15 * 60 * 1000;
const waConversations = new Map();
const waMessageQueues = new Map();
const waSeenMessageIds = new Map();

function waTodayKey(timeZone = WA_TIMEZONE) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: WA_TIMEZONE
    }).format(new Date());
  }
}

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(value) || 0);
}

function rememberMessageId(messageId) {
  if (!messageId) return false;
  const now = Date.now();

  for (const [id, timestamp] of waSeenMessageIds) {
    if (now - timestamp > 60 * 60 * 1000) {
      waSeenMessageIds.delete(id);
    }
  }

  if (waSeenMessageIds.has(messageId)) return true;

  waSeenMessageIds.set(messageId, now);

  if (waSeenMessageIds.size > 1000) {
    const oldest = waSeenMessageIds.keys().next().value;
    waSeenMessageIds.delete(oldest);
  }

  return false;
}

function getConversation(phone) {
  const conversation = waConversations.get(phone);
  if (!conversation) return null;

  if (conversation.expiresAt <= Date.now()) {
    waConversations.delete(phone);
    return null;
  }

  return conversation;
}

function setConversation(phone, conversation) {
  waConversations.set(phone, {
    ...conversation,
    expiresAt: Date.now() + WA_CONVERSATION_TTL_MS
  });
}

function clearConversation(phone) {
  waConversations.delete(phone);
}

function formatItemsSummary(items) {
  return items
    .map((item, index) => {
      const note = item.catatan ? ` — Catatan: ${item.catatan}` : '';
      return `${index + 1}. ${item.qty}x ${item.menu}${note}`;
    })
    .join('\n');
}

function renderChatTemplate(settings, templateId, variables = {}) {
  const template =
    settings?.templates?.[templateId] || DEFAULT_CHAT_TEMPLATES[templateId] || '';
  return renderTemplate(template, variables);
}

function waConfirmationText(settings, conversation) {
  const isAppend = conversation.mode === 'append';
  const changes = Array.isArray(conversation.lastChanges)
    ? conversation.lastChanges
    : [];
  const perubahan = changes.length
    ? `✏️ *Perubahan diterapkan*\n${formatOrderChanges(changes)}\n`
    : '';

  return renderChatTemplate(settings, 'ringkasan_pesanan', {
    judul: isAppend
      ? `🧾 *Ringkasan Tambahan — Pesanan #${conversation.orderId}*`
      : '🧾 *Ringkasan Pesanan*',
    perubahan,
    ringkasan: formatItemsSummary(conversation.items),
    label_edit: isAppend ? 'ubah menu tambahan' : 'ubah menu'
  });
}

function waEditPromptText(settings, conversation) {
  const isAppend = conversation.mode === 'append';

  return renderChatTemplate(settings, 'ubah_pesanan', {
    judul: isAppend
      ? `✏️ *Ubah Tambahan — Pesanan #${conversation.orderId}*`
      : '✏️ *Ubah Pesanan*',
    target: isAppend
      ? 'menu tambahan yang mau diubah'
      : 'menu yang mau diubah',
    lainnya: isAppend ? 'Tambahan lain' : 'Menu lain'
  });
}

function renderTemplate(template, variables = {}) {
  const lines = String(template || '').split('\n');
  const rendered = lines
    .map(line => {
      let missing = false;
      const out = line.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
        if (!Object.prototype.hasOwnProperty.call(variables, key)) {
          return match;
        }
        const value = variables[key];
        if (value === null || value === undefined || String(value).trim() === '') {
          missing = true;
          return '';
        }
        return String(value);
      });
      return missing ? null : out;
    })
    .filter(line => line !== null);

  return rendered.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

const WA_GREETING_PATTERN = /^(?:(?:halo+|hai+|hi+|hello+|pagi|siang|sore|malam|selamat\s+(?:pagi|siang|sore|malam)|permisi|assalamualaikum|assalamu['’]?alaikum)(?:\s+(?:kak|ka|min|admin|bot))?|(?:makasih|terima\s*kasih|thanks?|thank\s+you|ok(?:e|ay)?|siap|baik|done|sudah))[\s!.,?]*$/i;

function waHelpText(settings, activeFlow = false) {
  return renderChatTemplate(settings, 'bantuan', {
    catatan_alur: activeFlow
      ? 'Kamu sedang dalam proses pesanan. Ketik *BATAL* untuk membatalkannya.'
      : ''
  });
}

function waWelcomeText(settings) {
  return renderChatTemplate(settings, 'sambutan', {
    jam_tutup: settings?.jamTutup || '',
    jam_pengingat: settings?.jamPengingat || '',
    lokasi: settings?.lokasiPengambilan || ''
  });
}

let waSettingsCache = { data: null, expiresAt: 0 };

async function getWaSettings(force = false) {
  if (
    !force &&
    waSettingsCache.data &&
    Date.now() < waSettingsCache.expiresAt
  ) {
    return waSettingsCache.data;
  }

  const payload = await callAppsScript({
    method: 'GET',
    action: 'settings'
  });

  if (!payload || !payload.success) {
    throw new Error(payload?.message || 'Gagal membaca pengaturan bot.');
  }

  const raw = payload.pengaturan || {};
  const data = normalizeStoredSettings(raw);
  if (!raw.zona_waktu) data.timezone = WA_TIMEZONE;

  waSettingsCache = {
    data,
    expiresAt: Date.now() + 30000
  };

  return data;
}

function currentMinutesInZone(timeZone) {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    const parts = formatter.formatToParts(new Date());
    const hour = Number(parts.find(part => part.type === 'hour')?.value || 0);
    const minute = Number(parts.find(part => part.type === 'minute')?.value || 0);
    return hour * 60 + minute;
  } catch {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }
}

function isOrderingOpen(settings) {
  const now = currentMinutesInZone(settings.timezone);
  return orderingStatus(settings, now).open;
}

function waOrderClosedText(settings) {
  const now = currentMinutesInZone(settings.timezone);
  return renderChatTemplate(settings, 'pesanan_ditutup', {
    jam_tutup: closedScheduleText(settings, now)
  });
}

function waReminderText(settings) {
  return renderChatTemplate(settings, 'pengingat', {
    jam_tutup: settings?.jamTutup || '',
    jam_pengingat: settings?.jamPengingat || '',
    lokasi: settings?.lokasiPengambilan || ''
  });
}

const waReminderInFlight = new Set();
const waRemindedSession = new Map();
let waReminderCompletedKey = '';
let waReminderPolling = false;

async function pollDailyReminders() {
  if (!WA_ENABLED || waReminderPolling) return;
  waReminderPolling = true;

  try {
    const settings = await getWaSettings();

    if (!settings.autoPengingat) return;

    const reminderMinutes = timeToMinutes(settings.jamPengingat);
    if (reminderMinutes === null) return;

    if (!isOrderingOpen(settings)) return;
    if (currentMinutesInZone(settings.timezone) < reminderMinutes) return;

    const today = waTodayKey(settings.timezone);
    const runKey = `${today}@${settings.jamPengingat}`;

    if (waReminderCompletedKey === runKey) return;

    const employeesPayload = await callAppsScript({
      method: 'GET',
      action: 'employees'
    });

    if (!employeesPayload || !employeesPayload.success) return;

    const ordersPayload = await callAppsScript({
      method: 'GET',
      action: 'orders'
    });

    if (!ordersPayload || !ordersPayload.success) return;

    const orderedNames = new Set(
      (ordersPayload.pesanan || [])
        .filter(order => {
          const orderDate = String(
            order.tanggal || String(order.waktu || '').slice(0, 10)
          );
          return orderDate === today && order.status !== 'Dibatalkan';
        })
        .map(order => String(order.nama || '').trim())
    );

    const pending = (employeesPayload.karyawan || []).filter(employee => {
      const name = String(employee.nama || '').trim();
      const phone = normalizePhone(employee.nomorWhatsApp);
      if (!name || !/^62[0-9]{8,13}$/.test(phone)) return false;
      if (WA_ALLOWED_NUMBERS.size && !WA_ALLOWED_NUMBERS.has(phone)) {
        return false;
      }
      if (orderedNames.has(name)) return false;

      const disambut = String(employee.disambut || '').trim();
      if (settings.autoWelcome && !disambut) return false;
      if (disambut.slice(0, 10) === today) return false;

      if (String(employee.pengingatTerakhir || '').trim() === runKey) {
        return false;
      }
      if (waRemindedSession.get(name) === runKey) return false;
      return true;
    });

    let hadFailure = false;

    for (const employee of pending) {
      const name = String(employee.nama || '').trim();
      if (waReminderInFlight.has(name)) continue;
      waReminderInFlight.add(name);

      try {
        await sendWhatsAppText({
          to: employee.nomorWhatsApp,
          text: waReminderText(settings)
        });

        await callAppsScript({
          method: 'POST',
          action: 'mark_reminded',
          body: { nama: name, tanggal: runKey }
        });

        waRemindedSession.set(name, runKey);
        console.log(
          `[WA] Pengingat harian (${settings.jamPengingat}) dikirim ke ${name}.`
        );
      } catch (error) {
        hadFailure = true;
        console.error(
          `[WA] Gagal mengirim pengingat ke ${name}:`,
          error.message
        );
      } finally {
        waReminderInFlight.delete(name);
      }
    }

    if (!hadFailure) {
      waReminderCompletedKey = runKey;
    }
  } catch (error) {
    console.error('[WA] Gagal memeriksa pengingat harian:', error.message);
  } finally {
    waReminderPolling = false;
  }
}

const waWelcomeInFlight = new Set();
let waWelcomePolling = false;

async function pollWelcomeEmployees() {
  if (!WA_ENABLED || waWelcomePolling) return;
  waWelcomePolling = true;

  try {
    const settings = await getWaSettings();
    if (!settings.autoWelcome) return;

    const payload = await callAppsScript({
      method: 'GET',
      action: 'employees'
    });

    if (!payload || !payload.success) return;

    const pending = (payload.karyawan || []).filter(employee => {
      const phone = normalizePhone(employee.nomorWhatsApp);
      return (
        employee.nama &&
        !String(employee.disambut || '').trim() &&
        /^62[0-9]{8,13}$/.test(phone) &&
        (!WA_ALLOWED_NUMBERS.size || WA_ALLOWED_NUMBERS.has(phone))
      );
    });

    for (const employee of pending) {
      if (waWelcomeInFlight.has(employee.nama)) continue;
      waWelcomeInFlight.add(employee.nama);

      try {
        await sendWhatsAppText({
          to: employee.nomorWhatsApp,
          text: waWelcomeText(settings)
        });

        await callAppsScript({
          method: 'POST',
          action: 'mark_welcomed',
          body: { nama: employee.nama }
        });

        console.log(`[WA] Pesan sambutan dikirim ke ${employee.nama}.`);
      } catch (error) {
        console.error(
          `[WA] Gagal memproses sambutan ${employee.nama}:`,
          error.message
        );
      } finally {
        waWelcomeInFlight.delete(employee.nama);
      }
    }
  } catch (error) {
    console.error('[WA] Gagal memeriksa karyawan baru:', error.message);
  } finally {
    waWelcomePolling = false;
  }
}

async function findEmployeeByPhone(phone) {
  const payload = await callAppsScript({
    method: 'GET',
    action: 'employees'
  });

  if (!payload || !payload.success) {
    throw new Error(payload?.message || 'Gagal membaca data karyawan.');
  }

  const target = normalizePhone(phone);
  return (payload.karyawan || []).find(
    employee => normalizePhone(employee.nomorWhatsApp) === target
  ) || null;
}

async function isEmployeePresent(employeeName) {
  if (!WA_REQUIRE_ATTENDANCE) return true;

  const payload = await callAppsScript({
    method: 'GET',
    action: 'attendance'
  });

  if (!payload || !payload.success) {
    throw new Error(payload?.message || 'Gagal membaca data kehadiran.');
  }

  const record = (payload.kehadiran || []).find(
    item => String(item.nama || '').trim() === employeeName
  );

  return Boolean(record && String(record.status || '').trim() === 'Hadir');
}

async function getTodayOrdersForEmployee(employeeName) {
  const payload = await callAppsScript({
    method: 'GET',
    action: 'orders'
  });

  if (!payload || !payload.success) {
    throw new Error(payload?.message || 'Gagal membaca data pesanan.');
  }

  const today = waTodayKey();

  return (payload.pesanan || []).filter(order => {
    const orderDate = String(
      order.tanggal || String(order.waktu || '').slice(0, 10)
    );

    return (
      String(order.nama || '').trim() === employeeName &&
      orderDate === today &&
      order.status !== 'Dibatalkan'
    );
  });
}

async function notifyOrderCompleted(order) {
  if (!WA_NOTIFY_ON_COMPLETE || !WA_ENABLED) return 'skipped';
  if (!order || !order.nama) return 'skipped';

  const payload = await callAppsScript({
    method: 'GET',
    action: 'employees'
  });

  if (!payload || !payload.success) {
    throw new Error(payload?.message || 'Gagal membaca data karyawan.');
  }

  const employee = (payload.karyawan || []).find(
    item => String(item.nama || '').trim() === String(order.nama || '').trim()
  );

  const phone = normalizePhone(employee?.nomorWhatsApp);

  if (!/^62[0-9]{8,13}$/.test(phone)) {
    console.log(
      `[WA] Notifikasi pesanan #${order.id} dilewati: nomor WhatsApp karyawan tidak valid.`
    );
    return 'skipped';
  }

  if (WA_ALLOWED_NUMBERS.size && !WA_ALLOWED_NUMBERS.has(phone)) {
    console.log(
      `[WA] Notifikasi pesanan #${order.id} dilewati: nomor ${phone} tidak ada di WA_ALLOWED_NUMBERS.`
    );
    return 'skipped';
  }

  const settings = await getWaSettings();
  const text = renderChatTemplate(settings, 'pesanan_selesai', {
    nama: order.nama,
    pesanan: String(order.pesanan || '').trim(),
    harga: formatRupiah(order.harga),
    sisa_saldo:
      order.saldo !== undefined && order.saldo !== null
        ? formatRupiah(order.saldo)
        : '',
    lokasi: settings.lokasiPengambilan
  });

  await sendWhatsAppText({
    to: phone,
    text
  });

  console.log(`[WA] Notifikasi pesanan #${order.id} dikirim ke ${phone}.`);
  return 'sent';
}

async function notifyInsufficientBalance(payload) {
  if (!WA_ENABLED || !payload || !payload.nama) return 'skipped';

  const employeesPayload = await callAppsScript({
    method: 'GET',
    action: 'employees'
  });

  if (!employeesPayload || !employeesPayload.success) return 'skipped';

  const employee = (employeesPayload.karyawan || []).find(
    item => String(item.nama || '').trim() === String(payload.nama || '').trim()
  );
  const phone = normalizePhone(employee?.nomorWhatsApp);

  if (!/^62[0-9]{8,13}$/.test(phone)) return 'skipped';
  if (WA_ALLOWED_NUMBERS.size && !WA_ALLOWED_NUMBERS.has(phone)) {
    return 'skipped';
  }

  const settings = await getWaSettings();
  const text = renderChatTemplate(settings, 'saldo_kurang', {
    nama: payload.nama,
    saldo: formatRupiah(payload.saldo),
    harga: formatRupiah(payload.harga),
    kekurangan: formatRupiah(payload.kekurangan),
    lokasi: settings.lokasiPengambilan
  });

  await sendWhatsAppText({
    to: phone,
    text
  });

  console.log(`[WA] Notifikasi saldo kurang dikirim ke ${phone}.`);
  return 'sent';
}

async function requireEmployee(sender) {
  const employee = await findEmployeeByPhone(sender);
  const settings = await getWaSettings();

  if (!employee) {
    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'nomor_belum_terdaftar')
    });
    return null;
  }

  if (!(await isEmployeePresent(employee.nama))) {
    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'belum_hadir')
    });
    return null;
  }

  return employee;
}

async function getReadyCustomerForNewOrder(sender) {
  const settings = await getWaSettings();

  if (!isOrderingOpen(settings)) {
    await sendWhatsAppText({
      to: sender,
      text: waOrderClosedText(settings)
    });
    return null;
  }

  const employee = await requireEmployee(sender);
  if (!employee) return null;

  const orders = await getTodayOrdersForEmployee(employee.nama);
  const pending = orders.find(order => order.status === 'Menunggu harga');
  const processing = orders.find(order => order.status === 'Diproses');
  const done = orders.find(order => order.status === 'Selesai');

  if (pending) {
    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'pesanan_aktif', {
        pesanan: pending.pesanan
      })
    });
    return null;
  }

  if (processing) {
    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'pesanan_diproses', {
        id: processing.id,
        pesanan: processing.pesanan
      })
    });
    return null;
  }

  if (done) {
    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'pesanan_selesai_hari_ini')
    });
    return null;
  }

  return { employee, settings };
}

async function handleDirectOrderText(sender, text) {
  const trimmed = text.trim();
  const settings = await getWaSettings();

  if (WA_GREETING_PATTERN.test(trimmed)) {
    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'salam', {
        bantuan: waHelpText(settings, false)
      })
    });
    return;
  }

  let items;

  try {
    items = parseOrderItemsFromText(trimmed);
  } catch (error) {
    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'pesanan_tidak_terbaca', {
        error: error.message
      })
    });
    return;
  }

  const ready = await getReadyCustomerForNewOrder(sender);
  if (!ready) return;

  const conversation = {
    step: 'confirm',
    mode: 'new',
    editing: false,
    orderId: null,
    items,
    lastChanges: [],
    employeeName: ready.employee.nama
  };
  setConversation(sender, conversation);

  await sendWhatsAppText({
    to: sender,
    text: waConfirmationText(ready.settings, conversation)
  });
}

async function handleBotMessage(sender, text, messageId) {
  const upper = text.trim().toUpperCase();
  const settings = await getWaSettings();

  if (upper === 'PING') {
    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'ping')
    });
    return;
  }

  const conversation = getConversation(sender);

  if (['BANTU', 'HELP', 'MENU'].includes(upper)) {
    await sendWhatsAppText({
      to: sender,
      text: waHelpText(settings, Boolean(conversation))
    });
    return;
  }

  if (conversation) {
    if (upper === 'BATAL') {
      clearConversation(sender);
      await sendWhatsAppText({
        to: sender,
        text: renderChatTemplate(settings, 'proses_dibatalkan')
      });
      return;
    }

    if (conversation.step === 'awaiting_items') {
      const isEdit = Boolean(conversation.editing);

      try {
        if (isEdit) {
          const operations = parseOrderEditText(text);
          const result = applyOrderEdits(conversation.items, operations);
          conversation.items = result.items;
          conversation.lastChanges = result.changes;
        } else {
          const parsedItems = parseOrderItemsFromText(text);
          conversation.items = conversation.items.concat(parsedItems);
          conversation.lastChanges = [];
        }
      } catch (error) {
        await sendWhatsAppText({
          to: sender,
          text: renderChatTemplate(
            settings,
            isEdit ? 'ubah_tidak_valid' : 'tambahan_tidak_terbaca',
            { error: error.message }
          )
        });
        return;
      }

      conversation.editing = false;
      conversation.step = 'confirm';
      setConversation(sender, conversation);

      await sendWhatsAppText({
        to: sender,
        text: waConfirmationText(settings, conversation)
      });
      return;
    }

    if (conversation.step === 'confirm') {
      if (/^(EDIT|UBAH)$/.test(upper)) {
        conversation.step = 'awaiting_items';
        conversation.editing = true;
        setConversation(sender, conversation);

        await sendWhatsAppText({
          to: sender,
          text: waEditPromptText(settings, conversation)
        });
        return;
      }

      if (!/^(GAS|YA|Y|OK|OKE|LANJUT|SIMPAN)$/.test(upper)) {
        await sendWhatsAppText({
          to: sender,
          text: renderChatTemplate(settings, 'konfirmasi_tidak_dikenal')
        });
        return;
      }

      try {
        const currentSettings = await getWaSettings(true);

        if (!isOrderingOpen(currentSettings)) {
          clearConversation(sender);
          await sendWhatsAppText({
            to: sender,
            text: waOrderClosedText(currentSettings)
          });
          return;
        }

        if (conversation.mode === 'append') {
          const result = await callAppsScript({
            method: 'POST',
            action: 'add_order_items',
            body: {
              id: conversation.orderId,
              items: conversation.items
            }
          });

          if (!result || !result.success) {
            throw new Error(result?.message || 'Gagal menambah menu.');
          }

          clearConversation(sender);
          await sendWhatsAppText({
            to: sender,
            text: renderChatTemplate(currentSettings, 'tambahan_tersimpan', {
              id: conversation.orderId
            })
          });
          return;
        }

        const result = await callAppsScript({
          method: 'POST',
          action: 'create_order',
          body: {
            nama: conversation.employeeName,
            nomorWhatsApp: sender,
            items: conversation.items,
            waMessageId: messageId || ''
          }
        });

        if (!result || !result.success) {
          if (result && result.code === 'ACTIVE_ORDER_EXISTS') {
            clearConversation(sender);
            await sendWhatsAppText({
              to: sender,
              text: renderChatTemplate(currentSettings, 'pesanan_aktif_lain')
            });
            return;
          }

          throw new Error(result?.message || 'Gagal menyimpan pesanan.');
        }

        clearConversation(sender);
        const nomor = result.order?.id ? ` #${result.order.id}` : ' ';

        await sendWhatsAppText({
          to: sender,
          text: renderChatTemplate(currentSettings, 'pesanan_tersimpan', {
            nomor
          })
        });
        return;
      } catch (error) {
        console.error('[WA] Gagal menyimpan pesanan:', error.message);
        await sendWhatsAppText({
          to: sender,
          text: renderChatTemplate(settings, 'gagal_simpan_pesanan')
        });
        return;
      }
    }

    return;
  }

  if (upper === 'PESAN') {
    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'mulai_pesan')
    });
    return;
  }

  if (upper === 'TAMBAH') {
    if (!isOrderingOpen(settings)) {
      await sendWhatsAppText({
        to: sender,
        text: waOrderClosedText(settings)
      });
      return;
    }

    const employee = await requireEmployee(sender);
    if (!employee) return;

    const orders = await getTodayOrdersForEmployee(employee.nama);
    const pending = orders.find(order => order.status === 'Menunggu harga');
    const processing = orders.find(order => order.status === 'Diproses');

    if (!pending) {
      await sendWhatsAppText({
        to: sender,
        text: processing
          ? renderChatTemplate(settings, 'tambah_sedang_diproses', {
              id: processing.id
            })
          : renderChatTemplate(settings, 'tidak_ada_pesanan_aktif')
      });
      return;
    }

    setConversation(sender, {
      step: 'awaiting_items',
      mode: 'append',
      editing: false,
      orderId: pending.id,
      items: [],
      employeeName: employee.nama
    });

    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'tambah_prompt', {
        id: pending.id,
        pesanan: pending.pesanan
      })
    });
    return;
  }

  if (upper === 'BATAL') {
    const employee = await requireEmployee(sender);
    if (!employee) return;

    const orders = await getTodayOrdersForEmployee(employee.nama);
    const pending = orders.find(order => order.status === 'Menunggu harga');
    const processing = orders.find(order => order.status === 'Diproses');

    if (!pending) {
      await sendWhatsAppText({
        to: sender,
        text: processing
          ? renderChatTemplate(settings, 'batal_sedang_diproses', {
              id: processing.id
            })
          : renderChatTemplate(settings, 'tidak_ada_pesanan_dibatalkan')
      });
      return;
    }

    const result = await callAppsScript({
      method: 'POST',
      action: 'cancel_order',
      body: { id: pending.id }
    });

    if (!result || !result.success) {
      throw new Error(result?.message || 'Gagal membatalkan pesanan.');
    }

    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'batal_berhasil', {
        id: pending.id
      })
    });
    return;
  }

  if (upper === 'SALDO') {
    const employee = await requireEmployee(sender);
    if (!employee) return;

    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'info_saldo', {
        nama: employee.nama,
        saldo: formatRupiah(employee.saldo)
      })
    });
    return;
  }

  if (upper === 'PESANAN') {
    const employee = await requireEmployee(sender);
    if (!employee) return;

    const orders = await getTodayOrdersForEmployee(employee.nama);

    if (!orders.length) {
      await sendWhatsAppText({
        to: sender,
        text: renderChatTemplate(settings, 'belum_ada_pesanan')
      });
      return;
    }

    const lines = orders.map(order => {
      const priceLine = order.harga
        ? `Total harga: *${formatRupiah(order.harga)}*`
        : 'Total harga: _menunggu konfirmasi admin_';

      return `🧾 *Pesanan #${order.id}*\nStatus: *${order.status}*\n${order.pesanan}\n${priceLine}`;
    });

    await sendWhatsAppText({
      to: sender,
      text: renderChatTemplate(settings, 'daftar_pesanan', {
        daftar_pesanan: lines.join('\n\n')
      })
    });
    return;
  }

  const customReply = findCustomReply(settings, text);
  if (customReply) {
    let employee = null;
    if (/\{\{\s*(nama|saldo)\s*\}\}/.test(customReply.balasan)) {
      employee = await findEmployeeByPhone(sender).catch(() => null);
    }
    const replyText = renderTemplate(customReply.balasan, {
      pesan: text,
      lokasi: settings.lokasiPengambilan,
      jam_tutup: settings.jamTutup || '',
      nama: employee?.nama || '-',
      saldo: employee ? formatRupiah(employee.saldo) : '-'
    });
    await sendWhatsAppText({ to: sender, text: replyText });
    return;
  }

  await handleDirectOrderText(sender, text);
}

function enqueueBotMessage(sender, text, messageId) {
  const previous = waMessageQueues.get(sender) || Promise.resolve();
  const next = previous
    .then(() => handleBotMessage(sender, text, messageId))
    .catch(async error => {
      const cause = error.cause?.code || error.cause?.message || '';
      console.error(
        '[WA] Gagal memproses pesan bot:',
        error.message,
        cause ? `(${cause})` : ''
      );

      try {
        await sendWhatsAppText({
          to: sender,
          text: renderChatTemplate(null, 'error_umum')
        });
      } catch (replyError) {
        console.error('[WA] Gagal mengirim pesan error:', replyError.message);
      }
    });

  waMessageQueues.set(sender, next);
  next.finally(() => {
    if (waMessageQueues.get(sender) === next) {
      waMessageQueues.delete(sender);
    }
  });
}

async function handleWhatsAppWebhook(payload) {
  if (!payload || typeof payload !== 'object') return;
  if (payload.session && payload.session !== WA_SESSION) return;

  if (payload.event === 'webhook.test') {
    console.log('[WA] Event uji webhook diterima.');
    return;
  }

  if (payload.event !== 'message.received') return;

  const data = payload.data || {};

  if (data.from_me || data.is_group) return;

  if (data.type !== 'text') {
    console.log(`[WA] Tipe pesan '${data.type || 'unknown'}' diabaikan.`);
    return;
  }

  const sender = senderPhoneFromWebhook(data);
  if (!sender) return;

  const text = String(data.text || '').trim();
  if (!text) return;

  console.log(`[WA] Pesan masuk dari ${sender}: ${text.slice(0, 200)}`);

  if (!WA_ENABLED) {
    console.log('[WA] WA_ENABLED=false; balasan otomatis dilewati.');
    return;
  }

  if (WA_ALLOWED_NUMBERS.size && !WA_ALLOWED_NUMBERS.has(sender)) {
    console.log(
      `[WA] Nomor ${sender} tidak ada di WA_ALLOWED_NUMBERS; tidak dibalas.`
    );
    return;
  }

  if (rememberMessageId(String(data.id || ''))) {
    console.log(`[WA] Pesan duplikat diabaikan: ${data.id}`);
    return;
  }

  enqueueBotMessage(sender, text, String(data.id || ''));
}

// ==================================================
// JSON RESPONSE
// ==================================================

function sendJson(res, status, data) {
  res.writeHead(status);
  res.end(JSON.stringify(data));
}

async function readJsonBody(req, maxBytes = 1000000) {
  const chunks = [];
  let totalLength = 0;

  for await (const chunk of req) {
    totalLength += chunk.length;

    if (totalLength > maxBytes) {
      const error = new Error('Ukuran request terlalu besar.');
      error.statusCode = 413;
      throw error;
    }

    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    const error = new Error('Format JSON tidak valid.');
    error.statusCode = 400;
    throw error;
  }
}

// ==================================================
// CONNECT TO GOOGLE APPS SCRIPT
// ==================================================

function requestAppsScriptOnce(targetUrl, {
  method = 'GET',
  headers = {},
  body,
  timeoutMs = 25000,
  maxRedirects = 5
} = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(targetUrl);

    if (target.protocol !== 'https:') {
      reject(new Error('URL Apps Script harus menggunakan https.'));
      return;
    }

    const requestHeaders = { ...headers };

    if (body !== undefined) {
      requestHeaders['Content-Length'] = Buffer.byteLength(body);
    }

    let settled = false;
    let timer = null;

    const fail = error => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      reject(error);
    };

    timer = setTimeout(() => {
      req.destroy(new Error('Request ke Apps Script timeout.'));
    }, timeoutMs);

    const req = https.request(
      target,
      {
        method,
        headers: requestHeaders,
        autoSelectFamily: true,
        autoSelectFamilyAttemptTimeout: 3000
      },
      res => {
        if (
          [301, 302, 303, 307, 308].includes(res.statusCode) &&
          res.headers.location &&
          maxRedirects > 0
        ) {
          res.resume();
          settled = true;
          if (timer) clearTimeout(timer);

          const nextUrl = new URL(res.headers.location, target).toString();
          const switchToGet =
            res.statusCode === 303 ||
            ((res.statusCode === 301 || res.statusCode === 302) &&
              method === 'POST');
          const nextMethod = switchToGet ? 'GET' : method;
          const nextHeaders = { ...headers };
          let nextBody = body;

          if (switchToGet) {
            nextBody = undefined;
            delete nextHeaders['Content-Type'];
          }

          const follow = switchToGet
            ? requestAppsScript(nextUrl, {
                method: nextMethod,
                headers: nextHeaders,
                timeoutMs,
                maxRedirects: maxRedirects - 1
              })
            : requestAppsScriptOnce(nextUrl, {
                method: nextMethod,
                headers: nextHeaders,
                body: nextBody,
                timeoutMs,
                maxRedirects: maxRedirects - 1
              });

          follow.then(resolve, reject);
          return;
        }

        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('error', fail);
        res.on('end', () => {
          if (settled) return;
          settled = true;
          if (timer) clearTimeout(timer);
          resolve({
            status: res.statusCode,
            ok: res.statusCode >= 200 && res.statusCode < 300,
            text: Buffer.concat(chunks).toString('utf8')
          });
        });
      }
    );

    req.on('error', fail);
    req.on('timeout', () => {
      req.destroy(new Error('Request ke Apps Script timeout.'));
    });

    if (body !== undefined) req.write(body);
    req.end();
  });
}

async function requestAppsScript(targetUrl, options = {}) {
  const isPost = options.method === 'POST';
  const retryCount = options.retries ?? (isPost ? 0 : 2);
  const timeoutMs = options.timeoutMs ?? 25000;
  const attempts = retryCount + 1;

  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await requestAppsScriptOnce(targetUrl, {
        ...options,
        timeoutMs
      });
    } catch (error) {
      lastError = error;

      if (attempt < attempts) {
        console.warn(
          `[Apps Script] Permintaan gagal (${error.message}), mencoba ulang ${attempt}/${attempts - 1}...`
        );
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    }
  }

  throw lastError;
}

async function callAppsScript({
  method = 'GET',
  action,
  body,
  timeoutMs
}) {
  if (!APPS_SCRIPT_URL || !API_KEY) {
    throw new Error(
      'APPS_SCRIPT_URL atau API_KEY belum diatur di file .env'
    );
  }

  const url = new URL(APPS_SCRIPT_URL);

  url.searchParams.set('key', API_KEY);
  url.searchParams.set('action', action);

  const requestBody = body !== undefined ? JSON.stringify(body) : undefined;
  const headers = { Accept: 'application/json' };

  if (requestBody !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let response;

  try {
    response = await requestAppsScript(url.toString(), {
      method,
      headers,
      body: requestBody,
      timeoutMs
    });
  } catch (error) {
    throw new Error(
      `Gagal menghubungi Apps Script: ${error.message}`
    );
  }

  const responseText = response.text;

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
    const error = new Error(
      payload.message ||
      `Apps Script merespons HTTP ${response.status}`
    );
    error.payload = payload;
    throw error;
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
    // WHATSAPP WEBHOOK
    // ==================================================

    if (
      pathname === '/api/wa/webhook' &&
      req.method === 'POST'
    ) {
      const chunks = [];
      let totalLength = 0;

      for await (const chunk of req) {
        totalLength += chunk.length;

        if (totalLength > 1000000) {
          return sendJson(res, 413, {
            success: false,
            message: 'Ukuran request terlalu besar.'
          });
        }

        chunks.push(chunk);
      }

      const rawBody = Buffer.concat(chunks);

      if (!WA_WEBHOOK_SECRET) {
        return sendJson(res, 503, {
          success: false,
          message: 'WA_WEBHOOK_SECRET belum diatur di file .env.'
        });
      }

      if (!verifyWebhookSignature(rawBody, req.headers['x-wag-signature'])) {
        return sendJson(res, 401, {
          success: false,
          message: 'Signature webhook tidak valid.'
        });
      }

      let payload;
      try {
        payload = JSON.parse(rawBody.toString('utf8') || '{}');
      } catch {
        return sendJson(res, 400, {
          success: false,
          message: 'Format JSON tidak valid.'
        });
      }

      sendJson(res, 200, { success: true });

      handleWhatsAppWebhook(payload).catch(error => {
        console.error('[WA] Gagal memproses webhook:', error.message);
      });

      return;
    }

    // ==================================================
    // WHATSAPP STATUS
    // ==================================================

    if (
      pathname === '/api/wa/status' &&
      req.method === 'GET'
    ) {
      return sendJson(res, 200, {
        success: true,
        enabled: WA_ENABLED,
        session: WA_SESSION,
        gatewayUrl: WA_GATEWAY_URL,
        gatewayApiKeyConfigured: Boolean(WA_GATEWAY_API_KEY),
        webhookSecretConfigured: Boolean(WA_WEBHOOK_SECRET),
        allowedNumbers: WA_ALLOWED_NUMBERS.size
      });
    }

    // ==================================================
    // SETTINGS
    // ==================================================

    if (
      pathname === '/api/settings' &&
      req.method === 'GET'
    ) {
      const payload = await callAppsScript({
        method: 'GET',
        action: 'settings'
      });

      return sendJson(res, 200, {
        ...payload,
        pengaturan: toPublicSettings(payload.pengaturan || {})
      });
    }

    if (
      pathname === '/api/settings' &&
      req.method === 'POST'
    ) {
      const body = await readJsonBody(req);
      const updates = buildSettingsUpdates(body);

      const payload = await callAppsScript({
        method: 'POST',
        action: 'save_settings',
        body: updates,
        timeoutMs: 60000
      });

      waSettingsCache = { data: null, expiresAt: 0 };

      const nextRaw = payload?.pengaturan || {};
      return sendJson(res, 200, {
        ...payload,
        pengaturan: toPublicSettings({ ...nextRaw, ...updates })
      });
    }

    // ==================================================
    // EMPLOYEE MANAGEMENT
    // ==================================================

    if (
      pathname === '/api/employees' &&
      req.method === 'POST'
    ) {
      const body = await readJsonBody(req);
      const nama = String(body.nama || '').trim();
      const nomorWhatsApp = normalizePhone(body.nomorWhatsApp);

      if (!nama) {
        return sendJson(res, 400, {
          success: false,
          message: 'Nama karyawan wajib diisi.'
        });
      }

      if (!/^62[0-9]{8,13}$/.test(nomorWhatsApp)) {
        return sendJson(res, 400, {
          success: false,
          message: 'Nomor WhatsApp tidak valid. Gunakan format 628xxxxxxxxxx.'
        });
      }

      const payload = await callAppsScript({
        method: 'POST',
        action: 'create_employee',
        body: { nama, nomorWhatsApp }
      });

      return sendJson(res, 200, payload);
    }

    if (
      pathname === '/api/employees/update' &&
      req.method === 'POST'
    ) {
      const body = await readJsonBody(req);
      const id = Number(body.id);
      const nama = String(body.nama || '').trim();
      const nomorWhatsApp = normalizePhone(body.nomorWhatsApp);

      if (!Number.isInteger(id) || id < 1) {
        return sendJson(res, 400, {
          success: false,
          message: 'ID karyawan tidak valid.'
        });
      }

      if (!nama) {
        return sendJson(res, 400, {
          success: false,
          message: 'Nama karyawan wajib diisi.'
        });
      }

      if (!/^62[0-9]{8,13}$/.test(nomorWhatsApp)) {
        return sendJson(res, 400, {
          success: false,
          message: 'Nomor WhatsApp tidak valid. Gunakan format 628xxxxxxxxxx.'
        });
      }

      const payload = await callAppsScript({
        method: 'POST',
        action: 'update_employee',
        body: { id, nama, nomorWhatsApp }
      });

      return sendJson(res, 200, payload);
    }

    // ==================================================
    // GET TRANSACTIONS
    // ==================================================

    if (
      pathname === '/api/transactions' &&
      req.method === 'GET'
    ) {
      const payload = await callAppsScript({
        method: 'GET',
        action: 'transactions'
      });

      return sendJson(res, 200, payload);
    }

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
      const body = await readJsonBody(req, 6000000);
      const nama = String(body.nama || '').trim();
      const nominal = Number(body.nominal);
      const metode = String(body.metode || 'Transfer').trim();
      const bukti = body.bukti;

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

      if (
        !bukti ||
        typeof bukti !== 'object' ||
        !bukti.fileName ||
        !bukti.mimeType ||
        !bukti.base64
      ) {
        return sendJson(res, 400, {
          success: false,
          message: 'Bukti deposit wajib diunggah.'
        });
      }

      const allowedMime = [
        'image/jpeg',
        'image/jpg',
        'image/png',
        'application/pdf'
      ];

      if (!allowedMime.includes(String(bukti.mimeType).toLowerCase())) {
        return sendJson(res, 400, {
          success: false,
          message: 'Format bukti harus JPG, PNG, atau PDF.'
        });
      }

      const base64 = String(bukti.base64).replace(/^data:[^;]+;base64,/, '');

      if (!base64) {
        return sendJson(res, 400, {
          success: false,
          message: 'File bukti kosong atau tidak valid.'
        });
      }

      const payload = await callAppsScript({
        method: 'POST',
        action: 'deposit',
        body: {
          nama,
          nominal,
          metode,
          bukti: {
            fileName: String(bukti.fileName).slice(0, 120),
            mimeType: String(bukti.mimeType).toLowerCase(),
            base64
          }
        }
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
    // POST ENTER HARGA PESANAN
    // ======================================

    if (
      pathname === '/api/orders/price' &&
      req.method === 'POST'
    ) {
      const body = await readJsonBody(req);
      const id = Number(body.id);
      const harga = Number(body.harga);

      if (!Number.isInteger(id) || id < 1 || !Number.isFinite(harga) || harga <= 0) {
        return sendJson(res, 400, {
          success: false,
          message: 'ID pesanan atau harga tidak valid.'
        });
      }

      try {
        const payload = await callAppsScript({
          method: 'POST',
          action: 'set_order_price',
          body: { id, harga }
        });

        return sendJson(res, 200, payload);
      } catch (error) {
        const details = error.payload;

        if (details && details.code === 'INSUFFICIENT_BALANCE') {
          let notification = 'skipped';

          try {
            notification = await notifyInsufficientBalance(details);
          } catch (notifyError) {
            notification = 'failed';
            console.error(
              '[WA] Gagal mengirim notifikasi saldo kurang:',
              notifyError.message
            );
          }

          return sendJson(res, 409, {
            ...details,
            notification
          });
        }

        throw error;
      }
    }

    // ======================================
    // POST SELESAIKAN PESANAN
    // ======================================

    if (
      pathname === '/api/orders/complete' &&
      req.method === 'POST'
    ) {
      const body = await readJsonBody(req);
      const id = Number(body.id);

      if (!Number.isInteger(id) || id < 1) {
        return sendJson(res, 400, {
          success: false,
          message: 'ID pesanan tidak valid.'
        });
      }

      const payload = await callAppsScript({
        method: 'POST',
        action: 'orders_complete',
        body: { id }
      });

      let notification = 'skipped';

      try {
        notification = await notifyOrderCompleted(payload.order);
      } catch (error) {
        notification = 'failed';
        console.error(
          '[WA] Gagal mengirim notifikasi pesanan selesai:',
          error.message
        );
      }

      return sendJson(res, 200, { ...payload, notification });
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

    if (error.statusCode) {
      return sendJson(res, error.statusCode, {
        success: false,
        message: error.message
      });
    }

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

  if (WA_ENABLED) {
    setTimeout(() => {
      void pollWelcomeEmployees();
      void pollDailyReminders();
    }, 3000);

    setInterval(() => {
      void pollWelcomeEmployees();
      void pollDailyReminders();
    }, WA_WELCOME_POLL_MS);
  }
});
