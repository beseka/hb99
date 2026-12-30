import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon';

export type NiceOption<T extends string> = { value: T; label: string };

export function NiceSelect<T extends string>({ id, label, value, options, onChange }: {
  id?: string;
  label: string;
  value: T;
  options: NiceOption<T>[];
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));

  useEffect(() => {
    const onOutside = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
  }, []);

  const select = (next: T) => {
    onChange(next);
    setOpen(false);
    trigger.current?.focus();
  };

  return <div className="form-nice-select" ref={root} onKeyDown={(event) => {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setActiveIndex(selectedIndex);
        setOpen(true);
      } else {
        setActiveIndex((current) => (current + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length);
      }
    } else if (event.key === 'Home' && open) {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End' && open) {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      select(options[activeIndex].value);
    }
  }}>
    <button id={id} ref={trigger} className="form-nice-trigger" type="button"
      aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={menuId}
      onClick={() => { setActiveIndex(selectedIndex); setOpen((current) => !current); }}>
      <span>{options[selectedIndex].label}</span><Icon name="chevron" size={16} />
    </button>
    {open && <div className="nice-select-menu form-nice-menu" id={menuId} role="listbox" aria-label={label}>
      {options.map((option, index) => <button key={option.value} type="button" role="option"
        aria-selected={option.value === value}
        className={`nice-select-option ${index === activeIndex ? 'is-keyboard-active' : ''}`}
        onMouseEnter={() => setActiveIndex(index)} onClick={() => select(option.value)}>
        <span>{option.label}</span>{option.value === value && <Icon name="check" size={15} />}
      </button>)}
    </div>}
  </div>;
}
