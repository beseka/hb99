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
  | 'spark'
  | 'sun'
  | 'moon'
  | 'download'
  | 'upload'
  | 'share'
  | 'trash'
  | 'copy'
  | 'archive'
  | 'flame'
  | 'timer'
  | 'search'
  | 'filter'
  | 'globe'
  | 'book'
  | 'today'
  | 'award'
  | 'image'
  | 'edit';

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
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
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
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
      </>
    ),
    moon: <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />,
    download: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m4-5 5 5 5-5m-5 5V3" />,
    upload: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m14-7-5-5-5 5m5-5v12" />,
    share: (
      <>
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </>
    ),
    copy: (
      <>
        <rect x="9" y="9" width="13" height="13" rx="2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      </>
    ),
    archive: (
      <>
        <rect x="2" y="3" width="20" height="5" rx="1" />
        <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8m-10 4h4" />
      </>
    ),
    flame: (
      <path d="M12 2c1 4-2 6-2 9a4 4 0 0 0 8 0c0-3-2-5-2-7-2 2-3 1-4-2Zm0 18a6 6 0 0 1-6-6c0-4 3-7 6-12 3 5 6 8 6 12a6 6 0 0 1-6 6Z" />
    ),
    timer: (
      <>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 1.5M9 2h6" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m21 21-4.35-4.35" />
      </>
    ),
    filter: <path d="M4 7h16M7 12h10m-7 5h4M8 5v4m8 1v4m-4 1v4" />,
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </>
    ),
    book: (
      <>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
      </>
    ),
    today: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    award: (
      <>
        <circle cx="12" cy="8" r="6" />
        <path d="M8.21 13.89 7 23l5-3 5 3-1.21-9.12" />
      </>
    ),
    image: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4L16.5 3.5Z" />
      </>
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
        d="M29.2 30.2c9.2 0 16.3 2.6 16.3 10.5 0 5.5-4.1 9.6-9.2 9.6-4.7 0-7.1-3.7-7.1-8.4 0 4.7-2.5 8.4-7.2 8.4-5.1 0-9.2-4.1-9.2-9.6 0-7.9 7.2-10.5 16.4-10.5Z"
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
