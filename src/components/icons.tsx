const PATHS = {
  home: <><path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-5v-6h-4v6H5a1 1 0 01-1-1z" /></>,
  move: <><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" /></>,
  check: <><path d="M9 4h6v3H9zM9 5H6v16h12V5h-3M9 14l2 2 4-4" /></>,
  pill: <><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)" /><path d="M9.5 9.5l5 5" /></>,
  chart: <><path d="M5 20V10M12 20V4M19 20v-7" /></>,
  stack: <><path d="M12 4l9 5-9 5-9-5 9-5zM3 14l9 5 9-5" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18 14.5c1.9.6 3 2.6 3.5 5.5" /></>,
  out: <><path d="M14 4H6a1 1 0 00-1 1v14a1 1 0 001 1h8M10 12h11M17 8l4 4-4 4" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  bell: <><path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  left: <><path d="M15 5l-7 7 7 7" /></>,
  right: <><path d="M9 5l7 7-7 7" /></>,
  down: <><path d="M5 9l7 7 7-7" /></>,
  x: <><path d="M6 6l12 12M18 6L6 18" /></>,
  ok: <><path d="M5 12.5l4.5 4.5L19 7.5" /></>,
  trash: <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>,
  cal: <><rect x="4" y="5.5" width="16" height="14.5" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  redo: <><path d="M20 11a8 8 0 10-2.3 6.2M20 5v6h-6" /></>,
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, width = 1.6 }: { name: IconName; size?: number; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

export function Logo({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
      <rect width="64" height="64" rx="16" fill="#0E7490" />
      <path d="M43.5 14.2A21 21 0 1 0 52.6 28" fill="none" stroke="#8FD3E0" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="19" r="3.6" fill="#FDB022" />
      <g transform="rotate(45 32 32)">
        <path d="M25 31v-6.5a7 7 0 0 1 14 0V31z" fill="#fff" />
        <path d="M25 33h14v6.5a7 7 0 0 1-14 0z" fill="#8FD3E0" />
      </g>
    </svg>
  );
}
