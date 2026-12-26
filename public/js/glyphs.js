// The line icons of every page, in a 24 by 24 box. icon() draws one inline, and icons.js puts them all in a sprite.
// No DOM access, so scripts/pages.js uses them too.
export const GLYPHS = {
  arrow: '<path d="M3 12h17M13 5l7 7-7 7"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  x: '<path d="M6 6l12 12M6 18 18 6"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  heart: '<path d="M12 21S2 15 2 8.5C2 3 9 1 12 6c3-5 10-3 10 2.5C22 15 12 21 12 21Z"/>',
  globe: '<path d="M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z"/>',
  user: '<path d="M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0"/>',
  grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 1 0 6 0"/>',
  play: '<path d="M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM10 8l6 4-6 4z"/>',
  edit: '<path d="M3 21l4.7-1.1L21 6.6A2.55 2.55 0 0 0 17.4 3L4.1 16.3 3 21ZM15 5.5l3.5 3.5"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  mail: '<path d="M2 5h20v14H2zM2 6l10 7 10-7M3 18l6-7m12 7-6-7"/>',
  open: '<path d="M2 9l10-7 10 7v12H2zM2 9l10 6 10-6M3 20l6-7m12 7-6-7"/>',
  search: '<path d="M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5"/>',
  download: '<path d="M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5"/>',
  undo: '<path d="M3 10h11a6 6 0 0 1 0 12h-2M3 10l6-6m-6 6 6 6"/>',
  redo: '<path d="M21 10H10a6 6 0 0 0 0 12h2M21 10l-6-6m6 6-6 6"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/>',
  copy: '<path d="M8 8h13v13H8zM15 5V3H3v12h2"/>',
  link: '<path d="M8 10l-3 3a4.25 4.25 0 0 0 6 6l3-3M10 8l3-3a4.25 4.25 0 0 1 6 6l-3 3M8 16l8-8"/>',
  calendar: '<path d="M3 5h18v16H3zM7 3v4m10-4v4M3 10h18"/>',
  pin: '<path d="M19 10q0 5-7 12Q5 15 5 10a7 7 0 0 1 14 0Zm-4 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6l1 1 2-3M3 12l1 1 2-3M3 18l1 1 2-3"/>',
  full: '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  leaf: '<path d="M4 21 16 9m-9 9Q1 8 20 3q0 18-13 15Z"/>',
  refresh: '<path d="M20 10a8 8 0 1 0-2 8M20 4v6h-6"/>',
  layout: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  pen: '<path d="M3 21l4.7-1.1L21 6.6A2.55 2.55 0 0 0 17.4 3L4.1 16.3 3 21ZM15 5.5l3.5 3.5"/>',
  palette:
    '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 0 1 1.6-1.6h2c3 0 5.6-2.5 5.6-5.6C22 6 17.5 2 12 2z"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4M17 19h4"/>',
  reset: '<path d="M20 10a8 8 0 1 0-2 8M20 4v6h-6"/>',
  monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  decline:
    '<path d="M17 14V2M9 18.1 10 14H4.2a2 2 0 0 1-1.9-2.6l2.3-7A2 2 0 0 1 6.5 3H17v11l-4 8a2.6 2.6 0 0 1-2.9-1.8z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9"/><path d="M12 8C10 4 6 4 6 6.5S10 8 12 8c2 0 6-.5 6-1.5S14 4 12 8Z"/>',
  upload: '<path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 10a4 4 0 0 1 0 8"/><path d="M12 12v9M9 15l3-3 3 3"/>',
  share:
    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
};

// An inline icon of size pixels, hidden from screen readers.
export const icon = (name, size = 20) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name]}</svg>`;
