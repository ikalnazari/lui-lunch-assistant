import React from 'react';
import { RefreshCw, Users, Wallet } from 'lucide-react';
import Stat from '../components/shared/Stat.jsx';
import Status from '../components/shared/Status.jsx';
import { money } from '../utils/format.js';

export default function Deposit({
  employees, totalBalance, refreshSheetData,
  isRefreshing, lastSync
}) {
  return (
    <>
      <div className="panel sync-panel">
        <div>
          <strong>Saldo tersinkron dari Google Sheets</strong>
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
          label="Total saldo aktif"
          value={money(totalBalance)}
          sub="Gabungan seluruh deposit"
          Icon={Wallet}
        />

        <Stat
          label="Jumlah pemilik saldo"
          value={employees.filter(e => e.balance > 0).length}
          sub="Karyawan dengan saldo positif"
          Icon={Users}
          tone="green"
        />
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Saldo deposit karyawan</h2>
          </div>

          <span className="status neutral">
            <i />Mode baca saja
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama karyawan</th>
                <th>Saldo saat ini</th>
                <th>Status saldo</th>
              </tr>
            </thead>

            <tbody>
              {employees.map(e => (
                <tr key={e.id}>
                  <td><strong>{e.name}</strong></td>
                  <td className="amount">{money(e.balance)}</td>
                  <td>
                    <Status
                        value={
                        e.balance < 0
                          ? 'Minus'
                          : e.balance === 0
                          ? 'Habis'
                          : e.balance < 15000
                          ? 'Menipis'
                          : 'Mencukupi'
                          
                        }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

