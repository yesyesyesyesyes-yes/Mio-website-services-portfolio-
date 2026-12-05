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

const DEMOS = [
  'bookstore',
  'cafe',
  'courses',
  'event',
  'expenses',
  'json-workbench',
  'music',
  'palette-architect',
  'regex-playground',
  'recipes',
  'school',
  'store',
  'tasks',
  'weather',
];

const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'Arabic' },
  { code: 'de', label: 'German' },
  { code: 'es', label: 'Spanish' },
  { code: 'fil', label: 'Filipino' },
  { code: 'fr', label: 'French' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ru', label: 'Russian' },
];

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
];

const SCREENSHOT_DIR = path.join('test-results', 'screenshots');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

/* Reveals are opacity transitions. axe measures the colour it samples, so a
   scan taken mid-fade sees a blend of the text colour and the background and
   reports a contrast failure that does not exist once the page has settled.
   Waiting for the final state keeps the assertions strict — the colours
   checked are the real ones — without the flaky result. */
async function settle(page) {
  // Walk the page first: content below the fold is opacity 0 until its
  // IntersectionObserver fires, and axe skips what it cannot see. Scrolling
  // reveals the whole document so the scan covers it, not just the first
  // viewport.
  await page.evaluate(async () => {
    const step = Math.max(200, Math.round(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    window.scrollTo(0, 0);
  });

  // Wait for the observer to mark everything revealed...
  await page
    .waitForFunction(
      () => [...document.querySelectorAll('.reveal')].every((el) => el.classList.contains('is-inview')),
      null,
      { timeout: 3_000, polling: 100 }
    )
    .catch(() => {
      /* no reveals on this page, or reduced motion removed them */
    });

  // ...then switch off transitions and animations. A scan taken while an
  // opacity or colour transition is still running samples a blend of the text
  // and background and reports a contrast failure that never exists on the
  // settled page. Removing the transition makes the final state immediate, so
  // the colours checked are the real ones and the run is deterministic.
  await page.addStyleTag({
    content:
      '*,*::before,*::after{transition:none!important;animation:none!important;animation-delay:0s!important}',
  });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  );
}

async function scan(page) {
  return new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
    .analyze();
}

function reportSerious(violations, label) {
  const serious = violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious'
  );

  if (serious.length) {
    console.log(
      JSON.stringify(
        serious.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.map((node) => ({
            target: node.target.join(' '),
            message: (node.failureSummary || '').split('\n').slice(-1)[0],
          })),
        })),
        null,
        2
      )
    );
  }

  expect(serious, `${label}: ${serious.length} serious a11y violation(s)`).toEqual([]);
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
        await settle(page);

        const results = await scan(page);
        reportSerious(results.violations, `${pg.name}/${lang.code}/${vp.name}`);

        ensureDir(SCREENSHOT_DIR);
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `${pg.name}-${lang.code}-${vp.name}.png`),
          fullPage: true,
        });
      });
    }
  }
}

/* The demos are separate documents with their own markup and CSS, so they get
   their own scans. English only: the demos are not translated. */
for (const demo of DEMOS) {
  for (const vp of VIEWPORTS) {
    test(`demo ${demo} @${vp.name} — axe WCAG 2.2 AA`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`/demos/${demo}/`);
      await settle(page);

      const results = await scan(page);
      reportSerious(results.violations, `demo ${demo}/${vp.name}`);

      ensureDir(SCREENSHOT_DIR);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `demo-${demo}-${vp.name}.png`),
        fullPage: true,
      });
    });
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
