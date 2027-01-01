import {
  APP_BRAND,
  WALLPAPER_COLLECTIONS,
  BUILTIN_WALLPAPERS,
  ACCENT_SWATCHES,
  DEFAULT_SETTINGS
} from './config.js';
import { ICONS } from './icons.js';
import {
  hexToRgb,
  getContrastingInk,
  computeGlassTintRgb,
  computeLightGlassTintRgb,
  extractPaletteFromUrl,
  extractPosterAndAccentFromVideo,
  monogramColor
} from './color.js';
import {
  ensureSeeded,
  loadAllWorkspaceData,
  putRecord,
  putMany,
  deleteRecord,
  deleteCategoryCascade,
  deleteGroupCascade,
  replaceAllData,
  resetWorkspaceToDefault,
  wipeAllLocalData
} from './db.js';
import {
  normalizeUrl,
  canonicalUrlKey,
  deriveTitleFromUrl,
  parseBulkUrls,
  parseNetscapeHtmlBookmarks,
  importFromChromeBookmarksApi,
  triggerFileDownload,
  buildMatchingChromeThemeZip
} from './import-export.js';

import { LiveFxEngine, resolveLiveEffect } from './live-fx.js';
import { GOOGLE_FAVORITES, GOOGLE_MORE_APPS } from './google-apps.js';

// Load optional bundled favicon map dynamically so a missing/corrupt file
// can never prevent CineTab from booting.
let bundledFaviconLookup = () => '';
async function loadOptionalFaviconBundle() {
  try {
    const mod = await import('./favicons.js');
    if (typeof mod?.getBundledFavicon === 'function') {
      bundledFaviconLookup = mod.getBundledFavicon;
    }
  } catch (err) {
    console.warn('[CineTab] Optional favicons.js unavailable; using Chrome _favicon fallback:', err);
  }
}

const SETTINGS_CACHE_KEY = 'cinetab_settings_v4';
const ACCENT_CACHE_KEY = 'cinetab_palette_cache_v6';
const BOOT_WALLPAPER_KEY = 'cinetab_boot_wall_v2';
const GROUP_RENDER_CAP = 50;

const state = {
  settings: { ...DEFAULT_SETTINGS },
  categories: [],
  groups: [],
  bookmarks: [],
  customWallpapers: [],
  accentCache: {},
  wallBlobUrls: new Map(),
  expandedGroups: new Set(),
  activeLayer: 'a',
  editMode: false,
  zenMode: false,
  dragPayload: null,
  clockTimer: null,
  searchSelectedIdx: 0,
  searchMatches: [],
  undoStack: [],
  galleryCollection: 'All',
  liveFx: null
};

const $ = (id) => document.getElementById(id);

function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Strict navigation URL gate: permits ONLY http: or https: (blocks javascript:, data:, file:, chrome:)
function safeHttpUrl(raw) {
  const u = normalizeUrl(raw);
  if (!u) return null;
  try {
    const parsed = new URL(u);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? parsed.href : null;
  } catch {
    return null;
  }
}

// Prevents CSS url(...) breakout/injection when binding wallpaper paths
function safeCssUrl(src) {
  return String(src || '').replace(/["'()\\\r\n]/g, (ch) => encodeURIComponent(ch));
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif'
]);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm']);
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_VIDEO_BYTES = 60 * 1024 * 1024;
const SAFE_MEDIA_DATA_RE = /^data:(image\/(png|jpe?g|webp|gif|avif)|video\/(mp4|webm));base64,/i;
const SAFE_POSTER_DATA_RE = /^data:image\/(png|jpe?g|webp);base64,/i;

function getHostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function toast(message, { undoAction = null, duration = 2600 } = {}) {
  const region = $('toast-region');
  const el = document.createElement('div');
  el.className = 'toast';

  const span = document.createElement('span');
  span.textContent = message;
  el.appendChild(span);

  if (undoAction) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = 'Undo';
    btn.addEventListener('click', async () => {
      el.remove();
      await undoAction();
    });
    el.appendChild(btn);
  }

  region.appendChild(el);
  setTimeout(() => {
    if (!el.isConnected) return;
    el.style.transition = 'opacity 0.24s ease, transform 0.24s ease';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    setTimeout(() => el.remove(), 250);
  }, undoAction ? 5200 : duration);
}

function pushUndo(label, undoFn) {
  state.undoStack.push({ label, undoFn });
  if (state.undoStack.length > 15) state.undoStack.shift();
}

async function performUndo() {
  const entry = state.undoStack.pop();
  if (!entry) return false;
  await entry.undoFn();
  toast(`Restored ${entry.label}`);
  return true;
}

/* =========================================================
   Settings Persistence (chrome.storage.local + localStorage mirror)
   ========================================================= */
function readCachedJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeCachedJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota issues in preview
  }
}

async function loadSettings() {
  const cached = readCachedJson(SETTINGS_CACHE_KEY, null);
  state.accentCache = readCachedJson(ACCENT_CACHE_KEY, {});
  let stored = null;

  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    stored = await new Promise((resolve) => {
      chrome.storage.local.get([SETTINGS_CACHE_KEY], (res) => {
        resolve(res?.[SETTINGS_CACHE_KEY] || null);
      });
    });
  }

  state.settings = { ...DEFAULT_SETTINGS, ...(cached || {}), ...(stored || {}) };
}

function saveSettings() {
  writeCachedJson(SETTINGS_CACHE_KEY, state.settings);
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    chrome.storage.local.set({ [SETTINGS_CACHE_KEY]: state.settings });
  }
}

/* =========================================================
   Wallpaper (Images + Live Video) & Adaptive Accent Engine
   ========================================================= */
function getAllWallpapers() {
  return [...BUILTIN_WALLPAPERS, ...state.customWallpapers];
}

function resolveWallpaperSrc(wall) {
  if (!wall) return BUILTIN_WALLPAPERS[0].src;
  if (wall.builtin) return wall.src;
  if (wall.blob) {
    if (!state.wallBlobUrls.has(wall.id)) {
      state.wallBlobUrls.set(wall.id, URL.createObjectURL(wall.blob));
    }
    return state.wallBlobUrls.get(wall.id);
  }
  return wall.src || wall.dataUrl || BUILTIN_WALLPAPERS[0].src;
}

function getActiveWallpaper() {
  const all = getAllWallpapers();
  return all.find((w) => w.id === state.settings.activeWallpaperId) || BUILTIN_WALLPAPERS[0];
}

function isVideoWallpaper(wall) {
  if (!wall) return false;
  if (wall.mediaType === 'video') return true;
  if (wall.blob?.type?.startsWith('video/')) return true;
  return /\.(mp4|webm|ogg)(\?|#|$)/i.test(String(wall.src || ''));
}

const GLASS_MODES = ['crystal', 'balanced', 'obsidian'];
const GLASS_MODE_META = {
  crystal: { label: 'Crystal (Clear)', icon: 'contrastCrystal' },
  balanced: { label: 'Balanced', icon: 'moonHalf' },
  obsidian: { label: 'Obsidian (High Contrast)', icon: 'contrastObsidian' }
};

function normalizeGlassMode(raw) {
  if (raw === 'crystal' || raw === 'balanced' || raw === 'obsidian') return raw;
  if (raw === 'smoked') return 'crystal';
  return 'balanced'; // migrates legacy 'dark' or unknown values
}

function syncContrastButton(mode) {
  const btn = $('btn-theme-cycle');
  if (!btn) return;
  const active = normalizeGlassMode(mode);
  const meta = GLASS_MODE_META[active];
  btn.innerHTML = ICONS[meta.icon];
  btn.title = `Glass: ${meta.label} — click to choose`;
  btn.setAttribute('aria-label', `Glass style: ${meta.label}. Click to choose.`);
  btn.dataset.mode = active;
  const pop = $('contrast-popover');
  if (pop) {
    pop.querySelectorAll('.contrast-opt').forEach((el) => {
      const isActive = el.dataset.mode === active;
      el.classList.toggle('is-active', isActive);
      el.setAttribute('aria-checked', String(isActive));
    });
  }
}

function closeContrastPopover() {
  const pop = $('contrast-popover');
  const btn = $('btn-theme-cycle');
  if (pop) pop.hidden = true;
  if (btn) {
    btn.setAttribute('aria-expanded', 'false');
    btn.classList.remove('is-active');
  }
}

function buildContrastPopover() {
  const pop = $('contrast-popover');
  if (!pop) return;
  pop.innerHTML = '';
  const active = normalizeGlassMode(state.settings.glassMode);
  const shortLabels = { crystal: 'Crystal', balanced: 'Balanced', obsidian: 'Obsidian' };
  for (const mode of GLASS_MODES) {
    const opt = document.createElement('button');
    opt.type = 'button';
    opt.className = `contrast-opt${mode === active ? ' is-active' : ''}`;
    opt.dataset.mode = mode;
    opt.setAttribute('role', 'menuitemradio');
    opt.setAttribute('aria-checked', String(mode === active));
    opt.innerHTML = `${ICONS[GLASS_MODE_META[mode].icon]}<span>${shortLabels[mode]}</span>`;
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      state.settings.glassMode = mode;
      saveSettings();
      applyVisualSettings();
      closeContrastPopover();
      toast(`Glass: ${GLASS_MODE_META[mode].label}`);
    });
    pop.appendChild(opt);
  }
}

function applyPaletteTheme(palette) {
  const accent = palette?.accent || state.settings.manualAccent || '#c46a24';
  const activePill = palette?.activePill || accent;
  const tone = palette?.tone || 'dark';
  const isLight = tone === 'light';
  const highSatBg = Boolean(palette?.highSatBg);
  const glassMode = normalizeGlassMode(state.settings.glassMode);
  const [r, g, b] = hexToRgb(accent);
  const [tr, tg, tb] = isLight ? computeLightGlassTintRgb(accent) : computeGlassTintRgb(accent);
  const ink = getContrastingInk(accent);
  const pillInk = getContrastingInk(activePill);
  const root = document.documentElement.style;

  document.body.classList.toggle('scene-light', isLight);
  document.body.classList.toggle('scene-dark', !isLight);

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const userOpacity = state.settings.glassOpacity;
  const userBlur = state.settings.glassBlur;
  const edgeLum = typeof palette?.edgeLum === 'number' ? palette.edgeLum : (isLight ? 0.72 : 0.22);

  const baseOpacity = isLight
    ? clamp(userOpacity + 0.26, 0.74, 0.88)
    : highSatBg
      ? clamp(userOpacity + 0.16, 0.64, 0.84)
      : edgeLum > 0.40
        ? clamp(userOpacity + 0.14, 0.60, 0.82)
        : userOpacity;

  let effectiveOpacity = baseOpacity;
  let effectiveBlur = userBlur;
  let tintRgb = highSatBg && !isLight ? [15, 13, 14] : [tr, tg, tb];
  let border = isLight
    ? `rgba(${r}, ${g}, ${b}, 0.28)`
    : highSatBg
      ? 'rgba(255, 255, 255, 0.18)'
      : `rgba(${r}, ${g}, ${b}, 0.20)`;
  let borderStrong = isLight
    ? `rgba(${r}, ${g}, ${b}, 0.44)`
    : highSatBg
      ? 'rgba(255, 255, 255, 0.32)'
      : `rgba(${r}, ${g}, ${b}, 0.36)`;
  let panelBg = isLight
    ? 'rgba(252, 248, 241, 0.94)'
    : `rgba(${Math.max(8, tintRgb[0] - 8)}, ${Math.max(8, tintRgb[1] - 8)}, ${Math.max(10, tintRgb[2] - 8)}, 0.92)`;

  if (glassMode === 'crystal') {
    effectiveOpacity = isLight
      ? clamp(userOpacity + 0.02, 0.44, 0.60)
      : clamp(userOpacity - 0.26, 0.18, 0.32);
    effectiveBlur = Math.max(8, userBlur - 8);
    border = isLight
      ? 'rgba(20, 16, 14, 0.16)'
      : 'rgba(255, 255, 255, 0.18)';
    borderStrong = isLight
      ? 'rgba(20, 16, 14, 0.28)'
      : 'rgba(255, 255, 255, 0.28)';
    panelBg = isLight
      ? 'rgba(252, 248, 241, 0.84)'
      : `rgba(${tintRgb[0]}, ${tintRgb[1]}, ${tintRgb[2]}, 0.78)`;
  } else if (glassMode === 'obsidian') {
    effectiveOpacity = isLight
      ? clamp(userOpacity + 0.44, 0.92, 0.98)
      : clamp(userOpacity + 0.38, 0.86, 0.95);
    effectiveBlur = Math.max(22, userBlur + 6);
    tintRgb = isLight
      ? [Math.round(248 * 0.96 + r * 0.04), Math.round(244 * 0.96 + g * 0.04), Math.round(237 * 0.96 + b * 0.04)]
      : [Math.round(10 * 0.94 + r * 0.06), Math.round(9 * 0.94 + g * 0.06), Math.round(11 * 0.94 + b * 0.06)];
    border = isLight
      ? `rgba(${r}, ${g}, ${b}, 0.36)`
      : `rgba(${r}, ${g}, ${b}, 0.36)`;
    borderStrong = isLight
      ? `rgba(${r}, ${g}, ${b}, 0.56)`
      : `rgba(${r}, ${g}, ${b}, 0.56)`;
    panelBg = isLight
      ? `rgba(${tintRgb[0]}, ${tintRgb[1]}, ${tintRgb[2]}, 0.98)`
      : `rgba(${tintRgb[0]}, ${tintRgb[1]}, ${tintRgb[2]}, 0.97)`;
  }

  root.setProperty('--accent', accent);
  root.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
  root.setProperty('--accent-ink', ink);
  root.setProperty('--active-pill', activePill);
  root.setProperty('--active-pill-ink', pillInk);
  root.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, ${isLight ? 0.16 : 0.22})`);
  root.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, ${isLight ? 0.24 : 0.34})`);
  root.setProperty('--glass-tint-rgb', `${tintRgb[0]}, ${tintRgb[1]}, ${tintRgb[2]}`);
  root.setProperty('--glass-opacity', String(Number(effectiveOpacity.toFixed(3))));
  root.setProperty('--glass-blur', `${effectiveBlur}px`);
  root.setProperty('--glass-border', border);
  root.setProperty('--glass-border-strong', borderStrong);
  root.setProperty('--glass-panel-bg', panelBg);
}

function applyAccentColor(hex) {
  const cached = state.accentCache[state.settings.activeWallpaperId];
  const base = (cached && typeof cached === 'object') ? cached : { tone: getActiveWallpaper().tone || 'dark', highSatBg: false };
  applyPaletteTheme({ ...base, accent: hex, activePill: hex });
}

function resolveFitMode(wall) {
  const pref = state.settings.wallpaperFit || 'auto';
  if (pref === 'cover' || pref === 'contain') return pref;
  return wall?.fit || 'cover';
}

function applyVisualSettings() {
  const s = state.settings;
  const root = document.documentElement.style;
  root.setProperty('--glass-blur', `${s.glassBlur}px`);
  root.setProperty('--bg-dim', String(s.dim));
  root.setProperty('--bg-vignette', String(s.vignette));
  root.setProperty('--bg-blur', `${s.bgBlur}px`);
  root.setProperty('--card-width', `${s.cardWidth}px`);

  document.body.classList.remove('layout-split', 'layout-left', 'layout-compact');
  document.body.classList.add(`layout-${s.layout || 'split'}`);

  const glassMode = normalizeGlassMode(s.glassMode);
  s.glassMode = glassMode;
  document.body.classList.remove('mode-crystal', 'mode-balanced', 'mode-obsidian', 'mode-dark', 'mode-smoked');
  document.body.classList.add(`mode-${glassMode}`);
  syncContrastButton(glassMode);

  document.body.classList.toggle('hide-favicons', !s.showFavicons);
  document.body.classList.toggle('edit-mode', state.editMode);
  document.body.classList.toggle('zen-mode', state.zenMode);
  document.body.classList.toggle('parallax-on', Boolean(s.parallax));
  document.body.classList.toggle('live-on', Boolean(s.liveMode) && !isVideoWallpaper(getActiveWallpaper()));

  if (!s.parallax) {
    root.setProperty('--parallax-x', '0px');
    root.setProperty('--parallax-y', '0px');
  }

  $('edit-banner').hidden = !state.editMode || state.zenMode;
  $('google-search-wrap').hidden = !s.showQuickSearch;
  $('google-corner').hidden = s.showGoogleCorner === false;
  if (s.showGoogleCorner === false) {
    $('gc-apps-popover').hidden = true;
    $('gc-accounts-popover').hidden = true;
  }
  $('btn-manage').classList.toggle('is-active', state.editMode);
  $('btn-manage').setAttribute('aria-pressed', String(state.editMode));

  // Sync fit class on active wallpaper layers
  const wall = getActiveWallpaper();
  const fit = resolveFitMode(wall);
  const isContain = fit === 'contain';
  $('wallpaper-layer-a').classList.toggle('is-contain', isContain);
  $('wallpaper-layer-b').classList.toggle('is-contain', isContain);
  $('wallpaper-backdrop').classList.toggle('is-active', isContain && !isVideoWallpaper(wall));

  const cached = state.accentCache[wall.id];
  if (s.autoAccent && cached && typeof cached === 'object') {
    applyPaletteTheme(cached);
  } else {
    const accent = s.autoAccent ? (s.extractedAccent || s.manualAccent) : s.manualAccent;
    applyAccentColor(accent);
  }
  syncLiveFx();
  updateClockVisibility();
}

