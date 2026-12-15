import React from 'react';
import { Plus, Send } from 'lucide-react';

export default function PageHeading({ route, startCollection, setModal, setForm }) {
  const dashboard = route.id === 'dashboard';
  const employees = route.id === 'employees';
  const deposits = route.id === 'deposits';
  const title = dashboard ? 'Ringkasan operasional' : route.label;

  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">LUI LUNCH ASSISTANT</div>
        <h1>{title}</h1>
        <p>
          {dashboard
            ? 'Pantau aktivitas makan siang karyawan hari ini.'
            : `Kelola ${route.label.toLowerCase()} LUI Lunch Assistant.`}
        </p>
      </div>
      {dashboard && (
        <button className="primary-btn" onClick={startCollection}>
          <Send size={16} /> Mulai pendataan
        </button>
      )}
      {employees && (
        <button
          className="primary-btn"
          onClick={() => {
            setForm({});
            setModal('employee');
          }}
        >
          <Plus size={16} /> Tambah karyawan
        </button>
      )}
      {deposits && (
        <button
          className="primary-btn"
          onClick={() => {
            setForm({ method: 'Transfer' });
            setModal('deposit');
          }}
        >
          <Plus size={16} /> Tambah deposit
        </button>
      )}
    </div>
  );
}
