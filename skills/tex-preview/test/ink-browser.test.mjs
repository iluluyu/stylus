import assert from 'node:assert/strict';
import { appendFile, cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { startTexServer } from '../scripts/preview.mjs';

// Set to an installed Playwright entry point (e.g. skills/design/node_modules/playwright/index.mjs).
const playwright = process.env.TEX_PREVIEW_PLAYWRIGHT;
const browserTest = { skip: !playwright && 'Set TEX_PREVIEW_PLAYWRIGHT to run the Chromium smoke tests', timeout: 45000 };
const launch = process.env.TEX_PREVIEW_CHROMIUM ? { executablePath: process.env.TEX_PREVIEW_CHROMIUM } : { channel: 'chromium' };
const viewport = { width: 1320, height: 980 };

async function setup(t) {
  const { chromium } = await import(playwright);
  const scratch = await mkdtemp(join(tmpdir(), 'tex-ink-browser-'));
  const paper = join(scratch, 'paper');
  await cp(new URL('../examples/paper/', import.meta.url), paper, { recursive: true });
  const main = join(paper, 'main.tex');
  const server = await startTexServer(main, { state: join(scratch, 'state') });
  const cleanups = [];
  t.after(async () => {
    try {
      for (const cleanup of cleanups) await cleanup();
    } finally {
      await server.close();
      await rm(scratch, { recursive: true, force: true });
    }
  });
  return { chromium, scratch, main, server, cleanups };
}

test('the editable PDF is the only paper surface, including fullscreen and compact layouts', browserTest, async (t) => {
  const { chromium, server, cleanups } = await setup(t);
  const browser = await chromium.launch(launch);
  cleanups.push(() => browser.close());
  const page = await browser.newPage({ viewport });
  const pdf = page.locator('.pdfViewer .page[data-loaded] canvas').first();
  const source = page.locator('#source-pane');
  const response = page.waitForResponse(r => r.url().includes('/api/pdf?') && r.ok());
  await page.goto(server.url);
  assert.equal((await response).headers()['content-type'], 'application/pdf');
  await pdf.waitFor();
  assert.equal(await page.locator('iframe, embed, object, #pdf-mode').count(), 0);
  assert.equal(await page.getByRole('button', {name: /^(标记|PDF 批注)$/}).count(), 0);
  const left = await source.boundingBox(), paper = await pdf.boundingBox();
  assert.ok(paper.x >= left.x + left.width);
  assert.equal(left.y, 0, 'source starts behind the floating islands');
  assert.equal((await page.locator('#paper').boundingBox()).y, 0);
  const divider = page.locator('#divider');
  const split = await divider.boundingBox();
  await page.mouse.click(split.x + split.width / 2, 20);
  assert.ok(await divider.evaluate(d => d === document.activeElement),
    'clicking the gap between islands focuses the underlying splitter');
  assert.ok(await pdf.evaluate(c => c.width > 0 && c.height > 0));

  await page.locator('#pdf-fullscreen').press('Enter');
  await source.waitFor({ state: 'hidden' });
  await pdf.waitFor();
  await page.locator('#pdf-fullscreen').press('Enter');
  await source.waitFor();
  await page.setViewportSize({width: 390, height: 840});
  await pdf.waitFor();
  await page.locator('#toggle-source').press('Enter');
  await source.waitFor();
  await page.locator('#compact-pdf').press('Enter');
  await pdf.waitFor();
  assert.equal(page.context().pages().length, 1);
});

test('keep source SyncTeX, text selection, pencil, region and historical deletion in the split pane', browserTest, async (t) => {
  const { chromium, main, server, cleanups } = await setup(t);
  const browser = await chromium.launch(launch);
  cleanups.push(() => browser.close());
  const page = await browser.newPage({ viewport });
  const errors = [];
  const remote = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== server.url) remote.push(request.url());
  });
  await page.goto(server.url);
  const surface = page.locator('.pdfViewer .page[data-loaded]').first();
  await page.locator('#source-code .source-line').first().waitFor();
  await page.locator('.source-line[data-line="15"] .line-link').press('Enter');
  await page.locator('.review-mark.sync').waitFor();
  const inverse = page.waitForResponse((r) => r.url().includes('/api/inverse?'));
  await surface.locator('.textLayer').getByText(/We evaluate the same energy estimator/).dblclick();
  assert.ok((await (await inverse).json()).file);
  await page.locator('.source-line.selected').first().waitFor();
  await surface.locator('.textLayer span[role="presentation"]').first().evaluate((span) => {
    const range = document.createRange();
    range.selectNodeContents(span);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
  });
  await page.locator('#text-note').click();
  await page.locator('#note-form .note-quote').waitFor();
  await page.locator('#cancel-note').click();

  const pencil = async () => {
    await page.locator('#pen-note').click();
    await page.getByRole('menuitemradio', { name: /铅笔/ }).click();
    await page.locator('#pdf-scroll.inking').waitFor();
  };
  await pencil();
  const frame = await surface.boundingBox();
  const x = frame.x + 90, y = frame.y + 90;
  const cdp = await page.context().newCDPSession(page);
  const stylus = (type, dx, pressed) => cdp.send('Input.dispatchMouseEvent', {
    type, x: x + dx, y: y + dx / 2, pointerType: 'pen', button: type === 'mouseMoved' ? 'none' : 'left', buttons: pressed ? 1 : 0,
    clickCount: 1,
  });
  await stylus('mousePressed', 0, true);
  await stylus('mouseMoved', 30, true);
  await page.locator('.drawing-ink path[d]').waitFor();
  await page.keyboard.press('Escape');
  await stylus('mouseReleased', 30, false);
  assert.equal(await page.locator('#note-form').isVisible(), false);
  await pencil();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 25, y + 23, { steps: 8 });
  await page.locator('.drawing-ink path[d]').waitFor();
  await page.mouse.move(x + 60, y + 3, { steps: 8 });
  await page.mouse.up();
  await page.locator('#note-body').fill('Check this diagram');
  await page.locator('#finish-note').click();
  await page.locator('.note .note-body').getByText('Check this diagram', { exact: true }).waitFor();
  const savedInk = page.locator('.saved-ink .ink-link');
  await savedInk.waitFor();
  const before = await savedInk.getAttribute('d');
  await page.locator('#zoom-in').click();
  await page.waitForFunction((d) => {
    const path = document.querySelector('.saved-ink .ink-link');
    return path && path.getAttribute('d') !== d;
  }, before);
  const horizontal = await page.locator('#pdf-scroll').evaluate((scroll) => {
    const page = scroll.querySelector('.page');
    const margin = page.getBoundingClientRect().left - scroll.getBoundingClientRect().left + scroll.scrollLeft;
    scroll.scrollLeft = scroll.scrollWidth;
    return { margin, canReachRight: page.getBoundingClientRect().right <= scroll.getBoundingClientRect().right };
  });
  assert.ok(horizontal.margin >= 0 && horizontal.canReachRight);
  await page.reload();
  await savedInk.waitFor();
  assert.equal(await savedInk.getAttribute('d'), before);

  // Scroll restoration and the PDF text layer can settle after the SVG appears.
  // Click the actual stroked segment once it is visible and ready to receive input.
  await savedInk.scrollIntoViewIfNeeded();
  const position = await savedInk.evaluate((path) => {
    const point = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(path.getScreenCTM());
    const x = Math.round(point.x), y = Math.round(point.y);
    return { x, y, hit: document.elementFromPoint(x, y) === path };
  });
  assert.ok(position.hit, 'the visible stroke receives the click');
  await page.mouse.click(position.x, position.y);
  await page.locator('.note.active').waitFor();
  const [note] = await (await fetch(server.url + '/api/review')).json();
  await appendFile(main, '\n% smoke test: make a new build\n');
  const original = page.getByRole('button', { name: '原选区', exact: true });
  await original.waitFor();
  await original.press('Enter');
  await page.locator('#history').waitFor();
  assert.equal(await page.locator('#pen-note').isDisabled(), true);
  assert.equal(await savedInk.getAttribute('data-note-id'), note.id);
  await page.locator('#back-current').press('Enter');
  await page.locator('#history').waitFor({ state: 'hidden' });

  const deleteButton = page.getByRole('button', { name: '删除批注 / Delete', exact: true });
  await deleteButton.press('Enter');
  await page.keyboard.press('Escape');
  assert.equal((await (await fetch(server.url + '/api/review')).json()).length, 1);
  await deleteButton.press('Enter');
  await page.getByRole('button', { name: '确认删除 / Delete' }).press('Enter');
  await deleteButton.waitFor({ state: 'detached' });
  await page.reload();
  await surface.waitFor();
  assert.deepEqual(await (await fetch(server.url + '/api/review')).json(), []);

  // Region annotation operates on the same PDF surface.
  await page.locator('#box-note').press('Enter');
  await page.locator('#pdf-scroll.boxing').waitFor();
  await surface.waitFor();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 75, y + 30);
  await page.mouse.up();
  await page.locator('#note-body').fill('Legacy box');
  await page.locator('#finish-note').click();
  await page.locator('.note .note-body').getByText('Legacy box', { exact: true }).waitFor();
  const [box] = await (await fetch(server.url + '/api/review')).json();
  assert.equal(box.pdf.ink, undefined);
  assert.equal(box.pdf.rects.length, 1);
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
});
