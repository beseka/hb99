import { useEffect, useRef, useState } from 'react';
import type { AppData } from '../../../domain/goal';
import { Icon } from '../../../shared/ui/Icon';

export function ChartPicker({ data, onSelect }: { data: AppData; onSelect: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const entries = Object.entries(data.charts);
  const current = data.charts[data.activeChartId];
  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, []);
  const select = (id: string) => {
    onSelect(id);
    setOpen(false);
  };
  return (
    <div
      className="nice-select"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setOpen(false);
          return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          if (!open) {
            setOpen(true);
            setActiveIndex(
              Math.max(
                0,
                entries.findIndex(([id]) => id === data.activeChartId),
              ),
            );
          } else
            setActiveIndex(
              (index) =>
                (index + (event.key === 'ArrowDown' ? 1 : entries.length - 1)) % entries.length,
            );
        }
        if (event.key === 'Enter' && open) {
          event.preventDefault();
          select(entries[activeIndex][0]);
        }
      }}
    >
      <button
        className="nice-select-trigger"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setActiveIndex(
            Math.max(
              0,
              entries.findIndex(([id]) => id === data.activeChartId),
            ),
          );
          setOpen((value) => !value);
        }}
      >
        <Icon name="grid" size={16} />
        <span>{current?.title || 'Chart seç'}</span>
        <Icon name="chevron" size={15} />
      </button>
      {open && (
        <div className="nice-select-menu" role="listbox" aria-label="Chartlarım">
          {entries.map(([id, chart], index) => (
            <button
              key={id}
              type="button"
              role="option"
              aria-selected={id === data.activeChartId}
              className={`nice-select-option ${index === activeIndex ? 'is-keyboard-active' : ''}`}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => select(id)}
            >
              <span>{chart.title}</span>
              <small>{chart.year}</small>
              {id === data.activeChartId && <Icon name="check" size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
