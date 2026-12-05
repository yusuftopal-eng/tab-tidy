/** Query parameters that only track where a click came from; two URLs differing only in these are the same page. */
const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|ref_src|yclid|_ga)$/i;

export interface NormalizeOptions {
  ignoreHash: boolean;
  ignoreTracking: boolean;
}

export const DEFAULT_NORMALIZE: NormalizeOptions = { ignoreHash: true, ignoreTracking: true };

/** Canonical form used to detect duplicate tabs. Returns null for URLs that should never be touched. */
export function normalizeUrl(raw: string, opts: NormalizeOptions = DEFAULT_NORMALIZE): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (!['http:', 'https:', 'file:'].includes(url.protocol)) return null;
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, '');
  if (opts.ignoreHash) url.hash = '';
  if (opts.ignoreTracking) {
    for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  let s = url.toString();
  if (url.pathname !== '/' && s.endsWith('/') && !url.search) s = s.slice(0, -1);
  return s;
}

export function hostOf(raw: string): string | null {
  try {
    return new URL(raw).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

/** Whether a host matches an allow-list entry; "example.com" also covers "docs.example.com". */
export function hostMatches(host: string, pattern: string): boolean {
  const p = pattern
    .trim()
    .toLowerCase()
    .replace(/^\*\./, '')
    .replace(/^www\./, '');
  return !!p && (host === p || host.endsWith(`.${p}`));
}
