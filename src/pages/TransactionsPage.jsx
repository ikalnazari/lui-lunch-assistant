import React from 'react';
import Empty from '../components/shared/Empty.jsx';
import Status from '../components/shared/Status.jsx';
import { money } from '../utils/format.js';

export default function Transactions({ transactions, employeeById }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Riwayat transaksi</h2>
          <p>
            Seluruh penambahan dan pemotongan deposit.
          </p>
        </div>
      </div>

      {transactions.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Karyawan</th>
                <th>Keterangan</th>
                <th>Jenis</th>
                <th>Nominal</th>
                <th>Bukti</th>
              </tr>
            </thead>

            <tbody>
              {transactions.map(t => (
                <tr key={t.id}>
                  <td>{t.date}</td>
                  <td>{employeeById(t.employeeId)?.name}</td>
                  <td>{t.note}</td>
                  <td><Status value={t.type} /></td>
                  <td className="amount">
                    {t.type === 'Deposit' ? '+' : '-'}
                    {money(t.amount)}
                  </td>
                  <td>
                    {t.proofUrl ? (
                      <a
                        className="proof-link"
                        href={t.proofUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Lihat bukti
                      </a>
                    ) : (
                      <span className="muted">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty text="Belum ada transaksi. Transaksi akan muncul setelah deposit ditambahkan atau pesanan diberi harga." />
      )}
    </section>
  );
}

