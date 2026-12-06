/* Browser tests for the music library.

   A stub Audio object replaces HTMLAudioElement so the transport wiring can be
   checked deterministically: which URL the page asks the browser to play, how
   the controls respond, and what an audio error looks like. Actual decoding of
   a Wikimedia Commons file is not attempted here; it depends on the network and
   on the source host, and is reported separately from this suite. */

const { test, expect } = require('@playwright/test');

const MOVEMENTS = 21;
const SKETCHES = 9;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    class FakeAudio extends EventTarget {
      constructor() {
        super();
        this._src = '';
        this.currentTime = 0;
        this.duration = NaN;
        this.volume = 1;
        this.paused = true;
        window.__audio = this;
      }
      get src() { return this._src; }
      set src(value) { this._src = value; }
      play() {
        this.paused = false;
        setTimeout(() => {
          this.duration = 300;
          this.dispatchEvent(new Event('loadedmetadata'));
          this.dispatchEvent(new Event('playing'));
        }, 0);
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
        return Promise.resolve();
      }
    }
    window.Audio = FakeAudio;
  });
  await page.goto('/demos/music/');
});

test('renders every recorded movement and sketch as its own row', async ({ page }) => {
  await expect(page.locator('.movements [data-play^="c:"]')).toHaveCount(MOVEMENTS);
  await expect(page.locator('.movements [data-play^="s:"]')).toHaveCount(SKETCHES);
  await expect(page.locator('.work')).toHaveCount(8); // 7 concertos + the sketch group
  await expect(page.locator('#count')).toHaveText(`${MOVEMENTS + SKETCHES} tracks`);
});

test('shows real licence, performer and source details per work', async ({ page }) => {
  const liszt = page.locator('[data-work="liszt-1"]');
  await expect(liszt.locator('.eyebrow')).toHaveText('Franz Liszt');
  await expect(liszt.locator('.performers')).toContainText('Artur Rubinstein');
  await expect(liszt.locator('.performers')).toContainText('Dallas Symphony Orchestra');
  await expect(liszt.locator('.chip--lic')).toHaveText('Public domain');
  await expect(liszt.locator('.chip:not(.chip--lic)')).toHaveAttribute('href', /commons\.wikimedia\.org/);

  const rachmaninoff = page.locator('[data-work="rachmaninoff-2"]');
  await expect(rachmaninoff.locator('.performers')).toContainText('not stated');
});

test('the composer filter narrows the list and keeps the state in aria-current', async ({ page }) => {
  await page.click('[data-composer="Frédéric Chopin"]');
  await expect(page.locator('.work')).toHaveCount(1);
  await expect(page.locator('[data-work="chopin-2"]')).toBeVisible();
  await expect(page.locator('[data-composer="Frédéric Chopin"]')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#listHeading')).toHaveText('Frédéric Chopin');
});

test('search matches movement titles and offers a way out of an empty result', async ({ page }) => {
  await page.fill('#q', 'larghetto');
  await expect(page.locator('[data-work="chopin-2"]')).toBeVisible();
  await expect(page.locator('[data-work="mozart-27"]')).toBeVisible();
  await expect(page.locator('[data-work="liszt-1"]')).toHaveCount(0);

  await page.fill('#q', 'zzzz');
  await expect(page.locator('#empty')).toBeVisible();
  await page.click('#clear');
  await expect(page.locator('#empty')).toBeHidden();
  await expect(page.locator('[data-work]')).toHaveCount(8);
});

test('playing a movement asks the browser for that Commons file', async ({ page }) => {
  await page.click('[data-play="c:liszt-1:i"]');
  await expect(page.locator('#player')).toHaveClass(/is-playing/);
  await expect(page.locator('#nowTitle')).toHaveText('I. Allegro maestoso');
  await expect(page.locator('#nowMeta')).toContainText('Franz Liszt');
  await expect(page.locator('#toggle')).toHaveAttribute('aria-pressed', 'true');
  const src = await page.evaluate(() => window.__audio.src);
  expect(src).toContain('upload.wikimedia.org');
  expect(src).toContain('Liszt');
  expect(src.endsWith('.ogg')).toBe(true);
});

test('pause and resume go through the same element', async ({ page }) => {
  await page.click('[data-play="c:liszt-1:i"]');
  await expect(page.locator('#player')).toHaveClass(/is-playing/);
  await page.click('#toggle');
  await expect(page.locator('#toggle')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => window.__audio.paused)).toBe(true);
  await page.click('#toggle');
  await expect(page.locator('#toggle')).toHaveAttribute('aria-pressed', 'true');
});

