import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CHART_TEMPLATES } from '../../../domain/goal';
import type { Language } from '../../../domain/goal';
import { Icon } from '../../../shared/ui/Icon';

export function NewChartModal({
  year,
  language,
  onClose,
  onCreate,
}: {
  year: number;
  language: Language;
  onClose: () => void;
  onCreate: (title: string, year: number, templateId: string) => void;
}) {
  const [templateId, setTemplateId] = useState('blank');
  const [title, setTitle] = useState('');
  const [targetYear, setTargetYear] = useState(year);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);

  const chooseTemplate = (id: string) => {
    setTemplateId(id);
    const found = CHART_TEMPLATES.find((item) => item.id === id);
    if (found && id !== 'blank' && !title.trim()) {
      setTitle(found.defaultTitle[language]);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (title.trim()) {
      onCreate(title.trim(), Math.max(2020, Math.min(2100, targetYear)), templateId);
    }
  };

  return (
    <>
      <div className="modal-shade" onClick={onClose} />
      <div
        className="chart-modal chart-modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label={language === 'en' ? 'Create new chart' : 'Yeni chart oluştur'}
      >
        <div className="modal-heading">
          <div>
            <span className="section-kicker">
              {language === 'en' ? 'NEW JOURNEY' : 'YENİ YOLCULUK'}
            </span>
            <h2>{language === 'en' ? 'Create new chart' : 'Yeni chart oluştur'}</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Kapat">
            <Icon name="close" size={20} />
          </button>
        </div>
        <form onSubmit={submit}>
          <label className="field-label">
            {language === 'en' ? 'Choose a template' : 'Şablon seç'}
          </label>
          <div className="template-grid">
            {CHART_TEMPLATES.map((tpl) => (
              <button
                type="button"
                key={tpl.id}
                className={`template-card ${templateId === tpl.id ? 'is-active' : ''}`}
                onClick={() => chooseTemplate(tpl.id)}
              >
                <span className="template-emoji">{tpl.icon}</span>
                <strong>{tpl.name[language]}</strong>
                <small>{tpl.description[language]}</small>
              </button>
            ))}
          </div>

          <label className="field-label target-label" htmlFor="new-chart-title">
            {language === 'en' ? 'Main goal title' : 'Ana hedef adı'}
          </label>
          <input
            ref={input}
            id="new-chart-title"
            className="text-field"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={64}
            placeholder={language === 'en' ? 'e.g. Marathon prep' : 'Örn. Maraton hazırlığı'}
            required
          />
          <label className="field-label target-label" htmlFor="new-chart-year">
            {language === 'en' ? 'Target year' : 'Hedef yılı'}
          </label>
          <input
            id="new-chart-year"
            className="text-field"
            type="number"
            value={targetYear}
            onChange={(event) => setTargetYear(Number(event.target.value))}
            min={2020}
            max={2100}
            required
          />
          <button className="primary-button modal-submit" type="submit">
            {language === 'en' ? 'Create chart' : 'Chart oluştur'} <Icon name="arrow" size={18} />
          </button>
        </form>
      </div>
    </>
  );
}
