import React from 'react';
import { ChevronDown, X } from 'lucide-react';
import { routes } from '../../app/routes.js';

export default function Sidebar({ route, navigate, mobileOpen, setMobileOpen, pending }) {
  return (
    <>
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">LUI</div>
          <div>
            <strong>Lunch Assistant</strong>
            <span>INTERNAL SYSTEM</span>
          </div>
          <button
            className="icon-btn mobile-close"
            aria-label="Tutup navigasi"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <nav>
          {routes.map(({ id, label, Icon }) => (
            <button
              key={id}
              className={`nav-item ${route.id === id ? 'selected' : ''}`}
              onClick={() => {
                navigate(id);
                setMobileOpen(false);
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
              {id === 'orders' && pending > 0 && (
                <b className="nav-count">{pending}</b>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="whatsapp-status">
            <span className="status-dot"></span>
            <div>
              <strong>WhatsApp Bot</strong>
              <small>Belum terhubung</small>
            </div>
            <span className="status-pill">OFF</span>
          </div>

          <div className="admin-profile">
            <div className="avatar">A</div>
            <div>
              <strong>Admin LUI</strong>
              <small>Administrator</small>
            </div>
            <ChevronDown size={15} />
          </div>
        </div>
      </aside>
      {mobileOpen && (
        <div className="scrim" onClick={() => setMobileOpen(false)} />
      )}
    </>
  );
}
