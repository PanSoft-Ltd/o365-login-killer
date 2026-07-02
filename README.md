# O365 Login Killer

Chrome/Firefox extension that completely clears all Microsoft Office 365 login state, then navigates to Outlook. Useful for fixing O365 login loops and forcing a clean re-authentication.

## Quick install

1. Download `o365-login-killer.zip` from the [latest release](../../releases/latest)
2. Unzip it
3. In Chrome, go to `chrome://extensions/`, enable **Developer mode**, click **Load unpacked**, and select the unzipped folder

## What it clears

For each Microsoft origin (`login.microsoftonline.com`, `login.live.com`, `account.microsoft.com`, `outlook.office.com`, `outlook.office365.com`, `office.com`, `portal.office.com`, `teams.microsoft.com`):

- **Cookies** — removed via `chrome.cookies` API (including parent-domain cookies like `.microsoft.com`)
- **localStorage** — cleared via injected script
- **sessionStorage** — cleared via injected script
- **Cache Storage** — cleared (MSAL token caches)
- **IndexedDB** — all databases deleted (MSAL v2 token store)
- **Service Workers** — unregistered

After clearing, the active tab is redirected to `https://outlook.office.com`.

## How it works (three-layer approach)

1. **`chrome.cookies` API** — Enumerates and removes every cookie across all MS domains, including parent-domain cookies (`.microsoft.com`, `.live.com`, `.office.com`, etc.)
2. **`chrome.browsingData.remove()`** — Broad sweep per-origin clearing cookies, cache, cacheStorage, indexedDB, localStorage, and serviceWorkers
3. **Injected script** — Opens a temporary hidden tab for each origin and runs `localStorage.clear()`, `sessionStorage.clear()`, `caches.delete()`, `indexedDB.deleteDatabase()`, and `serviceWorker.unregister()` in that origin's context

After all clearing completes, the active tab navigates to `https://outlook.office.com`.

## Installation

### Chrome (developer mode)

1. Go to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top-right)
3. Click **Load unpacked**
4. Select this directory (`o365-login-killer/`)
5. The red icon appears in your toolbar

### Firefox (temporary, for testing)

1. Go to `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on...**
3. Select the `manifest.json` file in this directory
4. The extension appears in your toolbar

> **Note:** For permanent Firefox installation, the extension would need to be signed via [addons.mozilla.org](https://addons.mozilla.org). The Manifest V3 format used here is supported by Firefox 109+.

## Usage

1. Click the **O365 Login Killer** icon in the browser toolbar
2. Click **Nuke O365 Login & Reload**
3. All Microsoft login state is wiped and you're redirected to Outlook for a fresh login

## Releasing

Push a version tag to trigger a GitHub Actions build that creates a release with the ZIP:

```bash
git tag v1.0.0
git push origin v1.0.0
```

## Files

| File | Purpose |
|---|---|
| `manifest.json` | Manifest V3 — works on Chrome 88+ and Firefox 109+ |
| `background.js` | Service worker with three clearing strategies |
| `popup.html` | Dark-themed popup with a single "Nuke" button |
| `popup.js` | Click handler that messages the service worker |
| `icons/` | 48px and 128px red-X icons |
