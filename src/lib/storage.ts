import type { SuspendPolicy } from './tabs.ts';
import type { NormalizeOptions } from './url.ts';

export interface Settings {
  suspend: SuspendPolicy;
  duplicates: NormalizeOptions & { badge: boolean };
}

export const DEFAULT_SETTINGS: Settings = {
  suspend: { enabled: false, afterMinutes: 30, allowList: ['mail.google.com', 'meet.google.com', 'web.whatsapp.com'] },
  duplicates: { ignoreHash: true, ignoreTracking: true, badge: true },
};

export interface SavedTab {
  url: string;
  title: string;
  pinned: boolean;
}

export interface Session {
  id: string;
  name: string;
  createdAt: number;
  windows: SavedTab[][];
}

export async function getSettings(): Promise<Settings> {
  const { settings } = await chrome.storage.sync.get('settings');
  const s = (settings ?? {}) as Partial<Settings>;
  return {
    suspend: { ...DEFAULT_SETTINGS.suspend, ...s.suspend },
    duplicates: { ...DEFAULT_SETTINGS.duplicates, ...s.duplicates },
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.sync.set({ settings });
}

// Sessions can be large, so they live in local storage (sync storage has small per-item limits).
export async function getSessions(): Promise<Session[]> {
  const { sessions } = await chrome.storage.local.get('sessions');
  return (sessions as Session[] | undefined) ?? [];
}

export async function saveSessions(sessions: Session[]): Promise<void> {
  await chrome.storage.local.set({ sessions });
}
