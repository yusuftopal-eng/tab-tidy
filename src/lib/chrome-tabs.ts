import type { TabInfo } from './tabs.ts';

export function toInfo(t: chrome.tabs.Tab): TabInfo | null {
  if (t.id === undefined || !t.url) return null;
  return {
    id: t.id,
    windowId: t.windowId,
    url: t.url,
    title: t.title ?? t.url,
    active: t.active,
    pinned: t.pinned,
    audible: t.audible,
    discarded: t.discarded,
    lastAccessed: t.lastAccessed,
    favIconUrl: t.favIconUrl,
  };
}

export async function allTabs(): Promise<TabInfo[]> {
  return (await chrome.tabs.query({})).map(toInfo).filter((t): t is TabInfo => t !== null);
}

export const t = (key: string, ...subs: (string | number)[]) =>
  chrome.i18n.getMessage(
    key,
    subs.map((s) => String(s)),
  ) || key;
