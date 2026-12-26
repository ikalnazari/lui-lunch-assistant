import React from 'react';
import { Download, Search } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar.jsx';
import Topbar from '../components/layout/Topbar.jsx';
import PageHeading from '../components/layout/PageHeading.jsx';
import Modal from '../components/feedback/Modal.jsx';
import Toast from '../components/feedback/Toast.jsx';
import AttendancePage from '../pages/AttendancePage.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import DepositsPage from '../pages/DepositsPage.jsx';
import EmployeeTable from '../pages/EmployeesPage.jsx';
import OrdersPage from '../pages/OrdersPage.jsx';
import ReportsPage from '../pages/ReportsPage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';
import TransactionsPage from '../pages/TransactionsPage.jsx';
import useAppRoute from './useAppRoute.js';
import useLunchAssistant from './useLunchAssistant.js';

export default function App() {
  const { route, navigate } = useAppRoute();
  const state = useLunchAssistant();

  function navigateTo(routeId) {
    navigate(routeId);
    state.setQuery('');
  }

  function renderPage() {
    switch (route.id) {
      case 'employees':
        return (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Data karyawan</h2>
                <p>{state.employees.length} karyawan terdaftar</p>
              </div>
              <div className="table-tools">
                <div className="searchbox">
                  <Search size={16} />
                  <input
                    value={state.query}
                    onChange={event => state.setQuery(event.target.value)}
                    placeholder="Cari nama karyawan"
                    aria-label="Cari nama karyawan"
                  />
                </div>
                <button className="secondary-btn" onClick={state.exportCsv}>
                  <Download size={15} /> Export
                </button>
              </div>
            </div>
            <EmployeeTable
              employees={state.filteredEmployees}
              updateAttendance={state.updateAttendance}
              openEditEmployee={state.openEditEmployee}
              showToast={state.showToast}
            />
          </section>
        );
      case 'attendance':
        return (
          <AttendancePage
            employees={state.employees}
            updateAttendance={state.updateAttendance}
            startCollection={state.startCollection}
          />
        );
      case 'orders':
        return (
          <OrdersPage
            orders={state.orders}
            employeeById={state.employeeById}
            saveOrderPrice={state.saveOrderPrice}
            completeOrder={state.completeOrder}
          />
        );
      case 'deposits':
        return (
          <DepositsPage
            employees={state.employees}
            totalBalance={state.totalBalance}
            refreshSheetData={state.refreshSheetData}
            isRefreshing={state.isRefreshing}
            lastSync={state.lastSync}
          />
        );
      case 'transactions':
        return (
          <TransactionsPage
            transactions={state.transactions}
            employeeById={state.employeeById}
          />
        );
      case 'reports':
        return (
          <ReportsPage
            employees={state.employees}
            orders={state.orders}
            transactions={state.transactions}
            totalBalance={state.totalBalance}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            settings={state.settings}
            saveSettings={state.saveSettings}
            isSavingSettings={state.isSavingSettings}
          />
        );
      default:
        return (
          <Dashboard
            employees={state.employees}
            orders={state.orders}
            employeeById={state.employeeById}
            active={state.active}
            pending={state.pending}
            spentToday={state.spentToday}
            totalBalance={state.totalBalance}
            setPage={navigateTo}
            refreshSheetData={state.refreshSheetData}
            isRefreshing={state.isRefreshing}
            lastSync={state.lastSync}
          />
        );
    }
  }

  return (
    <div className="app-shell">
      <Sidebar
        route={route}
        navigate={navigateTo}
        mobileOpen={state.mobileOpen}
        setMobileOpen={state.setMobileOpen}
        pending={state.pending}
      />
      <main className="main-area">
        <Topbar
          title={route.label}
          sheetStatus={state.sheetStatus}
          setMobileOpen={state.setMobileOpen}
        />
        <div className="content">
          <PageHeading
            route={route}
            startCollection={state.startCollection}
            setModal={state.setModal}
            setForm={state.setForm}
          />
          {renderPage()}
        </div>
      </main>
      <Toast message={state.toast} />
      <Modal
        type={state.modal}
        employees={state.employees}
        form={state.form}
        setForm={state.setForm}
        setModal={state.setModal}
        saveEmployee={state.saveEmployee}
        addDeposit={state.addDeposit}
        isSavingDeposit={state.isSavingDeposit}
        isSavingEmployee={state.isSavingEmployee}
      />
    </div>
  );
}
