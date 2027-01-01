# CineTab — Chrome Web Store Launch Kit

Ready-to-paste copy and checklist for publishing **CineTab** to the Chrome Web Store (\$5 one-time developer registration).

---

## 1. Upload Package

Run:
```bash
python3 scripts/package.py
```
Upload **`dist/cinetab-extension-v1.0.0.zip`** in the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

---

## 2. Store Listing Copy

- **Title:** `CineTab — Cinematic New Tab`
- **Short description (132 chars max):**
  `Turn every New Tab into a cinematic gallery with adaptive wallpaper accents, glass bookmark cards, live video scenes & bulk import.`
- **Category:** `Productivity` → `Workflow & Planning` (or `Art & Design`)
- **Language:** `English`

### Full Description
```text
Transform your default Chrome New Tab into a calm, cinematic gallery designed for clarity and low RAM usage.

KEY FEATURES
• Curated Dark Cinematic Scenes — Organized into clean collections with dark outer margins so your links stay sharp.
• Adaptive Accent Color Engine — Automatically extracts the dominant accent color from any wallpaper (or live video frame) and tints your active tab pill, buttons, and focus glow.
• Opt-In Live Video Wallpapers — Upload looping .mp4 or .webm scenes. Automatically pauses when the tab is hidden to keep CPU and RAM usage tiny.
• Built for 10,000+ Bookmarks — Powered by offline IndexedDB with collapsible groups, capped fast rendering, instant keyboard search (/ or ⌘K), drag-and-drop sorting, and Undo (⌘Z).
• Bulk Import & Backup — Paste URL lists, import standard bookmarks.html files, import directly from Chrome bookmarks (optional permission), or export/restore JSON backups. Automatic duplicate skipping included.
• Zen Mode (Z) — Fade away every card and bar in one click to admire the artwork uninterrupted.
• Matching Chrome Frame Theme (.zip) — Export a ready-to-load static Chrome Theme pack inside Settings to tint Chrome's top tab bar and omnibox too.

PRIVACY FIRST
• 100% local-first storage — your bookmarks and uploaded scenes never leave your device.
• Zero analytics, zero ads, zero tracking, zero accounts required.
```

---

## 3. Permission Justifications (Dashboard Privacy Tab)

| Permission | Justification |
|---|---|
| `storage` | Persists user appearance preferences (vignette, blur, glass opacity, active scene, layout mode) locally in Chrome. |
| `unlimitedStorage` | Allows users to store 10,000+ bookmarks and local custom image/video wallpapers offline in IndexedDB without hitting the default quota. |
| `favicon` | Displays cached site icons locally beside saved bookmarks via Chrome's built-in `_favicon` API without making external network requests. |
| `tabs` | Used locally only to switch fallback `chrome://new-tab-page` tabs back to `chrome://newtab/` after extension reloads or refreshes so CineTab stays active with a clean address bar. No URLs are stored, logged, or sent anywhere. |
| `bookmarks` *(optional)* | Requested only when the user explicitly clicks "Import Chrome Bookmarks" to perform a one-time local import of their existing browser bookmarks. |
| `history` *(optional)* | Requested only when the user explicitly clicks "Sync Chrome history" in the Google search dropdown to display their recent Google searches. |
| `identity`, `identity.email` *(optional)* | Requested only when the user explicitly clicks "Detect my Chrome email" in the profile menu to show their own Chrome profile email and avatar initial locally. Never sent anywhere. |
| `host_permissions` (`suggestqueries.google.com`) | Read-only requests to display live autocomplete suggestions inside the Google search bar dropdown as you type. |
| **Single Purpose Statement** | Replaces Chrome's New Tab page with a customizable cinematic wallpaper canvas and local bookmark organizer. |

---

## 4. Recommended Store Assets

- **Icon:** `extension/assets/icon128.png` (128×128, already included)
- **Screenshots (1280×800 or 640×400 — capture from `newtab.html`):**
  1. `Crimson Fuji` default split-edge layout
  2. `Cobalt Spirit` showing blue adaptive accent shift
  3. `Autumn Moon` showing warm amber/bronze adaptive accent shift
  4. `Wallpaper Gallery` modal showing all curated scenes + collection filters
  5. `Settings Drawer` with live sliders & `Download Chrome Theme (.zip)`
- **Small Promo Tile:** 440×280 (crop of `Crimson Fuji` + CineTab logo mark)

---

## 5. Privacy Policy URL

Deploy `dist/site/` to Cloudflare Pages, Vercel, Netlify, or GitHub Pages and enter:
`https://your-domain.com/privacy.html`
