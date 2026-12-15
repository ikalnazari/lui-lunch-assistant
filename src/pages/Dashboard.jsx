import React from 'react';
import { ArrowDownLeft, ArrowUpRight, CalendarCheck, ChartNoAxesCombined, Clock3, RefreshCw, Utensils, Users, Wallet } from 'lucide-react';
import Empty from '../components/shared/Empty.jsx';
import Stat from '../components/shared/Stat.jsx';
import Status from '../components/shared/Status.jsx';
import { money } from '../utils/format.js';

export default function Dashboard({
  employees, orders, employeeById, active, pending,
  spentToday, totalBalance, setPage, savePrice,
  refreshSheetData, isRefreshing, lastSync
}) {
  return (
    <>
      <div className="panel sync-panel">
        <div>
          <strong>Sumber saldo: Google Sheets</strong>
          <small>
            {lastSync
              ? `Terakhir diperbarui ${lastSync.toLocaleTimeString('id-ID')}`
              : 'Menunggu pembacaan data saldo'}
          </small>
        </div>

        <button
          className="secondary-btn compact"
          onClick={refreshSheetData}
          disabled={isRefreshing}
        >
          <RefreshCw
            size={14}
            className={isRefreshing ? 'spin' : ''}
          />
          {isRefreshing ? 'Memperbarui...' : 'Refresh saldo'}
        </button>
      </div>

      <div className="stats-grid">
        <Stat
          label="Total karyawan"
          value={employees.length}
          sub="Terdaftar dalam sistem"
          Icon={Users}
        />

        <Stat
          label="Hadir hari ini"
          value={`${active}/${employees.length}`}
          sub="Status kehadiran"
          Icon={CalendarCheck}
          tone="green"
        />

        <Stat
          label="Pesanan menunggu harga"
          value={pending}
          sub="Perlu input admin"
          Icon={Utensils}
          tone="orange"
        />

        <Stat
          label="Total deposit"
          value={money(totalBalance)}
          sub="Saldo seluruh karyawan"
          Icon={Wallet}
          tone="purple"
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel attendance-panel">
          <div className="panel-head">
            <div>
              <h2>Kehadiran karyawan</h2>
              <p>
                Atur siapa yang menerima pesan pemesanan hari ini.
              </p>
            </div>

            <button
              className="text-btn"
              onClick={() => setPage('attendance')}
            >
              Kelola <ArrowUpRight size={14} />
            </button>
          </div>

          <div className="attendance-summary">
            <div>
              <strong>{active}</strong>
              <span>Hadir</span>
            </div>

            <div>
              <strong>{employees.length - active}</strong>
              <span>Belum hadir / belum ditentukan</span>
            </div>

            <div className="progress-track">
              <div
                style={{
                  width: `${
                    employees.length
                      ? active / employees.length * 100
                      : 0
                  }%`
                }}
              />
            </div>
          </div>

          <div className="mini-list">
            {employees.slice(0, 5).map(e => (
              <div className="mini-row" key={e.id}>
                <div className="avatar small">
                  {e.name
                    .split(' ')
                    .slice(0, 2)
                    .map(x => x[0])
                    .join('')}
                </div>
                <span>{e.name}</span>
                <Status value={e.attendance} />
              </div>
            ))}
          </div>

          <button
            className="secondary-btn wide"
            onClick={() => setPage('attendance')}
          >
            Atur kehadiran
          </button>
        </section>

        <section className="panel order-panel">
          <div className="panel-head">
            <div>
              <h2>Pesanan terbaru</h2>
              <p>Pesanan yang masuk dari WhatsApp bot.</p>
            </div>

            <button
              className="text-btn"
              onClick={() => setPage('orders')}
            >
              Lihat semua <ArrowUpRight size={14} />
            </button>
          </div>

          {orders.length ? (
            orders.slice(0, 4).map(o => (
              <div className="order-row" key={o.id}>
                <div className="order-avatar">
                  <Utensils size={17} />
                </div>

                <div className="order-info">
                  <strong>
                    {employeeById(o.employeeId)?.name || 'Karyawan'}
                  </strong>
                  <span>{o.menu}</span>
                  <small>
                    <Clock3 size={12} /> {o.time}
                  </small>
                </div>

                <div className="order-price">
                  {o.price ? money(o.price) : 'Belum ada harga'}
                  <Status value={o.status} />
                </div>
              </div>
            ))
          ) : (
            <Empty text="Belum ada pesanan masuk." />
          )}
        </section>
      </div>

      <div className="bottom-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Ringkasan operasional</h2>
              <p>Aktivitas keuangan hari ini.</p>
            </div>
          </div>

          <div className="summary-line">
            <span>Pengeluaran makan siang</span>
            <strong>{money(spentToday)}</strong>
          </div>

          <div className="summary-line">
            <span>Pesanan tercatat</span>
            <strong>{orders.length}</strong>
          </div>

          <div className="summary-line">
            <span>Menunggu input harga</span>
            <strong>{pending}</strong>
          </div>

          <div className="summary-line">
            <span>Saldo deposit gabungan</span>
            <strong>{money(totalBalance)}</strong>
          </div>
        </section>

        <section className="panel quick-panel">
          <h2>Aksi cepat</h2>
          <p>Kelola operasional tanpa berpindah terlalu jauh.</p>

          <button onClick={() => setPage('deposits')}>
            <Wallet size={17} /> Tambah deposit
            <ArrowUpRight size={15} />
          </button>

          <button onClick={() => setPage('employees')}>
            <Users size={17} /> Kelola karyawan
            <ArrowUpRight size={15} />
          </button>

          <button onClick={() => setPage('reports')}>
            <ChartNoAxesCombined size={17} /> Lihat laporan
            <ArrowUpRight size={15} />
          </button>
        </section>
      </div>
    </>
  );
}

