import { closeDuplicates, neverSuspend, suspendIdleTabs, updateBadge } from './lib/actions.ts';
import { t } from './lib/chrome-tabs.ts';

const MENU_ID = 'never-suspend-site';

chrome.runtime.onInstalled.addListener(() => {
  void chrome.alarms.create('suspend', { periodInMinutes: 1 });
  chrome.contextMenus.create({ id: MENU_ID, title: t('menuNeverSuspend'), contexts: ['page', 'action'] });
  void updateBadge();
});

chrome.runtime.onStartup.addListener(() => void updateBadge());

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'suspend') void suspendIdleTabs();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const url = info.pageUrl ?? tab?.url;
  if (info.menuItemId === MENU_ID && url) void neverSuspend(url);
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'close-duplicates') void closeDuplicates();
});

// Keep the duplicate badge current. Tab events come in bursts (e.g. restoring a window), so debounce.
let timer: ReturnType<typeof setTimeout> | undefined;
const refresh = () => {
  clearTimeout(timer);
  timer = setTimeout(() => void updateBadge(), 300);
};
chrome.tabs.onCreated.addListener(refresh);
chrome.tabs.onRemoved.addListener(refresh);
chrome.tabs.onUpdated.addListener((_id, change) => {
  if (change.url) refresh();
});
chrome.storage.onChanged.addListener(refresh);
