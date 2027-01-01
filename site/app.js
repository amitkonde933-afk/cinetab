import { hexToRgb, getContrastingInk, extractAccentFromUrl } from './color.js';
import { buildZipBlob } from './zip.js';

const SCENES = [
  { id: 'shivaji-maharaj', name: 'Shivaji Maharaj', collection: 'Heritage & Culture', src: 'assets/wallpapers/shivaji-maharaj.jpg', fallback: '#c46a24' },
  { id: 'jijau-shivaji', name: 'Rajmata Jijau & Shivaji', collection: 'Heritage & Culture', src: 'assets/wallpapers/jijau-shivaji.jpg', fallback: '#b83b2c' },
  { id: 'nandi-shivalinga', name: 'Nandi & Shivalinga', collection: 'Heritage & Culture', src: 'assets/wallpapers/nandi-shivalinga.jpg', fallback: '#c9822e' },
  { id: 'krishna-peek', name: 'Krishna Peeking', collection: 'Heritage & Culture', src: 'assets/wallpapers/krishna-peek.jpg', fallback: '#4668a8' },
  { id: 'krishna-curtain', name: 'Krishna Reveal', collection: 'Heritage & Culture', src: 'assets/wallpapers/krishna-curtain.jpg', fallback: '#2e6fd4' },
  { id: 'sacred-ritual', name: 'Fire Ritual', collection: 'Heritage & Culture', src: 'assets/wallpapers/sacred-ritual.jpg', fallback: '#c9521e' },
  { id: 'mosaic-buddha', name: 'Mosaic Buddha', collection: 'Heritage & Culture', src: 'assets/wallpapers/mosaic-buddha.jpg', fallback: '#d97724' },
  { id: 'stained-lantern', name: 'Stained Lantern', collection: 'Heritage & Culture', src: 'assets/wallpapers/stained-lantern.jpg', fallback: '#b85c2b' },
  { id: 'rising-sun-samurai', name: 'Rising Sun Samurai', collection: 'Samurai & Ink', src: 'assets/wallpapers/rising-sun-samurai.jpg', fallback: '#c92121' },
  { id: 'pagoda-bridge', name: 'Pagoda & Bridge', collection: 'Samurai & Ink', src: 'assets/wallpapers/pagoda-bridge.jpg', fallback: '#c43123' },
  { id: 'ink-koi', name: 'Ink Koi Duo', collection: 'Samurai & Ink', src: 'assets/wallpapers/ink-koi.jpg', fallback: '#b82820' },
  { id: 'crimson-ronin', name: 'Crimson Ronin', collection: 'Samurai & Ink', src: 'assets/wallpapers/crimson-ronin.jpg', fallback: '#b83227' },
  { id: 'red-f1-racer', name: 'Red F1 Racer', collection: 'Machines', src: 'assets/wallpapers/red-f1-racer.jpg', fallback: '#d62020' },
  { id: 'porsche-gt3-rs', name: 'Porsche 911 GT3 RS', collection: 'Machines', src: 'assets/wallpapers/porsche-gt3-rs.jpg', fallback: '#c81e1e' },
  { id: 'seven-horses', name: 'Seven Horses Sunset', collection: 'Wildlife & Nature', src: 'assets/wallpapers/seven-horses.jpg', fallback: '#cf741d' },
  { id: 'forest-horse', name: 'Forest Horse', collection: 'Wildlife & Nature', src: 'assets/wallpapers/forest-horse.jpg', fallback: '#5d7c46' },
  { id: 'jungle-tiger', name: 'Jungle Tiger', collection: 'Wildlife & Nature', src: 'assets/wallpapers/jungle-tiger.jpg', fallback: '#d47422' },
  { id: 'crimson-fuji', name: 'Crimson Fuji', collection: 'Dark Fantasy', src: 'assets/wallpapers/crimson-fuji.jpg', fallback: '#c13225' },
  { id: 'autumn-moon', name: 'Autumn Moon', collection: 'Dark Fantasy', src: 'assets/wallpapers/autumn-moon.jpg', fallback: '#915b36' },
  { id: 'cobalt-spirit', name: 'Cobalt Spirit', collection: 'Dark Fantasy', src: 'assets/wallpapers/cobalt-spirit.jpg', fallback: '#2563c1' },
  { id: 'sunlit-ridge', name: 'Sunlit Ridge', collection: 'Dark Fantasy', src: 'assets/wallpapers/sunlit-ridge.jpg', fallback: '#ba9345' },
  { id: 'ember-eclipse', name: 'Ember Eclipse', collection: 'Dark Fantasy', src: 'assets/wallpapers/ember-eclipse.jpg', fallback: '#c85a1c' }
];

