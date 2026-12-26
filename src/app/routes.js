import {
  CalendarCheck,
  ChartNoAxesCombined,
  History,
  LayoutDashboard,
  Settings,
  Utensils,
  Users,
  Wallet
} from 'lucide-react';

export const routes = [
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard', Icon: LayoutDashboard },
  { id: 'employees', label: 'Karyawan', path: '/employees', Icon: Users },
  { id: 'attendance', label: 'Kehadiran', path: '/attendance', Icon: CalendarCheck },
  { id: 'orders', label: 'Pesanan', path: '/orders', Icon: Utensils },
  { id: 'deposits', label: 'Deposit', path: '/deposits', Icon: Wallet },
  { id: 'transactions', label: 'Transaksi', path: '/transactions', Icon: History },
  { id: 'reports', label: 'Laporan', path: '/reports', Icon: ChartNoAxesCombined },
  { id: 'settings', label: 'Pengaturan', path: '/settings', Icon: Settings }
];

export function routeFromPath(pathname) {
  return routes.find(route => route.path === pathname) || routes[0];
}
