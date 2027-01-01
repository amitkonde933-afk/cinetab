// Full Google Apps Launcher catalog (43 apps matching Google's official grid & order)
// Crisp multicolor inline SVGs — zero external icon requests, sharp at every DPI.

export const GOOGLE_FAVORITES = [
  {
    id: 'account',
    label: 'Account',
    url: 'https://myaccount.google.com',
    dynamicAvatar: true
  },
  {
    id: 'drive',
    label: 'Drive',
    url: 'https://drive.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#0066da" d="M17.5 34 11 45l-6-10.5L11.5 23z"/><path fill="#00ac47" d="M17.5 8 5.5 28.5 11 38l12-20.5z"/><path fill="#ea4335" d="M36.5 28.5 42.5 39l-6 6H12l5.5-10.5h20z"/><path fill="#ffba00" d="M30.5 8h-13l13 22.5h13z"/><path fill="#00832d" d="M11.5 23 5.5 34 11 44l6-10z"/><path fill="#2684fc" d="M12 45h24.5l5.5-10.5H17.5z"/></svg>`
  },
  {
    id: 'gmail',
    label: 'Gmail',
    url: 'https://mail.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285f4" d="M6 15v23a3 3 0 0 0 3 3h5V22.5L6 16.5Z"/><path fill="#34a853" d="M42 15v23a3 3 0 0 1-3 3h-5V22.5l8-6Z"/><path fill="#fbbc04" d="M34 10v12.5l8-6V12a4.5 4.5 0 0 0-7.2-3.6Z"/><path fill="#ea4335" d="M14 22.5V10l10 7.5L34 10v12.5L24 30Z"/><path fill="#c5221f" d="M6 12v4.5l8 6V10l-.8-.6A4.5 4.5 0 0 0 6 12Z"/></svg>`
  },
  {
    id: 'youtube',
    label: 'YouTube',
    url: 'https://www.youtube.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="10" width="40" height="28" rx="8" fill="#ff0000"/><path fill="#ffffff" d="m20 18 12 6-12 6V18Z"/></svg>`
  },
  {
    id: 'gemini',
    label: 'Gemini',
    url: 'https://gemini.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="gemG" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#34a853"/><stop offset="0.33" stop-color="#fbbc04"/><stop offset="0.65" stop-color="#ea4335"/><stop offset="1" stop-color="#4285f4"/></linearGradient></defs><path fill="url(#gemG)" d="M24 4c0 11 9 20 20 20-11 0-20 9-20 20 0-11-9-20-20-20 11 0 20-9 20-20Z"/></svg>`
  },
  {
    id: 'maps',
    label: 'Maps',
    url: 'https://maps.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="mapG" x1="10" y1="6" x2="38" y2="42" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ea4335"/><stop offset="0.4" stop-color="#fbbc04"/><stop offset="0.7" stop-color="#34a853"/><stop offset="1" stop-color="#4285f4"/></linearGradient></defs><path fill="url(#mapG)" d="M24 4C15.2 4 8 11.2 8 20c0 11.5 16 24 16 24s16-12.5 16-24c0-8.8-7.2-16-16-16Z"/><circle cx="24" cy="20" r="7" fill="#1b1c20"/></svg>`
  },
  {
    id: 'search',
    label: 'Search',
    url: 'https://www.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285f4" d="M44 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.2c-.5 2.6-2 4.8-4.2 6.3v5.2h6.8c4-3.7 6.2-9.1 6.2-15.5Z"/><path fill="#34a853" d="M24 45c5.7 0 10.4-1.9 13.8-5l-6.8-5.2c-1.9 1.3-4.3 2-7 2-5.4 0-10-3.7-11.6-8.6H5.4v5.4C8.8 40.3 15.8 45 24 45Z"/><path fill="#fbbc05" d="M12.4 28.2A12.5 12.5 0 0 1 11.8 24c0-1.5.3-2.9.6-4.2v-5.4H5.4A21 21 0 0 0 3 24c0 3.4.8 6.6 2.4 9.6l7-5.4Z"/><path fill="#ea4335" d="M24 11.2c3.1 0 5.9 1.1 8 3.1l6-6C34.4 5 29.6 3 24 3 15.8 3 8.8 7.7 5.4 14.4l7 5.4c1.6-4.9 6.2-8.6 11.6-8.6Z"/></svg>`
  },
  {
    id: 'calendar',
    label: 'Calendar',
    url: 'https://calendar.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="8" width="36" height="34" rx="7" fill="#4285f4"/><path fill="#1a73e8" d="M6 15a7 7 0 0 1 7-7h22a7 7 0 0 1 7 7v4H6v-4Z"/><text x="24" y="34" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="18" fill="#ffffff">31</text></svg>`
  },
  {
    id: 'news',
    label: 'News',
    url: 'https://news.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="10" y="6" width="28" height="24" rx="3" fill="#34a853"/><path fill="#ea4335" d="M24 10 42 18l-8 18-18-8Z"/><path fill="#fbbc04" d="M16 8 4 17l10 18 12-9Z"/><rect x="8" y="16" width="32" height="24" rx="4" fill="#4285f4"/><text x="24" y="33" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="13" fill="#fff">GE</text></svg>`
  }
];