function syncLiveFx() {
  if (!state.liveFx) return;
  const s = state.settings;
  const wall = getActiveWallpaper();
  if (!s.liveMode || isVideoWallpaper(wall)) {
    document.body.classList.remove('locked-camera');
    state.liveFx.configure({ mode: 'off', intensity: 0 });
    return;
  }
  const mode = resolveLiveEffect(wall, s.liveEffect || 'auto');
  const isLocked = mode === 'autumn-moon';
  document.body.classList.toggle('locked-camera', isLocked);
  if (isLocked) {
    document.documentElement.style.setProperty('--parallax-x', '0px');
    document.documentElement.style.setProperty('--parallax-y', '0px');
  }
  const cached = state.accentCache[wall.id];
  const accentHex = s.autoAccent
    ? ((cached && typeof cached === 'object' ? cached.accent : s.extractedAccent) || s.manualAccent)
    : s.manualAccent;
  const isLight = document.body.classList.contains('scene-light');
  state.liveFx.configure({
    mode,
    intensity: s.liveIntensity ?? 0.55,
    accentHex,
    isLight
  });
}

async function applyWallpaper(wall, { instant = false } = {}) {
  const target = wall || getActiveWallpaper();
  const src = resolveWallpaperSrc(target);
  const layerA = $('wallpaper-layer-a');
  const layerB = $('wallpaper-layer-b');
  const backdrop = $('wallpaper-backdrop');
  const videoEl = $('wallpaper-video');
  const position = target.position || 'center center';
  const fit = resolveFitMode(target);
  const isContain = fit === 'contain';

  if (isVideoWallpaper(target)) {
    backdrop.classList.remove('is-active');
    if (target.posterDataUrl && SAFE_POSTER_DATA_RE.test(target.posterDataUrl)) {
      layerA.style.backgroundImage = `url("${safeCssUrl(target.posterDataUrl)}")`;
      layerA.style.backgroundPosition = position;
      layerA.classList.remove('is-contain');
      layerA.classList.add('is-visible');
      layerB.classList.remove('is-visible');
    } else {
      layerA.classList.remove('is-visible');
      layerB.classList.remove('is-visible');
    }
    if (videoEl.getAttribute('data-src') !== src) {
      videoEl.src = src;
      videoEl.setAttribute('data-src', src);
      videoEl.load();
    }
    videoEl.classList.add('is-visible');
    if (!document.hidden) videoEl.play().catch(() => {});
  } else {
    videoEl.classList.remove('is-visible');
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.removeAttribute('data-src');

    // Blurred backdrop fills margins seamlessly when contain mode is active
    backdrop.style.backgroundImage = `url("${safeCssUrl(src)}")`;
    backdrop.classList.toggle('is-active', isContain);

    if (instant) {
      layerA.style.backgroundImage = `url("${safeCssUrl(src)}")`;
      layerA.style.backgroundPosition = position;
      layerA.classList.toggle('is-contain', isContain);
      layerA.classList.add('is-visible');
      layerB.classList.remove('is-visible');
      state.activeLayer = 'a';
    } else {
      const nextKey = state.activeLayer === 'a' ? 'b' : 'a';
      const nextLayer = nextKey === 'a' ? layerA : layerB;
      const prevLayer = nextKey === 'a' ? layerB : layerA;
      nextLayer.style.backgroundImage = `url("${safeCssUrl(src)}")`;
      nextLayer.style.backgroundPosition = position;
      nextLayer.classList.toggle('is-contain', isContain);
      void nextLayer.offsetWidth;
      nextLayer.classList.add('is-visible');
      prevLayer.classList.remove('is-visible');
      state.activeLayer = nextKey;
    }

    if (target.builtin || /^https?:\/\//.test(src)) {
      try {
        localStorage.setItem(BOOT_WALLPAPER_KEY, src);
      } catch {
        // ignore
      }
    }
  }

  // Adaptive palette extraction (accent + light/dark tone + vivid background contrast!)
  let palette = state.accentCache[target.id];
  if (!palette || typeof palette !== 'object') {
    if (isVideoWallpaper(target)) {
      const res = await extractPosterAndAccentFromVideo(src, target.fallbackAccent || '#c46a24');
      palette = { accent: res.accent, activePill: res.activePill || res.accent, tone: res.tone || 'dark', edgeLum: res.edgeLum, highSatBg: Boolean(res.highSatBg) };
    } else {
      palette = await extractPaletteFromUrl(src, target.fallbackAccent || '#c46a24');
    }
    if (target.tone) palette.tone = target.tone;
    state.accentCache[target.id] = palette;
    writeCachedJson(ACCENT_CACHE_KEY, state.accentCache);
  }
  state.settings.extractedAccent = palette.accent;
  saveSettings();
  if (state.settings.autoAccent) {
    applyPaletteTheme(palette);
  } else {
    applyPaletteTheme({ ...palette, accent: state.settings.manualAccent, activePill: state.settings.manualAccent });
  }
  document.body.classList.toggle('live-on', Boolean(state.settings.liveMode) && !isVideoWallpaper(target));
  syncLiveFx();
}

/* =========================================================
   Optional Subtle Clock
   ========================================================= */
function updateClockTick() {
  const now = new Date();
  $('clock-time').textContent = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  $('clock-date').textContent = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
}

function updateClockVisibility() {
  const el = $('ambient-clock');
  const visible = Boolean(state.settings.showClock);
  el.hidden = !visible;
  if (visible) {
    updateClockTick();
    if (!state.clockTimer) state.clockTimer = setInterval(updateClockTick, 15000);
  } else if (state.clockTimer) {
    clearInterval(state.clockTimer);
    state.clockTimer = null;
  }
}

/* =========================================================
   Render: Static Icons, Categories, Bookmark Board
   ========================================================= */
function mountRailIcons() {
  $('tab-scroll-left').innerHTML = ICONS.chevronLeft;
  $('tab-scroll-right').innerHTML = ICONS.chevronRight;
  $('add-category-btn').innerHTML = ICONS.plus;
  syncContrastButton(state.settings.glassMode);
  $('btn-layout-cycle').innerHTML = ICONS.layout;
  $('btn-import').innerHTML = ICONS.import;
  $('btn-search').innerHTML = ICONS.search;
  $('google-brand-icon').innerHTML = ICONS.googleG;
  $('google-search-clear').innerHTML = ICONS.close;
  $('google-mic-btn').innerHTML = ICONS.mic;
  $('google-lens-btn').innerHTML = ICONS.lens;
  $('google-ai-icon').innerHTML = ICONS.sparkle;
  $('gc-apps-btn').innerHTML = ICONS.appsGrid;
  $('btn-download').innerHTML = ICONS.download;
  $('btn-incognito').innerHTML = ICONS.incognito;
  $('btn-wallpapers').innerHTML = ICONS.gallery;
  $('btn-manage').innerHTML = ICONS.edit;
  $('btn-zen').innerHTML = ICONS.eye;
  $('btn-settings').innerHTML = ICONS.settings;
  $('zen-exit-btn').innerHTML = ICONS.eyeOff;
  $('settings-close').innerHTML = ICONS.close;
  $('settings-brand-sub').textContent = `${APP_BRAND} · Cinematic New Tab`;
}

function getChromeFaviconUrl(pageUrl) {
  if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
    try {
      const u = new URL(chrome.runtime.getURL('/_favicon/'));
      u.searchParams.set('pageUrl', pageUrl);
      u.searchParams.set('size', '32');
      return u.toString();
    } catch {
      return '';
    }
  }
  return '';
}

function createFaviconElement(url, title) {
  const wrap = document.createElement('span');
  wrap.className = 'favicon-wrap';
  const host = getHostname(url);

  const renderFallback = () => {
    wrap.innerHTML = '';
    const badge = document.createElement('span');
    badge.className = 'favicon-fallback';
    badge.style.background = monogramColor(host || title || '?');
    badge.textContent = (title || host || '?').trim().charAt(0).toUpperCase();
    wrap.appendChild(badge);
  };

  // Tier 1: Bundled local brand icon (instant, offline, zero grey globes)
  const bundledUrl = bundledFaviconLookup(url);
  // Tier 2: Chrome's local cached _favicon API for user-added sites
  const chromeFavUrl = getChromeFaviconUrl(url);

  if (!bundledUrl && !chromeFavUrl) {
    renderFallback();
    return wrap;
  }

  const img = document.createElement('img');
  img.className = 'favicon-img';
  img.decoding = 'async';
  img.alt = '';

  if (bundledUrl) {
    img.src = bundledUrl;
    if (chromeFavUrl) {
      img.addEventListener('error', () => {
        img.src = chromeFavUrl;
        img.addEventListener('error', renderFallback, { once: true });
      }, { once: true });
    } else {
      img.addEventListener('error', renderFallback, { once: true });
    }
  } else {
    img.loading = 'lazy';
    img.src = chromeFavUrl;
    img.addEventListener('error', renderFallback, { once: true });
  }

  wrap.appendChild(img);
  return wrap;
}

function renderCategories() {
  const strip = $('category-strip');
  strip.innerHTML = '';

  if (!state.categories.some((c) => c.id === state.settings.activeCategoryId) && state.categories.length) {
    state.settings.activeCategoryId = state.categories[0].id;
    saveSettings();
  }

  for (const cat of state.categories) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = `cat-tab${cat.id === state.settings.activeCategoryId ? ' is-active' : ''}`;
    btn.setAttribute('aria-selected', String(cat.id === state.settings.activeCategoryId));
    btn.dataset.categoryId = cat.id;

    const label = document.createElement('span');
    label.textContent = cat.name;
    btn.appendChild(label);

    const editIcon = document.createElement('span');
    editIcon.className = 'cat-tab-edit';
    editIcon.title = 'Edit category';
    editIcon.innerHTML = ICONS.edit;
    editIcon.addEventListener('click', (e) => {
      e.stopPropagation();
      openCategoryModal(cat);
    });
    btn.appendChild(editIcon);

    btn.addEventListener('click', () => {
      state.settings.activeCategoryId = cat.id;
      saveSettings();
      renderCategories();
      renderBoard();
    });
    btn.addEventListener('dblclick', () => openCategoryModal(cat));
    strip.appendChild(btn);
  }
}

function renderBoard() {
  const colLeft = $('col-left');
  const colRight = $('col-right');
  colLeft.innerHTML = '';
  colRight.innerHTML = '';

  const catId = state.settings.activeCategoryId;
  const groups = state.groups
    .filter((g) => g.categoryId === catId)
    .sort((a, b) => a.order - b.order);

  const byGroup = new Map();
  for (const b of state.bookmarks) {
    if (b.categoryId !== catId) continue;
    if (!byGroup.has(b.groupId)) byGroup.set(b.groupId, []);
    byGroup.get(b.groupId).push(b);
  }

  groups.filter((g) => g.column !== 'right').forEach((g) =>
    colLeft.appendChild(buildGroupCard(g, byGroup.get(g.id) || []))
  );
  groups.filter((g) => g.column === 'right').forEach((g) =>
    colRight.appendChild(buildGroupCard(g, byGroup.get(g.id) || []))
  );

  const makeAddBtn = (column) => {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = `column-add-btn${groups.length === 0 && column === 'left' ? ' always-show' : ''}`;
    add.innerHTML = `${ICONS.plus}<span>New group</span>`;
    add.addEventListener('click', () => openGroupModal(null, column));
    return add;
  };
  colLeft.appendChild(makeAddBtn('left'));
  colRight.appendChild(makeAddBtn('right'));

  wireColumnDropZone(colLeft, 'left');
  wireColumnDropZone(colRight, 'right');
}

function buildGroupCard(group, links) {
  links.sort((a, b) => a.order - b.order);

  const card = document.createElement('article');
  card.className = `bookmark-card${group.collapsed ? ' is-collapsed' : ''}`;
  card.dataset.groupId = group.id;
  card.draggable = true;

  card.addEventListener('dragstart', (e) => {
    if (e.target.closest('.bookmark-row')) return;
    state.dragPayload = { type: 'group', id: group.id };
    card.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', group.id);
  });
  card.addEventListener('dragend', () => {
    state.dragPayload = null;
    clearDragClasses();
  });
  card.addEventListener('dragover', (e) => {
    if (!state.dragPayload) return;
    if (state.dragPayload.type === 'group' && state.dragPayload.id !== group.id) {
      e.preventDefault();
      const rect = card.getBoundingClientRect();
      const after = e.clientY > rect.top + rect.height / 2;
      card.classList.toggle('is-drop-after', after);
      card.classList.toggle('is-drop-before', !after);
    } else if (state.dragPayload.type === 'link') {
      e.preventDefault();
      card.closest('.bookmark-column')?.classList.add('is-drop-target');
    }
  });
  card.addEventListener('dragleave', () => {
    card.classList.remove('is-drop-before', 'is-drop-after');
  });
  card.addEventListener('drop', async (e) => {
    if (!state.dragPayload) return;
    e.preventDefault();
    e.stopPropagation();
    if (state.dragPayload.type === 'group' && state.dragPayload.id !== group.id) {
      await moveGroupTo(state.dragPayload.id, group.column || 'left', group.id, card.classList.contains('is-drop-after'));
    } else if (state.dragPayload.type === 'link') {
      await moveLinkTo(state.dragPayload.id, group.id, null);
    }
    clearDragClasses();
  });

  // Header
  const header = document.createElement('div');
  header.className = 'card-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'card-title-wrap';

  const grip = document.createElement('span');
  grip.className = 'drag-handle';
  grip.innerHTML = ICONS.grip;

  const collapseBtn = document.createElement('button');
  collapseBtn.type = 'button';
  collapseBtn.className = 'collapse-btn';
  collapseBtn.title = group.collapsed ? 'Expand group' : 'Collapse group';
  collapseBtn.setAttribute('aria-label', collapseBtn.title);
  collapseBtn.innerHTML = ICONS.chevronDown;
  collapseBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    group.collapsed = !group.collapsed;
    card.classList.toggle('is-collapsed', group.collapsed);
    collapseBtn.title = group.collapsed ? 'Expand group' : 'Collapse group';
    await putRecord('groups', group);
  });

  const h2 = document.createElement('h2');
  h2.className = 'card-title';
  h2.textContent = group.name;
  titleWrap.append(grip, collapseBtn, h2);

  if (links.length > 8 || group.collapsed) {
    const count = document.createElement('span');
    count.className = 'card-count';
    count.textContent = String(links.length);
    titleWrap.appendChild(count);
  }

  const actions = document.createElement('div');
  actions.className = 'card-actions';
  actions.append(
    microBtn(ICONS.plus, 'Add link', () => openBookmarkModal(null, group.id)),
    microBtn(ICONS.swap, 'Move to other side', () => toggleGroupColumn(group)),
    microBtn(ICONS.edit, 'Edit or delete group', () => openGroupModal(group, group.column))
  );

  header.append(titleWrap, actions);
  card.appendChild(header);

  // List (capped at GROUP_RENDER_CAP for effortless 10k+ bookmark performance)
  const list = document.createElement('div');
  list.className = 'bookmark-list';

  if (links.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'group-empty';
    empty.textContent = 'Drop links here or click +';
    list.appendChild(empty);
  } else {
    const expanded = state.expandedGroups.has(group.id);
    const visible = expanded ? links : links.slice(0, GROUP_RENDER_CAP);
    for (const item of visible) list.appendChild(buildBookmarkRow(item));

    if (links.length > GROUP_RENDER_CAP) {
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'show-more-btn';
      moreBtn.textContent = expanded
        ? `Show fewer (top ${GROUP_RENDER_CAP})`
        : `Show all ${links.length.toLocaleString()} links`;
      moreBtn.addEventListener('click', () => {
        if (expanded) state.expandedGroups.delete(group.id);
        else state.expandedGroups.add(group.id);
        renderBoard();
      });
      list.appendChild(moreBtn);
    }
  }

  card.appendChild(list);
  return card;
}

