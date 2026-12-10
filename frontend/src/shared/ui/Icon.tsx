import type { CSSProperties } from 'react';

export type IconName =
  | 'arrow'
  | 'back'
  | 'calendar'
  | 'chevron'
  | 'left'
  | 'right'
  | 'bell'
  | 'close'
  | 'plus'
  | 'check'
  | 'grid'
  | 'spark';

export function Icon({
  name,
  size = 20,
  style,
}: {
  name: IconName;
  size?: number;
  style?: CSSProperties;
}) {
  const paths: Record<IconName, React.ReactNode> = {
    arrow: (
      <>
        <path d="M5 12h14m-6-6 6 6-6 6" />
      </>
    ),
    back: <path d="M19 12H5m6 6-6-6 6-6" />,
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4m10-4v4M3 10h18" />
      </>
    ),
    chevron: <path d="m6 9 6 6 6-6" />,
    left: <path d="m15 18-6-6 6-6" />,
    right: <path d="m9 18 6-6-6-6" />,
    bell: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />,
    close: <path d="M18 6 6 18M6 6l12 12" />,
    plus: <path d="M12 5v14M5 12h14" />,
    check: <path d="m5 12 4 4L19 6" />,
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    spark: (
      <path d="m12 2 1.8 7.2L21 11l-7.2 1.8L12 20l-1.8-7.2L3 11l7.2-1.8L12 2Zm7 16 .6 1.4L21 20l-1.4.6L19 22l-.6-1.4L17 20l1.4-.6L19 18Z" />
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      {paths[name]}
    </svg>
  );
}

export function Logo() {
  return (
    <svg
      className="brand-mark"
      viewBox="0 0 58 58"
      fill="none"
      aria-label="BuildYou dört yapraklı yonca logosu"
      role="img"
    >
      <path
        d="M28.8 27.8C19.6 27.8 12.5 25.2 12.5 17.3c0-5.5 4.1-9.6 9.2-9.6 4.7 0 7.1 3.7 7.1 8.4 0-4.7 2.5-8.4 7.2-8.4 5.1 0 9.2 4.1 9.2 9.6 0 7.9-7.2 10.5-16.4 10.5Z"
        fill="#9baa78"
      />
      <path
        d="M30.2 28.8c0-9.2 2.6-16.3 10.5-16.3 5.5 0 9.6 4.1 9.6 9.2 0 4.7-3.7 7.1-8.4 7.1 4.7 0 8.4 2.5 8.4 7.2 0 5.1-4.1 9.2-9.6 9.2-7.9 0-10.5-7.2-10.5-16.4Z"
        fill="#778c59"
      />
      <path
        d="M29.2 30.2c9.2 0 16.3 2.6 16.3 10.5 0 5.5-4.1 9.6-9.2 9.6-4.7 0-7.1-3.7-7.1-8.4 0 4.7-2.5 8.4-7.2 8.4-5.1 0-9.2-4.1-9.2-9.6 0-7.9 7.2-10.5 16.4-10.5 16.4Z"
        fill="#aab987"
      />
      <path
        d="M27.8 29.2c0 9.2-2.6 16.3-10.5 16.3-5.5 0-9.6-4.1-9.6-9.2 0-4.7 3.7-7.1 8.4-7.1-4.7 0-8.4-2.5-8.4-7.2 0-5.1 4.1-9.2 9.6-9.2 7.9 0 10.5 7.2 10.5 16.4Z"
        fill="#899d68"
      />
      <path
        d="M29 18v22M18 29h22"
        stroke="#f9f6ef"
        strokeWidth="2"
        strokeLinecap="round"
        opacity=".94"
      />
    </svg>
  );
}
