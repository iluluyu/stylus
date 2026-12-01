import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import * as tex from '../web/drawing-tools.js';
import * as texEraser from '../web/ink-eraser.js';

const texAssets = new URL('../web/', import.meta.url);
const markdownAssets = new URL('../../markdown-preview/scripts/', import.meta.url);
const designAssets = new URL('../../design/scripts/editor/assets/', import.meta.url);
const readAsset = (dir, name) => readFile(new URL(name, dir));

test('preview modules stay byte-identical and the eraser remains a verbatim Design copy', {
  skip: !existsSync(markdownAssets) || !existsSync(designAssets),
}, async () => {
  const [texJs, mdJs, texHelper, mdHelper, designHelper] = await Promise.all([
    readAsset(texAssets, 'drawing-tools.js'), readAsset(markdownAssets, 'drawing-tools.js'),
    readAsset(texAssets, 'ink-eraser.js'), readAsset(markdownAssets, 'ink-eraser.js'), readAsset(designAssets, 'ink-eraser.js'),
  ]);
  assert.deepEqual(texJs, mdJs);
  assert.deepEqual(texHelper, designHelper);
  assert.deepEqual(mdHelper, designHelper);
  for (const name of ['beginInkEraser', 'isPenEraser', 'inkEraserCursor']) assert.equal(tex[name], texEraser[name]);
  for (const [pointerType, button, buttons, expected] of [
    ['pen', 5, 0, true], ['pen', -1, 32, true], ['pen', 2, 2, false],
    ['pen', 0, 1, false], ['mouse', 5, 32, false], ['touch', 0, 1, false],
  ]) assert.equal(tex.isPenEraser({ pointerType, button, buttons }), expected);
});

function penFixture(api = tex) {
  const previews = [], commits = [];
  let cancellations = 0;
  const pen = api.makePenSession({
    preview: (points) => previews.push(points),
    commit: (points) => commits.push(points),
    cancel: () => { cancellations += 1; },
  });
  const click = (point) => { pen.down(point); pen.up(point); };
  return { pen, previews, commits, click, cancellations: () => cancellations };
}

test('Pen clicks place exact anchors; hover previews but never commits', () => {
  const { pen, previews, commits, click, cancellations } = penFixture();
  pen.move([3, 4]);
  assert.deepEqual(previews, []);
  click([0, 0]);
  pen.move([3, 4]);
  assert.deepEqual(previews.at(-1), [[0, 0], [3, 4]]);
  click([2, 2]);
  click([2, 2]); // Final double-click can repeat the endpoint.
  pen.move([7, 6]);
  pen.finish();
  pen.finish();
  assert.deepEqual(commits, [[[0, 0], [2, 2]]]);
  assert.equal(cancellations(), 0);
});

test('up samples a symmetric-handle cubic with exact endpoints and caller units', () => {
  function draw(api, scale) {
    const { pen, previews, commits } = penFixture(api);
    const point = (x, y) => [x * scale, y * scale];
    pen.down(point(0, 0));
    pen.up(point(0, 8)); // Outgoing control [0, 8].
    pen.down(point(8, 0));
    pen.move(point(8, 5));
    const beforeRelease = previews.at(-1);
    pen.up(point(8, 8)); // Incoming control [8, -8].
    pen.finish();
    const [curve] = commits;
    assert.notDeepEqual(curve, beforeRelease, 'pointerup position wins over the last move');
    assert.deepEqual(curve, previews.at(-1));
    assert.deepEqual(curve[0], point(0, 0));
    assert.deepEqual(curve.at(-1), point(8, 0));
    assert.ok(curve.length > 4);
    const t = 0.25, s = 1 - t;
    const [x, y] = curve[(curve.length - 1) / 4];
    assert.ok(Math.abs(x - (3 * s * t ** 2 * 8 + t ** 3 * 8) * scale) < 1e-10);
    assert.ok(Math.abs(y - (3 * s ** 2 * t * 8 - 3 * s * t ** 2 * 8) * scale) < 1e-10);
    assert.ok(curve.slice(1, -1).some((p) => p[1] < 0), 'no implicit coordinate clamping');
    return curve;
  }
  draw(tex, 1);
  draw(tex, 0.001);
});

test('cancel and insufficient geometry discard drafts; sessions stay independent', () => {
  const a = penFixture(), b = penFixture();
  a.click([1, 2]);
  a.pen.finish();
  a.pen.cancel();
  assert.equal(a.cancellations(), 1);
  a.pen.down([4, 5]);
  b.click([0, 1]);
  a.pen.cancel();
  a.pen.up([4, 6]);
  b.click([3, 4]);
  b.pen.finish();
  assert.deepEqual(a.commits, []);
  assert.equal(a.cancellations(), 2);
  assert.deepEqual(b.commits, [[[0, 1], [3, 4]]]);
  a.click([6, 7]);
  a.click([8, 9]);
  a.pen.finish();
  assert.deepEqual(a.commits, [[[6, 7], [8, 9]]]);
});

