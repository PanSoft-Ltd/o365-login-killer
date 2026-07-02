// All Microsoft O365-related origins to clear
const MS_ORIGINS = [
  "https://login.microsoftonline.com",
  "https://login.live.com",
  "https://account.microsoft.com",
  "https://outlook.office.com",
  "https://outlook.office365.com",
  "https://office.com",
  "https://www.office.com",
  "https://portal.office.com",
  "https://teams.microsoft.com",
];

// Cookie domains — includes leading-dot variants so sub-domain cookies are caught
const COOKIE_DOMAINS = [
  "login.microsoftonline.com",
  ".login.microsoftonline.com",
  "login.live.com",
  ".login.live.com",
  "account.microsoft.com",
  ".account.microsoft.com",
  "outlook.office.com",
  ".outlook.office.com",
  "outlook.office365.com",
  ".outlook.office365.com",
  "office.com",
  ".office.com",
  "www.office.com",
  ".www.office.com",
  "portal.office.com",
  ".portal.office.com",
  "teams.microsoft.com",
  ".teams.microsoft.com",
  ".microsoft.com",
  ".live.com",
  ".office.com",
  ".office365.com",
  ".microsoftonline.com",
];

// ── Cookie removal ──────────────────────────────────────────────────
async function removeAllCookies() {
  const seen = new Set();
  for (const domain of COOKIE_DOMAINS) {
    // chrome.cookies.getAll matches on domain
    const cookies = await chrome.cookies.getAll({ domain });
    for (const c of cookies) {
      const key = `${c.domain}|${c.path}|${c.name}|${c.secure}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const protocol = c.secure ? "https://" : "http://";
      const host = c.domain.startsWith(".") ? c.domain.slice(1) : c.domain;
      const url = `${protocol}${host}${c.path}`;
      await chrome.cookies.remove({ url, name: c.name });
    }
  }
  return seen.size;
}

// ── Script injected into each origin tab to clear web storage + IDB ─
function injectedClearer() {
  // localStorage
  try { localStorage.clear(); } catch (_) {}

  // sessionStorage
  try { sessionStorage.clear(); } catch (_) {}

  // Cache Storage (MSAL / service-worker caches)
  try {
    caches.keys().then(names => names.forEach(n => caches.delete(n)));
  } catch (_) {}

  // IndexedDB — delete every database (MSAL v2 stores tokens here)
  try {
    indexedDB.databases().then(dbs => {
      dbs.forEach(db => { if (db.name) indexedDB.deleteDatabase(db.name); });
    });
  } catch (_) {}

  // Unregister all service workers for this origin
  try {
    navigator.serviceWorker.getRegistrations().then(regs => {
      regs.forEach(r => r.unregister());
    });
  } catch (_) {}
}

// ── Use browsingData API as a broad sweep per-origin ────────────────
async function browsingDataClear() {
  for (const origin of MS_ORIGINS) {
    await chrome.browsingData.remove(
      { origins: [origin] },
      {
        cookies: true,
        cache: true,
        cacheStorage: true,
        indexedDB: true,
        localStorage: true,
        serviceWorkers: true,
      }
    );
  }
}

// ── Inject the clearer script into a temporary tab for each origin ──
async function injectClearerIntoOrigins() {
  for (const origin of MS_ORIGINS) {
    let tab;
    try {
      // Create an off-screen tab that loads the origin so we get its context
      tab = await chrome.tabs.create({ url: origin + "/favicon.ico", active: false });
      // Wait for the tab to finish loading
      await new Promise(resolve => {
        function listener(tabId, info) {
          if (tabId === tab.id && info.status === "complete") {
            chrome.tabs.onUpdated.removeListener(listener);
            resolve();
          }
        }
        chrome.tabs.onUpdated.addListener(listener);
      });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: injectedClearer,
      });
    } catch (_) {
      // origin might block loading — that's fine, browsingData covers it
    } finally {
      if (tab?.id) {
        try { await chrome.tabs.remove(tab.id); } catch (_) {}
      }
    }
  }
}

// ── Main entry point called from popup ──────────────────────────────
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.action !== "nuke") return;

  (async () => {
    const results = { cookies: 0, errors: [] };

    // 1. Remove cookies directly via the cookies API
    try {
      results.cookies = await removeAllCookies();
    } catch (e) {
      results.errors.push("cookies: " + e.message);
    }

    // 2. browsingData broad sweep
    try {
      await browsingDataClear();
    } catch (e) {
      results.errors.push("browsingData: " + e.message);
    }

    // 3. Inject clearer scripts into each origin
    try {
      await injectClearerIntoOrigins();
    } catch (e) {
      results.errors.push("inject: " + e.message);
    }

    // 4. Navigate the originally-active tab to Outlook
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (activeTab?.id) {
        await chrome.tabs.update(activeTab.id, { url: "https://outlook.office.com" });
      }
    } catch (e) {
      results.errors.push("navigate: " + e.message);
    }

    sendResponse(results);
  })();

  return true; // keep message channel open for async response
});
