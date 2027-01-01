// Minimal MV3 service worker (zero network, zero storage, zero polling).
// Redirects fallback Chrome New Tab pages (chrome://new-tab-page) to
// chrome://newtab/ so CineTab stays active after extension reloads and
// refreshes — while keeping the address bar clean ("Ask Google or type a URL").
// Stops automatically whenever CineTab is toggled off in chrome://extensions.

const NEWTAB_TARGET = 'chrome://newtab/';
const REDIRECT_COOLDOWN_MS = 3000;
const recentRedirects = new Map();

function isFallbackNewTab(url) {
  if (!url) return false;
  return (
    url.startsWith('chrome://new-tab-page') ||
    url.startsWith('chrome-search://local-ntp')
  );
}

function isCineTabReturnUrl(url) {
  if (!url || !url.startsWith('https://')) return false;
  try {
    const u = new URL(url);
    return (
      /^www\.google\.[a-z.]{2,6}$/i.test(u.hostname) &&
      u.pathname === '/' &&
      u.searchParams.get('cinetab_return') === '1'
    );
  } catch {
    return false;
  }
}

function isAnyNewTab(url) {
  if (!url) return false;
  return (
    isFallbackNewTab(url) ||
    url === 'chrome://newtab' ||
    url === 'chrome://newtab/'
  );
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
  if (
    (changeInfo.status === 'loading' || changeInfo.url) &&
    (isFallbackNewTab(targetUrl) || isCineTabReturnUrl(targetUrl))
  ) {
    redirectTabToCineTab(tabId);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  recentRedirects.delete(tabId);
});