function buildBookmarkRow(item) {
  const row = document.createElement('div');
  row.className = 'bookmark-row';
  row.dataset.bookmarkId = item.id;
  row.draggable = true;

  row.addEventListener('dragstart', (e) => {
    e.stopPropagation();
    state.dragPayload = { type: 'link', id: item.id };
    row.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', item.id);
  });
  row.addEventListener('dragend', () => {
    state.dragPayload = null;
    clearDragClasses();
  });
  row.addEventListener('dragover', (e) => {
    if (state.dragPayload?.type !== 'link' || state.dragPayload.id === item.id) return;
    e.preventDefault();
    e.stopPropagation();
    row.classList.add('is-drop-before');
  });
  row.addEventListener('dragleave', () => row.classList.remove('is-drop-before'));
  row.addEventListener('drop', async (e) => {
    if (state.dragPayload?.type !== 'link' || state.dragPayload.id === item.id) return;
    e.preventDefault();
    e.stopPropagation();
    await moveLinkTo(state.dragPayload.id, item.groupId, item.id);
    clearDragClasses();
  });

  const a = document.createElement('a');
  a.className = 'bookmark-link';
  a.href = item.url;
  a.title = `${item.title}\n${item.url}`;
  a.rel = 'noopener noreferrer';
  a.draggable = false;

  a.appendChild(createFaviconElement(item.url, item.title));
  const label = document.createElement('span');
  label.className = 'link-label';
  label.textContent = item.title;
  a.appendChild(label);

  const actions = document.createElement('div');
  actions.className = 'row-actions';
  actions.append(
    microBtn(ICONS.edit, 'Edit or delete link', () => openBookmarkModal(item, item.groupId))
  );

  row.append(a, actions);
  return row;
}

function microBtn(svg, title, onClick, danger = false) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `micro-btn${danger ? ' danger' : ''}`;
  b.title = title;
  b.setAttribute('aria-label', title);
  b.innerHTML = svg;
  b.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClick();
  });
  return b;
}

function clearDragClasses() {
  document
    .querySelectorAll('.is-dragging, .is-drop-before, .is-drop-after, .is-drop-target')
    .forEach((el) =>
      el.classList.remove('is-dragging', 'is-drop-before', 'is-drop-after', 'is-drop-target')
    );
}

function wireColumnDropZone(colEl, columnName) {
  colEl.ondragover = (e) => {
    if (state.dragPayload?.type === 'group') {
      e.preventDefault();
      colEl.classList.add('is-drop-target');
    }
  };
  colEl.ondragleave = (e) => {
    if (!colEl.contains(e.relatedTarget)) colEl.classList.remove('is-drop-target');
  };
  colEl.ondrop = async (e) => {
    if (state.dragPayload?.type !== 'group') return;
    e.preventDefault();
    await moveGroupTo(state.dragPayload.id, columnName, null, true);
    clearDragClasses();
  };
}

/* =========================================================
   Drag & Reorder + Undo Actions
   ========================================================= */
async function moveGroupTo(groupId, targetColumn, referenceGroupId, placeAfter) {
  const moving = state.groups.find((g) => g.id === groupId);
  if (!moving) return;

  moving.column = targetColumn;
  const colGroups = state.groups
    .filter((g) => g.categoryId === moving.categoryId && (g.column || 'left') === targetColumn && g.id !== groupId)
    .sort((a, b) => a.order - b.order);

  if (!referenceGroupId) colGroups.push(moving);
  else {
    const idx = colGroups.findIndex((g) => g.id === referenceGroupId);
    if (idx === -1) colGroups.push(moving);
    else colGroups.splice(placeAfter ? idx + 1 : idx, 0, moving);
  }

  colGroups.forEach((g, i) => {
    g.order = i;
  });
  await putMany('groups', colGroups);
  renderBoard();
}

async function toggleGroupColumn(group) {
  const nextCol = group.column === 'right' ? 'left' : 'right';
  await moveGroupTo(group.id, nextCol, null, true);
  toast(`Moved "${group.name}" to ${nextCol} column`);
}

async function moveLinkTo(linkId, targetGroupId, beforeLinkId) {
  const moving = state.bookmarks.find((b) => b.id === linkId);
  const targetGroup = state.groups.find((g) => g.id === targetGroupId);
  if (!moving || !targetGroup) return;

  moving.groupId = targetGroupId;
  moving.categoryId = targetGroup.categoryId;

  const siblings = state.bookmarks
    .filter((b) => b.groupId === targetGroupId && b.id !== linkId)
    .sort((a, b) => a.order - b.order);

  if (!beforeLinkId) siblings.push(moving);
  else {
    const idx = siblings.findIndex((b) => b.id === beforeLinkId);
    if (idx === -1) siblings.push(moving);
    else siblings.splice(idx, 0, moving);
  }

  siblings.forEach((b, i) => {
    b.order = i;
  });
  await putMany('bookmarks', siblings);
  renderBoard();
}

async function removeBookmarkWithUndo(item) {
  const snapshot = { ...item };
  await deleteRecord('bookmarks', item.id);
  state.bookmarks = state.bookmarks.filter((b) => b.id !== item.id);
  renderBoard();

  const undo = async () => {
    if (state.bookmarks.some((b) => b.id === snapshot.id)) return;
    state.bookmarks.push(snapshot);
    await putRecord('bookmarks', snapshot);
    renderBoard();
  };
  pushUndo(`"${snapshot.title}"`, undo);
  toast(`Removed "${snapshot.title}"`, { undoAction: undo });
}

async function deleteGroupWithUndo(group) {
  const groupSnapshot = { ...group };
  const childSnapshots = state.bookmarks.filter((b) => b.groupId === group.id).map((b) => ({ ...b }));

  await deleteGroupCascade(group.id);
  state.groups = state.groups.filter((g) => g.id !== group.id);
  state.bookmarks = state.bookmarks.filter((b) => b.groupId !== group.id);
  renderBoard();

  const undo = async () => {
    if (state.groups.some((g) => g.id === groupSnapshot.id)) return;
    state.groups.push(groupSnapshot);
    state.bookmarks.push(...childSnapshots);
    await putRecord('groups', groupSnapshot);
    await putMany('bookmarks', childSnapshots);
    renderBoard();
  };
  pushUndo(`"${groupSnapshot.name}"`, undo);
  toast(`Deleted "${groupSnapshot.name}" (${childSnapshots.length} links)`, { undoAction: undo });
}

/* =========================================================
   Modal & Drawer Framework
   ========================================================= */
function openModal(cardEl) {
  const host = $('modal-host');
  host.innerHTML = '';
  host.appendChild(cardEl);
  $('modal-backdrop').hidden = false;
  host.hidden = false;
}

function closeModal() {
  $('modal-host').hidden = true;
  $('modal-host').innerHTML = '';
  $('modal-backdrop').hidden = $('settings-drawer').hidden;
}

function openSettingsDrawer() {
  renderSettingsBody();
  $('settings-backdrop').hidden = false;
  $('settings-drawer').hidden = false;
}

function closeSettingsDrawer() {
  $('settings-drawer').hidden = true;
  $('settings-backdrop').hidden = true;
}

function buildModalShell(title, { wide = false } = {}) {
  const card = document.createElement('div');
  card.className = `modal-card glass-panel${wide ? ' wide' : ''}`;

  const header = document.createElement('div');
  header.className = 'modal-header';
  const h3 = document.createElement('h3');
  h3.textContent = title;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'icon-btn';
  close.setAttribute('aria-label', 'Close');
  close.innerHTML = ICONS.close;
  close.addEventListener('click', closeModal);
  header.append(h3, close);

  const body = document.createElement('div');
  body.className = 'modal-body';
  const footer = document.createElement('div');
  footer.className = 'modal-footer';

  card.append(header, body, footer);
  return { card, body, footer };
}

/* =========================================================
   CRUD Modals
   ========================================================= */
function openCategoryModal(existing = null) {
  const { card, body, footer } = buildModalShell(existing ? 'Edit category' : 'New category');
  body.innerHTML = `
    <div class="field">
      <label for="cat-name-input">Category name</label>
      <input id="cat-name-input" class="input" maxlength="32" placeholder="e.g. Design, Gaming, Research" value="${escapeHtml(existing?.name || '')}" />
    </div>
  `;

  if (existing && state.categories.length > 1) {
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn danger';
    delBtn.textContent = 'Delete';
    delBtn.style.marginRight = 'auto';
    delBtn.addEventListener('click', async () => {
      if (!confirm(`Delete "${existing.name}" and all its groups and links?`)) return;
      await deleteCategoryCascade(existing.id);
      state.categories = state.categories.filter((c) => c.id !== existing.id);
      state.groups = state.groups.filter((g) => g.categoryId !== existing.id);
      state.bookmarks = state.bookmarks.filter((b) => b.categoryId !== existing.id);
      if (state.settings.activeCategoryId === existing.id) {
        state.settings.activeCategoryId = state.categories[0]?.id || '';
        saveSettings();
      }
      renderCategories();
      renderBoard();
      closeModal();
      toast(`Deleted "${existing.name}"`);
    });
    footer.appendChild(delBtn);
  }

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', closeModal);

  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'btn primary';
  save.textContent = existing ? 'Save' : 'Create';

  const commit = async () => {
    const name = $('cat-name-input').value.trim();
    if (!name) return;
    if (existing) {
      existing.name = name;
      await putRecord('categories', existing);
      toast('Category updated');
    } else {
      const cat = { id: uid('cat'), name, order: state.categories.length };
      state.categories.push(cat);
      await putRecord('categories', cat);
      state.settings.activeCategoryId = cat.id;
      saveSettings();
      toast(`Added "${name}"`);
    }
    renderCategories();
    renderBoard();
    closeModal();
  };

  save.addEventListener('click', commit);
  footer.append(cancel, save);
  openModal(card);

  const input = $('cat-name-input');
  input.focus();
  input.select();
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') commit();
  });
}

function openGroupModal(existing = null, defaultColumn = 'left') {
  const { card, body, footer } = buildModalShell(existing ? 'Edit group' : 'New bookmark group');
  const col = existing?.column || defaultColumn;

  body.innerHTML = `
    <div class="field">
      <label for="group-name-input">Group name</label>
      <input id="group-name-input" class="input" maxlength="40" placeholder="e.g. Streaming, Dev Tools" value="${escapeHtml(existing?.name || '')}" />
    </div>
    <div class="field">
      <label for="group-col-select">Column position</label>
      <select id="group-col-select" class="select">
        <option value="left"${col === 'left' ? ' selected' : ''}>Left edge</option>
        <option value="right"${col === 'right' ? ' selected' : ''}>Right edge</option>
      </select>
    </div>
  `;

  if (existing) {
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn danger';
    delBtn.textContent = 'Delete group';
    delBtn.style.marginRight = 'auto';
    delBtn.addEventListener('click', async () => {
      closeModal();
      await deleteGroupWithUndo(existing);
    });
    footer.appendChild(delBtn);
  }

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', closeModal);

  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'btn primary';
  save.textContent = existing ? 'Save' : 'Create group';

  const commit = async () => {
    const name = $('group-name-input').value.trim();
    const column = $('group-col-select').value;
    if (!name) return;

    if (existing) {
      existing.name = name;
      existing.column = column;
      await putRecord('groups', existing);
      toast('Group updated');
    } else {
      const catId = state.settings.activeCategoryId;
      const order = state.groups.filter((g) => g.categoryId === catId && g.column === column).length;
      const group = { id: uid('g'), categoryId: catId, name, column, order, collapsed: false };
      state.groups.push(group);
      await putRecord('groups', group);
      toast(`Created "${name}"`);
    }
    renderBoard();
    closeModal();
  };

  save.addEventListener('click', commit);
  footer.append(cancel, save);
  openModal(card);

  const input = $('group-name-input');
  input.focus();
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') commit();
  });
}

function openBookmarkModal(existing = null, groupId) {
  const { card, body, footer } = buildModalShell(existing ? 'Edit link' : 'Add bookmark');
  const groupOptions = state.groups
    .filter((g) => g.categoryId === state.settings.activeCategoryId)
    .map(
      (g) => `<option value="${escapeHtml(g.id)}"${g.id === (existing?.groupId || groupId) ? ' selected' : ''}>${escapeHtml(g.name)}</option>`
    )
    .join('');

  body.innerHTML = `
    <div class="field">
      <label for="bm-url-input">URL</label>
      <input id="bm-url-input" class="input" placeholder="https://example.com" value="${escapeHtml(existing?.url || '')}" />
    </div>
    <div class="field">
      <label for="bm-title-input">Title (optional — auto-detected from URL)</label>
      <input id="bm-title-input" class="input" maxlength="80" placeholder="Example" value="${escapeHtml(existing?.title || '')}" />
    </div>
    <div class="field">
      <label for="bm-group-select">Group</label>
      <select id="bm-group-select" class="select">${groupOptions}</select>
    </div>
  `;

  if (existing) {
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn danger';
    delBtn.textContent = 'Delete';
    delBtn.style.marginRight = 'auto';
    delBtn.addEventListener('click', async () => {
      closeModal();
      await removeBookmarkWithUndo(existing);
    });
    footer.appendChild(delBtn);
  }

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', closeModal);

  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'btn primary';
  save.textContent = existing ? 'Save' : 'Add link';

  const commit = async () => {
    const normalized = normalizeUrl($('bm-url-input').value);
    if (!normalized) {
      toast('Please enter a valid URL (e.g. https://example.com)');
      return;
    }
    const title = $('bm-title-input').value.trim() || deriveTitleFromUrl(normalized);
    const targetGroupId = $('bm-group-select').value || groupId;
    const targetGroup = state.groups.find((g) => g.id === targetGroupId);
    if (!targetGroup) return;

    if (existing) {
      existing.url = normalized;
      existing.title = title;
      existing.groupId = targetGroupId;
      existing.categoryId = targetGroup.categoryId;
      await putRecord('bookmarks', existing);
      toast('Link updated');
    } else {
      const order = state.bookmarks.filter((b) => b.groupId === targetGroupId).length;
      const bm = {
        id: uid('b'),
        groupId: targetGroupId,
        categoryId: targetGroup.categoryId,
        title,
        url: normalized,
        order,
        createdAt: Date.now()
      };
      state.bookmarks.push(bm);
      await putRecord('bookmarks', bm);
      toast(`Added "${title}"`);
    }
    renderBoard();
    closeModal();
  };

  save.addEventListener('click', commit);
  footer.append(cancel, save);
  openModal(card);

  const urlInput = $('bm-url-input');
  urlInput.focus();
  [urlInput, $('bm-title-input')].forEach((el) =>
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') commit();
    })
  );
}

/* =========================================================
   Instant Search Modal
   ========================================================= */
function openSearchModal() {
  const card = document.createElement('div');
  card.className = 'modal-card glass-panel';

  const inputWrap = document.createElement('div');
  inputWrap.className = 'search-input-wrap';
  inputWrap.innerHTML = ICONS.search;

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'search-input';
  input.placeholder = `Search ${state.bookmarks.length.toLocaleString()} bookmarks...`;
  inputWrap.appendChild(input);

  const results = document.createElement('div');
  results.className = 'search-results';

  card.append(inputWrap, results);
  openModal(card);

  const catName = new Map(state.categories.map((c) => [c.id, c.name]));
  const groupName = new Map(state.groups.map((g) => [g.id, g.name]));

  const renderMatches = (query) => {
    const q = query.trim().toLowerCase();
    const matches = [];
    for (const b of state.bookmarks) {
      if (
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.url.toLowerCase().includes(q) ||
        (groupName.get(b.groupId) || '').toLowerCase().includes(q)
      ) {
        matches.push(b);
        if (matches.length >= 48) break;
      }
    }
    state.searchMatches = matches;
    state.searchSelectedIdx = 0;

    results.innerHTML = '';
    if (!matches.length) {
      const empty = document.createElement('div');
      empty.className = 'group-empty';
      empty.textContent = `No matches for "${query}"`;
      results.appendChild(empty);
      return;
    }

    matches.forEach((b, idx) => {
      const a = document.createElement('a');
      a.className = `search-item${idx === 0 ? ' is-selected' : ''}`;
      a.href = b.url;
      a.rel = 'noopener noreferrer';

      a.appendChild(createFaviconElement(b.url, b.title));
      const meta = document.createElement('div');
      meta.className = 'search-item-meta';
      const t = document.createElement('div');
      t.className = 'search-item-title';
      t.textContent = b.title;
      const u = document.createElement('div');
      u.className = 'search-item-url';
      u.textContent = getHostname(b.url) || b.url;
      meta.append(t, u);

      const badge = document.createElement('span');
      badge.className = 'search-badge';
      badge.textContent = catName.get(b.categoryId) || 'Saved';

      a.append(meta, badge);
      results.appendChild(a);
    });
  };

  renderMatches('');
  input.focus();

  input.addEventListener('input', () => renderMatches(input.value));
  input.addEventListener('keydown', (e) => {
    const items = results.querySelectorAll('.search-item');
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.searchSelectedIdx = (state.searchSelectedIdx + 1) % items.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      state.searchSelectedIdx = (state.searchSelectedIdx - 1 + items.length) % items.length;
    } else if (e.key === 'Enter') {
      const target = state.searchMatches[state.searchSelectedIdx];
      if (target) window.location.href = target.url;
      return;
    } else return;

    items.forEach((el, i) => el.classList.toggle('is-selected', i === state.searchSelectedIdx));
    items[state.searchSelectedIdx]?.scrollIntoView({ block: 'nearest' });
  });
}

