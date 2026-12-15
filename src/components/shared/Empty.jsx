import React from 'react';
import { Utensils } from 'lucide-react';

export default function Empty({ text }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Utensils size={20} />
      </div>
      <strong>{text}</strong>
    </div>
  );
}