const COLLECTIONS = ['All', 'Heritage & Culture', 'Samurai & Ink', 'Machines', 'Wildlife & Nature', 'Dark Fantasy'];
const SWATCHES = ['#d92d38', '#f97316', '#eab308', '#84cc16', '#10b981', '#06b6d4', '#2563eb', '#8b5cf6', '#d946ef', '#e5e7eb'];

const state = {
  sceneId: 'shivaji-maharaj',
  sceneName: 'Shivaji Maharaj',
  bgSrc: 'assets/wallpapers/shivaji-maharaj.jpg',
  autoAccent: true,
  accent: '#c46a24',
  extractedAccent: '#c46a24',
  vignette: 0.66,
  dim: 0.22,
  blur: 18,
  opacity: 0.56,
  filter: 'All',
  zen: false,
  accentCache: {}
};

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const el = $('site-toast');
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('is-show'), 2500);
}

function computeThemeColors(accentHex) {
  const accent = hexToRgb(accentHex);
  const mix = (c, base, t) => Math.round(c * t + base * (1 - t));
  return {
    accent,
    frame: [mix(accent[0], 11, 0.06), mix(accent[1], 11, 0.06), mix(accent[2], 13, 0.06)],
    toolbar: [mix(accent[0], 18, 0.09), mix(accent[1], 18, 0.09), mix(accent[2], 21, 0.09)],
    omnibox: [mix(accent[0], 9, 0.05), mix(accent[1], 9, 0.05), mix(accent[2], 11, 0.05)]
  };
}

function applyTheme() {
  const root = document.documentElement.style;
  const active = state.autoAccent ? state.extractedAccent : state.accent;
  const theme = computeThemeColors(active);

  root.setProperty('--accent', active);
  root.setProperty('--accent-rgb', theme.accent.join(', '));
  root.setProperty('--accent-ink', getContrastingInk(active));
  root.setProperty('--pv-vignette', String(state.vignette));
  root.setProperty('--pv-dim', String(state.dim));
  root.setProperty('--pv-blur', `${state.blur}px`);
  root.setProperty('--pv-opacity', String(state.opacity));
  root.setProperty('--frame-color', `rgb(${theme.frame.join(', ')})`);
  root.setProperty('--toolbar-color', `rgb(${theme.toolbar.join(', ')})`);
  root.setProperty('--omni-color', `rgb(${theme.omnibox.join(', ')})`);

  $('hero-pv-bg').style.backgroundImage = `url("${state.bgSrc}")`;
  $('studio-pv-bg').style.backgroundImage = `url("${state.bgSrc}")`;
  $('studio-tab-title').textContent = state.sceneName;
  $('studio-accent-input').value = active;
  $('studio-accent-hex').textContent = active;
  $('meta-accent-hex').textContent = active;
  $('meta-frame-rgb').textContent = `rgb(${theme.frame.join(', ')})`;
  $('meta-toolbar-rgb').textContent = `rgb(${theme.toolbar.join(', ')})`;

  $('st-vignette').value = state.vignette;
  $('st-vignette-val').textContent = `${Math.round(state.vignette * 100)}%`;
  $('st-dim').value = state.dim;
  $('st-dim-val').textContent = `${Math.round(state.dim * 100)}%`;
  $('st-blur').value = state.blur;
  $('st-blur-val').textContent = `${state.blur}px`;
  $('st-opacity').value = state.opacity;
  $('st-opacity-val').textContent = `${Math.round(state.opacity * 100)}%`;

  document.querySelectorAll('.scene-pill').forEach((el) =>
    el.classList.toggle('is-active', el.dataset.sceneId === state.sceneId)
  );
  document.querySelectorAll('.gallery-card').forEach((el) =>
    el.classList.toggle('is-active', el.dataset.sceneId === state.sceneId)
  );
}

