# CineTab — Cinematic Chrome New Tab & Theme Studio

A complete, production-ready toolkit that transforms Google Chrome into a calm cinematic gallery — including both the **Manifest V3 Chrome Extension (`extension/`)** and the **public Companion Website & Theme Studio (`site/`)**.

---

## Project Structure

```text
cinetab/
├── extension/              # Chrome Extension v1.0 (load this folder unpacked in Chrome!)
│   ├── manifest.json       # Manifest V3 (storage, unlimitedStorage, optional bookmarks)
│   ├── newtab.html         # Zero-flash cinematic New Tab UI
│   ├── privacy.html        # Chrome Web Store privacy policy
│   ├── css/styles.css      # Glassmorphism + adaptive CSS variables + video stage
│   ├── js/                 # Modular Vanilla ES modules (zero dependencies, ultra-low RAM)
│   └── assets/             # PNG icons + 8 original 16:9 dark cinematic wallpapers
├── site/                   # Public Companion Website & interactive Theme Studio
│   ├── index.html          # Before/After Chrome hero, Theme Builder, 8-Scene Gallery, Install Guide
│   ├── styles.css
│   ├── app.js              # Auto-accent extraction, shareable preset links, Chrome Theme .zip export
│   └── assets/
├── scripts/
│   └── package.py          # Builds dist/cinetab-extension-v1.0.0.zip + dist/site/
└── CHROME_WEB_STORE_KIT.md # Ready-to-paste Web Store copy & submission checklist
```

---

## 1. Install the Chrome Extension (30 seconds)

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select the **`extension/`** folder inside this project
5. Open a **New Tab** (`⌘T` / `Ctrl+T`)

---

## 2. What's Included in v1.0

- **Curated Dark Cinematic Scenes** in clean collections (*Samurai & Myth*, *Atmospheric Dusk*) — easy to expand with your own photography/art
- **Opt-In Live Video Wallpapers** (`.mp4` / `.webm`) stored locally in IndexedDB, with auto-pause when the tab is hidden to conserve RAM/battery and automatic poster-frame accent color extraction
- **Adaptive Accent Engine** — auto-matches the active tab pill, buttons, sliders, and focus rings to any wallpaper
- **Built for 10,000+ Bookmarks** — collapsible groups, capped fast DOM rendering (`Show all` toggle), duplicate-aware bulk import (URL paste, HTML file, direct Chrome API), drag-and-drop sorting, instant search (`/` or `⌘K`), and **Undo (`⌘Z`)**
- **Matching Chrome Theme `.zip` Export** — download a ready-to-load Chrome Theme zip straight from Settings or the Theme Studio website to tint Chrome's top tab bar too
- **Public Theme Studio Website** — lets anyone drop in a wallpaper, preview both the New Tab canvas & Chrome top tab bar, share a preset link (`#preset=...`), and download their matching `.zip` theme

---

## 3. Package & Deploy for Everyone

```bash
python3 scripts/package.py
```

This creates:
- **`dist/cinetab-extension-v1.0.0.zip`** — upload directly to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) (see [CHROME_WEB_STORE_KIT.md](CHROME_WEB_STORE_KIT.md))
- **`dist/site/`** — drop directly onto **Vercel**, **Netlify**, **Cloudflare Pages**, or **GitHub Pages** for free with zero backend setup

---

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `/` or `⌘K` / `Ctrl+K` | Instant bookmark search |
| `Z` | Toggle Zen mode (pure artwork) |
| `E` | Toggle Edit mode (drag handles, add groups) |
| `⌘Z` / `Ctrl+Z` | Undo last deleted link or group |
| `?` | Open Tips & Shortcuts modal |
| `Esc` | Close modal/drawer or exit Zen/Edit mode |

---

## Renaming the Brand

Replace `CineTab` in:
1. `extension/manifest.json` (`name`, `short_name`)
2. `extension/js/config.js` (`APP_BRAND`)
3. `site/index.html` & `site/app.js`
4. Icons in `extension/assets/icon*.png` and `site/assets/icon*.png`
