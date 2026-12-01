import assert from 'node:assert/strict';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { startTexServer } from '../scripts/preview.mjs';

const playwright = process.env.TEX_PREVIEW_PLAYWRIGHT;

test('PDF zoom keeps chrome fixed, redraws at device resolution, and anchors local gestures', {
  skip: !playwright && 'Set TEX_PREVIEW_PLAYWRIGHT to run the Chromium zoom test', timeout: 45000,
}, async (t) => {
  const { chromium } = await import(playwright);
  const scratch = await mkdtemp(join(tmpdir(), 'tex-zoom-browser-'));
  await cp(new URL('../examples/paper/', import.meta.url), scratch, { recursive: true });
  const server = await startTexServer(join(scratch, 'main.tex'), { state: join(scratch, 'state') });
  t.after(async () => { await server.close(); await rm(scratch, { recursive: true, force: true }); });
  const browser = await chromium.launch(process.env.TEX_PREVIEW_CHROMIUM
    ? { executablePath: process.env.TEX_PREVIEW_CHROMIUM } : { channel: 'chromium' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1360, height: 980 }, deviceScaleFactor: 2, hasTouch: true });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(server.url);

  const surface = page.locator('.pdfViewer .page').first();
  const scroll = page.locator('#pdf-scroll');
  const fit = page.locator('#fit');
  const scaleLabel = page.locator('#custom-zoom');
  const scale = async () => Number.parseInt(await scaleLabel.textContent(), 10);
  const dimensions = () => page.evaluate(() => ({
    chrome: ['#workspace-toolbar', '#island-left', '#island-right', '#pen-note', '#zoom-in', '#source-code'].map((selector) => {
      const { width, height } = document.querySelector(selector).getBoundingClientRect();
      return [width, height];
    }),
    viewport: [innerWidth, innerHeight, visualViewport.scale, devicePixelRatio],
  }));
  const waitForCanvas = (previous) => page.waitForFunction((oldCanvas) => {
    const canvas = document.querySelector('.page[data-loaded] .canvasWrapper canvas:not(.detailCanvas)');
    return canvas && canvas !== oldCanvas && canvas.width >= canvas.getBoundingClientRect().width * (devicePixelRatio - 0.02);
  }, previous);

  await surface.locator('canvas').first().waitFor();
  assert.ok(await page.evaluate(() => document.activeElement === document.body), 'fresh page starts with body focus');
  const initialChrome = await dimensions();
  for (const [key, expected] of [['0', 100], ['+', 110], ['-', 100], ['Control+Equal', 110], ['Meta+0', 100]]) {
    await page.keyboard.press(key);
    assert.equal(await scale(), expected, `body focus: ${key}`);
  }
  assert.deepEqual(await dimensions(), initialChrome);
  await fit.selectOption('page-fit');
  assert.ok(await surface.evaluate((node) => node.offsetHeight < document.querySelector('#pdf-scroll').clientHeight));
  await fit.selectOption('page-width');
  assert.ok(await surface.evaluate((node) => Math.abs(node.offsetWidth - document.querySelector('#pdf-scroll').clientWidth) <= 24));
  await fit.selectOption('page-actual');
  assert.equal(await scale(), 100);
  await waitForCanvas(null);
  const chrome = await dimensions();
  const canvas = surface.locator('.canvasWrapper canvas').first();
  const original = await canvas.elementHandle();
  const originalWidth = await original.evaluate((node) => node.width);
  await page.locator('#zoom-in').click();
  assert.equal(await scale(), 110);
  await waitForCanvas(original);
  const raster = await canvas.evaluate((node) => {
    const { width, height } = node.getBoundingClientRect();
    const pixels = node.getContext('2d').getImageData(0, 0, node.width, node.height).data;
    let ink = 0;
    for (let i = 0; i < pixels.length; i += 4 * 251) if (pixels[i + 3] > 0 && pixels[i] < 120) ink++;
    return { width, height, pixelsWide: node.width, pixelsHigh: node.height, ink };
  });
  assert.ok(raster.pixelsWide > originalWidth, 'PDF.js replaced the bitmap at the new scale');
  assert.ok(Math.abs(raster.pixelsWide / raster.width - 2) < 0.02);
  assert.ok(Math.abs(raster.pixelsHigh / raster.height - 2) < 0.02);
  assert.ok(raster.ink > 10, 'backing canvas contains rendered PDF content');
  assert.deepEqual(await dimensions(), chrome, 'document zoom leaves toolbar, source, and browser scale unchanged');

  await page.locator('#zoom-out').click();
  assert.equal(await scale(), 100);
  await scroll.evaluate((node) => { node.scrollTop = 168; node.scrollLeft = 65; });
  const viewport = await scroll.boundingBox();
  const at = [Math.round(viewport.x + viewport.width * 0.65), Math.round(viewport.y + viewport.height * 0.38)];
  const pagePoint = async () => {
    const box = await surface.boundingBox();
    return [(at[0] - box.x) / box.width, (at[1] - box.y) / box.height, box.width, box.height];
  };
  const assertAnchor = async (before) => {
    const after = await pagePoint();
    assert.ok(Math.abs(after[0] - before[0]) * after[2] <= 2, `horizontal cursor anchor drifted: ${before[0]} → ${after[0]}`);
    assert.ok(Math.abs(after[1] - before[1]) * after[3] <= 2, `vertical cursor anchor drifted: ${before[1]} → ${after[1]}`);
  };
  await page.mouse.move(...at);
  const oldBitmap = await canvas.elementHandle();
  const anchor = await pagePoint();
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -120);
  await page.keyboard.up('Control');
  await page.waitForFunction(() => document.querySelector('#custom-zoom').textContent === '125%');
  await assertAnchor(anchor);
  await waitForCanvas(oldBitmap);
  assert.deepEqual(await dimensions(), chrome);

  const beforeScroll = await scroll.evaluate((node) => node.scrollTop);
  await page.mouse.wheel(0, 80);
  await page.waitForFunction((top) => document.querySelector('#pdf-scroll').scrollTop > top, beforeScroll);
  assert.equal(await scale(), 125, 'unmodified wheel scrolls without zooming');

  await scroll.focus();
  for (const [key, expected] of [['+', 138], ['-', 125], ['0', 100],
    ['Control+Equal', 110], ['Meta+Minus', 100], ['Meta+Equal', 110], ['Control+0', 100]]) {
    await page.keyboard.press(key);
    assert.equal(await scale(), expected, key);
  }

  const dispatch = (selector, type, properties) => page.locator(selector).evaluate((node, { type, properties }) =>
    node.dispatchEvent(new (type === 'wheel' ? WheelEvent : KeyboardEvent)(type, {
      bubbles: true, cancelable: true, ...properties,
    })), { type, properties });
  await page.evaluate(() => {
    const button = document.createElement('button');
    button.id = 'outside-workspace';
    button.hidden = true;
    document.body.append(button);
  });
  for (const target of ['#page', '#fit', '#note-body', '#outside-workspace']) {
    assert.equal(await dispatch(target, 'keydown', { key: '+', ctrlKey: true }), true, target);
    assert.equal(await dispatch(target, 'wheel', { deltaY: -100, ctrlKey: true }), true, target);
  }
  const dialog = page.locator('#delete-dialog');
  await dialog.evaluate((node) => node.showModal());
  assert.equal(await dispatch('#cancel-delete', 'keydown', { key: '+', ctrlKey: true }), true);
  await dialog.evaluate((node) => node.close());
  assert.equal(await scale(), 100);

  // A real two-finger touch gesture scales around its midpoint without zooming the browser.
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, distance) => cdp.send('Input.dispatchTouchEvent', { type,
    touchPoints: distance ? [-1, 1].map((side, i) => ({ x: at[0] + side * distance, y: at[1], id: i })) : [],
  });
  const touchAnchor = await pagePoint();
  await touch('touchStart', 48);
  await touch('touchMove', 60);
  await touch('touchEnd', 0);
  assert.equal(await scale(), 125);
  await assertAnchor(touchAnchor);
  assert.deepEqual(await dimensions(), chrome);

  // Many wheel ticks stop exactly at the zoom bounds, with no browser fallback.
  const wheelBurst = async (deltaY, count) => scroll.evaluate((node, { deltaY, count, at }) => {
    for (let i = 0; i < count; i++) node.dispatchEvent(new WheelEvent('wheel', {
      clientX: at[0], clientY: at[1], deltaY, metaKey: true, bubbles: true, cancelable: true,
    }));
  }, { deltaY, count, at });
  await wheelBurst(-120, 30);
  assert.equal(await scale(), 1000);
  await wheelBurst(120, 50);
  assert.equal(await scale(), 10);
  await scroll.focus();
  await page.keyboard.press('Meta+0');
  assert.equal(await scale(), 100);
  assert.deepEqual(await dimensions(), chrome);
  assert.deepEqual(errors, []);
});
