// Minimal MV3 service worker (zero network, zero storage, zero polling).
// Redirects fallback Chrome New Tab pages (chrome://new-tab-page) to
// chrome://newtab/ so CineTab stays active after extension reloads and
// refreshes — while keeping the address bar clean ("Ask Google or type a URL").
// Stops automatically whenever CineTab is toggled off in chrome://extensions.

const NEWTAB_TARGET = 'chrome://newtab/';
const REDIRECT_COOLDOWN_MS = 3000;
const RETURN_WATCH_TTL_MS = 180000; // 3 minutes max window for login/2FA/switch
const RETURN_WATCH_KEY = 'pending_account_returns';
const PROMPT_ADD_KEY = 'prompt_add_account';
const recentRedirects = new Map();
const memReturnTabs = new Map();
let memPromptAdd = false;

function isFallbackNewTab(url) {
  if (!url) return false;
  return (
    url.startsWith('chrome://new-tab-page') ||
    url.startsWith('chrome-search://local-ntp')
  );
}

function isAnyNewTab(url) {
  if (!url) return false;
  return (
    isFallbackNewTab(url) ||
    url === 'chrome://newtab' ||
    url === 'chrome://newtab/'
  );
}

function isGoogleAccountReturnUrl(rawUrl) {
  if (!rawUrl) return false;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const isGoogleHome = (u.hostname === 'www.google.com' || /^www\.google\.[a-z.]+$/.test(u.hostname))
      && (u.pathname === '/' || u.pathname === '');
    if (!isGoogleHome) return false;
    if (u.searchParams.has('q')) return false;
    return true;
  } catch {
    return false;
  }
}

async function readReturnWatchMap() {
  if (chrome.storage?.session) {
    try {
      const obj = await chrome.storage.session.get(RETURN_WATCH_KEY);
      return obj?.[RETURN_WATCH_KEY] || {};
    } catch {
      // fall through to memory map
    }
  }
  return Object.fromEntries(memReturnTabs);
}

async function writeReturnWatchMap(mapObj) {
  if (chrome.storage?.session) {
    try {
      await chrome.storage.session.set({ [RETURN_WATCH_KEY]: mapObj });
      return;
    } catch {
      // fall through to memory map
    }
  }
  memReturnTabs.clear();
  for (const [k, v] of Object.entries(mapObj)) memReturnTabs.set(k, v);
}

async function markTabForAccountReturn(tabId, reason = 'switch') {
  if (!tabId) return;
  const now = Date.now();
  const mapObj = await readReturnWatchMap();
  for (const [k, entry] of Object.entries(mapObj)) {
    const exp = typeof entry === 'object' ? Number(entry.exp) : Number(entry);
    if (exp < now) delete mapObj[k];
  }
  mapObj[String(tabId)] = { exp: now + RETURN_WATCH_TTL_MS, reason: reason === 'add' ? 'add' : 'switch' };
  await writeReturnWatchMap(mapObj);
}

async function setPromptAddFlag(val) {
  memPromptAdd = Boolean(val);
  if (chrome.storage?.session) {
    try {
      await chrome.storage.session.set({ [PROMPT_ADD_KEY]: Boolean(val) });
    } catch {
      // keep memory flag
    }
  }
}

async function consumePromptAddFlag() {
  let flag = memPromptAdd;
  memPromptAdd = false;
  if (chrome.storage?.session) {
    try {
      const obj = await chrome.storage.session.get(PROMPT_ADD_KEY);
      if (obj?.[PROMPT_ADD_KEY]) flag = true;
      await chrome.storage.session.remove(PROMPT_ADD_KEY);
    } catch {
      // fallback to memory flag
    }
  }
  return flag;
}

async function consumeTabReturnIfPending(tabId, url) {
  if (!tabId || !isGoogleAccountReturnUrl(url)) return false;
  const now = Date.now();
  const mapObj = await readReturnWatchMap();
  const key = String(tabId);
  const entry = mapObj[key];
  const exp = typeof entry === 'object' ? Number(entry?.exp || 0) : Number(entry || 0);
  const reason = typeof entry === 'object' ? entry?.reason : 'switch';
  if (!exp || exp < now) {
    if (key in mapObj) {
      delete mapObj[key];
      await writeReturnWatchMap(mapObj);
    }
    return false;
  }
  delete mapObj[key];
  await writeReturnWatchMap(mapObj);
  if (reason === 'add') {
    await setPromptAddFlag(true);
  }
  redirectTabToCineTab(tabId);
  return true;
}

function redirectTabToCineTab(tabId) {
  if (!tabId) return;
  const now = Date.now();
  const last = recentRedirects.get(tabId) || 0;
  if (now - last < REDIRECT_COOLDOWN_MS) return;

  // Prune stale entries to keep memory minimal.
  for (const [id, ts] of recentRedirects) {
    if (now - ts > 10000) recentRedirects.delete(id);
  }
  recentRedirects.set(tabId, now);

  // Use chrome://newtab/ (NOT chrome-extension://.../newtab.html) so the
  // omnibox stays clean and shows "Ask Google or type a URL".
  chrome.tabs.update(tabId, { url: NEWTAB_TARGET }).catch(() => {});
}

async function restoreOpenNewTabs(includeNewTab) {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (!tab.id) continue;
      const url = tab.pendingUrl || tab.url;
      const shouldRestore = includeNewTab
        ? isAnyNewTab(url)
        : isFallbackNewTab(url);
      if (shouldRestore) {
        redirectTabToCineTab(tab.id);
      }
    }
  } catch {
    // Ignore restricted windows or transient reload errors.
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'watchAccountSwitchReturn' && sender.tab?.id) {
    markTabForAccountReturn(sender.tab.id, msg.reason)
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
  if (msg?.type === 'consumePromptAddAccount') {
    consumePromptAddFlag()
      .then((shouldPrompt) => sendResponse({ shouldPrompt }))
      .catch(() => sendResponse({ shouldPrompt: false }));
    return true;
  }
  return false;
});

chrome.runtime.onInstalled.addListener(() => {
  restoreOpenNewTabs(true);
});

chrome.runtime.onStartup.addListener(() => {
  restoreOpenNewTabs(false);
});

chrome.tabs.onCreated.addListener((tab) => {
  if (tab.id && isFallbackNewTab(tab.pendingUrl || tab.url)) {
    redirectTabToCineTab(tab.id);
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  const targetUrl = changeInfo.url || tab?.url;
  if ((changeInfo.status === 'loading' || changeInfo.url) && isFallbackNewTab(targetUrl)) {
    redirectTabToCineTab(tabId);
    return;
  }
  if ((changeInfo.url || changeInfo.status === 'loading') && isGoogleAccountReturnUrl(targetUrl)) {
    consumeTabReturnIfPending(tabId, targetUrl);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  recentRedirects.delete(tabId);
  readReturnWatchMap().then((mapObj) => {
    const key = String(tabId);
    if (key in mapObj) {
      delete mapObj[key];
      writeReturnWatchMap(mapObj);
    }
  }).catch(() => {});
});
