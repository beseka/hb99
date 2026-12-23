import { useEffect, useId, useRef, useState } from 'react';
import type { Language } from '../../domain/goal';
import { Icon } from './Icon';

export type FilterOption<T extends string> = { value: T; label: string };

export function FilterSelect<T extends string>({
  value,
  options,
  language,
  onChange,
}: {
  value: T;
  options: FilterOption<T>[];
  language: Language;
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, []);

  const select = (next: T) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <div
      className="filter-select"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setOpen(false);
          return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          if (!open) {
            setActiveIndex(selectedIndex);
            setOpen(true);
          } else {
            setActiveIndex(
              (index) =>
                (index + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length,
            );
          }
        }
        if (event.key === 'Enter' && open) {
          event.preventDefault();
          select(options[activeIndex].value);
        }
      }}
    >
      <button
        type="button"
        className={`filter-select-trigger ${value !== options[0].value ? 'has-filter' : ''}`}
        aria-label={`${language === 'en' ? 'Filter' : 'Filtre'}: ${options[selectedIndex].label}`}
        title={`${language === 'en' ? 'Filter' : 'Filtre'}: ${options[selectedIndex].label}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => {
          setActiveIndex(selectedIndex);
          setOpen((wasOpen) => !wasOpen);
        }}
      >
        <Icon name="filter" size={18} />
        <Icon name="chevron" size={13} />
      </button>
      {open && (
        <div
          className="nice-select-menu filter-select-menu"
          id={menuId}
          role="listbox"
          aria-label={language === 'en' ? 'Habit filters' : 'Alışkanlık filtreleri'}
        >
          {options.map((option, index) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              className={`nice-select-option ${index === activeIndex ? 'is-keyboard-active' : ''}`}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => select(option.value)}
            >
              <span>{option.label}</span>
              {option.value === value && <Icon name="check" size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