/* =========================================================
   Wallpaper Gallery (Collections + Image & Live Video Upload)
   ========================================================= */
function openWallpaperModal() {
  const { card, body, footer } = buildModalShell('Wallpapers & Live Scenes', { wide: true });

  const uploadRow = document.createElement('div');
  uploadRow.className = 'inline-row';

  const uploadBtn = document.createElement('button');
  uploadBtn.type = 'button';
  uploadBtn.className = 'btn primary';
  uploadBtn.innerHTML = `${ICONS.upload}<span>Upload image / video</span>`;
  uploadBtn.addEventListener('click', () => $('wallpaper-file-input').click());

  uploadRow.append(uploadBtn);
  body.appendChild(uploadRow);

  // Collection Filter Chips
  const filterRow = document.createElement('div');
  filterRow.className = 'wall-filter-row';
  const collections = state.customWallpapers.length
    ? [...WALLPAPER_COLLECTIONS, 'Custom']
    : WALLPAPER_COLLECTIONS;

  const grid = document.createElement('div');
  grid.className = 'wallpaper-grid';

  const renderGrid = () => {
    filterRow.querySelectorAll('.filter-chip').forEach((c) =>
      c.classList.toggle('is-active', c.dataset.collection === state.galleryCollection)
    );
    grid.innerHTML = '';

    const items = getAllWallpapers().filter((w) => {
      if (state.galleryCollection === 'All') return true;
      if (state.galleryCollection === 'Custom') return !w.builtin;
      return w.collection === state.galleryCollection;
    });

    for (const wall of items) {
      const tile = document.createElement('div');
      tile.className = `wall-tile${wall.id === state.settings.activeWallpaperId ? ' is-active' : ''}`;

      const isVid = isVideoWallpaper(wall);
      if (isVid && !wall.posterDataUrl) {
        const vidPreview = document.createElement('video');
        vidPreview.src = resolveWallpaperSrc(wall);
        vidPreview.muted = true;
        vidPreview.preload = 'metadata';
        vidPreview.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
        tile.appendChild(vidPreview);
      } else {
        const img = document.createElement('img');
        img.src = isVid ? wall.posterDataUrl : resolveWallpaperSrc(wall);
        img.alt = wall.name;
        img.loading = 'lazy';
        tile.appendChild(img);
      }

      if (isVid) {
        const vBadge = document.createElement('span');
        vBadge.className = 'wall-type-badge';
        vBadge.innerHTML = `${ICONS.film}<span>Live</span>`;
        tile.appendChild(vBadge);
      }

      const overlay = document.createElement('div');
      overlay.className = 'wall-tile-overlay';
      const name = document.createElement('span');
      name.className = 'wall-tile-name';
      name.textContent = wall.name;
      const dot = document.createElement('span');
      dot.className = 'wall-dot';
      const cachedPal = state.accentCache[wall.id];
      dot.style.background = (cachedPal && typeof cachedPal === 'object' ? cachedPal.accent : cachedPal) || wall.accent || wall.fallbackAccent || '#c46a24';
      overlay.append(name, dot);
      tile.appendChild(overlay);

      if (!wall.builtin) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'wall-delete';
        del.title = 'Delete wallpaper';
        del.innerHTML = ICONS.close;
        del.addEventListener('click', async (e) => {
          e.stopPropagation();
          await deleteRecord('wallpapers', wall.id);
          const blobUrl = state.wallBlobUrls.get(wall.id);
          if (blobUrl) {
            URL.revokeObjectURL(blobUrl);
            state.wallBlobUrls.delete(wall.id);
          }
          state.customWallpapers = state.customWallpapers.filter((w) => w.id !== wall.id);
          if (state.settings.activeWallpaperId === wall.id) {
            state.settings.activeWallpaperId = BUILTIN_WALLPAPERS[0].id;
            saveSettings();
            await applyWallpaper(BUILTIN_WALLPAPERS[0]);
          }
          renderGrid();
          toast('Wallpaper removed');
        });
        tile.appendChild(del);
      }

      tile.addEventListener('click', async () => {
        state.settings.activeWallpaperId = wall.id;
        saveSettings();
        await applyWallpaper(wall);
        grid.querySelectorAll('.wall-tile').forEach((el) => el.classList.remove('is-active'));
        tile.classList.add('is-active');
      });

      grid.appendChild(tile);
    }
  };

  for (const colName of collections) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'filter-chip';
    chip.dataset.collection = colName;
    chip.textContent = colName;
    chip.addEventListener('click', () => {
      state.galleryCollection = colName;
      renderGrid();
    });
    filterRow.appendChild(chip);
  }

  const hint = document.createElement('p');
  hint.className = 'helper-note';
  hint.textContent = 'Upload high-res images or looping .mp4/.webm videos directly (stored privately offline in IndexedDB). You can also press ⌘V / Ctrl+V to paste a copied image.';

  body.append(filterRow, hint, grid);
  renderGrid();

  const done = document.createElement('button');
  done.type = 'button';
  done.className = 'btn primary';
  done.textContent = 'Done';
  done.addEventListener('click', closeModal);
  footer.appendChild(done);

  openModal(card);
}

async function handleWallpaperUploadFile(file) {
  if (!file) return;
  const isImg = ALLOWED_IMAGE_TYPES.has(file.type);
  const isVid = ALLOWED_VIDEO_TYPES.has(file.type);
  if (!isImg && !isVid) {
    toast('Blocked unsupported file type (use PNG, JPG, WebP, GIF, AVIF, MP4, or WebM)');
    return;
  }
  const maxBytes = isVid ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    toast(`File too large (max ${isVid ? '60 MB' : '25 MB'})`);
    return;
  }

  const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 32) || 'Custom Scene';
  const tempUrl = URL.createObjectURL(file);
  let palette = null;
  let posterDataUrl = null;

  if (isVid) {
    toast('Analyzing video frame...');
    const res = await extractPosterAndAccentFromVideo(tempUrl, '#c46a24');
    palette = { accent: res.accent, activePill: res.activePill || res.accent, tone: res.tone || 'dark', edgeLum: res.edgeLum, highSatBg: Boolean(res.highSatBg) };
    posterDataUrl = res.posterDataUrl;
  } else {
    palette = await extractPaletteFromUrl(tempUrl, '#c46a24');
  }
  URL.revokeObjectURL(tempUrl);

  const wall = {
    id: uid('wall'),
    name: cleanName,
    collection: 'Custom',
    blob: file,
    mediaType: isVid ? 'video' : 'image',
    posterDataUrl,
    accent: palette.accent,
    activePill: palette.activePill || palette.accent,
    tone: palette.tone || 'dark',
    edgeLum: palette.edgeLum,
    highSatBg: Boolean(palette.highSatBg),
    builtin: false,
    createdAt: Date.now()
  };

  state.customWallpapers.push(wall);
  state.accentCache[wall.id] = palette;
  writeCachedJson(ACCENT_CACHE_KEY, state.accentCache);
  await putRecord('wallpapers', wall);

  state.settings.activeWallpaperId = wall.id;
  saveSettings();
  await applyWallpaper(wall);
  toast(isVid ? `Live scene "${cleanName}" applied` : `Applied "${cleanName}"`);

  if (!$('modal-host').hidden) openWallpaperModal();
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || '').split(',');
  if (parts.length !== 2) return null;
  const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binStr = atob(parts[1]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i += 1) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/* =========================================================
   Bulk Import (with Duplicate Detection) & Backup
   ========================================================= */
function openImportModal(initialTab = 'paste') {
  const { card, body, footer } = buildModalShell('Import & Export Links', { wide: true });

  const tabs = document.createElement('div');
  tabs.className = 'seg-tabs';
  const tabDefs = [
    ['paste', 'Paste URLs'],
    ['html', 'HTML File'],
    ['chrome', 'From Chrome'],
    ['backup', 'Backup JSON']
  ];

  const panel = document.createElement('div');
  panel.style.cssText = 'display:flex;flex-direction:column;gap:12px;';

  const skipDupWrap = document.createElement('label');
  skipDupWrap.className = 'checkbox-row';
  const skipDupInput = document.createElement('input');
  skipDupInput.type = 'checkbox';
  skipDupInput.checked = true;
  skipDupWrap.append(skipDupInput, document.createTextNode('Skip duplicate URLs already saved in CineTab'));

  let activeTab = initialTab;

  const renderTab = () => {
    tabs.querySelectorAll('.seg-tab').forEach((btn) =>
      btn.classList.toggle('is-active', btn.dataset.tab === activeTab)
    );
    panel.innerHTML = '';
    footer.innerHTML = '';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', closeModal);
    footer.appendChild(closeBtn);

    if (activeTab === 'paste') {
      const catOpts = state.categories
        .map((c) => `<option value="${escapeHtml(c.id)}"${c.id === state.settings.activeCategoryId ? ' selected' : ''}>${escapeHtml(c.name)}</option>`)
        .join('');
      panel.innerHTML = `
        <div class="inline-row">
          <div class="field" style="flex:1">
            <label for="imp-cat">Target category</label>
            <select id="imp-cat" class="select">${catOpts}</select>
          </div>
          <div class="field" style="flex:1">
            <label for="imp-group-name">New group name</label>
            <input id="imp-group-name" class="input" value="Imported Links" placeholder="Group name" />
          </div>
        </div>
        <div class="field">
          <label for="imp-textarea">One link per line (<code>https://site.com</code> or <code>Title | https://site.com</code>)</label>
          <textarea id="imp-textarea" class="textarea" placeholder="GitHub | https://github.com&#10;https://linear.app&#10;YouTube | https://www.youtube.com"></textarea>
        </div>
      `;
      panel.appendChild(skipDupWrap);

      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'btn primary';
      go.textContent = 'Import links';
      go.addEventListener('click', async () => {
        const links = parseBulkUrls($('imp-textarea').value);
        if (!links.length) {
          toast('No valid URLs found');
          return;
        }
        const catId = $('imp-cat').value || state.settings.activeCategoryId;
        const gName = $('imp-group-name').value.trim() || 'Imported Links';
        const { added, skipped } = await insertImportedGroups(catId, [{ name: gName, links }], skipDupInput.checked);
        state.settings.activeCategoryId = catId;
        saveSettings();
        renderCategories();
        renderBoard();
        closeModal();
        toast(skipped ? `Imported ${added} (${skipped} duplicate${skipped === 1 ? '' : 's'} skipped)` : `Imported ${added} link${added === 1 ? '' : 's'}`);
      });
      footer.appendChild(go);
    } else if (activeTab === 'html') {
      panel.innerHTML = `<p class="helper-note">Import a standard <strong>bookmarks.html</strong> file exported from Chrome, Edge, Brave, Arc, Firefox, or Safari. Folders automatically become frosted glass cards.</p>`;
      panel.appendChild(skipDupWrap);
      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'btn primary';
      pick.innerHTML = `${ICONS.upload}<span>Choose bookmarks.html</span>`;
      pick.addEventListener('click', () => {
        $('html-import-input').dataset.skipDup = String(skipDupInput.checked);
        $('html-import-input').click();
      });
      panel.appendChild(pick);
    } else if (activeTab === 'chrome') {
      panel.innerHTML = `<p class="helper-note">Directly import your existing Chrome Bookmarks bar & folders. Requests Chrome's optional <code>bookmarks</code> permission only when you click below.</p>`;
      panel.appendChild(skipDupWrap);
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'btn primary';
      go.innerHTML = `${ICONS.import}<span>Import Chrome Bookmarks</span>`;
      go.addEventListener('click', async () => {
        try {
          const folderGroups = await importFromChromeBookmarksApi();
          const { added, skipped } = await insertImportedGroups(state.settings.activeCategoryId, folderGroups, skipDupInput.checked);
          renderBoard();
          closeModal();
          toast(skipped ? `Imported ${added} (${skipped} skipped)` : `Imported ${added} Chrome bookmark${added === 1 ? '' : 's'}`);
        } catch (err) {
          toast(err.message || 'Could not import Chrome bookmarks');
        }
      });
      panel.appendChild(go);
    } else if (activeTab === 'backup') {
      panel.innerHTML = `
        <p class="helper-note">Export all categories, groups, bookmarks, and appearance settings to a single portable JSON file — or restore an earlier backup anytime.</p>
        <label class="checkbox-row">
          <input id="chk-backup-walls" type="checkbox" />
          <span>Include uploaded wallpapers (${state.customWallpapers.length} custom scene${state.customWallpapers.length === 1 ? '' : 's'})</span>
        </label>
        <div class="inline-row">
          <button id="btn-export-json" type="button" class="btn primary" style="flex:1">Export JSON backup</button>
          <button id="btn-import-json" type="button" class="btn" style="flex:1">Restore JSON backup</button>
        </div>
      `;
      $('btn-export-json').addEventListener('click', async () => {
        const includeWalls = $('chk-backup-walls').checked;
        let serializedWalls;
        if (includeWalls && state.customWallpapers.length) {
          toast('Packaging wallpapers into backup...');
          serializedWalls = [];
          for (const w of state.customWallpapers) {
            const copy = {
              id: w.id,
              name: w.name,
              collection: w.collection || 'Custom',
              mediaType: w.mediaType || 'image',
              accent: w.accent || null,
              posterDataUrl: w.posterDataUrl || null,
              src: w.src || null,
              builtin: false,
              createdAt: w.createdAt || Date.now()
            };
            if (w.blob) {
              copy.dataUrl = await blobToDataUrl(w.blob);
            }
            serializedWalls.push(copy);
          }
        }
        const payload = {
          app: APP_BRAND,
          version: 2,
          exportedAt: new Date().toISOString(),
          settings: state.settings,
          categories: state.categories,
          groups: state.groups,
          bookmarks: state.bookmarks,
          ...(serializedWalls ? { wallpapers: serializedWalls } : {})
        };
        triggerFileDownload(
          JSON.stringify(payload, null, 2),
          `cinetab-backup-${new Date().toISOString().slice(0, 10)}.json`,
          'application/json'
        );
        toast(serializedWalls ? `Exported backup with ${serializedWalls.length} wallpaper${serializedWalls.length === 1 ? '' : 's'}` : 'Exported backup JSON');
      });
      $('btn-import-json').addEventListener('click', () => $('json-import-input').click());
    }
  };

  for (const [id, label] of tabDefs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg-tab';
    b.dataset.tab = id;
    b.textContent = label;
    b.addEventListener('click', () => {
      activeTab = id;
      renderTab();
    });
    tabs.appendChild(b);
  }

  body.append(tabs, panel);
  renderTab();
  openModal(card);
}

async function insertImportedGroups(categoryId, folderGroups, skipDuplicates = true) {
  const existingKeys = new Set(skipDuplicates ? state.bookmarks.map((b) => canonicalUrlKey(b.url)) : []);
  const newGroups = [];
  const newBookmarks = [];
  let skipped = 0;

  let leftCount = state.groups.filter((g) => g.categoryId === categoryId && g.column !== 'right').length;
  let rightCount = state.groups.filter((g) => g.categoryId === categoryId && g.column === 'right').length;

  for (const fg of folderGroups) {
    const kept = [];
    for (const lnk of fg.links || []) {
      const key = canonicalUrlKey(lnk.url);
      if (skipDuplicates && existingKeys.has(key)) {
        skipped += 1;
        continue;
      }
      existingKeys.add(key);
      kept.push(lnk);
    }
    if (!kept.length) continue;

    const column = leftCount <= rightCount ? 'left' : 'right';
    const order = column === 'left' ? leftCount++ : rightCount++;
    const g = {
      id: uid('g'),
      categoryId,
      name: fg.name.slice(0, 40),
      column,
      order,
      collapsed: false
    };
    newGroups.push(g);
    kept.forEach((lnk, idx) => {
      newBookmarks.push({
        id: uid('b'),
        groupId: g.id,
        categoryId,
        title: lnk.title,
        url: lnk.url,
        order: idx,
        createdAt: Date.now()
      });
    });
  }

  state.groups.push(...newGroups);
  state.bookmarks.push(...newBookmarks);
  await putMany('groups', newGroups);
  await putMany('bookmarks', newBookmarks);
  return { added: newBookmarks.length, skipped };
}

