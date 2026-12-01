import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { startTexServer } from '../scripts/preview.mjs';

const playwright = process.env.TEX_PREVIEW_PLAYWRIGHT;

test('source zoom reflows text and gutter without scaling PDF, toolbar or viewport', {
  skip: !playwright && 'Set TEX_PREVIEW_PLAYWRIGHT to run the Chromium zoom test', timeout: 45_000,
}, async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), 'tex-source-zoom-browser-'));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const entry = join(scratch, 'main.tex');
  const lines = Array.from({ length: 120 }, (_, i) => `% Source zoom fixture line ${i + 1}.` +
    (i % 3 ? '' : ' Longer comments wrap as the source type grows, independently of the PDF.'));
  await writeFile(entry, [...lines, '\\documentclass{article}', '\\begin{document}',
    'Source zoom test PDF.', '\\end{document}'].join('\n'));
  const server = await startTexServer(entry, { state: join(scratch, 'state') });
  t.after(() => server.close());
  const { chromium } = await import(playwright);
  const browser = await chromium.launch(process.env.TEX_PREVIEW_CHROMIUM
    ? { executablePath: process.env.TEX_PREVIEW_CHROMIUM } : { channel: 'chromium' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1360, height: 880 }, hasTouch: true, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(server.url);
  const source = page.locator('#source-code');
  const pdf = page.locator('.pdfViewer .page').first();
  await pdf.locator('canvas').first().waitFor();
  await source.locator('.source-line').first().waitFor();
  const metrics = () => page.evaluate(() => {
    const get = (selector) => document.querySelector(selector);
    const rect = (selector) => get(selector).getBoundingClientRect().toJSON();
    const font = (selector) => parseFloat(getComputedStyle(get(selector)).fontSize);
    const { width, height, scale } = visualViewport;
    return {
      type: { code: font('.source-line code'), gutter: font('.line-link'),
        row: rect('.source-line').height, gutterWidth: rect('.line-gutter').width },
      fixed: {
        toolbar: ['#workspace-toolbar', '#island-left', '#island-right', '#build', '#zoom-in']
          .map((selector) => [rect(selector), font(selector), getComputedStyle(get(selector)).transform]),
        viewport: [innerWidth, innerHeight, width, height, scale, devicePixelRatio],
        source: rect('#source-code'),
        pdf: [rect('#pdf-scroll'), rect('.pdfViewer .page'), get('#fit').value, get('#custom-zoom').textContent,
          get('#pdf-scroll').scrollLeft, get('#pdf-scroll').scrollTop],
      },
    };
  });
  const assertZoom = async (before, direction, name) => {
    const after = await metrics();
    for (const key of Object.keys(before.type)) {
      assert.ok(direction * (after.type[key] - before.type[key]) > 0, `${name}: ${key} should change`);
    }
    assert.deepEqual(after.fixed, before.fixed, `${name}: zoom leaked beyond source content`);
    return after;
  };
  const wheel = async (modifier, dy, x, y) => {
    await page.mouse.move(x, y);
    await page.keyboard.down(modifier);
    await page.mouse.wheel(0, dy);
    await page.keyboard.up(modifier);
  };
  const anchor = (x, y) => page.evaluate(({ x, y }) => {
    const row = document.elementFromPoint(x, y).closest('.source-line');
    const { top, height } = row.getBoundingClientRect();
    return { line: row.dataset.line, fraction: (y - top) / height, height };
  }, { x, y });

  assert.ok(await page.evaluate(() => document.activeElement === document.body));
  await page.keyboard.press('0');
  const initial = await metrics();
  assert.equal(initial.fixed.pdf[3], '100%');
  const box = initial.fixed.source;
  const x = Math.round(box.left + box.width / 2), y = Math.round(box.top + box.height / 2);
  // Plain wheel scrolls as usual; moving over source does not change keyboard focus.
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, 320);
  await page.waitForFunction(() => document.querySelector('#source-code').scrollTop >= 300);
  assert.deepEqual(await metrics(), initial);
  const beforeAnchor = await anchor(x, y);
  await wheel('Control', -120, x, y);
  const enlarged = await assertZoom(initial, 1, 'Ctrl-wheel');
  const afterAnchor = await anchor(x, y);
  assert.equal(afterAnchor.line, beforeAnchor.line);
  assert.ok(Math.abs(afterAnchor.fraction - beforeAnchor.fraction) * afterAnchor.height <= 2, 'cursor anchor drifted');
  await wheel('Meta', 120, x, y);
  await assertZoom(enlarged, -1, 'Cmd-wheel');
  assert.deepEqual(await metrics(), initial);

  const line = source.locator('.source-line[data-line="30"] code');
  await line.scrollIntoViewIfNeeded();
  const code = await line.boundingBox();
  const textY = code.y + 11;
  await page.mouse.move(code.x + 7, textY);
  await page.mouse.down();
  await page.mouse.move(code.x + 125, textY, { steps: 8 });
  await page.mouse.up();
  const selection = await page.evaluate(() => getSelection().toString());
  assert.ok(selection.includes('Source zoom'), 'source drag still selects text');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'source-code');
  await page.keyboard.press('Control+Equal');
  await assertZoom(initial, 1, 'source-focused Ctrl+=');
  assert.equal(await page.evaluate(() => getSelection().toString()), selection);
  await page.keyboard.press('Meta+0');
  assert.deepEqual(await metrics(), initial);

  await source.evaluate((node) => node.blur());
  await page.keyboard.press('Control+Equal');
  const body = await metrics();
  assert.equal(body.fixed.pdf[3], '110%', 'body shortcuts still target PDF');
  assert.deepEqual(body.type, initial.type);

  await page.setViewportSize({ width: 390, height: 780 });
  await page.locator('#toggle-source').click();
  await page.locator('#paper').waitFor({ state: 'hidden' });
  await source.focus();
  const narrow = await metrics();
  assert.equal(narrow.fixed.pdf[1].width, 0);
  await page.keyboard.press('+');
  await assertZoom(narrow, 1, 'source-only keyboard zoom');
  await page.keyboard.press('-');
  await page.keyboard.press('0');
  assert.deepEqual(await metrics(), narrow);

  const touchX = Math.round(narrow.fixed.source.left + narrow.fixed.source.width / 2);
  const touchY = Math.round(narrow.fixed.source.top + narrow.fixed.source.height / 2);
  await wheel('Control', -120, touchX, touchY);
  const narrowWheel = await assertZoom(narrow, 1, 'source-only Ctrl-wheel');
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, distance) => cdp.send('Input.dispatchTouchEvent', { type,
    touchPoints: distance ? [-1, 1].map((side, id) => ({ x: touchX + side * distance, y: touchY, id })) : [],
  });
  await touch('touchStart', 48);
  await touch('touchMove', 60);
  await touch('touchEnd', 0);
  await assertZoom(narrowWheel, 1, 'source-only two-finger pinch');
  assert.deepEqual(errors, []);
});
