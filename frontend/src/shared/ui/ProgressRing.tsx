import type { CSSProperties } from 'react';
import { formatPercent } from '../../domain/goal';

export function ProgressRing({
  value,
  secondary,
  size = 'normal',
}: {
  value: number;
  secondary: string;
  size?: 'normal' | 'large';
}) {
  return (
    <div
      className={`progress-ring ${size === 'large' ? 'large' : ''}`}
      style={{ '--progress': `${value * 100}%` } as CSSProperties}
    >
      <div className="ring-center">
        <strong>{formatPercent(value)}</strong>
        <span>{secondary}</span>
      </div>
    </div>
  );
}