/* =========================================================
   Welcome / Tips & Keyboard Shortcuts Modal
   ========================================================= */
function openHelpModal(isFirstRun = false) {
  const { card, body, footer } = buildModalShell(
    isFirstRun ? `Welcome to ${APP_BRAND}` : 'Tips & Keyboard Shortcuts',
    { wide: true }
  );

  body.innerHTML = `
    <div class="welcome-grid">
      <div class="welcome-tile">
        <strong>Auto-Adaptive Scenes</strong>
        <span>Open the Gallery to switch between built-in cinematic scenes or upload any image or .mp4/.webm video.</span>
      </div>
      <div class="welcome-tile">
        <strong>10,000+ Bookmarks</strong>
        <span>Drag links between cards, collapse groups, or bulk import from Chrome, HTML, or URL lists.</span>
      </div>
      <div class="welcome-tile">
        <strong>Full Chrome Match</strong>
        <span>Export a ready-to-load matching Chrome Theme .zip inside Settings to tint your top tab bar too.</span>
      </div>
    </div>
    <div class="section-label" style="margin-top:4px;">Keyboard Shortcuts</div>
    <div class="shortcut-grid">
      <div class="shortcut-row"><span>Instant search</span><kbd class="shortcut-key">/  or  ⌘K</kbd></div>
      <div class="shortcut-row"><span>Zen mode (pure art)</span><kbd class="shortcut-key">Z</kbd></div>
      <div class="shortcut-row"><span>Edit / drag mode</span><kbd class="shortcut-key">E</kbd></div>
      <div class="shortcut-row"><span>Undo delete</span><kbd class="shortcut-key">⌘Z / Ctrl+Z</kbd></div>
      <div class="shortcut-row"><span>Shortcuts &amp; tips</span><kbd class="shortcut-key">?</kbd></div>
      <div class="shortcut-row"><span>Close / exit mode</span><kbd class="shortcut-key">Esc</kbd></div>
    </div>
  `;

  const cta = document.createElement('button');
  cta.type = 'button';
  cta.className = 'btn primary';
  cta.textContent = isFirstRun ? 'Start exploring' : 'Got it';
  cta.addEventListener('click', () => {
    if (isFirstRun) {
      state.settings.onboardingSeen = true;
      saveSettings();
    }
    closeModal();
  });
  footer.appendChild(cta);
  openModal(card);
}

/* =========================================================
   Settings Slide-Over Drawer
   ========================================================= */
function renderSettingsBody() {
  const body = $('settings-body');
  const s = state.settings;
  const activeAccent = s.autoAccent ? (s.extractedAccent || s.manualAccent) : s.manualAccent;

  body.innerHTML = `
    <section class="setting-section">
      <div class="section-label">Adaptive Accent Color</div>
      <div class="control-row">
        <span>Auto-match wallpaper</span>
        <button id="set-auto-accent" type="button" class="toggle${s.autoAccent ? ' is-on' : ''}" aria-pressed="${s.autoAccent}"></button>
      </div>
      <div class="swatch-row" id="set-swatches"></div>
      <div class="control-row">
        <span>Custom accent</span>
        <input id="set-color-picker" type="color" value="${escapeHtml(activeAccent)}" style="width:42px;height:28px;border:0;background:none;cursor:pointer;padding:0;" />
      </div>
    </section>

    <section class="setting-section">
      <div class="section-label">Live Wallpaper Motion</div>
      <div class="control-row">
        <span>Live animated scene</span>
        <button id="set-live-mode" type="button" class="toggle${s.liveMode ? ' is-on' : ''}" aria-pressed="${Boolean(s.liveMode)}"></button>
      </div>
      <div class="control-row">
        <span>Atmosphere effect</span>
        <select id="set-live-effect" class="select" style="width:152px;padding:6px 10px;">
          <option value="auto"${(s.liveEffect || 'auto') === 'auto' ? ' selected' : ''}>Auto (match scene)</option>
          <option value="autumn-moon"${s.liveEffect === 'autumn-moon' ? ' selected' : ''}>Autumn Moon (locked)</option>
          <option value="embers"${s.liveEffect === 'embers' ? ' selected' : ''}>Glowing embers</option>
          <option value="petals"${s.liveEffect === 'petals' ? ' selected' : ''}>Drifting petals</option>
          <option value="dust"${s.liveEffect === 'dust' ? ' selected' : ''}>Sunlit motes</option>
          <option value="rain"${s.liveEffect === 'rain' ? ' selected' : ''}>Soft rain</option>
          <option value="off"${s.liveEffect === 'off' ? ' selected' : ''}>Motion only</option>
        </select>
      </div>
      <div class="slider-wrap">
        <div class="control-row"><span>Effect intensity</span><strong id="val-live-int">${Math.round((s.liveIntensity ?? 0.55) * 100)}%</strong></div>
        <input id="set-live-intensity" type="range" min="0" max="1" step="0.05" value="${s.liveIntensity ?? 0.55}" />
      </div>
    </section>

    <section class="setting-section">
      <div class="section-label">Cinematic Stage</div>
      <div class="control-row">
        <span>Wallpaper fit</span>
        <select id="set-fit-mode" class="select" style="width:152px;padding:6px 10px;">
          <option value="auto"${(s.wallpaperFit || 'auto') === 'auto' ? ' selected' : ''}>Auto (smart)</option>
          <option value="cover"${s.wallpaperFit === 'cover' ? ' selected' : ''}>Fill screen</option>
          <option value="contain"${s.wallpaperFit === 'contain' ? ' selected' : ''}>Show full image</option>
        </select>
      </div>
      <div class="slider-wrap">
        <div class="control-row"><span>Edge vignette</span><strong id="val-vignette">${Math.round(s.vignette * 100)}%</strong></div>
        <input id="set-vignette" type="range" min="0" max="0.95" step="0.02" value="${s.vignette}" />
      </div>
      <div class="slider-wrap">
        <div class="control-row"><span>Background dim</span><strong id="val-dim">${Math.round(s.dim * 100)}%</strong></div>
        <input id="set-dim" type="range" min="0" max="0.72" step="0.02" value="${s.dim}" />
      </div>
      <div class="slider-wrap">
        <div class="control-row"><span>Wallpaper blur</span><strong id="val-bgblur">${s.bgBlur}px</strong></div>
        <input id="set-bgblur" type="range" min="0" max="16" step="1" value="${s.bgBlur}" />
      </div>
      <div class="slider-wrap">
        <div class="control-row"><span>Glass card blur</span><strong id="val-glassblur">${s.glassBlur}px</strong></div>
        <input id="set-glassblur" type="range" min="0" max="32" step="1" value="${s.glassBlur}" />
      </div>
      <div class="slider-wrap">
        <div class="control-row"><span>Glass opacity</span><strong id="val-opacity">${Math.round(s.glassOpacity * 100)}%</strong></div>
        <input id="set-opacity" type="range" min="0.22" max="0.88" step="0.02" value="${s.glassOpacity}" />
      </div>
      <div class="slider-wrap">
        <div class="control-row"><span>Card width</span><strong id="val-width">${s.cardWidth}px</strong></div>
        <input id="set-width" type="range" min="204" max="310" step="2" value="${s.cardWidth}" />
      </div>
    </section>

    <section class="setting-section">
      <div class="section-label">Interface</div>
      <div class="control-row">
        <span>Google search bar</span>
        <button id="set-quick-search" type="button" class="toggle${s.showQuickSearch ? ' is-on' : ''}" aria-pressed="${s.showQuickSearch}"></button>
      </div>
      <div class="control-row">
        <span>Google &amp; accounts corner</span>
        <button id="set-google-corner" type="button" class="toggle${s.showGoogleCorner !== false ? ' is-on' : ''}" aria-pressed="${s.showGoogleCorner !== false}"></button>
      </div>
      <div class="control-row">
        <span>Show favicons</span>
        <button id="set-favicons" type="button" class="toggle${s.showFavicons ? ' is-on' : ''}" aria-pressed="${s.showFavicons}"></button>
      </div>
      <div class="control-row">
        <span>Ambient clock</span>
        <button id="set-clock" type="button" class="toggle${s.showClock ? ' is-on' : ''}" aria-pressed="${s.showClock}"></button>
      </div>
      <div class="control-row">
        <span>Subtle parallax motion</span>
        <button id="set-parallax" type="button" class="toggle${s.parallax ? ' is-on' : ''}" aria-pressed="${s.parallax}"></button>
      </div>
    </section>

    <section class="setting-section">
      <div class="section-label">Chrome Tab Bar &amp; Footer</div>
      <p class="helper-note"><strong>Hide Chrome's bottom bar:</strong> Right-click the footer Chrome adds → click <em>Hide footer on New Tab page</em>.</p>
      <p class="helper-note"><strong>Match Chrome's top tab bar:</strong> Download a matching ultra-dark obsidian theme <strong>.zip</strong> tuned to this scene, unzip it, and load via <code>chrome://extensions</code>.</p>
      <button id="btn-export-theme" type="button" class="btn primary block">${ICONS.palette}<span>Download Chrome Theme (.zip)</span></button>
    </section>

    <section class="setting-section">
      <div class="section-label">Quick Actions</div>
      <div class="inline-row">
        <button id="btn-settings-import" type="button" class="btn" style="flex:1">Import Links</button>
        <button id="btn-settings-help" type="button" class="btn" style="flex:1">Shortcuts (?)</button>
      </div>
    </section>

    <section class="setting-section">
      <div class="section-label">Storage &amp; Data</div>
      <div class="stats-grid">
        <div class="stat-tile"><div class="stat-val">${state.bookmarks.length.toLocaleString()}</div><div class="stat-label">Bookmarks</div></div>
        <div class="stat-tile"><div class="stat-val">${state.categories.length}</div><div class="stat-label">Tabs</div></div>
        <div class="stat-tile"><div class="stat-val">${getAllWallpapers().length}</div><div class="stat-label">Scenes</div></div>
      </div>
      <button id="btn-reset-defaults" type="button" class="btn danger block">Reset bookmarks to default</button>
      <button id="btn-wipe-all-data" type="button" class="btn danger block" style="margin-top:6px;">Delete all local data</button>
    </section>
  `;

  const swatchesEl = $('set-swatches');
  ACCENT_SWATCHES.forEach((hex) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `swatch${!s.autoAccent && s.manualAccent.toLowerCase() === hex.toLowerCase() ? ' is-selected' : ''}`;
    b.style.background = hex;
    b.title = hex;
    b.addEventListener('click', () => {
      s.autoAccent = false;
      s.manualAccent = hex;
      saveSettings();
      applyVisualSettings();
      renderSettingsBody();
    });
    swatchesEl.appendChild(b);
  });

  const bindToggle = (id, key) => {
    $(id).addEventListener('click', () => {
      s[key] = !s[key];
      saveSettings();
      applyVisualSettings();
      renderSettingsBody();
    });
  };
  bindToggle('set-auto-accent', 'autoAccent');
  bindToggle('set-live-mode', 'liveMode');
  bindToggle('set-quick-search', 'showQuickSearch');
  bindToggle('set-google-corner', 'showGoogleCorner');
  bindToggle('set-favicons', 'showFavicons');
  bindToggle('set-clock', 'showClock');
  bindToggle('set-parallax', 'parallax');

  $('set-live-effect').addEventListener('change', (e) => {
    s.liveEffect = e.target.value;
    saveSettings();
    syncLiveFx();
  });

  $('set-live-intensity').addEventListener('input', (e) => {
    s.liveIntensity = parseFloat(e.target.value);
    $('val-live-int').textContent = `${Math.round(s.liveIntensity * 100)}%`;
    saveSettings();
    syncLiveFx();
  });

  $('set-color-picker').addEventListener('input', (e) => {
    s.autoAccent = false;
    s.manualAccent = e.target.value;
    saveSettings();
    applyAccentColor(s.manualAccent);
  });

  $('set-fit-mode').addEventListener('change', (e) => {
    s.wallpaperFit = e.target.value;
    saveSettings();
    applyVisualSettings();
  });

  const bindRange = (id, key, valId, fmt) => {
    $(id).addEventListener('input', (e) => {
      s[key] = parseFloat(e.target.value);
      $(valId).textContent = fmt(s[key]);
      saveSettings();
      applyVisualSettings();
    });
  };
  bindRange('set-vignette', 'vignette', 'val-vignette', (v) => `${Math.round(v * 100)}%`);
  bindRange('set-dim', 'dim', 'val-dim', (v) => `${Math.round(v * 100)}%`);
  bindRange('set-bgblur', 'bgBlur', 'val-bgblur', (v) => `${v}px`);
  bindRange('set-glassblur', 'glassBlur', 'val-glassblur', (v) => `${v}px`);
  bindRange('set-opacity', 'glassOpacity', 'val-opacity', (v) => `${Math.round(v * 100)}%`);
  bindRange('set-width', 'cardWidth', 'val-width', (v) => `${v}px`);

  $('btn-export-theme').addEventListener('click', () => {
    const hex = s.autoAccent ? (s.extractedAccent || s.manualAccent) : s.manualAccent;
    const wallName = getActiveWallpaper().name;
    const slug = wallName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const zipBlob = buildMatchingChromeThemeZip(hex, `${APP_BRAND} (${wallName})`);
    triggerFileDownload(zipBlob, `cinetab-theme-${slug}.zip`, 'application/zip');
    toast(`Downloaded cinetab-theme-${slug}.zip`);
  });

  $('btn-settings-import').addEventListener('click', () => {
    closeSettingsDrawer();
    openImportModal('paste');
  });

  $('btn-settings-help').addEventListener('click', () => {
    closeSettingsDrawer();
    openHelpModal(false);
  });

  $('btn-reset-defaults').addEventListener('click', async () => {
    if (!confirm('Reset all categories, groups, and bookmarks back to the default starter set?')) return;
    await resetWorkspaceToDefault();
    const data = await loadAllWorkspaceData();
    state.categories = data.categories;
    state.groups = data.groups;
    state.bookmarks = data.bookmarks;
    state.settings.activeCategoryId = 'daily';
    saveSettings();
    renderCategories();
    renderBoard();
    renderSettingsBody();
    toast('Restored default workspace');
  });

  $('btn-wipe-all-data').addEventListener('click', async () => {
    if (!confirm('Permanently delete ALL bookmarks, uploaded wallpapers, recent searches, saved account labels, and settings from this device?')) return;
    state.wallBlobUrls.forEach((u) => URL.revokeObjectURL(u));
    state.wallBlobUrls.clear();
    await wipeAllLocalData();
    try { localStorage.clear(); } catch { /* ignore */ }
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await new Promise((r) => chrome.storage.local.clear(r));
    }
    window.location.reload();
  });
}

/* =========================================================
   Global Event Wiring
   ========================================================= */
