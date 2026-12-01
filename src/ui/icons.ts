/** Icônes vectorielles maison (trait cohérent, coins arrondis). */
const wrap = (body: string, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  coin: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f2c14e" stroke="#8a5a1c" stroke-width="1.6"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#b07a22" stroke-width="1.4"/><path d="M12 8.5v7M9.8 10.4h4.4M9.8 13.6h4.4" stroke="#8a5a1c" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  life: `<svg viewBox="0 0 24 24"><path d="M12 2.5C9 7 5.5 10.5 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10.5 15 7 12 2.5z" fill="#ffcf6b" stroke="#8a5a1c" stroke-width="1.6"/><path d="M9 15a3 3 0 0 0 3 3" stroke="#fff6d8" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>`,
  wave: wrap('<path d="M2 12c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/><path d="M2 17c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/><path d="M2 7c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/>'),
  pause: wrap('<path d="M9 5v14M15 5v14"/>'),
  play: wrap('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'),
  fast: wrap('<path d="M4 5l8 7-8 7zM12 5l8 7-8 7z" fill="currentColor"/>'),
  star: `<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="currentColor" stroke="#5c3a10" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
  lock: wrap('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  pearl: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="#f5f0ff" stroke="#8d7bb8" stroke-width="1.5"/><circle cx="9.3" cy="9.2" r="2.4" fill="#ffffff"/><path d="M14.5 17.5a6 6 0 0 0 3-3" stroke="#c6b8e8" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>`,
  flush: wrap('<path d="M3 15c3-4 6-4 9 0s6 4 9 0"/><path d="M12 3v8M8.5 7.5 12 11l3.5-3.5"/>'),
  back: wrap('<path d="M15 5l-7 7 7 7"/>'),
  close: wrap('<path d="M6 6l12 12M18 6L6 18"/>'),
  gear: wrap('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
  book: wrap('<path d="M4 4.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H4z"/><path d="M20 4.5h-6a2 2 0 0 0-2 2V20a2 2 0 0 1 2-2h6z"/>'),
  anvil: wrap('<path d="M3 8h13l5-2v5h-5a4 4 0 0 1-4 4v2h3v3H7v-3h3v-2a4 4 0 0 1-4-4H3z"/>'),
  target: wrap('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
  up: wrap('<path d="M12 19V6M6 11l6-6 6 6"/>'),
  sell: wrap('<path d="M12 3v18M16.5 7H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H7"/>'),
  restart: wrap('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>'),
  home: wrap('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
  crown: `<svg viewBox="0 0 24 24"><path d="M3 18l1.5-10 5 4.5L12 5l2.5 7.5 5-4.5L21 18z" fill="#7fd6ff" stroke="#1f5a78" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  map: wrap('<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>'),
  sound: wrap('<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
} as const;

export type IconName = keyof typeof ICONS;
