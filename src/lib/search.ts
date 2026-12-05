import type { TabInfo } from './tabs.ts';

/** Lower-case and strip accents with Turkish rules, so "istanbul" finds "İSTANBUL" and "cicek" finds "Çiçek". */
export function fold(s: string): string {
  return s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/**
 * Scores how well `query` matches `text`: contiguous matches, word starts and early positions score higher.
 * Every query character must appear in order (fuzzy subsequence); otherwise the score is 0.
 */
export function fuzzyScore(query: string, text: string): number {
  const q = fold(query).replace(/\s+/g, '');
  const t = fold(text);
  if (!q) return 1;
  let score = 0;
  let ti = 0;
  let streak = 0;
  for (const ch of q) {
    const found = t.indexOf(ch, ti);
    if (found < 0) return 0;
    const wordStart = found === 0 || /[\s\-_/.:|]/.test(t[found - 1]!);
    streak = found === ti ? streak + 1 : 0;
    score += 1 + streak * 2 + (wordStart ? 3 : 0) - Math.min(found - ti, 10) * 0.1;
    ti = found + 1;
  }
  return score + (t.startsWith(fold(query)) ? 5 : 0) + (t.includes(fold(query)) ? 5 : 0);
}

export function searchTabs(tabs: TabInfo[], query: string): TabInfo[] {
  if (!query.trim()) return [...tabs].sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));
  return tabs
    .map((tab) => ({ tab, score: Math.max(fuzzyScore(query, tab.title) * 1.2, fuzzyScore(query, tab.url)) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.tab);
}
