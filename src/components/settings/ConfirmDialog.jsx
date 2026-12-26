import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmDialog({
  title,
  description,
  confirmLabel = 'Hapus',
  cancelLabel = 'Batal',
  onConfirm,
  onCancel
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onCancel();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  return (
    <div
      className="modal-backdrop settings-confirm-backdrop"
      role="presentation"
      onClick={onCancel}
    >
      <div
        className="modal settings-confirm-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="settings-confirm-title"
        aria-describedby="settings-confirm-description"
        onClick={event => event.stopPropagation()}
      >
        <div className="settings-confirm-icon">
          <AlertTriangle size={20} />
        </div>
        <button
          className="icon-btn settings-confirm-close"
          type="button"
          aria-label="Tutup dialog konfirmasi"
          onClick={onCancel}
        >
          <X size={17} />
        </button>
        <h2 id="settings-confirm-title">{title}</h2>
        <p id="settings-confirm-description">{description}</p>
        <div className="settings-confirm-actions">
          <button
            className="secondary-btn"
            type="button"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            className="primary-btn settings-confirm-danger"
            type="button"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
