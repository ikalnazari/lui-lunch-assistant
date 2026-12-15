import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Utensils, Wallet } from 'lucide-react';
import Stat from '../components/shared/Stat.jsx';
import { money } from '../utils/format.js';

export default function Reports({
  employees, orders, transactions, totalBalance
}) {
  const spent = transactions
    .filter(t => t.type === 'Pengeluaran')
    .reduce((s, t) => s + t.amount, 0);

  const topups = transactions
    .filter(t => t.type === 'Deposit')
    .reduce((s, t) => s + t.amount, 0);

  return (
    <>
      <div className="stats-grid">
        <Stat
          label="Total deposit tersisa"
          value={money(totalBalance)}
          sub="Saldo seluruh karyawan"
          Icon={Wallet}
        />

        <Stat
          label="Total top up tercatat"
          value={money(topups)}
          sub="Akumulasi uang masuk"
          Icon={ArrowDownLeft}
          tone="green"
        />

        <Stat
          label="Total pengeluaran tercatat"
          value={money(spent)}
          sub="Akumulasi pemotongan"
          Icon={ArrowUpRight}
          tone="orange"
        />

        <Stat
          label="Pesanan selesai"
          value={orders.filter(o => o.status === 'Selesai').length}
          sub="Pesanan dengan harga final"
          Icon={Utensils}
        />
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Saldo per karyawan</h2>
            <p>
              Ringkasan saldo saat ini. Periode laporan dapat
              ditambahkan pada tahap berikutnya.
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Karyawan</th>
                <th>Saldo</th>
                <th>Transaksi tercatat</th>
              </tr>
            </thead>

            <tbody>
              {employees.map(e => (
                <tr key={e.id}>
                  <td><strong>{e.name}</strong></td>
                  <td className="amount">{money(e.balance)}</td>
                  <td>
                    {transactions.filter(
                      t => t.employeeId === e.id
                    ).length}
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

