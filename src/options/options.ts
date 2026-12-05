import { t } from '../lib/chrome-tabs.ts';
import { getSettings, saveSettings } from '../lib/storage.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const check = (id: string) => $<HTMLInputElement>(id);

const LABELS: Record<string, string> = {
  title: 'optionsTitle',
  'suspend-legend': 'suspendLegend',
  'suspend-enabled-label': 'suspendEnabled',
  'suspend-hint': 'suspendHint',
  'minutes-label': 'suspendAfter',
  'allow-label': 'allowList',
  'dup-legend': 'duplicatesLegend',
  'ignore-hash-label': 'ignoreHash',
  'ignore-tracking-label': 'ignoreTracking',
  'badge-label': 'showBadge',
  save: 'save',
};
for (const [id, key] of Object.entries(LABELS)) $(id).textContent = t(key);
document.title = t('optionsTitle');

async function load() {
  const s = await getSettings();
  check('suspend-enabled').checked = s.suspend.enabled;
  check('minutes').value = String(s.suspend.afterMinutes);
  $<HTMLTextAreaElement>('allow').value = s.suspend.allowList.join('\n');
  check('ignore-hash').checked = s.duplicates.ignoreHash;
  check('ignore-tracking').checked = s.duplicates.ignoreTracking;
  check('badge').checked = s.duplicates.badge;
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const minutes = Math.min(1440, Math.max(5, Number(check('minutes').value) || 30));
  await saveSettings({
    suspend: {
      enabled: check('suspend-enabled').checked,
      afterMinutes: minutes,
      allowList: $<HTMLTextAreaElement>('allow')
        .value.split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    },
    duplicates: {
      ignoreHash: check('ignore-hash').checked,
      ignoreTracking: check('ignore-tracking').checked,
      badge: check('badge').checked,
    },
  });
  check('minutes').value = String(minutes);
  $('saved').textContent = t('saved');
});

void load();
