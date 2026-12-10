import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '../../../shared/ui/Icon';

export function NewChartModal({
  year,
  onClose,
  onCreate,
}: {
  year: number;
  onClose: () => void;
  onCreate: (title: string, year: number) => void;
}) {
  const [title, setTitle] = useState('');
  const [targetYear, setTargetYear] = useState(year);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (title.trim()) onCreate(title.trim(), Math.max(2020, Math.min(2100, targetYear)));
  };
  return (
    <>
      <div className="modal-shade" onClick={onClose} />
      <div className="chart-modal" role="dialog" aria-modal="true" aria-label="Yeni chart oluştur">
        <div className="modal-heading">
          <div>
            <span className="section-kicker">YENİ YOLCULUK</span>
            <h2>Yeni chart oluştur</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Kapat">
            <Icon name="close" size={20} />
          </button>
        </div>
        <form onSubmit={submit}>
          <label className="field-label" htmlFor="new-chart-title">
            Ana hedef adı
          </label>
          <input
            ref={input}
            id="new-chart-title"
            className="text-field"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={64}
            placeholder="Örn. Maraton hazırlığı"
            required
          />
          <label className="field-label target-label" htmlFor="new-chart-year">
            Hedef yılı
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
            Chart oluştur <Icon name="arrow" size={18} />
          </button>
        </form>
      </div>
    </>
  );
}