test('an audio error is shown with a link to the source file', async ({ page }) => {
  await page.click('[data-play="c:rachmaninoff-2:i"]');
  await page.evaluate(() => window.__audio.dispatchEvent(new Event('error')));
  await expect(page.locator('#notice')).toBeVisible();
  await expect(page.locator('#noticeText')).toContainText('could not be loaded');
  await expect(page.locator('#noticeLink')).toHaveAttribute('href', /commons\.wikimedia\.org\/wiki\/File:/);
  await expect(page.locator('#status')).toHaveText('Recording unavailable');
});

test('next plays the following movement in the visible list', async ({ page }) => {
  await page.click('[data-play="c:liszt-1:ii"]');
  await page.click('#next');
  await expect(page.locator('#nowTitle')).toHaveText('III. Allegretto vivace — Allegro animato');
  await page.click('#prev');
  await expect(page.locator('#nowTitle')).toHaveText('II. Quasi adagio');
});

test('play work starts the first movement and pauses on a second press', async ({ page }) => {
  await page.click('[data-play-work="grieg"]');
  await expect(page.locator('#nowTitle')).toHaveText('I. Allegro molto moderato');
  await expect(page.locator('[data-play-work="grieg"]')).toHaveText('Pause work');
  await page.click('[data-play-work="grieg"]');
  await expect(page.locator('#toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('up next lists what follows and can be started directly', async ({ page }) => {
  await page.click('[data-play="c:liszt-1:i"]');
  const first = page.locator('#queue li button').first();
  await expect(first).toContainText('II. Quasi adagio');
  await first.click();
  await expect(page.locator('#nowTitle')).toHaveText('II. Quasi adagio');
});

test('a studio sketch plays through the synthesised engine, not a file', async ({ page }) => {
  await page.click('[data-play="s:t1"]');
  await expect(page.locator('#player')).toHaveClass(/is-playing/);
  await expect(page.locator('#nowTitle')).toHaveText('Slow Signal');
  expect(await page.evaluate(() => window.__audio.src)).toBe('');
  await expect(page.locator('#duration')).toHaveText('0:11');
});

test('keyboard: slash focuses search and space toggles playback', async ({ page }) => {
  await page.keyboard.press('/');
  await expect(page.locator('#q')).toBeFocused();
  await page.keyboard.press('Escape');
  await page.locator('body').click({ position: { x: 4, y: 4 } });
  await page.keyboard.press('Space');
  await expect(page.locator('#player')).toHaveClass(/is-playing/);
  await page.keyboard.press('Space');
  await expect(page.locator('#player')).not.toHaveClass(/is-playing/);
});

test('space on a focused row button activates it once, not twice', async ({ page }) => {
  await page.locator('[data-play="c:liszt-1:i"]').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#nowTitle')).toHaveText('I. Allegro maestoso');
});

test('recording credits list every licence and link to the file pages', async ({ page }) => {
  await page.click('summary:has-text("Recording credits")');
  await expect(page.locator('#credits > li')).toHaveCount(7);
  await expect(page.locator('#credits a')).toHaveCount(MOVEMENTS);
  await expect(page.locator('#elsewhere li')).toHaveCount(8);
  await expect(page.locator('#elsewhere a').first()).toHaveAttribute('href', /^https:\/\/archive\.org\/search\?query=/);
});