function wireEvents() {
  $('tab-scroll-left').addEventListener('click', () =>
    $('category-strip').scrollBy({ left: -220, behavior: 'smooth' })
  );
  $('tab-scroll-right').addEventListener('click', () =>
    $('category-strip').scrollBy({ left: 220, behavior: 'smooth' })
  );
  $('add-category-btn').addEventListener('click', () => openCategoryModal(null));

  $('btn-layout-cycle').addEventListener('click', () => {
    const order = ['split', 'left', 'compact'];
    const next = order[(order.indexOf(state.settings.layout) + 1) % order.length];
    state.settings.layout = next;
    saveSettings();
    applyVisualSettings();
    toast(`Layout: ${next === 'split' ? 'Split Edges' : next === 'left' ? 'Left Dock' : 'Compact'}`);
  });

  buildContrastPopover();
  $('btn-theme-cycle').addEventListener('click', (e) => {
    e.stopPropagation();
    const pop = $('contrast-popover');
    if (!pop) return;
    const opening = pop.hidden;
    if (opening) {
      buildContrastPopover();
      pop.hidden = false;
      $('btn-theme-cycle').setAttribute('aria-expanded', 'true');
      $('btn-theme-cycle').classList.add('is-active');
    } else {
      closeContrastPopover();
    }
  });

  document.addEventListener('click', (e) => {
    const pop = $('contrast-popover');
    if (pop && !pop.hidden && !e.target.closest('#contrast-popover') && !e.target.closest('#btn-theme-cycle')) {
      closeContrastPopover();
    }
  });

  const toggleEditMode = () => {
    state.editMode = !state.editMode;
    applyVisualSettings();
  };
  $('btn-manage').addEventListener('click', toggleEditMode);
  $('edit-done-btn').addEventListener('click', () => {
    state.editMode = false;
    applyVisualSettings();
  });
  $('edit-add-group-btn').addEventListener('click', () => openGroupModal(null, 'left'));

  // Clicking empty background exits Edit Mode automatically
  document.addEventListener('click', (e) => {
    if (!state.editMode) return;
    if (!$('modal-host').hidden || !$('settings-drawer').hidden) return;
    const t = e.target;
    if (
      t.closest('.bookmark-card') ||
      t.closest('.column-add-btn') ||
      t.closest('.top-bar') ||
      t.closest('#edit-banner') ||
      t.closest('#btn-manage') ||
      t.closest('.rail') ||
      t.closest('.toast-region')
    ) {
      return;
    }
    state.editMode = false;
    applyVisualSettings();
  });

  $('btn-incognito').addEventListener('click', async () => {
    try {
      if (typeof chrome !== 'undefined' && chrome.windows?.create) {
        await chrome.windows.create({ incognito: true });
        return;
      }
      toast('Press ⌘⇧N (Ctrl+Shift+N) to open Incognito');
    } catch {
      toast('Enable "Allow in Incognito" in chrome://extensions → Details, or press ⌘⇧N');
    }
  });

  $('btn-search').addEventListener('click', openSearchModal);
  wireGoogleSearchBar();
  wireGoogleCorner();
  $('btn-download').addEventListener('click', () => {
    const wall = getActiveWallpaper();
    const src = resolveWallpaperSrc(wall);
    const ext = isVideoWallpaper(wall) ? 'mp4' : 'jpg';
    const a = document.createElement('a');
    a.href = src;
    a.download = `${wall.name.toLowerCase().replace(/\s+/g, '-')}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast(`Downloading "${wall.name}"`);
  });
  $('btn-import').addEventListener('click', () => openImportModal('paste'));
  $('btn-wallpapers').addEventListener('click', openWallpaperModal);

  const toggleZen = () => {
    state.zenMode = !state.zenMode;
    applyVisualSettings();
  };
  $('btn-zen').addEventListener('click', toggleZen);
  $('zen-exit-btn').addEventListener('click', toggleZen);

  $('btn-settings').addEventListener('click', openSettingsDrawer);
  $('settings-close').addEventListener('click', closeSettingsDrawer);
  $('settings-backdrop').addEventListener('click', closeSettingsDrawer);
  $('modal-backdrop').addEventListener('click', closeModal);

  // Auto-pause video wallpaper when tab is hidden to conserve RAM & CPU
  document.addEventListener('visibilitychange', () => {
    const videoEl = $('wallpaper-video');
    if (!videoEl.classList.contains('is-visible')) return;
    if (document.hidden) videoEl.pause();
    else videoEl.play().catch(() => {});
  });

  // Direct clipboard image paste (Right-click any image on Google/Pinterest → Copy image → ⌘V / Ctrl+V!)
  window.addEventListener('paste', async (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((item) => item.type.startsWith('image/'));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        await handleWallpaperUploadFile(file);
      }
    }
  });

  // File inputs
  $('wallpaper-file-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) await handleWallpaperUploadFile(file);
  });

  $('html-import-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    const skipDup = e.target.dataset.skipDup !== 'false';
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const groups = parseNetscapeHtmlBookmarks(text);
    const { added, skipped } = await insertImportedGroups(state.settings.activeCategoryId, groups, skipDup);
    renderBoard();
    closeModal();
    toast(skipped ? `Imported ${added} (${skipped} skipped)` : `Imported ${added} bookmark${added === 1 ? '' : 's'} from HTML`);
  });

  $('json-import-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.categories) || !Array.isArray(parsed.groups) || !Array.isArray(parsed.bookmarks)) {
        throw new Error('Invalid backup format');
      }
      if (parsed.bookmarks.length > 25000) {
        throw new Error('Backup exceeds 25,000 bookmark limit');
      }
      const cleanCategories = parsed.categories
        .filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
        .map((c, i) => ({
          id: c.id.slice(0, 80),
          name: c.name.trim().slice(0, 40) || 'Tab',
          order: Number.isFinite(Number(c.order)) ? Number(c.order) : i
        }));
      const catIds = new Set(cleanCategories.map((c) => c.id));
      const cleanGroups = parsed.groups
        .filter((g) => g && typeof g.id === 'string' && catIds.has(g.categoryId) && typeof g.name === 'string')
        .map((g, i) => ({
          id: g.id.slice(0, 80),
          categoryId: g.categoryId,
          name: g.name.trim().slice(0, 48) || 'Group',
          column: g.column === 'right' ? 'right' : 'left',
          order: Number.isFinite(Number(g.order)) ? Number(g.order) : i,
          collapsed: Boolean(g.collapsed)
        }));
      const groupIds = new Set(cleanGroups.map((g) => g.id));
      const cleanBookmarks = [];
      for (const b of parsed.bookmarks) {
        if (!b || !groupIds.has(b.groupId)) continue;
        const safeUrl = safeHttpUrl(b.url);
        if (!safeUrl) continue;
        cleanBookmarks.push({
          id: typeof b.id === 'string' ? b.id.slice(0, 80) : uid('b'),
          groupId: b.groupId,
          categoryId: catIds.has(b.categoryId) ? b.categoryId : cleanGroups.find((g) => g.id === b.groupId).categoryId,
          title: (typeof b.title === 'string' ? b.title.trim() : '').slice(0, 120) || deriveTitleFromUrl(safeUrl),
          url: safeUrl,
          order: Number.isFinite(Number(b.order)) ? Number(b.order) : cleanBookmarks.length,
          createdAt: Number.isFinite(Number(b.createdAt)) ? Number(b.createdAt) : Date.now()
        });
      }

      let restoredWalls;
      if (Array.isArray(parsed.wallpapers)) {
        restoredWalls = parsed.wallpapers
          .filter((w) => w && typeof w === 'object')
          .slice(0, 30)
          .map((w) => {
            const safeSrc = typeof w.src === 'string' ? safeHttpUrl(w.src) : null;
            const safePoster = typeof w.posterDataUrl === 'string' && SAFE_POSTER_DATA_RE.test(w.posterDataUrl)
              ? w.posterDataUrl
              : null;
            const item = {
              id: typeof w.id === 'string' ? w.id.slice(0, 80) : uid('wall'),
              name: (typeof w.name === 'string' ? w.name.trim() : '').slice(0, 40) || 'Custom Scene',
              collection: 'Custom',
              mediaType: w.mediaType === 'video' ? 'video' : 'image',
              accent: typeof w.accent === 'string' && /^#[0-9a-f]{3,6}$/i.test(w.accent) ? w.accent : null,
              posterDataUrl: safePoster,
              src: safeSrc,
              builtin: false,
              createdAt: Number.isFinite(Number(w.createdAt)) ? Number(w.createdAt) : Date.now()
            };
            if (typeof w.dataUrl === 'string' && SAFE_MEDIA_DATA_RE.test(w.dataUrl)) {
              const blob = dataUrlToBlob(w.dataUrl);
              if (blob) item.blob = blob;
            }
            return (item.blob || item.src) ? item : null;
          })
          .filter(Boolean);
      }

      if (!cleanCategories.length) throw new Error('No valid categories in backup');

      await replaceAllData({
        categories: cleanCategories,
        groups: cleanGroups,
        bookmarks: cleanBookmarks,
        ...(restoredWalls ? { wallpapers: restoredWalls } : {})
      });
      state.categories = cleanCategories;
      state.groups = cleanGroups;
      state.bookmarks = cleanBookmarks;
      if (restoredWalls) {
        state.wallBlobUrls.forEach((u) => URL.revokeObjectURL(u));
        state.wallBlobUrls.clear();
        state.customWallpapers = restoredWalls;
      }
      if (parsed.settings && typeof parsed.settings === 'object') {
        const cleanSettings = { ...DEFAULT_SETTINGS };
        for (const key of Object.keys(DEFAULT_SETTINGS)) {
          if (typeof parsed.settings[key] === typeof DEFAULT_SETTINGS[key]) {
            cleanSettings[key] = parsed.settings[key];
          }
        }
        state.settings = cleanSettings;
        saveSettings();
      }
      applyVisualSettings();
      await applyWallpaper(getActiveWallpaper());
      renderCategories();
      renderBoard();
      closeModal();
      toast('Restored workspace backup');
    } catch {
      toast('Invalid JSON backup file');
    }
  });

  // Subtle parallax drift (GPU transform only; disabled on locked-camera scenes)
  let rafId = null;
  window.addEventListener('pointermove', (e) => {
    if (!state.settings.parallax || document.body.classList.contains('locked-camera') || rafId) return;
    rafId = requestAnimationFrame(() => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      document.documentElement.style.setProperty('--parallax-x', `${(-nx * 14).toFixed(1)}px`);
      document.documentElement.style.setProperty('--parallax-y', `${(-ny * 10).toFixed(1)}px`);
      rafId = null;
    });
  }, { passive: true });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearchModal();
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing && $('modal-host').hidden) {
      if (state.undoStack.length) {
        e.preventDefault();
        performUndo();
      }
      return;
    }

    if (e.key === 'Escape') {
      if ($('contrast-popover') && !$('contrast-popover').hidden) {
        closeContrastPopover();
      } else if (!$('gc-apps-popover').hidden || !$('gc-accounts-popover').hidden) {
        $('gc-apps-popover').hidden = true;
        $('gc-accounts-popover').hidden = true;
        $('gc-apps-btn').setAttribute('aria-expanded', 'false');
        $('gc-avatar-btn').setAttribute('aria-expanded', 'false');
      } else if (!$('modal-host').hidden) closeModal();
      else if (!$('settings-drawer').hidden) closeSettingsDrawer();
      else if (state.zenMode) {
        state.zenMode = false;
        applyVisualSettings();
      } else if (state.editMode) {
        state.editMode = false;
        applyVisualSettings();
      }
      return;
    }

    if (typing || !$('modal-host').hidden || !$('settings-drawer').hidden) return;
    if (e.key === '/') {
      e.preventDefault();
      openSearchModal();
    } else if (e.key.toLowerCase() === 'z') {
      toggleZen();
    } else if (e.key.toLowerCase() === 'e') {
      toggleEditMode();
    } else if (e.key === '?') {
      openHelpModal(false);
    }
  });
}

/* =========================================================
   Inline Google Search Card: AI Mode, Recent, Trending & Bookmarks
   ========================================================= */
const RECENT_SEARCHES_KEY = 'cinetab_recent_searches_v1';

function getRecentSearches() {
  const list = readCachedJson(RECENT_SEARCHES_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveRecentSearch(query) {
  const clean = String(query || '').trim();
  if (!clean) return;
  const next = [clean, ...getRecentSearches().filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(0, 12);
  writeCachedJson(RECENT_SEARCHES_KEY, next);
}

function removeRecentSearch(query) {
  const next = getRecentSearches().filter((q) => q !== query);
  writeCachedJson(RECENT_SEARCHES_KEY, next);
}

async function fetchGoogleSuggestions(query) {
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(query)}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data?.[1])) {
      return data[1].map((s) => String(s)).filter(Boolean).slice(0, 5);
    }
  } catch {
    // ignore offline / CORS errors
  }
  return [];
}

async function syncRecentFromChromeHistory() {
  if (typeof chrome === 'undefined' || !chrome.permissions?.request) {
    throw new Error('Available when loaded as a Chrome extension');
  }
  const granted = await chrome.permissions.request({ permissions: ['history'] });
  if (!granted) throw new Error('History permission declined');

  const results = await new Promise((resolve) => {
    chrome.history.search({ text: 'google.com/search', maxResults: 40, startTime: Date.now() - 1000 * 60 * 60 * 24 * 30 }, resolve);
  });

  const extracted = [];
  const seen = new Set();
  for (const r of results || []) {
    try {
      const u = new URL(r.url);
      const q = (u.searchParams.get('q') || '').trim();
      if (!q || seen.has(q.toLowerCase())) continue;
      seen.add(q.toLowerCase());
      extracted.push(q);
      if (extracted.length >= 10) break;
    } catch {
      // ignore
    }
  }
  if (extracted.length) {
    const merged = [...extracted, ...getRecentSearches().filter((q) => !seen.has(q.toLowerCase()))].slice(0, 12);
    writeCachedJson(RECENT_SEARCHES_KEY, merged);
  }
  return extracted.length;
}

function wireGoogleSearchBar() {
  const box = $('google-search-box');
  const form = $('google-search-form');
  const input = $('google-search-input');
  const clearBtn = $('google-search-clear');
  const aiBtn = $('google-ai-mode-btn');
  const micBtn = $('google-mic-btn');
  const dropdown = $('google-search-dropdown');
  if (!box || !form || !input || !dropdown) return;

  // Voice search via Chrome Web Speech API
  let recognition = null;
  let listening = false;
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  micBtn?.addEventListener('click', () => {
    if (!SpeechRec) {
      toast('Voice search is not supported in this browser');
      return;
    }
    if (listening && recognition) {
      recognition.stop();
      return;
    }
    recognition = new SpeechRec();
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    const origPlaceholder = input.placeholder;

    recognition.onstart = () => {
      listening = true;
      micBtn.classList.add('is-listening');
      input.placeholder = 'Listening...';
      input.focus();
    };
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      input.value = transcript;
      clearBtn.hidden = !transcript.trim();
      renderTypedDropdown(transcript, []);
      const last = event.results[event.results.length - 1];
      if (last?.isFinal && transcript.trim()) {
        openGoogleSearch(transcript.trim(), false);
      }
    };
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        toast('Allow microphone access in Chrome to use voice search');
      } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
        toast('Could not hear voice — try again');
      }
    };
    recognition.onend = () => {
      listening = false;
      micBtn.classList.remove('is-listening');
      input.placeholder = origPlaceholder;
    };
    try {
      recognition.start();
    } catch {
      listening = false;
      micBtn.classList.remove('is-listening');
    }
  });

  let items = [];
  let selectedIdx = -1;
  let suggestTimer = null;
  let activeQuerySeq = 0;

  const openBox = () => box.classList.add('is-open');
  const hideDropdown = () => {
    dropdown.hidden = true;
    dropdown.innerHTML = '';
    box.classList.remove('is-open');
    items = [];
    selectedIdx = -1;
  };

  const openGoogleSearch = (query, aiMode = false) => {
    const raw = String(query || '').trim();
    if (aiMode) {
      if (raw) saveRecentSearch(raw);
      window.location.href = raw
        ? `https://www.google.com/search?udm=50&q=${encodeURIComponent(raw)}`
        : 'https://www.google.com/search?udm=50';
      return;
    }
    if (!raw) return;
    const looksLikeDomain = /^https?:\/\//i.test(raw) || (/^[^\s]+\.[a-z]{2,}(\/|$)/i.test(raw) && !raw.includes(' '));
    if (looksLikeDomain) {
      window.location.href = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      return;
    }
    saveRecentSearch(raw);
    window.location.href = `https://www.google.com/search?q=${encodeURIComponent(raw)}`;
  };

  const updateSelection = () => {
    dropdown.querySelectorAll('[data-gs-idx]').forEach((el) => {
      el.classList.toggle('is-selected', Number(el.dataset.gsIdx) === selectedIdx);
    });
  };

  const addSectionHeader = (label, actionLabel = null, onAction = null) => {
    const head = document.createElement('div');
    head.className = 'gs-section-head';
    const span = document.createElement('span');
    span.textContent = label;
    head.appendChild(span);
    if (actionLabel && onAction) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gs-section-action';
      btn.textContent = actionLabel;
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        onAction();
      });
      head.appendChild(btn);
    }
    dropdown.appendChild(head);
  };

  const makeQueryRow = (text, iconHtml, { isTrending = false, removable = false, aiChip = false } = {}) => {
    const idx = items.length;
    items.push({ type: 'query', query: text });

    const row = document.createElement('div');
    row.className = `gs-row${idx === selectedIdx ? ' is-selected' : ''}`;
    row.dataset.gsIdx = String(idx);
    row.setAttribute('role', 'option');

    const icon = document.createElement('span');
    icon.className = `gs-row-icon${isTrending ? ' is-trending' : ''}`;
    icon.innerHTML = iconHtml;

    const meta = document.createElement('div');
    meta.className = 'gs-row-meta';
    const title = document.createElement('div');
    title.className = 'gs-row-title';
    title.textContent = text;
    meta.appendChild(title);

    row.append(icon, meta);

    if (aiChip) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'gs-ai-chip';
      chip.textContent = 'AI Mode';
      chip.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openGoogleSearch(text, true);
      });
      row.appendChild(chip);
    }

    if (removable) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'gs-row-del';
      del.title = 'Remove';
      del.setAttribute('aria-label', 'Remove recent search');
      del.innerHTML = ICONS.close;
      del.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        removeRecentSearch(text);
        renderEmptyDropdown();
      });
      row.appendChild(del);
    }

    row.addEventListener('mousedown', (e) => {
      e.preventDefault();
      openGoogleSearch(text, false);
    });
    dropdown.appendChild(row);
  };

  const renderEmptyDropdown = async () => {
    items = [];
    selectedIdx = -1;
    dropdown.innerHTML = '';

    const recents = getRecentSearches();
    const canSyncHistory = typeof chrome !== 'undefined' && Boolean(chrome.permissions?.request);

    addSectionHeader(
      'Recent searches',
      canSyncHistory ? 'Sync Chrome history' : (recents.length ? 'Clear' : null),
      canSyncHistory
        ? async () => {
            try {
              const count = await syncRecentFromChromeHistory();
              toast(count ? `Synced ${count} recent searches` : 'No recent Google searches found');
              renderEmptyDropdown();
            } catch (err) {
              toast(err?.message || 'Could not sync history');
            }
          }
        : () => {
            writeCachedJson(RECENT_SEARCHES_KEY, []);
            renderEmptyDropdown();
          }
    );

    if (recents.length) {
      recents.slice(0, 8).forEach((q) => makeQueryRow(q, ICONS.history, { removable: true }));
    } else {
      const empty = document.createElement('div');
      empty.className = 'gs-empty-note';
      empty.textContent = canSyncHistory
        ? 'No recent searches yet — search above or click "Sync Chrome history".'
        : 'Your recent searches will appear here as you search.';
      dropdown.appendChild(empty);
    }

    dropdown.hidden = false;
    openBox();
  };

  const renderTypedDropdown = (query, suggestions = []) => {
    const raw = query.trim();
    clearBtn.hidden = !raw;
    if (!raw) {
      renderEmptyDropdown();
      return;
    }

    const q = raw.toLowerCase();
    const catName = new Map(state.categories.map((c) => [c.id, c.name]));
    const groupName = new Map(state.groups.map((g) => [g.id, g.name]));
    const matches = [];
    for (const b of state.bookmarks) {
      if (
        b.title.toLowerCase().includes(q) ||
        b.url.toLowerCase().includes(q) ||
        (groupName.get(b.groupId) || '').toLowerCase().includes(q)
      ) {
        matches.push(b);
        if (matches.length >= 5) break;
      }
    }

    items = [];
    selectedIdx = 0;
    dropdown.innerHTML = '';

    // Row 0: Direct Google search + AI Mode chip
    makeQueryRow(raw, ICONS.search, { aiChip: true });

    // Live Google autocomplete / related suggestions
    const filteredSugs = suggestions.filter((s) => s.toLowerCase() !== q).slice(0, 5);
    if (filteredSugs.length) {
      filteredSugs.forEach((s) => makeQueryRow(s, ICONS.search));
    }

    // Saved CineTab bookmarks matching query
    if (matches.length) {
      const div = document.createElement('div');
      div.className = 'gs-divider';
      dropdown.appendChild(div);
      addSectionHeader('Bookmarks');
      for (const b of matches) {
        const idx = items.length;
        items.push({ type: 'bookmark', bookmark: b });
        const a = document.createElement('a');
        a.className = 'gs-row';
        a.dataset.gsIdx = String(idx);
        a.href = b.url;
        a.rel = 'noopener noreferrer';
        a.setAttribute('role', 'option');
        a.appendChild(createFaviconElement(b.url, b.title));
        const meta = document.createElement('div');
        meta.className = 'gs-row-meta';
        const title = document.createElement('div');
        title.className = 'gs-row-title';
        title.textContent = b.title;
        const sub = document.createElement('div');
        sub.className = 'gs-row-sub';
        sub.textContent = getHostname(b.url) || b.url;
        meta.append(title, sub);
        const badge = document.createElement('span');
        badge.className = 'gs-row-badge';
        badge.textContent = catName.get(b.categoryId) || 'Saved';
        a.append(meta, badge);
        dropdown.appendChild(a);
      }
    }

    updateSelection();
    dropdown.hidden = false;
    openBox();
  };

  input.addEventListener('focus', () => {
    if (input.value.trim()) renderTypedDropdown(input.value);
    else renderEmptyDropdown();
  });

  input.addEventListener('input', () => {
    const val = input.value;
    clearBtn.hidden = !val.trim();
    const seq = ++activeQuerySeq;
    renderTypedDropdown(val, []);

    clearTimeout(suggestTimer);
    if (!val.trim()) return;
    suggestTimer = setTimeout(async () => {
      const sugs = await fetchGoogleSuggestions(val.trim());
      if (seq === activeQuerySeq && input.value.trim() && !dropdown.hidden) {
        renderTypedDropdown(input.value, sugs);
      }
    }, 120);
  });

  aiBtn?.addEventListener('click', () => {
    openGoogleSearch(input.value, true);
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    clearBtn.hidden = true;
    input.focus();
    renderEmptyDropdown();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!dropdown.hidden) hideDropdown();
      else {
        input.value = '';
        clearBtn.hidden = true;
        input.blur();
      }
      return;
    }
    if (!items.length || dropdown.hidden) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIdx = (selectedIdx + 1) % items.length;
      updateSelection();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIdx = selectedIdx <= 0 ? items.length - 1 : selectedIdx - 1;
      updateSelection();
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const chosen = items[selectedIdx];
    if (chosen?.type === 'bookmark') {
      window.location.href = chosen.bookmark.url;
      return;
    }
    if (chosen?.type === 'query') {
      openGoogleSearch(chosen.query, false);
      return;
    }
    openGoogleSearch(input.value, false);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.google-search-box')) hideDropdown();
  });
}

