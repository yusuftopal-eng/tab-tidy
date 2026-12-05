import { closeDuplicates, deleteSession, restoreSession, saveCurrentSession } from '../lib/actions.ts';
import { allTabs, t } from '../lib/chrome-tabs.ts';
import { searchTabs } from '../lib/search.ts';
import { getSessions, getSettings } from '../lib/storage.ts';
import { findDuplicates, type TabInfo } from '../lib/tabs.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const q = $<HTMLInputElement>('q');
const results = $<HTMLUListElement>('results');
let tabs: TabInfo[] = [];
let shown: TabInfo[] = [];
let selected = 0;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function status(msg: string) {
  $('status').textContent = msg;
}

function renderResults() {
  shown = searchTabs(tabs, q.value).slice(0, 50);
  selected = Math.min(selected, Math.max(0, shown.length - 1));
  results.replaceChildren(
    ...(shown.length
      ? shown.map((tab, i) => {
          // Only show favicons served over http(s); never load arbitrary schemes into the popup.
          const icon =
            tab.favIconUrl && /^https?:/.test(tab.favIconUrl)
              ? el('img', { src: tab.favIconUrl, alt: '' })
              : el('span', { className: 'fallback' });
          const li = el(
            'li',
            { role: 'option' },
            icon,
            el(
              'div',
              { className: 'tab-text' },
              el('div', { className: 'tab-title', textContent: tab.title }),
              el('div', { className: 'tab-url', textContent: tab.url }),
            ),
          );
          if (tab.discarded) li.append(el('span', { className: 'tag', textContent: t('tagSuspended') }));
          li.setAttribute('aria-selected', String(i === selected));
          li.addEventListener('click', () => activate(tab));
          return li;
        })
      : [el('li', { className: 'empty', textContent: t('noResults') })]),
  );
  results.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}

async function activate(tab: TabInfo) {
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
  window.close();
}

async function refreshTabs() {
  // The popup itself is a tab when opened as a page; never list the extension's own pages.
  tabs = (await allTabs()).filter((tab) => !tab.url.startsWith(location.origin));
  $('count').textContent = t('tabCount', tabs.length);
  const { duplicates } = await getSettings();
  const n = findDuplicates(tabs, duplicates).reduce((s, g) => s + g.close.length, 0);
  const btn = $<HTMLButtonElement>('dupes');
  btn.textContent = n ? t('closeDuplicates', n) : t('noDuplicates');
  btn.disabled = n === 0;
  renderResults();
}

async function renderSessions() {
  const sessions = await getSessions();
  const list = $<HTMLUListElement>('sessions');
  list.replaceChildren(
    ...(sessions.length
      ? sessions.map((s) => {
          const count = s.windows.reduce((n, w) => n + w.length, 0);
          const restore = el('button', { className: 'icon-btn', title: t('restore'), textContent: '↗' });
          restore.setAttribute('aria-label', `${t('restore')}: ${s.name}`);
          restore.addEventListener('click', () => void restoreSession(s.id));
          const del = el('button', { className: 'icon-btn danger', title: t('delete'), textContent: '✕' });
          del.setAttribute('aria-label', `${t('delete')}: ${s.name}`);
          del.addEventListener('click', async () => {
            await deleteSession(s.id);
            await renderSessions();
          });
          return el(
            'li',
            {},
            el('span', { className: 'name', textContent: s.name }),
            el('span', {
              className: 'muted',
              textContent: t('sessionMeta', count, new Date(s.createdAt).toLocaleDateString()),
            }),
            restore,
            del,
          );
        })
      : [el('li', { className: 'muted', textContent: t('noSessions') })]),
  );
}

q.placeholder = t('searchPlaceholder');
$('save').textContent = t('saveSession');
$('sessions-title').textContent = t('sessions');
$('options').textContent = t('settings');

q.addEventListener('input', () => {
  selected = 0;
  renderResults();
});
q.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    selected = (selected + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % Math.max(shown.length, 1);
    renderResults();
  } else if (e.key === 'Enter') {
    const tab = shown[selected];
    if (tab) void activate(tab);
  }
});
$('dupes').addEventListener('click', async () => {
  const n = await closeDuplicates();
  status(t('closedN', n));
  await refreshTabs();
});
$('save').addEventListener('click', async () => {
  const s = await saveCurrentSession(q.value || new Date().toLocaleString());
  status(t('savedSession', s.name));
  await renderSessions();
});
$('options').addEventListener('click', (e) => {
  e.preventDefault();
  void chrome.runtime.openOptionsPage();
});

void refreshTabs();
void renderSessions();