async function selectScene(scene) {
  state.sceneId = scene.id;
  state.sceneName = scene.name;
  state.bgSrc = scene.src;

  if (!state.accentCache[scene.id]) {
    state.accentCache[scene.id] = await extractAccentFromUrl(scene.src, scene.fallback);
  }
  state.extractedAccent = state.accentCache[scene.id];
  if (state.autoAccent) state.accent = state.extractedAccent;
  applyTheme();
}

function renderSceneStrip() {
  const strip = $('hero-scene-pills');
  strip.innerHTML = '';
  for (const s of SCENES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scene-pill';
    btn.dataset.sceneId = s.id;
    btn.innerHTML = `<i style="background:${s.fallback}"></i><span>${s.name}</span>`;
    btn.addEventListener('click', () => selectScene(s));
    strip.appendChild(btn);
  }
}

function renderGallery() {
  const filters = $('gallery-filters');
  const grid = $('gallery-grid');
  filters.innerHTML = '';
  grid.innerHTML = '';

  for (const name of COLLECTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-pill${state.filter === name ? ' is-active' : ''}`;
    btn.textContent = name;
    btn.addEventListener('click', () => {
      state.filter = name;
      renderGallery();
    });
    filters.appendChild(btn);
  }

  const visible = SCENES.filter((s) => state.filter === 'All' || s.collection === state.filter);
  for (const s of visible) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `gallery-card${s.id === state.sceneId ? ' is-active' : ''}`;
    card.dataset.sceneId = s.id;
    card.innerHTML = `
      <img src="${s.src}" alt="${s.name}" loading="lazy" />
      <div class="gallery-meta">
        <strong>${s.name}</strong>
        <span style="background:${state.accentCache[s.id] || s.fallback}"></span>
      </div>
    `;
    card.addEventListener('click', async () => {
      await selectScene(s);
      showToast(`Loaded "${s.name}"`);
    });
    grid.appendChild(card);
  }
}

function downloadChromeThemeZip() {
  const active = state.autoAccent ? state.extractedAccent : state.accent;
  const theme = computeThemeColors(active);
  const manifestJson = JSON.stringify(
    {
      manifest_version: 3,
      name: `CineTab — ${state.sceneName} Theme`,
      version: '1.0.0',
      description: 'Matching Chrome browser frame theme generated in CineTab Theme Studio.',
      theme: {
        colors: {
          frame: theme.frame,
          frame_inactive: [8, 9, 12],
          toolbar: theme.toolbar,
          tab_text: [245, 246, 250],
          tab_background_text: [165, 171, 184],
          bookmark_text: [230, 233, 240],
          ntp_background: [7, 7, 9],
          ntp_text: [245, 246, 250],
          omnibox_background: theme.omnibox,
          omnibox_text: [245, 246, 250],
          toolbar_button_icon: theme.accent
        }
      }
    },
    null,
    2
  );

  const installTxt = [
    `CineTab Theme Pack — ${state.sceneName}`,
    '======================================',
    `Accent Hex: ${active}`,
    '',
    '1. Unzip this file into a permanent folder.',
    '2. Open chrome://extensions in Chrome.',
    '3. Enable Developer mode (top right).',
    '4. Click "Load unpacked" and choose the unzipped folder.',
    '',
    'Your Chrome tab bar, omnibox, and toolbar icons will immediately match!'
  ].join('\n');

  const blob = buildZipBlob([
    { name: 'manifest.json', content: manifestJson },
    { name: 'INSTALL.txt', content: installTxt }
  ]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cinetab-theme-${state.sceneName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  showToast('Downloaded matching Chrome Theme (.zip)');
}

function loadPresetFromHash() {
  const hash = window.location.hash || '';
  if (!hash.startsWith('#preset=')) return;
  try {
    const parsed = JSON.parse(decodeURIComponent(atob(hash.slice(8))));
    const matched = SCENES.find((s) => s.id === parsed.sceneId);
    if (matched) {
      state.sceneId = matched.id;
      state.sceneName = matched.name;
      state.bgSrc = matched.src;
    }
    if (parsed.accent) {
      state.autoAccent = false;
      state.accent = parsed.accent;
    }
    if (typeof parsed.vignette === 'number') state.vignette = parsed.vignette;
    if (typeof parsed.dim === 'number') state.dim = parsed.dim;
    if (typeof parsed.blur === 'number') state.blur = parsed.blur;
    if (typeof parsed.opacity === 'number') state.opacity = parsed.opacity;
    showToast('Loaded shared theme preset!');
  } catch {
    // ignore malformed hash
  }
}

function copyShareLink() {
  const active = state.autoAccent ? state.extractedAccent : state.accent;
  const payload = {
    sceneId: SCENES.some((s) => s.id === state.sceneId) ? state.sceneId : 'crimson-fuji',
    accent: active,
    vignette: state.vignette,
    dim: state.dim,
    blur: state.blur,
    opacity: state.opacity
  };
  const encoded = btoa(encodeURIComponent(JSON.stringify(payload)));
  const url = `${window.location.origin}${window.location.pathname}#preset=${encoded}`;
  window.history.replaceState(null, '', `#preset=${encoded}`);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(() => showToast('Copied shareable preset link!'));
  } else {
    showToast('Preset URL updated in address bar');
  }
}