/* =========================================================
   Top-Right Google Corner: Apps Grid & Multi-Account Gmail Switcher
   ========================================================= */
const GOOGLE_ACCOUNTS_KEY = 'cinetab_google_accounts_v1';

function isPlaceholderGoogleAccount(acc) {
  const email = String(acc?.email || '').trim();
  const label = String(acc?.label || '').trim();
  if (!email && !label) return true;
  return /^Account \d+ \(\/u\/\d+\)$/i.test(email) && /^(Primary|Second|Third) Gmail$/i.test(label);
}

function getSavedGoogleAccounts() {
  const saved = readCachedJson(GOOGLE_ACCOUNTS_KEY, null);
  if (!Array.isArray(saved)) return [];
  // Strip any legacy placeholder rows ("Primary Gmail", "Second Gmail", "Third Gmail")
  return saved.filter((acc) => !isPlaceholderGoogleAccount(acc));
}

const ACTIVE_GOOGLE_ACCOUNT_KEY = 'cinetab_active_google_account_v1';

function getActiveGoogleEmail() {
  try {
    return String(localStorage.getItem(ACTIVE_GOOGLE_ACCOUNT_KEY) || '').trim().toLowerCase();
  } catch {
    return '';
  }
}

function setActiveGoogleEmail(email) {
  try {
    const clean = String(email || '').trim().toLowerCase();
    if (clean) localStorage.setItem(ACTIVE_GOOGLE_ACCOUNT_KEY, clean);
    else localStorage.removeItem(ACTIVE_GOOGLE_ACCOUNT_KEY);
  } catch {
    // ignore storage errors
  }
}

function getPrimaryCustomGoogleAccount() {
  const accounts = getSavedGoogleAccounts();
  if (!accounts.length) return null;
  const activeEmail = getActiveGoogleEmail();
  if (activeEmail) {
    const match = accounts.find((acc) => String(acc.email || '').trim().toLowerCase() === activeEmail);
    if (match) return match;
  }
  return accounts[0];
}

function formatNameFromEmail(email) {
  const local = String(email || '').split('@')[0] || '';
  const cleaned = local.replace(/\d+/g, ' ').replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function getGoogleAccountInitial(acc) {
  if (!acc || isPlaceholderGoogleAccount(acc)) return '';
  // Always prefer the user's explicit first name over raw email prefix
  const name = String(acc.label || '').trim();
  const source = name || String(acc.email || '').trim();
  const ch = source.charAt(0).toUpperCase();
  return /[A-Z0-9]/.test(ch) ? ch : '';
}

async function detectChromeProfileEmail({ interactive = false } = {}) {
  if (typeof chrome === 'undefined' || !chrome.permissions?.contains) return '';
  const perms = ['identity', 'identity.email'];
  let granted = await chrome.permissions.contains({ permissions: perms }).catch(() => false);
  if (!granted && interactive) {
    granted = await chrome.permissions.request({ permissions: perms }).catch(() => false);
  }
  if (!granted || !chrome.identity?.getProfileUserInfo) return '';
  const info = await new Promise((resolve) => {
    try {
      chrome.identity.getProfileUserInfo({ accountStatus: 'ANY' }, (res) => resolve(res || {}));
    } catch {
      resolve({});
    }
  });
  const email = String(info?.email || '').trim();
  if (!email) return '';
  const cur = getSavedGoogleAccounts();
  const existing = cur.find((a) => String(a.email || '').toLowerCase() === email.toLowerCase());
  const label = existing?.label || formatNameFromEmail(email) || email.split('@')[0];
  const filtered = cur.filter((a) => String(a.email || '').toLowerCase() !== email.toLowerCase());
  const next = [{ index: 0, label, email, fromChrome: true }, ...filtered.map((a, idx) => ({ ...a, index: a.index === 0 ? idx + 1 : a.index }))];
  writeCachedJson(GOOGLE_ACCOUNTS_KEY, next);
  // Only set as active automatically if no active account was already chosen
  if (!getActiveGoogleEmail()) setActiveGoogleEmail(email);
  return email;
}

function attachAccountReturnLink(anchorEl, url, onBeforeNavigate = null, reason = 'switch') {
  anchorEl.href = url;
  anchorEl.rel = 'noopener noreferrer';
  anchorEl.addEventListener('click', (e) => {
    if (typeof onBeforeNavigate === 'function') onBeforeNavigate();
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) return;
    e.preventDefault();
    let navigated = false;
    const go = () => {
      if (navigated) return;
      navigated = true;
      window.location.href = url;
    };
    const timer = setTimeout(go, 120);
    try {
      chrome.runtime.sendMessage({ type: 'watchAccountSwitchReturn', reason }, () => {
        clearTimeout(timer);
        go();
      });
    } catch {
      clearTimeout(timer);
      go();
    }
  });
}

