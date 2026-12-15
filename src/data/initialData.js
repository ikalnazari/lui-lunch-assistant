export const initialEmployees = [
  'Arindria Sekar Putri', 'Akhmad Ghazi', 'Ali Fadli Shodik', 'Davin Gliano',
  'Nurdiansyah', 'Haikal Nazari', 'Imam Tabroni', 'Khalen Sali',
  'Muh Bagus Irwin', 'Rafif Gumay', 'Naura Syafia', 'Naelal Munasifa',
  'Nur Fitriyanti', 'Pak Sukiram', 'Sandy Krisnamukti', 'Syafiqa Zahra', 'Venesya'
].map((name, i) => ({
  id: i + 1,
  name,
  phone: '',
  attendance: 'Belum ditentukan',
  balance: [
    350000, 275000, 420000, 300000, 250000, 500000,
    325000, 280000, 400000, 350000, 300000, 275000,
    390000, 450000, 320000, 300000, 250000
  ][i]
}));

export const initialOrders = [
  {
    id: 1,
    employeeId: 6,
    menu: 'Ayam bakar, nasi, sambal, es teh',
    price: 0,
    status: 'Menunggu harga',
    time: '09.04'
  },
  {
    id: 2,
    employeeId: 2,
    menu: 'Nasi Padang rendang',
    price: 0,
    status: 'Menunggu harga',
    time: '09.07'
  },
  {
    id: 3,
    employeeId: 11,
    menu: 'Soto ayam + nasi',
    price: 18000,
    status: 'Menunggu konfirmasi',
    time: '09.11'
  }
];
