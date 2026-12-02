const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const fs = require('fs');
const path = require('path');

const PAGES = [
  { name: 'home', path: '/' },
  { name: 'about', path: '/about.html' },
  { name: 'projects', path: '/projects.html' },
  { name: 'services', path: '/services.html' },
  { name: 'contact', path: '/contact.html' },
];

const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'Arabic' },
];

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
];

const SCREENSHOT_DIR = path.join('test-results', 'screenshots');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

for (const pg of PAGES) {
  for (const lang of LANGS) {
    for (const vp of VIEWPORTS) {
      test(`${pg.name} [${lang.code}] @${vp.name} — axe WCAG 2.2 AA`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });

        await page.addInitScript((code) => {
          if (code === 'en') localStorage.removeItem('mio-language');
          else localStorage.setItem('mio-language', code);
        }, lang.code);

        await page.goto(pg.path);
        await page.waitForFunction(() => document.documentElement.lang !== '');

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
          .analyze();

        const serious = results.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious'
        );

        if (serious.length) {
          console.log(JSON.stringify(serious.map((v) => ({
            id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length,
          })), null, 2));
        }

        expect(
          serious,
          `${pg.name}/${lang.code}/${vp.name}: ${serious.length} serious a11y violation(s)`
        ).toEqual([]);

        ensureDir(SCREENSHOT_DIR);
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `${pg.name}-${lang.code}-${vp.name}.png`),
          fullPage: true,
        });
      });
    }
  }
}

test('language switch persists across reload', async ({ page }) => {
  await page.goto('/');
  const select = page.locator('#langSelect');
  await select.selectOption('ar');
  await page.waitForFunction(() => document.documentElement.lang === 'ar');
  await page.reload();
  await page.waitForFunction(() => document.documentElement.lang !== '');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('ar');
  expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');
});