function wireGoogleCorner() {
  const appsBtn = $('gc-apps-btn');
  const avatarBtn = $('gc-avatar-btn');
  const appsPop = $('gc-apps-popover');
  const accPop = $('gc-accounts-popover');
  const avatarLetter = $('gc-avatar-letter');
  if (!appsBtn || !avatarBtn || !appsPop || !accPop) return;

  const updateAvatarLetter = () => {
    const primary = getPrimaryCustomGoogleAccount();
    const ch = getGoogleAccountInitial(primary);
    if (ch) {
      avatarLetter.textContent = ch;
      avatarBtn.title = `Google Account\n${primary.email || primary.label}`;
    } else {
      avatarLetter.innerHTML = ICONS.userProfile;
      avatarBtn.title = 'Google Account\nClick to open menu or add your email';
    }
  };

  const renderApps = () => {
    appsPop.innerHTML = '';

    const primary = getPrimaryCustomGoogleAccount();
    const safeLetter = getGoogleAccountInitial(primary);

    const makeTile = (app) => {
      const a = document.createElement('a');
      a.className = 'gc-app-tile';
      a.href = app.url;
      a.rel = 'noopener noreferrer';

      const iconWrap = document.createElement('span');
      iconWrap.className = 'gc-app-icon';
      if (app.dynamicAvatar) {
        iconWrap.innerHTML = safeLetter
          ? `<span class="gc-app-avatar">${escapeHtml(safeLetter)}</span>`
          : `<span class="gc-app-avatar">${ICONS.userProfile}</span>`;
      } else {
        iconWrap.innerHTML = app.svg;
      }
      a.appendChild(iconWrap);

      if (app.isNew) {
        const pill = document.createElement('span');
        pill.className = 'gc-new-pill';
        pill.textContent = 'New';
        a.appendChild(pill);
      }

      const lbl = document.createElement('span');
      lbl.textContent = app.label;
      a.appendChild(lbl);
      return a;
    };

    // Section 1: Your favorites (rounded card matching Google's layout)
    const favCard = document.createElement('div');
    favCard.className = 'gc-fav-card';
    const favHead = document.createElement('div');
    favHead.className = 'gc-fav-head';
    favHead.textContent = 'Your favorites';
    const favGrid = document.createElement('div');
    favGrid.className = 'gc-apps-grid';
    GOOGLE_FAVORITES.forEach((app) => favGrid.appendChild(makeTile(app)));
    favCard.append(favHead, favGrid);
    appsPop.appendChild(favCard);

    // Section 2: All remaining Google apps
    const moreGrid = document.createElement('div');
    moreGrid.className = 'gc-apps-grid';
    GOOGLE_MORE_APPS.forEach((app) => moreGrid.appendChild(makeTile(app)));
    appsPop.appendChild(moreGrid);

    // Footer pill: More from Google
    const moreWrap = document.createElement('div');
    moreWrap.className = 'gc-more-wrap';
    const moreLink = document.createElement('a');
    moreLink.className = 'gc-more-btn';
    moreLink.href = 'https://about.google/products/';
    moreLink.rel = 'noopener noreferrer';
    moreLink.textContent = 'More from Google';
    moreWrap.appendChild(moreLink);
    appsPop.appendChild(moreWrap);
  };

  const renderAccounts = (switcherOpen = false, editorOpen = false, justSignedIn = false) => {
    const accounts = getSavedGoogleAccounts();
    const primary = getPrimaryCustomGoogleAccount();
    const primaryInitial = getGoogleAccountInitial(primary);
    const primaryFirstName = primary?.label ? String(primary.label).trim().split(/\s+/)[0] : '';
    accPop.innerHTML = '';

    // 1. Topbar: mini rainbow avatar ring + active email (or "Google Account") + close button
    const topbar = document.createElement('div');
    topbar.className = 'gc-acc-topbar';
    const topAv = document.createElement('span');
    topAv.className = 'gc-acc-top-avatar';
    const topAvIn = document.createElement('span');
    topAvIn.className = 'gc-acc-top-avatar-in';
    if (primaryInitial) topAvIn.textContent = primaryInitial;
    else topAvIn.innerHTML = ICONS.userProfile;
    topAv.appendChild(topAvIn);

    const topEmail = document.createElement('span');
    topEmail.className = 'gc-acc-top-email';
    topEmail.textContent = primary?.email || 'Google Account';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'gc-acc-close';
    closeBtn.title = 'Close';
    closeBtn.setAttribute('aria-label', 'Close Google Account menu');
    closeBtn.innerHTML = ICONS.close;
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAll();
    });
    topbar.append(topAv, topEmail, closeBtn);
    accPop.appendChild(topbar);

    // 2. Centered Google-style Hero Card ("Hi, Name" + Manage your Google Account)
    const heroCard = document.createElement('div');
    heroCard.className = 'gc-menu-card gc-hero-card';

    const heroCenter = document.createElement('div');
    heroCenter.className = 'gc-hero-center';

    const heroAvWrap = document.createElement('div');
    heroAvWrap.className = 'gc-hero-avatar-wrap';
    const heroAv = document.createElement('span');
    heroAv.className = 'gc-hero-avatar';
    if (primaryInitial) {
      heroAv.textContent = primaryInitial;
      heroAv.style.background = monogramColor(primary.label || primary.email || '');
      heroAv.style.color = '#fff';
    } else {
      heroAv.innerHTML = ICONS.userProfile;
    }
    const editBadge = document.createElement('button');
    editBadge.type = 'button';
    editBadge.className = 'gc-hero-edit-badge';
    editBadge.title = 'Add or edit Google accounts';
    editBadge.setAttribute('aria-label', 'Add or edit Google accounts');
    editBadge.innerHTML = ICONS.edit;
    editBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      renderAccounts(true, !editorOpen);
    });
    heroAvWrap.append(heroAv, editBadge);

    const heroGreeting = document.createElement('div');
    heroGreeting.className = 'gc-hero-greeting';
    heroGreeting.textContent = primaryFirstName ? `Hi, ${primaryFirstName}` : 'Google Account';

    const heroSub = document.createElement('div');
    heroSub.className = 'gc-hero-sub';
    heroSub.textContent = primary?.email || 'No account added yet';

    const managePill = document.createElement('a');
    managePill.className = 'gc-manage-pill';
    managePill.href = primary?.email
      ? `https://accounts.google.com/AccountChooser?Email=${encodeURIComponent(primary.email)}&continue=${encodeURIComponent('https://myaccount.google.com/')}`
      : 'https://myaccount.google.com';
    managePill.rel = 'noopener noreferrer';
    managePill.innerHTML = `${ICONS.googleG}<span>Manage your Google Account</span>`;

    heroCenter.append(heroAvWrap, heroGreeting, heroSub, managePill);
    heroCard.appendChild(heroCenter);
    accPop.appendChild(heroCard);

    // 3. Google-style Collapsible Account Switcher Card ("Show more accounts" / "Hide more accounts")
    const switcherCard = document.createElement('div');
    switcherCard.className = 'gc-switcher-card';

    const switcherToggle = document.createElement('button');
    switcherToggle.type = 'button';
    switcherToggle.className = 'gc-switcher-toggle';
    switcherToggle.setAttribute('aria-expanded', String(switcherOpen));
    const toggleLabel = document.createElement('span');
    toggleLabel.textContent = switcherOpen ? 'Hide more accounts' : 'Show more accounts';
    const expandIcon = document.createElement('span');
    expandIcon.className = `gc-expand-btn${switcherOpen ? ' is-open' : ''}`;
    expandIcon.innerHTML = ICONS.chevronDown;
    switcherToggle.append(toggleLabel, expandIcon);

    const switcherBody = document.createElement('div');
    switcherBody.className = 'gc-switcher-body';
    switcherBody.hidden = !switcherOpen;

    switcherToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = switcherBody.hidden;
      switcherBody.hidden = !isOpen;
      toggleLabel.textContent = isOpen ? 'Hide more accounts' : 'Show more accounts';
      expandIcon.classList.toggle('is-open', isOpen);
      switcherToggle.setAttribute('aria-expanded', String(isOpen));
    });

    // Saved Google Accounts — clicking switches Google account and returns straight to CineTab
    accounts.forEach((acc, i) => {
      const row = document.createElement('a');
      row.className = 'gc-gacc-row';
      const switchUrl = acc.email
        ? `https://accounts.google.com/AccountChooser?Email=${encodeURIComponent(acc.email)}&continue=${encodeURIComponent('https://www.google.com/')}`
        : `https://accounts.google.com/AccountChooser?continue=${encodeURIComponent('https://www.google.com/')}`;
      attachAccountReturnLink(row, switchUrl, () => {
        if (acc.email) {
          setActiveGoogleEmail(acc.email);
          updateAvatarLetter();
        }
      });

      const dot = document.createElement('span');
      dot.className = 'gc-acc-dot';
      dot.style.background = monogramColor(acc.label || acc.email || String(i));
      dot.textContent = getGoogleAccountInitial(acc) || String(acc.index + 1);

      const meta = document.createElement('div');
      meta.className = 'gc-acc-meta';
      const lbl = document.createElement('div');
      lbl.className = 'gc-acc-label';
      lbl.textContent = acc.label || formatNameFromEmail(acc.email) || acc.email;
      const sub = document.createElement('div');
      sub.className = 'gc-acc-sub';
      sub.textContent = acc.email || '';
      meta.append(lbl, sub);

      row.append(dot, meta);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'gc-acc-del';
      del.title = 'Remove from menu';
      del.innerHTML = ICONS.close;
      del.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const removedEmail = String(acc.email || '').trim().toLowerCase();
        const next = getSavedGoogleAccounts().filter((_, idx) => idx !== i);
        writeCachedJson(GOOGLE_ACCOUNTS_KEY, next);
        if (removedEmail && removedEmail === getActiveGoogleEmail()) {
          setActiveGoogleEmail(next[0]?.email || '');
        }
        updateAvatarLetter();
        renderAccounts(true, editorOpen);
      });
      row.appendChild(del);
      switcherBody.appendChild(row);
    });

    // "+ Add another account" — redirects directly to Google's Sign in page, then returns & prompts to show it here
    const addSessionRow = document.createElement('a');
    addSessionRow.className = 'gc-gacc-row';
    attachAccountReturnLink(
      addSessionRow,
      'https://accounts.google.com/AddSession?continue=https%3A%2F%2Fwww.google.com%2F',
      null,
      'add'
    );
    addSessionRow.innerHTML = `<span class="gc-gacc-icon is-add">${ICONS.plus}</span><span class="gc-gacc-label">Add another account</span>`;
    switcherBody.appendChild(addSessionRow);

    // "Sign out of all accounts" (clears CineTab saved accounts + signs out via official Google Logout)
    const signOutRow = document.createElement('a');
    signOutRow.className = 'gc-gacc-row';
    signOutRow.href = 'https://accounts.google.com/Logout';
    signOutRow.rel = 'noopener noreferrer';
    signOutRow.innerHTML = `<span class="gc-gacc-icon">${ICONS.signOut}</span><span class="gc-gacc-label">Sign out of all accounts</span>`;
    signOutRow.addEventListener('click', () => {
      try { localStorage.removeItem(GOOGLE_ACCOUNTS_KEY); } catch { /* ignore */ }
      setActiveGoogleEmail('');
      updateAvatarLetter();
    });
    switcherBody.appendChild(signOutRow);

    // Inline editor panel (opened via hero pencil badge OR automatically when returning from Google Sign-in)
    const editorPanel = document.createElement('div');
    editorPanel.className = 'gc-switcher-editor';
    editorPanel.hidden = !editorOpen;

    if (justSignedIn) {
      const promptBanner = document.createElement('div');
      promptBanner.className = 'gc-return-banner';
      promptBanner.textContent = 'Signed in on Google? Save that account below so it shows in your profile:';
      editorPanel.appendChild(promptBanner);
    }

    const canDetect = typeof chrome !== 'undefined' && Boolean(chrome.permissions?.request);
    if (canDetect) {
      const detectBtn = document.createElement('button');
      detectBtn.type = 'button';
      detectBtn.className = 'gc-detect-btn';
      detectBtn.innerHTML = `${ICONS.googleG}<span>Detect my Chrome email</span>`;
      detectBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const found = await detectChromeProfileEmail({ interactive: true });
        if (found) {
          updateAvatarLetter();
          renderAccounts(true, true);
          toast(`Connected ${found}`);
        } else {
          toast('No Chrome profile email found — add below');
        }
      });
      editorPanel.appendChild(detectBtn);
    }

    if (primary) {
      const renameForm = document.createElement('form');
      renameForm.className = 'gc-acc-add-form';
      const nameEdit = document.createElement('input');
      nameEdit.type = 'text';
      nameEdit.className = 'input';
      nameEdit.placeholder = 'Your first name (e.g. Amit)';
      nameEdit.value = primary.label || '';
      const saveNameBtn = document.createElement('button');
      saveNameBtn.type = 'submit';
      saveNameBtn.className = 'chip-btn';
      saveNameBtn.textContent = 'Save';
      renameForm.append(nameEdit, saveNameBtn);
      renameForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const newName = nameEdit.value.trim();
        if (!newName) return;
        const cur = getSavedGoogleAccounts();
        if (!cur.length) return;
        const targetEmail = String(primary?.email || '').trim().toLowerCase();
        const idx = targetEmail
          ? cur.findIndex((a) => String(a.email || '').trim().toLowerCase() === targetEmail)
          : 0;
        const safeIdx = idx >= 0 ? idx : 0;
        cur[safeIdx] = { ...cur[safeIdx], label: newName };
        writeCachedJson(GOOGLE_ACCOUNTS_KEY, cur);
        updateAvatarLetter();
        renderAccounts(true, true);
        toast(`Updated name to "${newName}"`);
      });
      editorPanel.appendChild(renameForm);
    }

    const form = document.createElement('form');
    form.className = 'gc-acc-add-stack';
    const nameInp = document.createElement('input');
    nameInp.type = 'text';
    nameInp.className = 'input';
    nameInp.placeholder = 'Full name (e.g. Amit Konde)';
    const emailRow = document.createElement('div');
    emailRow.className = 'gc-acc-add-form';
    const inp = document.createElement('input');
    inp.type = 'email';
    inp.className = 'input';
    inp.placeholder = 'Account email (personal, work, or school)';
    const addBtn = document.createElement('button');
    addBtn.type = 'submit';
    addBtn.className = 'chip-btn accent';
    addBtn.textContent = 'Add';
    emailRow.append(inp, addBtn);
    form.append(nameInp, emailRow);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = inp.value.trim();
      if (!email) return;
      const typedName = nameInp.value.trim();
      const cur = getSavedGoogleAccounts();
      const lower = email.toLowerCase();
      const existingIdx = cur.findIndex((a) => String(a.email || '').trim().toLowerCase() === lower);
      const label = typedName || (existingIdx >= 0 ? cur[existingIdx].label : '') || formatNameFromEmail(email) || email.split('@')[0];
      let next;
      if (existingIdx >= 0) {
        next = cur.map((a, idx) => (idx === existingIdx ? { ...a, label, email } : a));
      } else {
        const usedSlots = new Set(cur.map((a) => Number(a.index)));
        let nextIdx = 0;
        while (usedSlots.has(nextIdx)) nextIdx += 1;
        next = [...cur, { index: nextIdx, label, email }];
      }
      writeCachedJson(GOOGLE_ACCOUNTS_KEY, next);
      setActiveGoogleEmail(email);
      updateAvatarLetter();
      renderAccounts(true, false);
      toast(`Added ${label} (${email})`);
    });
    const googleSignInLink = document.createElement('a');
    googleSignInLink.className = 'gc-action-link';
    attachAccountReturnLink(googleSignInLink, 'https://accounts.google.com/AddSession?continue=https%3A%2F%2Fwww.google.com%2F');
    googleSignInLink.textContent = 'Sign in on Google too →';
    editorPanel.append(form, googleSignInLink);

    switcherBody.appendChild(editorPanel);
    switcherCard.append(switcherToggle, switcherBody);
    accPop.appendChild(switcherCard);

    // Helper for Google Account menu rows & grouped cards
    const makeMenuRow = (iconSvg, label, href, metaText = '') => {
      const a = document.createElement('a');
      a.className = 'gc-menu-row';
      a.href = href;
      a.rel = 'noopener noreferrer';
      a.innerHTML = `<span class="gc-menu-ico">${iconSvg}</span><span class="gc-menu-label">${escapeHtml(label)}</span>${metaText ? `<span class="gc-menu-meta">${escapeHtml(metaText)}</span>` : ''}`;
      return a;
    };

    const makeGroup = (rows) => {
      const card = document.createElement('div');
      card.className = 'gc-menu-card';
      rows.forEach((r) => card.appendChild(r));
      return card;
    };

    // 4. Search history & Delete last 30 minutes
    accPop.appendChild(makeGroup([
      makeMenuRow(ICONS.history, 'Search history', 'https://myactivity.google.com/product/search', 'Activity'),
      makeMenuRow(ICONS.trashClock, 'Delete last 30 minutes', 'https://myactivity.google.com/product/search')
    ]));

    // 5. Search personalisation & Connected Content Apps
    accPop.appendChild(makeGroup([
      makeMenuRow(ICONS.sparkleDiamond, 'Search personalisation', 'https://myactivity.google.com/product/search/controls'),
      makeMenuRow(ICONS.puzzle, 'Connected Content Apps', 'https://myaccount.google.com/connections')
    ]));

    // 6. Saves and Collections & Your Search profile
    accPop.appendChild(makeGroup([
      makeMenuRow(ICONS.bookmarkStack, 'Saves and Collections', 'https://www.google.com/interests/saved'),
      makeMenuRow(ICONS.userCircle, 'Your Search profile', 'https://www.google.com/search/contributions/reviews')
    ]));

    // 7. SafeSearch, Language & More settings | Help split row
    const prefsCard = document.createElement('div');
    prefsCard.className = 'gc-menu-card';
    prefsCard.append(
      makeMenuRow(ICONS.shieldCheck, 'SafeSearch', 'https://www.google.com/safesearch'),
      makeMenuRow(ICONS.globe, 'Language', 'https://www.google.com/preferences#languages')
    );
    const splitRow = document.createElement('div');
    splitRow.className = 'gc-menu-split';
    splitRow.append(
      makeMenuRow(ICONS.settings, 'More settings', 'https://www.google.com/preferences'),
      makeMenuRow(ICONS.helpCircle, 'Help', 'https://support.google.com/websearch')
    );
    prefsCard.appendChild(splitRow);
    accPop.appendChild(prefsCard);

    // 8. Footer: Privacy policy · Terms of Service
    const footer = document.createElement('div');
    footer.className = 'gc-acc-footer';
    footer.innerHTML = '<a href="https://policies.google.com/privacy" rel="noopener noreferrer">Privacy policy</a><span>·</span><a href="https://policies.google.com/terms" rel="noopener noreferrer">Terms of Service</a>';
    accPop.appendChild(footer);
  };

  const closeAll = () => {
    appsPop.hidden = true;
    accPop.hidden = true;
    appsBtn.setAttribute('aria-expanded', 'false');
    avatarBtn.setAttribute('aria-expanded', 'false');
  };

  appsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = appsPop.hidden;
    closeAll();
    if (opening) {
      renderApps();
      appsPop.hidden = false;
      appsBtn.setAttribute('aria-expanded', 'true');
    }
  });

  avatarBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = accPop.hidden;
    closeAll();
    if (opening) {
      renderAccounts();
      accPop.hidden = false;
      avatarBtn.setAttribute('aria-expanded', 'true');
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#google-corner') && !e.target.closest('.gc-popover')) {
      closeAll();
    }
  });

  updateAvatarLetter();
  // Silently refresh Chrome profile email if the user previously approved identity.email
  detectChromeProfileEmail({ interactive: false }).then((found) => {
    if (found) updateAvatarLetter();
  }).catch(() => {});

  // If the user just returned from Google's Add-Account Sign-in page, open the profile
  // switcher straight to the Save-Account form so they can pin it into Show more accounts.
  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    try {
      chrome.runtime.sendMessage({ type: 'consumePromptAddAccount' }, (res) => {
        if (res?.shouldPrompt) {
          renderAccounts(true, true, true);
          accPop.hidden = false;
          avatarBtn.setAttribute('aria-expanded', 'true');
          setTimeout(() => {
            const firstNameInput = accPop.querySelector('.gc-acc-add-stack input[type="text"]');
            if (firstNameInput) firstNameInput.focus();
          }, 80);
        }
      });
    } catch {
      // ignore reload errors
    }
  }
}

/* =========================================================
   Boot
   ========================================================= */
let eventsWired = false;
async function boot() {
  try {
    mountRailIcons();

    const bootWall = (() => {
      try { return localStorage.getItem(BOOT_WALLPAPER_KEY); } catch { return ''; }
    })();
    if (bootWall) {
      $('wallpaper-layer-a').style.backgroundImage = `url("${safeCssUrl(bootWall)}")`;
    }

    await Promise.all([
      loadOptionalFaviconBundle(),
      loadSettings().catch((err) => console.warn('[CineTab] Settings load fallback:', err))
    ]);
    applyVisualSettings();

    try {
      await ensureSeeded();
      const data = await loadAllWorkspaceData();
      state.categories = data.categories;
      state.groups = data.groups;
      state.bookmarks = data.bookmarks;
      state.customWallpapers = data.wallpapers;
    } catch (dbErr) {
      console.error('[CineTab] IndexedDB unavailable, using in-memory defaults:', dbErr);
      const { createSeedData } = await import('./config.js');
      const seed = createSeedData();
      state.categories = seed.categories;
      state.groups = seed.groups;
      state.bookmarks = seed.bookmarks;
      state.customWallpapers = [];
    }

    renderCategories();
    renderBoard();
    if (!eventsWired) {
      eventsWired = true;
      wireEvents();
    }
    try {
      const fxCanvas = $('live-fx-canvas');
      if (fxCanvas) state.liveFx = new LiveFxEngine(fxCanvas);
    } catch (fxErr) {
      console.warn('[CineTab] Live effects skipped:', fxErr);
    }
    await applyWallpaper(getActiveWallpaper(), { instant: true });
  } catch (err) {
    console.error('[CineTab] Boot recovery triggered:', err);
    try {
      mountRailIcons();
      if (!eventsWired) {
        eventsWired = true;
        wireEvents();
      }
      await applyWallpaper(BUILTIN_WALLPAPERS[0], { instant: true });
    } catch {
      // keep safe dark fallback
    }
  }
}

boot();
