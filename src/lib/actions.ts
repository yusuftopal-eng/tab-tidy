import { allTabs, t } from './chrome-tabs.ts';
import { getSessions, getSettings, saveSessions, saveSettings, type Session } from './storage.ts';
import { findDuplicates, shouldSuspend } from './tabs.ts';
import { hostOf } from './url.ts';

/** Closes duplicate tabs and returns how many were closed. */
export async function closeDuplicates(): Promise<number> {
  const { duplicates } = await getSettings();
  const ids = findDuplicates(await allTabs(), duplicates).flatMap((g) => g.close.map((tab) => tab.id));
  if (ids.length) await chrome.tabs.remove(ids);
  await updateBadge();
  return ids.length;
}

export async function updateBadge(): Promise<void> {
  const { duplicates } = await getSettings();
  const count = duplicates.badge
    ? findDuplicates(await allTabs(), duplicates).reduce((n, g) => n + g.close.length, 0)
    : 0;
  await chrome.action.setBadgeText({ text: count ? String(count) : '' });
  await chrome.action.setBadgeBackgroundColor({ color: '#d97706' });
  await chrome.action.setTitle({ title: count ? t('badgeTitle', count) : t('extName') });
}

/** Discards idle tabs according to the settings; returns how many were discarded. */
export async function suspendIdleTabs(now = Date.now()): Promise<number> {
  const { suspend } = await getSettings();
  if (!suspend.enabled) return 0;
  let n = 0;
  for (const tab of await allTabs()) {
    if (!shouldSuspend(tab, suspend, now)) continue;
    try {
      await chrome.tabs.discard(tab.id);
      n++;
    } catch {
      // The tab may have closed or become active in the meantime.
    }
  }
  return n;
}

export async function saveCurrentSession(name: string): Promise<Session> {
  const windows = await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] });
  const session: Session = {
    id: crypto.randomUUID(),
    name: name.trim() || new Date().toLocaleString(),
    createdAt: Date.now(),
    windows: windows
      .map((w) =>
        (w.tabs ?? [])
          .filter((tab) => tab.url && /^(https?|file):/.test(tab.url))
          .map((tab) => ({ url: tab.url!, title: tab.title ?? tab.url!, pinned: tab.pinned })),
      )
      .filter((tabs) => tabs.length > 0),
  };
  await saveSessions([session, ...(await getSessions())]);
  return session;
}

export async function restoreSession(id: string): Promise<void> {
  const session = (await getSessions()).find((s) => s.id === id);
  if (!session) return;
  for (const tabs of session.windows) {
    const win = await chrome.windows.create({ url: tabs.map((tab) => tab.url), focused: true });
    // Re-pin tabs that were pinned; `windows.create` cannot do it directly.
    const created = win?.tabs ?? [];
    await Promise.all(
      tabs.map((tab, i) =>
        tab.pinned && created[i]?.id !== undefined ? chrome.tabs.update(created[i].id!, { pinned: true }) : null,
      ),
    );
  }
}

export async function deleteSession(id: string): Promise<void> {
  await saveSessions((await getSessions()).filter((s) => s.id !== id));
}

/** Adds the site of the given URL to the never-suspend list. */
export async function neverSuspend(url: string): Promise<void> {
  const host = hostOf(url);
  if (!host) return;
  const settings = await getSettings();
  if (!settings.suspend.allowList.includes(host)) {
    settings.suspend.allowList = [...settings.suspend.allowList, host];
    await saveSettings(settings);
  }
}
