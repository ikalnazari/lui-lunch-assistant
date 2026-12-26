import React from 'react';

export default function SettingsSection({
  id,
  icon,
  title,
  subtitle,
  tone = 'blue',
  children,
  className = ''
}) {
  return (
    <section
      id={id}
      className={`settings-section settings-tone-${tone} ${className}`.trim()}
    >
      <div className="settings-section-head">
        <span className="settings-section-icon">{icon}</span>
        <div className="settings-section-title">
          <strong>{title}</strong>
          {subtitle ? <small>{subtitle}</small> : null}
        </div>
      </div>
      {children}
    </section>
  );
}