export const GOOGLE_MORE_APPS = [
  {
    label: 'Photos',
    url: 'https://photos.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#ea4335" d="M24 24H12a10 10 0 0 1 12-10Z"/><path fill="#fbbc04" d="M24 24V12a10 10 0 0 1 10 12Z"/><path fill="#34a853" d="M24 24h12a10 10 0 0 1-12 10Z"/><path fill="#4285f4" d="M24 24v12a10 10 0 0 1-10-12Z"/></svg>`
  },
  {
    label: 'Meet',
    url: 'https://meet.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="13" width="26" height="22" rx="6" fill="#fbbc04"/><path fill="#ff8f00" d="M31 20l11-7v22l-11-7Z"/><circle cx="12" cy="29" r="3" fill="#fff3c4"/></svg>`
  },
  {
    label: 'Translate',
    url: 'https://translate.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="7" width="24" height="24" rx="4" fill="#4285f4"/><text x="18" y="25" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="15" fill="#fff">G</text><rect x="18" y="17" width="24" height="24" rx="4" fill="#7aa7f7"/><text x="30" y="34" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="14" fill="#fff">文</text></svg>`
  },
  {
    label: 'Vids',
    url: 'https://docs.google.com/videos',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="15" width="12" height="18" rx="4" fill="#a78bfa"/><rect x="12" y="11" width="30" height="26" rx="7" fill="#6366f1"/><path fill="#fff" d="m24 18 10 6-10 6Z"/></svg>`
  },
  {
    label: 'Sheets',
    url: 'https://sheets.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="12" width="38" height="24" rx="6" fill="#34a853"/><path fill="#81c995" d="M31 12h6a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6h-6Z"/><path stroke="#fff" stroke-width="2.5" d="M12 20h15M18 16v16"/></svg>`
  },
  {
    label: 'Docs',
    url: 'https://docs.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285f4" d="M11 6h18l10 10v24a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4Z"/><path fill="#a8c7fa" d="M29 6l10 10H29Z"/><path stroke="#fff" stroke-width="3" stroke-linecap="round" d="M15 24h18M15 31h18M15 38h11"/></svg>`
  },
  {
    label: 'Slides',
    url: 'https://slides.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="11" width="38" height="26" rx="6" fill="#fbbc04"/><rect x="12" y="17" width="24" height="14" rx="2" fill="none" stroke="#fff" stroke-width="3"/></svg>`
  },
  {
    label: 'Google One',
    url: 'https://one.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#ea4335" d="M24 8v12l-9 6-5-7Z"/><path fill="#fbbc04" d="M19 20h10v18H19Z"/><path fill="#34a853" d="M19 30h10v10a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2Z"/><path fill="#4285f4" d="M24 8l5 3v19H19V14Z"/></svg>`
  },
  {
    label: 'Shopping',
    url: 'https://shopping.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285f4" d="M24 6 42 24 24 42 6 24Z"/><path fill="#ea4335" d="M24 6l11 11-11 11L13 17Z"/><path fill="#fbbc04" d="M6 24l11-11 11 11-11 11Z"/><path fill="#34a853" d="M24 42 13 31l11-11 11 11Z"/><circle cx="24" cy="24" r="9" fill="#1e2024"/><text x="24" y="29" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="13" fill="#fff">G</text></svg>`
  },
  {
    label: 'Store',
    url: 'https://store.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="none" stroke="#9aa0a6" stroke-width="3" d="M17 15a7 7 0 0 1 14 0"/><rect x="8" y="15" width="32" height="27" rx="5" fill="#fff"/><path fill="#4285f4" d="M31 28.5c0-.6 0-1.1-.1-1.6H24v3.2h4c-.2 1-.7 1.8-1.6 2.3v1.9h2.6c1.5-1.4 2-3.4 2-5.8Z"/><path fill="#34a853" d="M24 36c2 0 3.7-.7 5-1.8l-2.6-1.9c-.7.5-1.5.7-2.4.7-1.9 0-3.5-1.3-4.1-3h-2.6v2c1.3 2.5 3.8 4 6.7 4Z"/><path fill="#fbbc05" d="M19.9 30a4.6 4.6 0 0 1 0-3v-2h-2.6a7.5 7.5 0 0 0 0 7Z"/><path fill="#ea4335" d="M24 23c1.1 0 2 .4 2.8 1.1l2.1-2.1A7.4 7.4 0 0 0 17.3 25l2.6 2c.6-1.7 2.2-3 4.1-3Z"/></svg>`
  },
  {
    label: 'Play',
    url: 'https://play.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285f4" d="M9 6.5c-.6.6-1 1.6-1 2.9v29.2c0 1.3.4 2.3 1 2.9l.2.2L26 24.9v-1.8L9.2 6.3Z"/><path fill="#34a853" d="m31.6 30.5-5.6-5.6v-1.8l5.6-5.6.2.1 6.7 3.8c1.9 1.1 1.9 2.9 0 4l-6.7 3.8Z"/><path fill="#ea4335" d="m31.8 30.4-5.8-5.8L9 41.6c.7.7 1.8.8 3 .1Z"/><path fill="#fbbc04" d="m31.8 17.6-19.8-11.3c-1.2-.7-2.3-.6-3 .1L26 23.4Z"/></svg>`
  },
  {
    label: 'Finance',
    url: 'https://www.google.com/finance',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="9" width="34" height="30" rx="5" fill="#e8eaed"/><path fill="#81c995" d="M7 33 17 22l7 6 10-12 7 5v18H7Z"/><path fill="none" stroke="#188038" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="m8 33 9-10 7 6 10-12 6 4"/></svg>`
  },
  {
    label: 'Keep',
    url: 'https://keep.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="20" r="13" fill="#fbbc04"/><rect x="18" y="33" width="12" height="7" rx="3" fill="#f29900"/><path fill="#fff3c4" d="M24 11a9 9 0 0 1 8 5c-4 1-10 4-15 8a9 9 0 0 1 7-13Z" opacity=".65"/></svg>`
  },
  {
    label: 'My Ad Center',
    url: 'https://myadcenter.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="30" width="34" height="9" rx="4.5" fill="#fbbc04"/><rect x="12" y="19" width="24" height="9" rx="4.5" fill="#34a853"/><circle cx="24" cy="11" r="4.5" fill="#4285f4"/></svg>`
  },
  {
    label: 'Classroom',
    url: 'https://classroom.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="8" width="40" height="32" rx="4" fill="#fbbc04"/><rect x="8" y="12" width="32" height="24" rx="2" fill="#0f9d58"/><circle cx="24" cy="21" r="4" fill="#fff"/><path fill="#fff" d="M16 32c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5Z"/><rect x="28" y="33" width="8" height="3" rx="1" fill="#fff"/></svg>`
  },
  {
    label: 'Chat',
    url: 'https://chat.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#34a853" d="M24 7C13 7 4 13.8 4 22.2c0 4.2 2.2 8 5.8 10.7L8 41l8.6-4.1c2.3.7 4.8 1 7.4 1 11 0 20-6.8 20-15.2S35 7 24 7Z"/><path fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" d="M16 24c2.5 4 13.5 4 16 0"/></svg>`
  },
  {
    label: 'Earth',
    url: 'https://earth.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#4285f4"/><path fill="#aecbfa" d="M8 28c6-2 11 6 19 2s11-12 15-8c0 10-8 20-18 20-7 0-14-6-16-14Z"/><path fill="#7baaf7" d="M10 14c7 4 14 2 22 6 5 2 8 6 9 10 1-2 1-4 1-6 0-10-8-18-18-18-6 0-11 3-14 8Z"/></svg>`
  },
  {
    label: 'Saved',
    url: 'https://www.google.com/interests/saved',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#fbbc04" d="M13 6h22a3 3 0 0 1 3 3v33l-14-7-14 7V9a3 3 0 0 1 3-3Z"/><text x="24" y="26" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="14" fill="#fff">G</text></svg>`
  },
  {
    label: 'Arts & Culture',
    url: 'https://artsandculture.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#4285f4"/><path fill="#fff" d="M24 12 12 19h24L24 12Zm-9 10h3v10h-3V22Zm7.5 0h3v10h-3V22Zm7.5 0h3v10h-3V22ZM12 34h24v3H12v-3Z"/></svg>`
  },
  {
    label: 'Google Ads',
    url: 'https://ads.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="19" y="6" width="10" height="34" rx="5" transform="rotate(-26 24 23)" fill="#4285f4"/><rect x="14" y="8" width="10" height="32" rx="5" transform="rotate(26 19 24)" fill="#fbbc04"/><circle cx="12" cy="36" r="5" fill="#34a853"/></svg>`
  },
  {
    label: 'Merchant',
    url: 'https://merchants.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="10" width="32" height="30" rx="5" fill="#4285f4"/><path fill="#1a73e8" d="M8 15a5 5 0 0 1 5-5h22a5 5 0 0 1 5 5v3H8Z"/><path fill="#fff" d="m17 26 7-5 7 5-5 8h-4Z"/></svg>`
  },
  {
    label: 'Contacts',
    url: 'https://contacts.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="15" r="8" fill="#4285f4"/><path fill="#7aa7f7" d="M9 40c0-8.5 6.7-14 15-14s15 5.5 15 14a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3Z"/></svg>`
  },
  {
    label: 'Travel',
    url: 'https://www.google.com/travel',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="none" stroke="#ea4335" stroke-width="3.5" d="M18 13V9a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4"/><rect x="10" y="13" width="28" height="26" rx="5" fill="#4285f4"/><path fill="#fbbc04" d="M10 13h14v26H15a5 5 0 0 1-5-5Z"/><path fill="#34a853" d="M10 27h28v7a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5Z"/><text x="24" y="31" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="14" fill="#fff">G</text></svg>`
  },
  {
    label: 'Forms',
    url: 'https://docs.google.com/forms',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="11" width="34" height="11" rx="5.5" fill="#7c3aed"/><rect x="7" y="26" width="34" height="11" rx="5.5" fill="#a78bfa"/><circle cx="15" cy="16.5" r="2.8" fill="#fff"/><circle cx="15" cy="31.5" r="2.8" fill="#fff"/><rect x="22" y="15" width="13" height="3" rx="1.5" fill="#fff"/><rect x="22" y="30" width="13" height="3" rx="1.5" fill="#fff"/></svg>`
  },
  {
    label: 'Books',
    url: 'https://books.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="10" y="6" width="28" height="36" rx="4" fill="#29b6f6"/><rect x="10" y="6" width="7" height="36" rx="2" fill="#0288d1"/><path fill="#fff" d="M27 6h6v14l-3-2.5L27 20Z"/></svg>`
  },
  {
    label: 'Web Store',
    url: 'https://chromewebstore.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="8" width="32" height="32" rx="5" fill="#f1f3f4"/><rect x="18" y="12" width="12" height="3" rx="1.5" fill="#bdc1c6"/><circle cx="24" cy="32" r="10" fill="#34a853"/><path fill="#ea4335" d="M15.4 27A10 10 0 0 1 32.6 27H24Z"/><path fill="#fbbc05" d="M24 32l8.6-5A10 10 0 0 1 24 42Z"/><circle cx="24" cy="32" r="4.5" fill="#4285f4" stroke="#fff" stroke-width="1.5"/></svg>`
  },
  {
    label: 'Passwords',
    url: 'https://passwords.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="15" cy="24" r="9" fill="none" stroke="#4285f4" stroke-width="5"/><path fill="#fbbc04" d="M23 21.5h18v5H23Z"/><path fill="#34a853" d="M34 26.5h7v6h-4v-3h-3Z"/><path fill="#ea4335" d="M23 21.5h7v5h-7Z"/></svg>`
  },
  {
    label: 'Analytics',
    url: 'https://analytics.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="31" y="8" width="9" height="32" rx="4.5" fill="#f29900"/><rect x="19" y="20" width="9" height="20" rx="4.5" fill="#fbbc04"/><circle cx="11.5" cy="35.5" r="4.5" fill="#f9ab00"/></svg>`
  },
  {
    label: 'Blogger',
    url: 'https://www.blogger.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="6" width="36" height="36" rx="9" fill="#fb8c00"/><path fill="#fff" d="M16 14h10a6 6 0 0 1 6 6v2h2a2 2 0 0 1 2 2v6a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6V20a6 6 0 0 1 4-6Zm3 7v3h7v-3h-7Zm0 7v3h10v-3H19Z"/></svg>`
  },
  {
    label: 'YT Music',
    url: 'https://music.youtube.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#ff0000"/><circle cx="24" cy="24" r="11" fill="none" stroke="#fff" stroke-width="2.6"/><path fill="#fff" d="m21 18 10 6-10 6V18Z"/></svg>`
  },
  {
    label: 'Wallet',
    url: 'https://wallet.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="10" width="34" height="22" rx="6" fill="#34a853"/><rect x="7" y="15" width="34" height="20" rx="6" fill="#fbbc04"/><rect x="7" y="20" width="34" height="17" rx="6" fill="#ea4335"/><rect x="7" y="24" width="34" height="14" rx="6" fill="#4285f4"/></svg>`
  },
  {
    label: 'Notebook',
    url: 'https://notebooklm.google.com',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#ffffff"/><path fill="none" stroke="#4285f4" stroke-width="3.2" stroke-linecap="round" d="M12 30c0-8 5.4-14 12-14s12 6 12 14"/><path fill="none" stroke="#669df6" stroke-width="3" stroke-linecap="round" d="M16 30c0-5.2 3.6-9 8-9s8 3.8 8 9"/><path fill="none" stroke="#aecbfa" stroke-width="2.8" stroke-linecap="round" d="M20 30c0-2.5 1.8-4.5 4-4.5s4 2 4 4.5"/></svg>`
  },
  {
    label: 'Tasks',
    url: 'https://calendar.google.com/calendar/u/0/r/tasks',
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#4285f4"/><path fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" d="m16 24 6 6 12-12"/></svg>`
  },
  {
    label: 'Flow',
    url: 'https://labs.google/fx/tools/flow',
    isNew: true,
    svg: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#0d0e11" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/><defs><linearGradient id="flG" x1="14" y1="16" x2="35" y2="32" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset="0.65" stop-color="#fde68a"/><stop offset="1" stop-color="#60a5fa"/></linearGradient></defs><path fill="url(#flG)" d="M14 16l20 4v8l-20 4Z"/></svg>`
  }
];