async function handleCustomFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast('Please select a PNG, JPG, or WebP image');
    return;
  }
  const url = URL.createObjectURL(file);
  state.sceneId = 'custom';
  state.sceneName = file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Custom Scene';
  state.bgSrc = url;
  state.extractedAccent = await extractAccentFromUrl(url, '#d92d38');
  state.autoAccent = true;
  state.accent = state.extractedAccent;
  applyTheme();
  showToast(`Extracted palette ${state.extractedAccent} from "${state.sceneName}"`);
}

function wireEvents() {
  // Before / After toggle
  const heroWin = $('hero-browser');
  $('hero-mode-before').addEventListener('click', () => {
    heroWin.classList.add('is-before');
    $('hero-mode-before').classList.add('is-active');
    $('hero-mode-before').setAttribute('aria-selected', 'true');
    $('hero-mode-after').classList.remove('is-active');
    $('hero-mode-after').setAttribute('aria-selected', 'false');
  });
  $('hero-mode-after').addEventListener('click', () => {
    heroWin.classList.remove('is-before');
    $('hero-mode-after').classList.add('is-active');
    $('hero-mode-after').setAttribute('aria-selected', 'true');
    $('hero-mode-before').classList.remove('is-active');
    $('hero-mode-before').setAttribute('aria-selected', 'false');
  });

  // Hero Zen toggle
  $('hero-zen-btn').addEventListener('click', () => {
    state.zen = !state.zen;
    document.querySelector('#preview .cinetab-preview').classList.toggle('is-zen', state.zen);
    $('hero-zen-btn').textContent = state.zen ? 'Show UI' : 'Zen Mode';
  });

  // Dropzone
  const dz = $('studio-dropzone');
  const fi = $('studio-file-input');
  dz.addEventListener('click', () => fi.click());
  dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') fi.click(); });
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('is-dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    dz.classList.remove('is-dragover');
    handleCustomFile(e.dataTransfer.files?.[0]);
  });
  fi.addEventListener('change', (e) => handleCustomFile(e.target.files?.[0]));

  // Accent controls
  $('studio-accent-input').addEventListener('input', (e) => {
    state.autoAccent = false;
    state.accent = e.target.value;
    applyTheme();
  });
  $('studio-auto-btn').addEventListener('click', () => {
    state.autoAccent = true;
    state.accent = state.extractedAccent;
    applyTheme();
    showToast(`Auto-matched ${state.extractedAccent}`);
  });

  const swWrap = $('studio-swatches');
  SWATCHES.forEach((hex) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.background = hex;
    b.title = hex;
    b.addEventListener('click', () => {
      state.autoAccent = false;
      state.accent = hex;
      applyTheme();
    });
    swWrap.appendChild(b);
  });

  // Sliders
  const bindSlider = (id, key) => {
    $(id).addEventListener('input', (e) => {
      state[key] = parseFloat(e.target.value);
      applyTheme();
    });
  };
  bindSlider('st-vignette', 'vignette');
  bindSlider('st-dim', 'dim');
  bindSlider('st-blur', 'blur');
  bindSlider('st-opacity', 'opacity');

  // Exports
  $('btn-studio-zip').addEventListener('click', downloadChromeThemeZip);
  $('btn-studio-share').addEventListener('click', copyShareLink);
}

async function init() {
  renderSceneStrip();
  renderGallery();
  wireEvents();
  loadPresetFromHash();
  await selectScene(SCENES.find((s) => s.id === state.sceneId) || SCENES[0]);
}

init();
