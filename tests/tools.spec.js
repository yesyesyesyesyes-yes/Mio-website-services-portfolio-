/* Browser tests for the three developer tools.

   The pure logic is covered by tests/features.test.mjs; these cover what only a
   rendered page can show: the wiring between controls and logic, the states a
   visitor can get into, and the keyboard/clipboard paths. */

const { test, expect } = require('@playwright/test');

/* --------------------------------------------------------------------------
   JSON workbench
   -------------------------------------------------------------------------- */

test.describe('json workbench', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demos/json-workbench/');
  });

  test('formatting a document fills the output and the statistics', async ({ page }) => {
    await page.click('#sample');
    await expect(page.locator('#output')).toContainText('"project": "Mio portfolio"');
    await expect(page.locator('#stat-nodes')).not.toHaveText('0');
    await expect(page.locator('#copy')).toBeEnabled();
    await expect(page.locator('#download-json')).toBeEnabled();
  });

  test('a syntax error names the line and does not throw', async ({ page }) => {
    await page.fill('#input', '{\n  "a": 1,\n  "b": ,\n}');
    await page.click('#format');
    await expect(page.locator('#error')).toBeVisible();
    await expect(page.locator('#error-where')).toContainText('Line 3');
    await expect(page.locator('#copy')).toBeDisabled();
  });

  test('errors clear as soon as the document becomes valid', async ({ page }) => {
    await page.fill('#input', '{"a": }');
    await page.click('#format');
    await expect(page.locator('#error')).toBeVisible();
    await page.fill('#input', '{"a": 1}');
    await expect(page.locator('#error')).toBeHidden();
  });

  test('sort keys reorders siblings but not arrays', async ({ page }) => {
    await page.fill('#input', '{"b":[2,1],"a":1}');
    await page.check('#sort');
    await page.click('#format');
    const output = await page.locator('#output').textContent();
    expect(output.indexOf('"a"')).toBeLessThan(output.indexOf('"b"'));
    expect(output).toMatch(/\[\s*2,\s*1\s*\]/);
  });

  test('a path query reads a value and explains a miss', async ({ page }) => {
    await page.fill('#input', '{"items":[{"name":"one"},{"name":"two"}]}');
    await page.click('#format');
    await page.click('[data-view="query"]');
    await page.fill('#path', 'items[1].name');
    await page.click('#run-query');
    await expect(page.locator('#query-result')).toContainText('"two"');

    await page.fill('#path', 'items[5].name');
    await page.click('#run-query');
    await expect(page.locator('#query-result')).toContainText('Not found');
  });

  test('editing after formatting disables the stale copy button', async ({ page }) => {
    await page.fill('#input', '{"a":1}');
    await page.click('#format');
    await expect(page.locator('#copy')).toBeEnabled();
    await page.fill('#input', '{"a":2}');
    await expect(page.locator('#copy')).toBeDisabled();
    await expect(page.locator('#status')).toContainText('previous version');
  });

  test('CSV export is only offered for arrays', async ({ page }) => {
    await page.fill('#input', '{"a":1}');
    await page.click('#format');
    await expect(page.locator('#download-csv')).toBeDisabled();

    await page.fill('#input', '[{"a":1,"b":2},{"a":3}]');
    await page.click('#format');
    await expect(page.locator('#download-csv')).toBeEnabled();
  });

  test('the tree view builds nested groups', async ({ page }) => {
    await page.click('#sample');
    await page.click('[data-view="tree"]');
    await expect(page.locator('#tree details').first()).toBeVisible();
    await expect(page.locator('#tree summary').first()).toContainText('{');
  });

  test('unsafe integers are flagged after formatting', async ({ page }) => {
    await page.fill('#input', '{"id": 12345678901234567890}');
    await page.click('#format');
    await expect(page.locator('#status')).toContainText('safe integer range');
  });

  test('clearing resets the whole result pane', async ({ page }) => {
    await page.click('#sample');
    await page.click('#clear');
    await expect(page.locator('#output')).toContainText('Nothing formatted');
    await expect(page.locator('#copy')).toBeDisabled();
    await expect(page.locator('#stat-nodes')).toHaveText('0');
  });

  test('a huge document skips the tree instead of rendering it', async ({ page }) => {
    const rows = Array.from({ length: 1200 }, (_, index) => ({ id: index, nested: { a: 1, b: 2 } }));
    await page.fill('#input', JSON.stringify(rows));
    await page.click('#format');
    await page.click('[data-view="tree"]');
    await expect(page.locator('#tree')).toContainText('the tree is skipped');
  });
});

/* --------------------------------------------------------------------------
   Regex playground
   -------------------------------------------------------------------------- */

