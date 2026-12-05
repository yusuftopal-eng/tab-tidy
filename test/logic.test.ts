import { describe, expect, it } from 'vitest';

import { fold, fuzzyScore, searchTabs } from '../src/lib/search.ts';
import { findDuplicates, shouldSuspend, type TabInfo } from '../src/lib/tabs.ts';
import { hostMatches, normalizeUrl } from '../src/lib/url.ts';

let nextId = 1;
const tab = (url: string, extra: Partial<TabInfo> = {}): TabInfo => ({
  id: nextId++,
  windowId: 1,
  url,
  title: url,
  active: false,
  pinned: false,
  lastAccessed: 0,
  ...extra,
});

describe('normalizeUrl', () => {
  it('treats tracking parameters, anchors, www and parameter order as the same page', () => {
    const a = normalizeUrl('https://www.Example.com/post/?utm_source=x&b=2&a=1#comments');
    expect(a).toBe('https://example.com/post/?a=1&b=2');
    expect(normalizeUrl('https://example.com/post/?a=1&b=2&fbclid=123')).toBe(a);
    expect(normalizeUrl('https://example.com/docs/')).toBe('https://example.com/docs');
  });

  it('can keep anchors and tracking when asked, and ignores browser pages', () => {
    expect(normalizeUrl('https://a.com/x#y', { ignoreHash: false, ignoreTracking: true })).toBe('https://a.com/x#y');
    expect(normalizeUrl('https://a.com/?utm_x=1', { ignoreHash: true, ignoreTracking: false })).toContain('utm_x');
    expect(normalizeUrl('chrome://extensions')).toBeNull();
    expect(normalizeUrl('not a url')).toBeNull();
  });

  it('matches allow-list domains including subdomains', () => {
    expect(hostMatches('docs.google.com', 'google.com')).toBe(true);
    expect(hostMatches('google.com', '*.google.com')).toBe(true);
    expect(hostMatches('notgoogle.com', 'google.com')).toBe(false);
    expect(hostMatches('a.com', '  ')).toBe(false);
  });
});

describe('findDuplicates', () => {
  it('keeps the active tab, then pinned, then most recent, and never closes pinned copies', () => {
    const old = tab('https://a.com/x', { lastAccessed: 1 });
    const recent = tab('https://a.com/x?utm_medium=mail', { lastAccessed: 5 });
    const active = tab('https://www.a.com/x#top', { active: true });
    const [g] = findDuplicates([old, recent, active, tab('https://b.com')]);
    expect(g!.keep).toBe(active);
    expect(g!.close.map((t) => t.id).sort()).toEqual([old.id, recent.id].sort());

    const pinned = tab('https://c.com', { pinned: true });
    const other = tab('https://c.com', { lastAccessed: 99 });
    const pinnedTwice = [pinned, tab('https://c.com', { pinned: true })];
    expect(findDuplicates([pinned, other])[0]!.keep).toBe(pinned);
    expect(findDuplicates(pinnedTwice)).toEqual([]);
  });
});

describe('shouldSuspend', () => {
  const policy = { enabled: true, afterMinutes: 30, allowList: ['mail.google.com'] };
  const now = 100 * 60_000;
  const idle = { lastAccessed: now - 31 * 60_000 };

  it('suspends idle web pages only', () => {
    expect(shouldSuspend(tab('https://news.com', idle), policy, now)).toBe(true);
    expect(shouldSuspend(tab('https://news.com', { lastAccessed: now - 5 * 60_000 }), policy, now)).toBe(false);
    for (const extra of [{ active: true }, { pinned: true }, { audible: true }, { discarded: true }]) {
      expect(shouldSuspend(tab('https://news.com', { ...idle, ...extra }), policy, now)).toBe(false);
    }
    expect(shouldSuspend(tab('https://mail.google.com/u/0', idle), policy, now)).toBe(false);
    expect(shouldSuspend(tab('chrome://settings', idle), policy, now)).toBe(false);
    expect(shouldSuspend(tab('https://news.com', idle), { ...policy, enabled: false }, now)).toBe(false);
  });
});

describe('search', () => {
  it('folds Turkish characters', () => {
    expect(fold('İSTANBUL Çiçek Işık')).toBe('istanbul cicek isik');
  });

  it('ranks contiguous and word-start matches first', () => {
    expect(fuzzyScore('gthb', 'GitHub')).toBeGreaterThan(0);
    expect(fuzzyScore('xyz', 'GitHub')).toBe(0);
    expect(fuzzyScore('hub', 'GitHub - pull requests')).toBeGreaterThan(fuzzyScore('hub', 'how universal bridges'));
  });

  it('searches titles and URLs and shows recent tabs when empty', () => {
    const tabs = [
      tab('https://github.com/pulls', { title: 'Pull requests', lastAccessed: 2 }),
      tab('https://www.youtube.com/watch?v=1', { title: 'Lo-fi müzik', lastAccessed: 3 }),
      tab('https://docs.python.org/3/', { title: 'Python 3 belgeleri', lastAccessed: 1 }),
    ];
    expect(searchTabs(tabs, 'muzik')[0]!.title).toBe('Lo-fi müzik');
    expect(searchTabs(tabs, 'github')[0]!.url).toContain('github');
    expect(searchTabs(tabs, '').map((t) => t.lastAccessed)).toEqual([3, 2, 1]);
    expect(searchTabs(tabs, 'qqq')).toEqual([]);
  });
});
