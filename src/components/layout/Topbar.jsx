import React from 'react';
import { Bell, Menu } from 'lucide-react';

export default function Topbar({ title, sheetStatus, setMobileOpen }) {
  const connected = sheetStatus.startsWith('Sheets tersambung');

  return (
    <header className="topbar">
      <button
        className="icon-btn menu-toggle"
        aria-label="Buka navigasi"
        onClick={() => setMobileOpen(true)}
      >
        <Menu size={20} />
      </button>
      <div className="breadcrumb">LUI <span>/</span> {title}</div>
      <div className="top-actions">
        <span className="today-label">
          {new Date().toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })}
        </span>
        <span className={`connection-status ${connected ? 'connected' : ''}`}>
          {sheetStatus}
        </span>
        <button className="icon-btn notification" aria-label="Notifikasi">
          <Bell size={18} />
          <i></i>
        </button>
      </div>
    </header>
  );
}
