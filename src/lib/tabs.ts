import { DEFAULT_NORMALIZE, hostMatches, hostOf, normalizeUrl, type NormalizeOptions } from './url.ts';

/** The subset of chrome.tabs.Tab the logic needs, so it can be tested without Chrome. */
export interface TabInfo {
  id: number;
  windowId: number;
  url: string;
  title: string;
  active: boolean;
  pinned: boolean;
  audible?: boolean;
  discarded?: boolean;
  lastAccessed?: number;
  favIconUrl?: string;
}

export interface DuplicateGroup {
  url: string;
  keep: TabInfo;
  close: TabInfo[];
}

/** Which copy to keep: the active one, then a pinned one, then the most recently used. */
function rank(t: TabInfo): number[] {
  return [t.active ? 1 : 0, t.pinned ? 1 : 0, t.lastAccessed ?? 0];
}

function better(a: TabInfo, b: TabInfo): boolean {
  const ra = rank(a);
  const rb = rank(b);
  for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i]! > rb[i]!;
  return a.id < b.id;
}

export function findDuplicates(tabs: TabInfo[], opts: NormalizeOptions = DEFAULT_NORMALIZE): DuplicateGroup[] {
  const groups = new Map<string, TabInfo[]>();
  for (const t of tabs) {
    const key = normalizeUrl(t.url, opts);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const out: DuplicateGroup[] = [];
  for (const [url, list] of groups) {
    if (list.length < 2) continue;
    const keep = list.reduce((best, t) => (better(t, best) ? t : best));
    // Never close a pinned tab automatically, even if another copy is kept.
    out.push({ url, keep, close: list.filter((t) => t !== keep && !t.pinned) });
  }
  return out.filter((g) => g.close.length > 0);
}

export interface SuspendPolicy {
  enabled: boolean;
  afterMinutes: number;
  allowList: string[];
}

/**
 * Whether an idle tab should be discarded (Chrome keeps the tab but frees its memory; it reloads on click).
 * Active, pinned, playing-audio and allow-listed tabs are never touched.
 */
export function shouldSuspend(tab: TabInfo, policy: SuspendPolicy, now: number): boolean {
  if (!policy.enabled || tab.active || tab.pinned || tab.audible || tab.discarded) return false;
  const host = hostOf(tab.url);
  if (!host || !/^https?:/.test(tab.url)) return false;
  if (policy.allowList.some((p) => hostMatches(host, p))) return false;
  return tab.lastAccessed !== undefined && now - tab.lastAccessed >= policy.afterMinutes * 60_000;
}
