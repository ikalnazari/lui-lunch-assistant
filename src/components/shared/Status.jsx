import React from 'react';

  export default function Status({ value }) {
      let cls =
        value === 'Hadir' ||
        value === 'Selesai' ||
        value === 'Mencukupi'
          ? 'success'
          : value === 'Izin' ||
            value === 'Cuti' ||
            value === 'Menunggu harga' ||
            value === 'Menunggu konfirmasi' ||
            value === 'Diproses'
            ? 'warning'
            : value === 'Tidak hadir' ||
              value === 'Menipis'
              ? 'danger'
              : 'neutral';

  return (
    <span className={`status ${cls}`}>
      <i />
      {value}
    </span>
  );
}