test('all Pen previews and commits fit the shared persistence budget', () => {
  const { pen, previews, commits } = penFixture();
  for (let i = 0; i < 1100; i++) {
    pen.down([i, i % 3]);
    pen.up([i + 1, 1]);
    assert.ok(previews.at(-1).length <= 1024);
    previews.length = 0;
  }
  pen.finish();
  const [points] = commits;
  assert.ok(points.length <= 1024);
  assert.deepEqual(points[0], [0, 0]);
  assert.deepEqual(points.at(-1), [1099, 1]);
});

const playwright = process.env.TEX_PREVIEW_PLAYWRIGHT;
test('top-layer drawing menus focus and dismiss correctly; shortcuts respect host UI', {
  skip: !playwright && 'Set TEX_PREVIEW_PLAYWRIGHT to run the Chromium smoke test', timeout: 20000,
}, async (t) => {
  const { chromium } = await import(playwright);
  const browser = await chromium.launch(process.env.TEX_PREVIEW_CHROMIUM ?
    { executablePath: process.env.TEX_PREVIEW_CHROMIUM } : { channel: 'chromium' });
  t.after(() => browser.close());
  const html = (prefix) => `<!doctype html><meta charset="utf-8">
<style>
  body { margin: 8px; }
  #toolbar { position: relative; z-index: 2147483647; height: 34px; overflow: hidden; background: white; }
  #draw { float: right; }
  #shield { position: fixed; z-index: 2147483647; top: 43px; right: 0; width: 180px; height: 130px; background: #ddd; }
</style>
<div id="toolbar"><button id="draw" type="button" aria-pressed="false">绘图</button></div>
<div id="shield"></div><button id="outside">outside</button>
<input id="typing"><div id="editable" contenteditable="true"><span>type here</span></div>
<dialog id="modal"><button type="button">modal</button></dialog>
<script type="module">
  import { installDrawingMenu } from '${prefix}drawing-tools.js';
  window.requests = [];
  window.drawing = installDrawingMenu(document.querySelector('#draw'), tool => requests.push(tool));
  document.querySelector('#outside').addEventListener('keydown', event => {
    if (event.key === 'e') event.preventDefault();
  });
</script>`;
  for (const [prefix, assets] of [['/', texAssets], ['/_preview-assets/', markdownAssets]].filter(([, dir]) => existsSync(dir))) {
    const page = await browser.newPage({ viewport: { width: 320, height: 250 } });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.route('https://drawing.test/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/preview') return route.fulfill({ contentType: 'text/html', body: html(prefix) });
      for (const name of ['drawing-tools.js', 'ink-eraser.js']) {
        if (path === prefix + name) return route.fulfill({ contentType: 'text/javascript', body: await readAsset(assets, name) });
      }
      return route.abort();
    });
    await page.goto('https://drawing.test/preview');
    const button = page.locator('#draw'), menu = page.getByRole('menu');
    const pencil = menu.getByRole('menuitemradio', { name: '铅笔' });
    const pen = menu.getByRole('menuitemradio', { name: '钢笔' });
    const eraser = menu.getByRole('menuitemradio', { name: '橡皮擦' });
    const requests = () => page.evaluate(() => window.requests);
    await button.press('ArrowDown');
    await pencil.waitFor();
    assert.equal(await pencil.evaluate((el) => el === document.activeElement), true);
    assert.equal(await button.getAttribute('aria-expanded'), 'true');
    await page.keyboard.press('ArrowDown');
    assert.equal(await pen.evaluate((el) => el === document.activeElement), true);
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    assert.equal(await button.evaluate((el) => el === document.activeElement), true);
    await button.click();
    await eraser.click(); // Top-layer popover must beat the shield's maximum z-index.
    assert.deepEqual(await requests(), ['eraser']);
    assert.equal(await button.getAttribute('aria-pressed'), 'false', 'selection does not force active state');
    await page.evaluate(() => window.drawing.setActive('pen'));
    assert.match(await button.getAttribute('aria-label'), /钢笔/);
    assert.equal(await button.textContent(), '钢笔');
    await button.click();
    assert.equal(await pen.getAttribute('aria-checked'), 'true');
    assert.equal(await pen.evaluate((el) => el === document.activeElement), true);
    await page.keyboard.press('Tab');
    await menu.waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#outside').evaluate((el) => el === document.activeElement), true);
    await page.keyboard.press('e'); // Host already prevented this key.
    await page.locator('#typing').press('p');
    await page.locator('#editable').press('Shift+p');
    await page.evaluate(() => document.querySelector('#modal').showModal());
    await page.keyboard.press('e');
    await page.evaluate(() => {
      document.querySelector('#modal').close();
      document.querySelector('#draw').style.display = 'none';
    });
    await page.keyboard.press('p');
    assert.deepEqual(await requests(), ['eraser']);
    await page.evaluate(() => {
      document.querySelector('#draw').style.display = '';
      document.activeElement.blur();
    });
    await page.keyboard.press('p');
    await page.keyboard.press('Shift+p');
    await page.keyboard.press('e');
    assert.deepEqual(await requests(), ['eraser', 'pencil', 'pen', 'eraser']);
    await button.click();
    await menu.waitFor();
    await page.locator('#outside').click(); // Native light dismiss.
    await menu.waitFor({ state: 'hidden' });
    assert.equal(await button.getAttribute('aria-expanded'), 'false');
    assert.deepEqual(errors, []);
    await page.close();
  }
});
