import { useEffect, useState } from 'react';
import { initialEmployees, initialOrders } from '../data/initialData.js';
import {
  defaultSettings,
  normalizeSettings
} from '../shared/normalizeSettings.js';
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file bukti.'));
    reader.readAsDataURL(file);
  });
}

export default function useLunchAssistant() {
  const [employees, setEmployees] = useState(initialEmployees);
  const [orders, setOrders] = useState(initialOrders);
  const [transactions, setTransactions] = useState([]);
  const [settings, setSettings] = useState(defaultSettings);
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [sheetStatus, setSheetStatus] = useState('Menghubungkan...');
  const [lastSync, setLastSync] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSavingDeposit, setIsSavingDeposit] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isSavingEmployee, setIsSavingEmployee] = useState(false);

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 2600);
  }

  async function refreshSheetData() {
    setIsRefreshing(true);

    try {
      const response = await fetch('/api/employees');
      const payload = await response.json();

      if (!response.ok || !payload.success) {
        throw new Error(payload.message || 'Gagal membaca data karyawan');
      }

      const sheetEmployees = (payload.karyawan || []).map((item, index) => ({
        id: Number(item.id) || index + 1,
        name: item.nama,
        balance: Number(item.saldo) || 0,
        phone: String(item.nomorWhatsApp || '').replace(/\D/g, ''),
        disambut: String(item.disambut || ''),
        pengingatTerakhir: String(item.pengingatTerakhir || ''),
        attendance: 'Belum ditentukan'
      }));

      let nextEmployees = sheetEmployees;

      try {
        const attendanceResponse = await fetch('/api/attendance');
        const attendancePayload = await attendanceResponse.json();

        if (!attendanceResponse.ok || !attendancePayload.success) {
          throw new Error(attendancePayload.message || 'Gagal membaca kehadiran');
        }

        const attendanceMap = new Map(
          (attendancePayload.kehadiran || []).map(item => [item.nama, item.status])
        );

        nextEmployees = sheetEmployees.map(employee => ({
          ...employee,
          attendance: attendanceMap.get(employee.name) || 'Belum ditentukan'
        }));

        setSheetStatus(
          `Sheets tersambung Â· ${payload.totalKaryawan ?? sheetEmployees.length} karyawan`
        );
        showToast('Saldo dan kehadiran berhasil diperbarui.');
      } catch (attendanceError) {
        setSheetStatus('Saldo tersambung Â· Kehadiran bermasalah');
        showToast(`Gagal membaca kehadiran: ${attendanceError.message}`);
      }

      setEmployees(nextEmployees);

      const employeeIdByName = new Map(
        nextEmployees.map(employee => [employee.name, employee.id])
      );

      try {
        const orderResponse = await fetch('/api/orders');
        const orderPayload = await orderResponse.json();

        if (!orderResponse.ok || !orderPayload.success) {
          throw new Error(orderPayload.message || 'Gagal membaca data pesanan');
        }

        const mappedOrders = (orderPayload.pesanan || []).map(item => ({
          id: Number(item.id),
          employeeId: employeeIdByName.get(item.nama),
          menu: item.pesanan,
          status: item.status,
          price: Number(item.harga) || 0,
          time: String(item.waktu || '').split(' ')[1]?.slice(0, 5) || '-'
        })).filter(order => order.employeeId !== undefined);

        setOrders(mappedOrders);
      } catch (orderError) {
        console.error('Gagal membaca pesanan:', orderError);
      }

      try {
        const transactionResponse = await fetch('/api/transactions');
        const transactionPayload = await transactionResponse.json();

        if (!transactionResponse.ok || !transactionPayload.success) {
          throw new Error(transactionPayload.message || 'Gagal membaca transaksi');
        }

        const mappedTransactions = (transactionPayload.transaksi || []).map(item => ({
          id: item.id,
          date: item.waktu,
          employeeId: employeeIdByName.get(item.nama),
          note: item.keterangan,
          type: item.jenis,
          amount: Number(item.nominal) || 0,
          proofUrl: String(item.bukti || '')
        })).filter(transaction => transaction.employeeId !== undefined);

        setTransactions(mappedTransactions);
      } catch (transactionError) {
        console.error('Gagal membaca transaksi:', transactionError);
      }

      try {
        const settingsResponse = await fetch('/api/settings');
        const settingsPayload = await settingsResponse.json();

        if (!settingsResponse.ok || !settingsPayload.success) {
          throw new Error(settingsPayload.message || 'Gagal membaca pengaturan');
        }

        setSettings(normalizeSettings(settingsPayload.pengaturan));
      } catch (settingsError) {
        console.error('Gagal membaca pengaturan:', settingsError);
      }

      setLastSync(new Date());
    } catch (error) {
      setSheetStatus('Koneksi Sheets bermasalah');
      showToast(`Gagal memperbarui data: ${error.message}`);
    } finally {
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    refreshSheetData();
  }, []);

  function employeeById(id) {
    return employees.find(employee => employee.id === id);
  }

  async function updateAttendance(id, attendance) {
    const employee = employees.find(person => person.id === id);
    if (!employee) return;

    const previousAttendance = employee.attendance;
    setEmployees(previous => previous.map(person =>
      person.id === id ? { ...person, attendance } : person
    ));

    try {
      const response = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama: employee.name, status: attendance })
      });
      const payload = await response.json();

      if (!response.ok || !payload.success) {
        throw new Error(payload.message || 'Gagal menyimpan kehadiran');
      }

      showToast(`${employee.name}: ${attendance} berhasil disimpan.`);
    } catch (error) {
      setEmployees(previous => previous.map(person =>
        person.id === id && person.attendance === attendance
          ? { ...person, attendance: previousAttendance }
          : person
      ));
      showToast(`Gagal menyimpan kehadiran: ${error.message}`);
    }
  }

  function startCollection() {
    if (!employees.some(employee => employee.attendance === 'Hadir')) {
      showToast('Belum ada karyawan dengan status Hadir.');
      return;
    }
    setModal('collection');
  }

  async function saveOrderPrice(orderId, price) {
    const amount = Number(price);
    if (!amount || amount <= 0) {
      showToast('Masukkan harga makanan yang valid.');
      return false;
    }

    try {
      const response = await fetch('/api/orders/price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, harga: amount })
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        const suffix =
          result.code === 'INSUFFICIENT_BALANCE' && result.saldo !== undefined
            ? ` (saldo Rp ${Number(result.saldo).toLocaleString('id-ID')})`
            : '';
        throw new Error((result.message || 'Gagal menyimpan harga.') + suffix);
      }

      showToast(result.message || 'Harga tersimpan dan saldo dipotong.');
      await refreshSheetData();
      return true;
    } catch (error) {
      showToast(error.message);
      return false;
    }
  }

  async function completeOrder(orderId) {
    try {
      const response = await fetch('/api/orders/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId })
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Gagal menyelesaikan pesanan.');
      }

      showToast(
        result.notification === 'sent'
          ? 'Pesanan selesai. Notifikasi pengambilan dikirim ke karyawan.'
          : 'Pesanan selesai.'
      );
      await refreshSheetData();
      return true;
    } catch (error) {
      showToast(error.message);
      return false;
    }
  }

  function openEditEmployee(employee) {
    setForm({
      id: employee.id,
      name: employee.name,
      phone: employee.phone || ''
    });
    setModal('employee');
  }

  async function saveEmployee() {
    if (isSavingEmployee) return;

    const name = String(form.name || '').trim();
    let phone = String(form.phone || '').replace(/\D/g, '');

    if (!name) {
      showToast('Nama karyawan wajib diisi.');
      return;
    }

    if (phone.startsWith('0')) {
      phone = `62${phone.slice(1)}`;
    }

    if (!/^62[0-9]{8,13}$/.test(phone)) {
      showToast('Nomor WhatsApp tidak valid. Gunakan format 628xxxxxxxxxx.');
      return;
    }

    const editingId = form.id ? Number(form.id) : null;
    setIsSavingEmployee(true);

    try {
      const response = await fetch(
        editingId ? '/api/employees/update' : '/api/employees',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            editingId
              ? { id: editingId, nama: name, nomorWhatsApp: phone }
              : { nama: name, nomorWhatsApp: phone }
          )
        }
      );

      const payload = await response.json();

      if (!response.ok || !payload.success) {
        throw new Error(payload.message || 'Gagal menyimpan karyawan.');
      }

      setModal(null);
      setForm({});
      showToast(
        payload.message ||
          (editingId
            ? 'Data karyawan berhasil diperbarui.'
            : 'Karyawan berhasil ditambahkan.')
      );
      await refreshSheetData();
    } catch (error) {
      showToast(`Gagal menyimpan karyawan: ${error.message}`);
    } finally {
      setIsSavingEmployee(false);
    }
  }

  async function saveSettings(nextSettings) {
    if (isSavingSettings) return false;

    setIsSavingSettings(true);

    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextSettings)
      });

      const payload = await response.json();

      if (!response.ok || !payload.success) {
        throw new Error(payload.message || 'Gagal menyimpan pengaturan.');
      }

      setSettings(normalizeSettings(payload.pengaturan));
      showToast(payload.message || 'Pengaturan berhasil disimpan.');
      return true;
    } catch (error) {
      showToast(`Gagal menyimpan pengaturan: ${error.message}`);
      return false;
    } finally {
      setIsSavingSettings(false);
    }
  }

  async function addDeposit() {
    if (isSavingDeposit) return;

    const employee = employeeById(Number(form.employeeId));
    const amount = Number(form.amount);
    const file = form.buktiFile;

    if (!employee) {
      showToast('Pilih karyawan terlebih dahulu.');
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('Masukkan nominal deposit yang valid.');
      return;
    }

    if (!file) {
      showToast('Bukti deposit wajib diunggah.');
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];

    if (!allowedTypes.includes(file.type)) {
      showToast('Format bukti harus JPG, PNG, atau PDF.');
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      showToast('Ukuran bukti maksimal 3 MB.');
      return;
    }

    const method = form.method || 'Transfer';
    setIsSavingDeposit(true);

    try {
      const base64 = await readFileAsBase64(file);
      const response = await fetch('/api/deposits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama: employee.name,
          nominal: amount,
          metode: method,
          bukti: {
            fileName: file.name,
            mimeType: file.type,
            base64
          }
        })
      });

      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.message || 'Gagal menyimpan deposit.');
      }

      setModal(null);
      setForm({});
      showToast(payload.message || `Deposit ${employee.name} berhasil disimpan.`);
      await refreshSheetData();
    } catch (error) {
      showToast(`Gagal menyimpan deposit: ${error.message}`);
    } finally {
      setIsSavingDeposit(false);
    }
  }

  function exportCsv() {
    const rows = [
      ['Nama', 'Nomor WhatsApp', 'Kehadiran', 'Saldo'],
      ...employees.map(employee => [
        employee.name,
        employee.phone,
        employee.attendance,
        employee.balance
      ])
    ];
    const csv = rows
      .map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = 'lui-data-karyawan.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const active = employees.filter(employee => employee.attendance === 'Hadir').length;
  const pending = orders.filter(order => order.status === 'Menunggu harga').length;
  const spentToday = orders
    .filter(order => ['Diproses', 'Selesai'].includes(order.status))
    .reduce((sum, order) => sum + order.price, 0);
  const totalBalance = employees.reduce((sum, employee) => sum + employee.balance, 0);
  const filteredEmployees = employees.filter(employee =>
    employee.name.toLowerCase().includes(query.toLowerCase())
  );

  return {
    employees,
    orders,
    transactions,
    settings,
    query,
    setQuery,
    mobileOpen,
    setMobileOpen,
    toast,
    modal,
    setModal,
    form,
    setForm,
    sheetStatus,
    lastSync,
    isRefreshing,
    isSavingDeposit,
    isSavingSettings,
    isSavingEmployee,
    showToast,
    refreshSheetData,
    employeeById,
    updateAttendance,
    startCollection,
    saveOrderPrice,
    completeOrder,
    saveEmployee,
    openEditEmployee,
    saveSettings,
    addDeposit,
    exportCsv,
    active,
    pending,
    spentToday,
    totalBalance,
    filteredEmployees
  };
}