test.describe('regex playground', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demos/regex-playground/');
  });

  test('the starting example is already matched and highlighted', async ({ page }) => {
    await expect(page.locator('#match-count')).toContainText('2 matches');
    await expect(page.locator('#subject-view mark')).toHaveCount(2);
    await expect(page.locator('#matches li')).toHaveCount(2);
  });

  test('an invalid pattern reports the error and empties the list', async ({ page }) => {
    await page.fill('#pattern', '(');
    await expect(page.locator('#regex-error')).toBeVisible();
    await expect(page.locator('#matches li')).toHaveCount(0);
    await expect(page.locator('#match-count')).toHaveText('Pattern error');
  });

  test('capture groups are listed with their offsets', async ({ page }) => {
    await page.fill('#pattern', '(\\d{4})-(\\d{2})');
    await page.fill('#subject', '2026-12');
    await expect(page.locator('#matches .groups')).toContainText('$1');
    await expect(page.locator('#matches')).toContainText('2026');
    await expect(page.locator('#matches')).toContainText('0–6 (7 chars)');
  });

  test('a zero-length pattern terminates and says so', async ({ page }) => {
    await page.fill('#pattern', '\\b');
    await page.fill('#subject', 'one two three');
    await expect(page.locator('#match-count')).not.toHaveText('Pattern error');
    await expect(page.locator('#status')).toContainText('zero-length');
    // The highlight must not invent characters.
    await expect(page.locator('#subject-view')).toHaveText('one two three');
  });

  test('replacement honours the g flag', async ({ page }) => {
    await page.fill('#pattern', '(\\d{4})');
    await page.fill('#subject', '2026 and 2027');
    await page.fill('#replacement', '[$1]');
    await page.uncheck('#flag-g');
    await expect(page.locator('#replace-view')).toHaveText('[2026] and 2027');
    await page.check('#flag-g');
    await expect(page.locator('#replace-view')).toHaveText('[2026] and [2027]');
  });

  test('the literal-dollar button escapes the replacement', async ({ page }) => {
    await page.fill('#pattern', 'x');
    await page.fill('#subject', 'x');
    await page.fill('#replacement', '$1,299');
    await page.click('#escape-dollar');
    await expect(page.locator('#replacement')).toHaveValue('$$1,299');
  });

  test('a preset fills every field it owns', async ({ page }) => {
    await page.selectOption('#preset', 'date');
    await expect(page.locator('#pattern')).toHaveValue('(\\d{4})-(\\d{2})-(\\d{2})');
    await expect(page.locator('#replacement')).toHaveValue('$3/$2/$1');
    await expect(page.locator('#preset-note')).toBeVisible();
    await expect(page.locator('#flag-i')).not.toBeChecked();
  });

  test('the replacement can become the new subject', async ({ page }) => {
    await page.selectOption('#preset', 'date');
    await page.click('#use-replace');
    await expect(page.locator('#subject')).toHaveValue('Sprint 41 runs 30/11/2026 to 11/12/2026, review on 12/12/2026.');
  });
});

/* --------------------------------------------------------------------------
   Palette architect
   -------------------------------------------------------------------------- */

test.describe('palette architect', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demos/palette-architect/');
  });

  test('the first paint already has a palette and CSS export', async ({ page }) => {
    await expect(page.locator('#swatches .swatch')).toHaveCount(5);
    await expect(page.locator('#css')).toHaveValue(/--palette-1: #[0-9a-f]{6};/);
    await expect(page.locator('#ramp div')).toHaveCount(9);
  });

  test('a new base colour rebuilds the palette', async ({ page }) => {
    const first = await page.locator('#swatches b').first().textContent();
    await page.fill('#base-hex', '#22d3ee');
    await expect(page.locator('#swatches b').first()).not.toHaveText(first);
    await expect(page.locator('#base-picker')).toHaveValue('#22d3ee');
  });

  test('an unreadable colour is reported and the palette is kept', async ({ page }) => {
    await page.fill('#base-hex', 'not-a-colour');
    await expect(page.locator('#base-error')).toBeVisible();
    await expect(page.locator('#swatches .swatch')).toHaveCount(5);
  });

  test('the contrast checker uses the WCAG ratio', async ({ page }) => {
    await page.fill('#fg', '#767676');
    await page.fill('#bg', '#ffffff');
    await expect(page.locator('#ratio-value')).toHaveText('4.54:1');
    await expect(page.locator('#ratio-badge')).toHaveText('AA');

    await page.fill('#fg', '#cccccc');
    await expect(page.locator('#ratio-badge')).toHaveText('Fail');
  });

  test('swap exchanges the two colours', async ({ page }) => {
    await page.fill('#fg', '#111111');
    await page.fill('#bg', '#eeeeee');
    await page.click('#swap');
    await expect(page.locator('#fg')).toHaveValue('#eeeeee');
    await expect(page.locator('#bg')).toHaveValue('#111111');
  });

  test('each scheme produces its own five colours', async ({ page }) => {
    const analogous = await page.locator('#swatches b').allTextContents();
    await page.selectOption('#scheme', 'triadic');
    await expect(page.locator('#palette-label')).toContainText('Triadic');
    const triadic = await page.locator('#swatches b').allTextContents();
    expect(triadic).not.toEqual(analogous);
    await expect(page.locator('#scheme-note')).toContainText('120');
  });

  test('the swatch copy buttons name their colour', async ({ page }) => {
    const label = await page.locator('#swatches .copy').first().getAttribute('aria-label');
    expect(label).toMatch(/^Copy #[0-9a-f]{6}, swatch 1 of 5$/);
  });
});
