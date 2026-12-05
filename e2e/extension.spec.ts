import { resolve } from 'node:path';

import { chromium, expect, test, type BrowserContext } from '@playwright/test';

// Loads the built extension into a real Chromium profile and drives its popup like a user would.
let context: BrowserContext;
let extensionId: string;

test.beforeAll(async () => {
  const dist = resolve(import.meta.dirname, '../dist');
  context = await chromium.launchPersistentContext('', {
    headless: true,
    args: ['--headless=new', `--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--lang=tr'],
    env: { ...process.env, LANGUAGE: 'tr', LANG: 'tr_TR.UTF-8' }, // chrome.i18n follows the UI language
    // Extensions need full Chromium (the default headless shell cannot load them).
    ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : { channel: 'chromium' }),
  });
  // No network in tests: serve example.com locally.
  await context.route('https://example.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<title>Example Domain</title><h1>Example</h1>',
    }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  extensionId = new URL(worker.url()).host;
});

test.afterAll(() => context?.close());

test('finds tabs, closes duplicates and saves a session', async () => {
  const pages = [
    'data:text/html,<title>Tarif: mercimek çorbası</title>',
    'https://example.com/?utm_source=x',
    'https://example.com/#top',
    'https://example.com/',
  ];
  for (const url of pages) await (await context.newPage()).goto(url).catch(() => {});

  const popup = await context.newPage();
  await popup.setViewportSize({ width: 380, height: 560 });
  await popup.goto(`chrome-extension://${extensionId}/src/popup/index.html`);

  const dupes = popup.locator('#dupes');
  await expect(dupes).toHaveText(/Tekrarları kapat \(2\)/);

  await popup.locator('#q').fill('example');
  await expect(popup.locator('#results li').first()).toContainText('example.com');

  await popup.screenshot({ path: 'docs/popup.png' });

  await dupes.click();
  await expect(popup.locator('#status')).toHaveText('2 sekme kapatıldı');
  await expect(dupes).toBeDisabled();
  const open = context
    .pages()
    .map((p) => p.url())
    .filter((u) => u.includes('example.com'));
  expect(open).toHaveLength(1);

  await popup.locator('#q').fill('Haftalık okuma listesi');
  await popup.locator('#save').click();
  await expect(popup.locator('#sessions li').first()).toContainText('Haftalık okuma listesi');
});

test('options page saves settings', async () => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 700, height: 640 });
  await page.goto(`chrome-extension://${extensionId}/src/options/index.html`);
  await expect(page.locator('h1')).toHaveText('Tab Tidy ayarları');
  await page.locator('#suspend-enabled').check();
  await page.locator('#minutes').fill('45');
  await page.locator('#save').click();
  await expect(page.locator('#saved')).toHaveText('Kaydedildi');
  await page.reload();
  await expect(page.locator('#suspend-enabled')).toBeChecked();
  await expect(page.locator('#minutes')).toHaveValue('45');
  await page.screenshot({ path: 'docs/options.png' });
});
