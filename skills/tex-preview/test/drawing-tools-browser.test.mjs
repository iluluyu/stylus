import assert from 'node:assert/strict';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { startTexServer } from '../scripts/preview.mjs';

const playwright = process.env.TEX_PREVIEW_PLAYWRIGHT;

test('TeX drawing menu, cubic and freehand persistence, and guarded eraser sweeps', {
  skip: !playwright && 'Set TEX_PREVIEW_PLAYWRIGHT to run the Chromium smoke test', timeout: 45000,
}, async (t) => {
  const { chromium } = await import(playwright);
  const scratch = await mkdtemp(join(tmpdir(), 'tex-drawing-browser-'));
  await cp(new URL('../examples/paper/', import.meta.url), scratch, { recursive: true });
  const server = await startTexServer(join(scratch, 'main.tex'), { state: join(scratch, 'state') });
  t.after(async () => { await server.close(); await rm(scratch, { recursive: true, force: true }); });
  const browser = await chromium.launch(process.env.TEX_PREVIEW_CHROMIUM
    ? { executablePath: process.env.TEX_PREVIEW_CHROMIUM } : { channel: 'chromium' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1360, height: 980 } });
  const errors = [];
  const dialogs = [];
  let acceptErase = false;
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('dialog', async (dialog) => {
    dialogs.push(dialog.message());
    if (acceptErase) await dialog.accept();
    else await dialog.dismiss();
  });
  const notes = async () => (await fetch(server.url + '/api/review')).json();
  const submit = (path, data) => fetch(server.url + '/api/' + path, { method: 'POST', headers: {
    Origin: server.url, 'Content-Type': 'application/json',
  }, body: JSON.stringify(data) });
  const saved = (id) => page.locator(`.saved-ink .ink-link[data-note-id="${id}"]`);
  const mode = (name) => page.waitForFunction((text) => document.querySelector('#pen-note').textContent.includes(text), name);
  const hint = page.locator('#pen-hint');
  const form = page.locator('#note-form');
  const body = page.locator('#note-body');
  const finish = page.locator('#finish-note');
  const trigger = page.locator('#pen-note');
  const menu = page.getByRole('menu', { name: '绘图工具' });
  const surface = page.locator('.pdfViewer .page[data-loaded]').first();

  await page.goto(server.url);
  await trigger.click();
  await menu.waitFor();
  assert.equal(await trigger.getAttribute('aria-pressed'), 'false', 'opening the menu does not arm a tool');
  assert.deepEqual(await menu.getByRole('menuitemradio').evaluateAll((items) =>
    items.map((item) => item.getAttribute('aria-keyshortcuts'))), ['P', 'Shift+P', 'E']);
  await menu.getByRole('menuitemradio', { name: '钢笔', exact: true }).click();
  await hint.waitFor();
  await mode('钢笔');
  await surface.waitFor();
  const frame = await surface.boundingBox();
  const p = (x, y) => [frame.x + x, frame.y + y];
  const preview = page.locator('.drawing-ink path[d]');
  await page.mouse.click(...p(135, 126));
  await preview.waitFor({ state: 'attached' });
  await page.keyboard.press('Escape');
  await preview.waitFor({ state: 'detached' });
  assert.equal(await form.isVisible(), false);
  assert.deepEqual(await notes(), []);

  await page.keyboard.press('Shift+P');
  await mode('钢笔');
  await page.mouse.move(...p(135, 126));
  await page.mouse.down();
  await page.mouse.move(...p(135, 75), { steps: 4 });
  await page.mouse.up();
  await page.mouse.click(...p(345, 126));
  assert.ok((await preview.getAttribute('d')).split('L').length > 2, 'dragging a pen node creates a sampled curve');
  await page.keyboard.press('Enter');
  await form.waitFor();
  assert.equal(await finish.textContent(), '保存笔迹');
  await finish.click();
  await form.waitFor({ state: 'hidden' });
  await mode('钢笔'); // Explicit mark-only save returns to the same tool.
  const [pen] = await notes();
  assert.equal(pen.body, '');
  assert.equal(pen.pdf.inkTool, 'pen');
  assert.ok(pen.pdf.ink.length > 2);
  assert.equal(pen.pdf.ink[0][1], pen.pdf.ink.at(-1)[1]);
  assert.ok(pen.pdf.ink.some((point) => point[1] < pen.pdf.ink[0][1] - 2));
  const penPath = await saved(pen.id).getAttribute('d');

  await page.mouse.click(...p(130, 155));
  await page.mouse.dblclick(...p(325, 155));
  await form.waitFor();
  await page.locator('#cancel-note').click();
  await form.waitFor({ state: 'hidden' });
  assert.equal((await notes()).length, 1);

  await page.keyboard.press('p');
  await mode('铅笔');
  const freehand = async (y) => {
    await page.mouse.move(...p(135, y));
    await page.mouse.down();
    await page.mouse.move(...p(345, y), { steps: 10 });
    await page.mouse.up();
    await form.waitFor();
  };
  await freehand(175);
  assert.equal(await finish.textContent(), '保存笔迹');
  await finish.click();
  await form.waitFor({ state: 'hidden' });
  await mode('铅笔');
  const blank = (await notes()).find((note) => note.pdf.inkTool === 'pencil');
  assert.equal(blank.body, '');
  await freehand(225);
  await body.fill('Check the curve');
  assert.equal(await finish.textContent(), '完成');
  await finish.click();
  await page.locator('.note-body').getByText('Check the curve', { exact: true }).waitFor();
  await page.locator('#close-review').click();
  const labeled = (await notes()).find((note) => note.body === 'Check the curve');
  assert.equal(labeled.pdf.inkTool, 'pencil');
  const legacyResponse = await submit('review', { build: labeled.build, body: 'Existing freehand', pdf: {
    page: labeled.pdf.page, ink: labeled.pdf.ink.map(([x, y]) => [x, y + (labeled.pdf.ink[0][1] - blank.pdf.ink[0][1])]),
  } });
  assert.equal(legacyResponse.status, 201);
  const legacy = await legacyResponse.json();
  assert.equal((await submit('thread', { id: legacy.id, body: 'A reply to preserve without consent' })).status, 201);
  await saved(legacy.id).waitFor({ state: 'attached' });

  await page.keyboard.press('e');
  await mode('橡皮擦');
  await page.mouse.move(...p(235, 152));
  await page.mouse.down();
  await page.mouse.move(...p(235, 196));
  await page.mouse.up();
  await saved(blank.id).waitFor({ state: 'detached' });
  assert.deepEqual(dialogs, [], 'unlabeled strokes without replies erase silently');

  const start = p(235, 65);
  const end = p(235, 300);
  const sweep = async () => {
    await page.mouse.move(...start);
    await page.mouse.down();
    await page.mouse.move(...end);
  };
  await sweep();
  const opacity = (id) => saved(id).evaluate((path) => path.ownerSVGElement.style.opacity);
  assert.equal(await opacity(labeled.id), '0.25');
  assert.equal(await opacity(legacy.id), '0.25');
  assert.equal(await opacity(pen.id), '');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.equal(await opacity(labeled.id), '');
  assert.equal(await opacity(legacy.id), '');
  assert.deepEqual(dialogs, []);
  assert.equal((await notes()).length, 3);

  await page.keyboard.press('e');
  await mode('橡皮擦');
  await sweep();
  await page.mouse.up();
  assert.equal(dialogs.length, 1);
  assert.match(dialogs[0], /2 条带说明或回复/);
  assert.equal((await notes()).length, 3);
  acceptErase = true;
  await sweep();
  await page.mouse.up();
  await saved(legacy.id).waitFor({ state: 'detached' });
  const [remaining] = await notes();
  assert.equal(remaining.id, pen.id);
  assert.deepEqual(remaining.pdf.ink, pen.pdf.ink);
  assert.equal(dialogs.length, 2);

  await page.reload();
  await trigger.click();
  await menu.getByRole('menuitemradio', { name: '钢笔', exact: true }).click();
  assert.equal(await saved(pen.id).getAttribute('d'), penPath);
  assert.deepEqual(errors, []);
});
