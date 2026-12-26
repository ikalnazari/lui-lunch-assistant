import React, { useMemo, useState } from 'react';
import { MessageSquareText, RotateCcw, Search, SearchX } from 'lucide-react';
import {
  CHAT_TEMPLATES,
  CHAT_TEMPLATE_GROUPS,
  DEFAULT_CHAT_TEMPLATES
} from '../../shared/chatTemplates.js';
import SettingsSection from './SettingsSection.jsx';

const GROUP_TONES = {
  otomatis: 'blue',
  notifikasi: 'green',
  percakapan: 'violet',
  pesanan: 'amber',
  kesalahan: 'rose'
};

function TemplateCard({ template, value, error, onChange, onRequestReset }) {
  const placeholders = template.placeholders || [];
  const isCustomized =
    String(value || '') !== DEFAULT_CHAT_TEMPLATES[template.id];
  const text = String(value || '');
  const lineCount = Math.max(4, text.split('\n').length + 1);

  return (
    <details className="template-card">
      <summary>
        <div className="template-summary-text">
          <strong>{template.title}</strong>
          <small>{template.subtitle}</small>
        </div>
        <div className="template-summary-meta">
          {isCustomized ? (
            <span className="template-badge is-modified">Diubah</span>
          ) : null}
          {placeholders.length ? (
            <span className="template-badge">
              {placeholders.length} placeholder
            </span>
          ) : null}
        </div>
      </summary>
      <div className="template-card-body">
        <div className="template-editor-head">
          <label className="field-label" htmlFor={`template-${template.id}`}>
            Isi template
          </label>
          <span className="template-char-count">
            {text.trim().length}/5000
          </span>
        </div>
        <textarea
          id={`template-${template.id}`}
          className={error ? 'input-error' : ''}
          rows={Math.min(14, lineCount)}
          value={text}
          aria-invalid={Boolean(error)}
          onChange={event => onChange(template.id, event.target.value)}
        />
        {error ? <p className="field-error">{error}</p> : null}
        {placeholders.length ? (
          <div className="template-placeholder-block">
            <span className="template-placeholder-label">Placeholder tersedia</span>
            <div className="template-placeholder-list">
              {placeholders.map(item => (
                <code key={item}>{`{{${item}}}`}</code>
              ))}
            </div>
          </div>
        ) : (
          <p className="settings-help">Template ini tidak membutuhkan placeholder.</p>
        )}
        <div className="template-card-actions">
          <button
            className="secondary-btn"
            type="button"
            disabled={!isCustomized}
            onClick={() => onRequestReset(template)}
          >
            <RotateCcw size={13} /> Reset ke default
          </button>
        </div>
      </div>
    </details>
  );
}

export default function TemplateSettings({
  templates,
  errors = {},
  onChange,
  onRequestConfirm
}) {
  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState('all');

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      CHAT_TEMPLATES.filter(template => {
        const matchesGroup =
          activeGroup === 'all' || template.group === activeGroup;
        const matchesQuery =
          !normalizedQuery ||
          template.title.toLowerCase().includes(normalizedQuery) ||
          template.subtitle.toLowerCase().includes(normalizedQuery) ||
          template.id.toLowerCase().includes(normalizedQuery) ||
          String(templates[template.id] || '')
            .toLowerCase()
            .includes(normalizedQuery);
        return matchesGroup && matchesQuery;
      }),
    [activeGroup, normalizedQuery, templates]
  );

  const groups = CHAT_TEMPLATE_GROUPS.filter(
    group => activeGroup === 'all' || group.id === activeGroup
  );

  function handleReset(template) {
    const run = () => onChange(template.id, DEFAULT_CHAT_TEMPLATES[template.id]);
    if (!onRequestConfirm) {
      run();
      return;
    }
    onRequestConfirm({
      title: 'Reset template ke default?',
      description: `Isi template "${template.title}" akan dikembalikan ke teks default. Perubahan baru diterapkan setelah Anda menekan Simpan Pengaturan.`,
      confirmLabel: 'Reset ke default',
      onConfirm: run
    });
  }

  return (
    <>
      <SettingsSection
        icon={<MessageSquareText size={18} />}
        title="Template Pesan Bot"
        subtitle="Cari dan ubah teks balasan bot. Klik salah satu template untuk membuka editornya."
        tone="blue"
      >
        <div className="template-toolbar">
          <div className="template-search">
            <Search size={15} />
            <input
              type="search"
              value={query}
              placeholder="Cari nama template atau isi pesan..."
              aria-label="Cari template pesan"
              onChange={event => setQuery(event.target.value)}
            />
          </div>
          <div
            className="template-filter"
            role="group"
            aria-label="Filter grup template"
          >
            <button
              type="button"
              className={`template-filter-btn ${activeGroup === 'all' ? 'is-active' : ''}`}
              aria-pressed={activeGroup === 'all'}
              onClick={() => setActiveGroup('all')}
            >
              Semua
              <span>{CHAT_TEMPLATES.length}</span>
            </button>
            {CHAT_TEMPLATE_GROUPS.map(group => {
              const count = CHAT_TEMPLATES.filter(
                item => item.group === group.id
              ).length;
              return (
                <button
                  key={group.id}
                  type="button"
                  className={`template-filter-btn ${activeGroup === group.id ? 'is-active' : ''}`}
                  aria-pressed={activeGroup === group.id}
                  onClick={() => setActiveGroup(group.id)}
                >
                  {group.title}
                  <span>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
        <p className="template-result-info">
          Menampilkan <strong>{filtered.length}</strong> dari{' '}
          {CHAT_TEMPLATES.length} template
          {normalizedQuery ? ` untuk pencarian "${query.trim()}"` : ''}.
        </p>
      </SettingsSection>

      {!filtered.length ? (
        <div className="settings-empty settings-empty-large">
          <SearchX size={22} />
          <strong>Tidak ada template yang cocok</strong>
          <small>Coba kata kunci lain atau pilih grup "Semua".</small>
        </div>
      ) : null}

      {groups.map(group => {
        const items = filtered.filter(item => item.group === group.id);
        if (!items.length) return null;

        return (
          <SettingsSection
            key={group.id}
            icon={<MessageSquareText size={18} />}
            title={group.title}
            subtitle={group.subtitle}
            tone={GROUP_TONES[group.id] || 'blue'}
          >
            <div className="template-list">
              {items.map(template => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  value={templates[template.id]}
                  error={errors[template.id]}
                  onChange={onChange}
                  onRequestReset={handleReset}
                />
              ))}
            </div>
          </SettingsSection>
        );
      })}
    </>
  );
}
