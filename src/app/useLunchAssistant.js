import { useEffect, useState } from 'react';
import { initialEmployees, initialOrders } from '../data/initialData.js';

export default function useLunchAssistant() {
  const [employees, setEmployees] = useState(initialEmployees);
  const [orders, setOrders] = useState(initialOrders);
  const [transactions] = useState([]);
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [sheetStatus, setSheetStatus] = useState('Menghubungkan...');
  const [lastSync, setLastSync] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSavingDeposit, setIsSavingDeposit] = useState(false);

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

      const byName = new Map(payload.karyawan.map(item => [item.nama, item]));
      setEmployees(previous => previous.map(employee => {
        const source = byName.get(employee.name);
        return source
          ? {
              ...employee,
              balance: Number(source.saldo) || 0,
              phone: String(source.nomorWhatsApp || '').replace(/\D/g, '')
            }
          : employee;
      }));

      try {
        const attendanceResponse = await fetch('/api/attendance');
        const attendancePayload = await attendanceResponse.json();

        if (!attendanceResponse.ok || !attendancePayload.success) {
          throw new Error(attendancePayload.message || 'Gagal membaca kehadiran');
        }

        const attendanceMap = new Map(
          attendancePayload.kehadiran.map(item => [item.nama, item.status])
        );
        setEmployees(previous => previous.map(employee => ({
          ...employee,
          attendance: attendanceMap.get(employee.name) || 'Belum ditentukan'
        })));
        setSheetStatus(`Sheets tersambung · ${payload.totalKaryawan} karyawan`);
        showToast('Saldo dan kehadiran berhasil diperbarui.');
      } catch (attendanceError) {
        setSheetStatus('Saldo tersambung · Kehadiran bermasalah');
        showToast(`Gagal membaca kehadiran: ${attendanceError.message}`);
      }

      try {
        const orderResponse = await fetch('/api/orders');
        const orderPayload = await orderResponse.json();

        if (!orderResponse.ok || !orderPayload.success) {
          throw new Error(orderPayload.message || 'Gagal membaca data pesanan');
        }

        const mappedOrders = orderPayload.pesanan.map(item => {
          const employee = employees.find(person => person.name === item.nama);
          return {
            id: Number(item.id),
            employeeId: employee?.id,
            menu: item.pesanan,
            status: item.status,
            price: Number(item.harga) || 0,
            time: String(item.waktu || '').split(' ')[1]?.slice(0, 5) || '-'
          };
        }).filter(order => order.employeeId !== undefined);
        setOrders(mappedOrders);
      } catch (orderError) {
        console.error('Gagal membaca pesanan:', orderError);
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

  async function savePrice(orderId, price) {
    const amount = Number(price);
    if (!amount || amount <= 0) {
      showToast('Masukkan harga makanan yang valid.');
      return;
    }

    try {
      const response = await fetch('/api/orders/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, harga: amount })
      });
      const result = await response.json();
      if (!result.success) {
        throw new Error(result.message || 'Gagal menyimpan transaksi.');
      }
      showToast('Transaksi berhasil disimpan.');
      window.location.reload();
    } catch (error) {
      showToast(error.message);
    }
  }

  function addEmployee() {
    const name = (form.name || '').trim();
    if (!name) {
      showToast('Nama karyawan wajib diisi.');
      return;
    }

    const id = Math.max(0, ...employees.map(employee => employee.id)) + 1;
    setEmployees(previous => [
      ...previous,
      {
        id,
        name,
        phone: form.phone || '',
        attendance: 'Belum ditentukan',
        balance: 0
      }
    ]);
    setModal(null);
    setForm({});
    showToast('Karyawan berhasil ditambahkan.');
  }

  async function addDeposit() {
    if (isSavingDeposit) return;

    const employee = employeeById(Number(form.employeeId));
    const amount = Number(form.amount);

    if (!employee) {
      showToast('Pilih karyawan terlebih dahulu.');
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('Masukkan nominal deposit yang valid.');
      return;
    }

    const method = form.method || 'Transfer';
    setIsSavingDeposit(true);

    try {
      const response = await fetch('/api/deposits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama: employee.name,
          nominal: amount,
          metode: method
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
    .filter(order => order.status === 'Selesai')
    .reduce((sum, order) => sum + order.price, 0);
  const totalBalance = employees.reduce((sum, employee) => sum + employee.balance, 0);
  const filteredEmployees = employees.filter(employee =>
    employee.name.toLowerCase().includes(query.toLowerCase())
  );

  return {
    employees,
    orders,
    transactions,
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
    showToast,
    refreshSheetData,
    employeeById,
    updateAttendance,
    startCollection,
    savePrice,
    addEmployee,
    addDeposit,
    exportCsv,
    active,
    pending,
    spentToday,
    totalBalance,
    filteredEmployees
  };
}
