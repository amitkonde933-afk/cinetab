// Bulk link parsing, duplicate detection, Chrome Bookmarks HTML & API import,
// JSON backup/restore, and ready-to-load Chrome Frame Theme .zip generator.
import { hexToRgb } from './color.js';
import { buildZipBlob } from './zip.js';

export function normalizeUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    if (!u.hostname || !u.hostname.includes('.')) return null;
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.href;
  } catch {
    return null;
  }
}

export function canonicalUrlKey(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    const path = u.pathname.replace(/\/+$/, '') || '';
    return `${host}${path}${u.search}`;
  } catch {
    return String(url || '').trim().toLowerCase();
  }
}

export function deriveTitleFromUrl(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./i, '');
    const stem = host.split('.')[0] || host;
    return stem.charAt(0).toUpperCase() + stem.slice(1);
  } catch {
    return 'Link';
  }
}

export function parseBulkUrls(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results = [];
  for (const line of lines) {
    let title = '';
    let rawUrl = line;
    if (line.includes('|')) {
      const idx = line.indexOf('|');
      title = line.slice(0, idx).trim();
      rawUrl = line.slice(idx + 1).trim();
    } else if (line.includes(' - http')) {
      const idx = line.indexOf(' - http');
      title = line.slice(0, idx).trim();
      rawUrl = line.slice(idx + 3).trim();
    }
    const url = normalizeUrl(rawUrl);
    if (!url) continue;
    results.push({ title: title || deriveTitleFromUrl(url), url });
  }
  return results;
}

export function parseNetscapeHtmlBookmarks(htmlText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlText, 'text/html');
  const groups = [];
  const byFolder = new Map();

  doc.querySelectorAll('a[href]').forEach((a) => {
    const url = normalizeUrl(a.getAttribute('href'));
    if (!url) return;
    let folderName = 'Imported Links';
    const dl = a.closest('dl');
    if (dl) {
      let prev = dl.previousElementSibling;
      while (prev && prev.tagName !== 'H3') prev = prev.previousElementSibling;
      if (prev && prev.textContent.trim()) folderName = prev.textContent.trim();
    }
    if (!byFolder.has(folderName)) {
      const list = [];
      byFolder.set(folderName, list);
      groups.push({ name: folderName, links: list });
    }
    byFolder.get(folderName).push({
      title: (a.textContent || '').trim() || deriveTitleFromUrl(url),
      url
    });
  });

  return groups;
}

export async function importFromChromeBookmarksApi() {
  if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.bookmarks) {
    throw new Error('Chrome Bookmarks API is available only when loaded as a Chrome extension.');
  }
  const granted = await chrome.permissions.request({ permissions: ['bookmarks'] });
  if (!granted) {
    throw new Error('Bookmark permission was declined.');
  }

  const tree = await chrome.bookmarks.getTree();
  const groups = [];
  const byFolder = new Map();

  const walk = (nodes, folderName) => {
    for (const node of nodes) {
      if (node.url) {
        const url = normalizeUrl(node.url);
        if (!url) continue;
        const name = folderName || 'Chrome Bookmarks';
        if (!byFolder.has(name)) {
          const links = [];
          byFolder.set(name, links);
          groups.push({ name, links });
        }
        byFolder.get(name).push({
          title: (node.title || '').trim() || deriveTitleFromUrl(url),
          url
        });
      } else if (node.children) {
        walk(node.children, node.title || folderName);
      }
    }
  };
  walk(tree, 'Chrome Bookmarks');
  return groups;
}

export function triggerFileDownload(content, filename, mime = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function buildMatchingChromeThemeManifest(accentHex, name = 'CineTab Frame') {
  const accent = hexToRgb(accentHex);
  const mix = (c, base, t) => Math.round(c * t + base * (1 - t));
  // Sleek ultra-dark obsidian frame with a whisper of wallpaper tint (never flat muddy brown)
  const darkFrame = [mix(accent[0], 11, 0.06), mix(accent[1], 11, 0.06), mix(accent[2], 13, 0.06)];
  const activeTab = [mix(accent[0], 18, 0.09), mix(accent[1], 18, 0.09), mix(accent[2], 21, 0.09)];
  const omnibox = [mix(accent[0], 9, 0.05), mix(accent[1], 9, 0.05), mix(accent[2], 11, 0.05)];

  return JSON.stringify(
    {
      manifest_version: 3,
      name: `${name} — Chrome Theme`,
      version: '1.0.0',
      description: 'Static Chrome browser frame theme generated by CineTab to match your New Tab accent palette.',
      theme: {
        colors: {
          frame: darkFrame,
          frame_inactive: [8, 9, 12],
          toolbar: activeTab,
          tab_text: [245, 246, 250],
          tab_background_text: [165, 171, 184],
          bookmark_text: [230, 233, 240],
          ntp_background: [7, 7, 9],
          ntp_text: [245, 246, 250],
          omnibox_background: omnibox,
          omnibox_text: [245, 246, 250],
          toolbar_button_icon: accent
        }
      }
    },
    null,
    2
  );
}

export function buildMatchingChromeThemeZip(accentHex, name = 'CineTab Frame') {
  const manifestJson = buildMatchingChromeThemeManifest(accentHex, name);
  const installTxt = [
    `${name} — Matching Chrome Frame Theme`,
    '=========================================',
    '',
    `Accent Color: ${accentHex}`,
    '',
    'How to install in Chrome (20 seconds):',
    '1. Unzip this file into a permanent folder.',
    '2. Open Chrome and visit chrome://extensions',
    '3. Enable "Developer mode" (top right).',
    '4. Click "Load unpacked" and select the unzipped folder.',
    '',
    'Chrome will tint your top tab bar, omnibox, and toolbar icons to match your New Tab scene!',
    'To uninstall anytime, click Remove on the theme card in chrome://extensions.'
  ].join('\n');

  return buildZipBlob([
    { name: 'manifest.json', content: manifestJson },
    { name: 'INSTALL.txt', content: installTxt }
  ]);
}
