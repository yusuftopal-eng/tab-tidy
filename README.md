# Tab Tidy — Sekme Düzenleyici

[![CI](https://github.com/yusuftopal-eng/tab-tidy/actions/workflows/ci.yml/badge.svg)](https://github.com/yusuftopal-eng/tab-tidy/actions/workflows/ci.yml)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest_V3-4285F4)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![License](https://img.shields.io/badge/license-MIT-green)

A Chrome extension for people with too many tabs: search every open tab instantly, close duplicates in one click,
save and restore whole sessions, and free memory from tabs you haven't touched in a while.

| Popup                    | Settings                      |
| ------------------------ | ----------------------------- |
| ![Popup](docs/popup.png) | ![Settings](docs/options.png) |

## Features

- **Instant tab search** across all windows — fuzzy, ignores Turkish characters and case (`muzik` finds _Müzik_), keyboard-only (`Alt+Shift+Space`, ↑ ↓, Enter).
- **Duplicate detection** that understands URLs: `www.`, `#anchors`, `utm_*`/`fbclid` tracking parameters and parameter order don't make a page "different". Keeps the active, pinned or most recently used copy; never closes pinned tabs. Badge shows how many duplicates are open; `Alt+Shift+D` closes them.
- **Sessions**: save every window's tabs under a name and reopen them later (pinned state included).
- **Idle-tab suspension** (opt-in): uses Chrome's native `tabs.discard` to free memory; the tab stays in place and reloads on click. Active, pinned, audible and allow-listed sites are never touched; add a site from the right-click menu.
- Turkish and English UI (`_locales`), light/dark theme, no tracking, no network requests — all data stays in `chrome.storage`.

## Permissions

| Permission     | Why                                                                        |
| -------------- | -------------------------------------------------------------------------- |
| `tabs`         | read tab titles/URLs for search and duplicate detection                    |
| `storage`      | settings (synced) and saved sessions (local)                               |
| `alarms`       | check for idle tabs once a minute (MV3 service workers cannot keep timers) |
| `contextMenus` | "Never suspend this site"                                                  |

No host permissions and no content scripts: the extension never reads page contents.

## Install

From source:

```bash
npm install
npm run build        # → dist/
```

Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and choose `dist/`.
`npm run zip` produces a package for the Chrome Web Store; CI also uploads it as a build artifact.

## Architecture

```
public/manifest.json        Manifest V3, commands, permissions, i18n keys
src/background.ts           service worker: alarms, badge, context menu, keyboard commands
src/lib/url.ts              URL normalisation, host matching          ┐
src/lib/tabs.ts             duplicate rules, suspension policy        │ pure logic,
src/lib/search.ts           Turkish-aware fuzzy search                ┘ unit-tested
src/lib/actions.ts          Chrome API operations shared by popup and worker
src/popup, src/options      UI (no framework, DOM built with textContent — no innerHTML)
e2e/                        Playwright loads the built extension into Chromium and uses it
```

## Development

```bash
npm run watch    # rebuild on change; reload the extension in chrome://extensions
npm test         # unit tests (Vitest)
npm run e2e      # builds, then drives the real extension in Chromium (Playwright)
npm run lint
```

---

## Türkçe özet

Çok sekme açanlar için Chrome eklentisi: tüm sekmelerde anında arama (Türkçe karakterden bağımsız), tekrar eden sekmeleri
tek tıkla kapatma (izleme parametrelerini ve sayfa içi bağlantıları yok sayar), sekme oturumlarını kaydedip geri yükleme ve
uzun süre kullanılmayan sekmelerin belleğini boşaltma. Manifest V3, Türkçe/İngilizce arayüz, sayfa içeriğini asla okumaz,
hiçbir yere veri göndermez. Birim testleri ve eklentiyi gerçek Chromium'da çalıştıran uçtan uca testleri var.

## License

MIT
