import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const cli = path.join(root, 'scripts/artifact.mjs');
const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'design-pen-'));
const call = async (...args) => JSON.parse((await exec(process.execPath, [cli, ...args], { timeout: 30000 })).stdout);
const indexFile = path.join(scratch, 'project/canvas.json');
const boardFile = path.join(scratch, 'project/Main.dc.html');
const getNotes = async () => Object.values(JSON.parse(await fs.readFile(indexFile, 'utf8')).notes ?? {});
const isPen = note => note.kind === 'pen';

async function waitForSaved(read, check, description) {
  // The native editor paces consecutive solo saves up to 10 seconds apart.
  for (let i = 0; i < 180; i++) {
    const value = await read();
    if (check(value)) return value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.fail(description);
}

let browser;
try {
  await fs.cp(path.join(root, 'examples/research-canvas/project'), path.join(scratch, 'project'), { recursive: true });
  const legacyInk = '<svg width="66" height="20" viewBox="0 0 66 20" preserveAspectRatio="none" style="position: absolute; left: 230px; top: 110px; width: 66px; height: 20px; overflow: visible; fill: none; stroke: #8a8378; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round"><path d="M0 0 L66 20" vector-effect="non-scaling-stroke"></path></svg>';
  const divider = legacyInk.replace('<svg ', '<svg data-review-divider="" ').replace('left: 230px', 'left: 350px');
  const inkFixture = '<svg data-stylus-ink="" data-review-fixture="" width="100" height="26" viewBox="0 0 100 26" preserveAspectRatio="none" style="display: block; fill: none; stroke: #8a8378; stroke-width: 2"><path d="M0 13 L100 13" vector-effect="non-scaling-stroke"></path></svg>';
  const hidden = `<div data-hidden-ink="" style="position: absolute; left: 255px; top: 36px; opacity: 0">${inkFixture}</div>`;
  const clipped = `<div data-clipped-ink="" style="position: absolute; left: 440px; top: 36px; width: 35px; overflow: hidden">${inkFixture}</div>`;
  const initial = await fs.readFile(boardFile, 'utf8');
  await fs.writeFile(boardFile, initial.replace('</div>\n</x-dc>', `${legacyInk}\n${divider}\n${hidden}\n${clipped}\n</div>\n</x-dc>`));
  const screenshots = process.env.DESIGN_PEN_SCREENSHOTS;
  if (screenshots) await fs.mkdir(screenshots, { recursive: true });
  const snapshot = async (page, name) => {
    if (screenshots) await page.screenshot({ path: path.join(screenshots, name) });
  };
  const { url } = await call('open', scratch, '--port', '0');
  browser = await chromium.launch({ headless: true,
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {}) });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, hasTouch: true });
  const cdp = await page.context().newCDPSession(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  const frame = page.frameLocator('iframe').first();
  const host = frame.locator('.sc-host');
  await host.waitFor({ state: 'visible' });
  const board = page.locator('[data-mega-artboard="Main.dc.html"]');
  const face = board.locator('iframe');
  const canvas = page.getByTestId('mega-canvas');
  const blank = await canvas.evaluate(el => {
    const { left, top, width, height } = el.getBoundingClientRect();
    for (let y = top + 65; y < top + height - 65; y += 15) {
      for (let x = left + 25; x < left + width - 70; x += 15) {
        if ([[x, y], [x + 40, y + 25]].every(([a, b]) => {
          const hit = document.elementFromPoint(a, b);
          return el.contains(hit) && !hit.closest('[data-mega-artboard], [data-mega-chrome]');
        })) return { x, y };
      }
    }
    throw new Error(`No blank canvas test point: ${JSON.stringify(el.getBoundingClientRect())}`);
  });
  const at = (dx, dy) => ({ x: blank.x + dx, y: blank.y + dy });
  const pen = (type, point, buttons, button = 'left') => cdp.send('Input.dispatchMouseEvent', {
    type, pointerType: 'pen', ...point, button, buttons, force: buttons & 1 ? 0.6 : 0,
    ...(type === 'mouseMoved' ? {} : { clickCount: 1 })
  });
  const penClick = async locator => {
    await locator.waitFor({ state: 'visible' });
    const { x, y, width, height } = await locator.boundingBox();
    const center = { x: x + width / 2, y: y + height / 2 };
    await pen('mousePressed', center, 1);
    await pen('mouseReleased', center, 0);
  };
  const arm = async () => {
    if (await canvas.evaluate(el => el.style.cursor.includes('crosshair'))) return;
    await penClick(page.getByTestId('dc-tool-drawing'));
    await penClick(page.getByTestId('dc-tool-draw'));
    await page.waitForFunction(() => document.querySelector('[data-mega-surface]').style.cursor.includes('crosshair'));
  };
  const ink = canvas.locator('[data-mega-annotation]');
  const strokes = () => getNotes().then(notes => notes.filter(isPen));
  const saved = count => waitForSaved(strokes, notes => notes.length === count, `Expected ${count} saved canvas ink stroke(s)`);

  await arm();
  await pen('mouseMoved', at(0, 0), 0, 'none');
  assert.equal(await ink.count(), 0, 'hover must not create ink');
  await pen('mousePressed', at(0, 0), 1);
  // A fast stroke may arrive as only down/up, with the movement in the up coordinates.
  await pen('mouseReleased', at(40, 25), 0);
  await saved(1);
  console.log('ok - fast pen gesture saves from down/up coordinates alone');

  await canvas.evaluate(el => el.addEventListener('pointerdown', event => {
    if (event.pointerType === 'pen') el.dataset.testPenId = String(event.pointerId);
  }, true));
  const ghost = page.getByTestId('mega-pen-ghost');
  const startPen = async () => {
    await pen('mousePressed', at(0, 0), 1);
    await pen('mouseMoved', at(40, 25), 1, 'none');
    await ghost.waitFor({ state: 'visible' });
  };
  await startPen();
  await canvas.dispatchEvent('pointercancel', { pointerId: -99, pointerType: 'touch', bubbles: true });
  assert.equal(await ghost.isVisible(), true, 'an unrelated pointer may not cancel the in-progress pen stroke');
  const pointerId = Number(await canvas.getAttribute('data-test-pen-id'));
  assert.ok(pointerId > 0);
  await canvas.dispatchEvent('pointercancel', { pointerId, pointerType: 'pen', bubbles: true });
  await pen('mouseReleased', at(40, 25), 0);
  await ghost.waitFor({ state: 'hidden' });
  assert.equal(await ink.count(), 1);

  await startPen();
  await page.keyboard.press('Escape');
  await pen('mouseReleased', at(40, 25), 0);
  await ghost.waitFor({ state: 'hidden' });
  assert.equal(await ink.count(), 1);

  await arm();
  const start = await canvas.evaluate((el, { x, y }) => {
    for (const dy of [55, -35, 85, -55, 30]) {
      const hit = document.elementFromPoint(x, y + dy);
      if (el.contains(hit) && !hit.closest('[data-mega-chrome], [data-mega-artboard]')) return { x, y: y + dy };
    }
    return null;
  }, blank);
  assert.ok(start, 'expected a second blank-canvas stroke origin');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  const bounds = await face.boundingBox();
  assert.ok(bounds);
  await page.mouse.move(bounds.x + 100, bounds.y + 100, { steps: 12 });
  await page.mouse.up();
  await ink.nth(1).waitFor({ state: 'visible' });
  console.log('ok - pointer cancellation and Escape discard; mouse stroke across the iframe renders');

  const point = (dx, dy) => ({ x: bounds.x + dx, y: bounds.y + dy });
  const svgPaths = () => fs.readFile(boardFile, 'utf8');
  const drawnInk = host.locator('svg[data-stylus-ink]:not([data-review-fixture]) > path');
  const countDrawn = html => (html.match(/data-stylus-ink=/g) ?? []).length;
  const before = countDrawn(await svgPaths());
  await pen('mousePressed', point(105, 132), 1);
  await pen('mouseReleased', point(161, 142), 0);
  await drawnInk.first().waitFor({ state: 'visible' });

  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', point(115, 196));
  await touch('touchMove', point(167, 222));
  await touch('touchEnd');
  await waitForSaved(svgPaths, html => countDrawn(html) === before + 2, 'Pen and touch strokes should each save one SVG path inside the artboard');
  await saved(2);
  console.log('ok - fast pen and touch strokes inside the artboard save as native SVG');

  await page.reload();
  await host.waitFor({ state: 'visible' });
  await ink.nth(1).waitFor({ state: 'visible' });
  assert.equal((await strokes()).length, 2);
  assert.ok((await strokes()).every(note => note.strokeTool === 'pencil'), 'canvas Pencil provenance survives saving and reload');
  assert.equal(countDrawn(await svgPaths()), before + 2);
  assert.equal((await call('check', scratch)).problems, 0);
  assert.deepEqual(errors, []);
  console.log('ok - ink survives reload and the native document passes validation');

  const eraserArmed = () => page.waitForFunction(() => document.querySelector('[data-mega-surface]').style.cursor.includes('circle'));
  const erase = async () => {
    await page.keyboard.press('e');
    await eraserArmed();
  };
  await penClick(page.getByTestId('dc-tool-drawing'));
  await penClick(page.getByTestId('dc-tool-eraser'));
  await eraserArmed();
  await page.mouse.click(blank.x + 40, blank.y);
  await page.mouse.click(blank.x + 20, blank.y + 24);
  assert.equal(await ink.count(), 2, 'eraser misses outside the painted-stroke radius must not erase');
  await page.mouse.move(blank.x + 20, blank.y + 12);
  await page.mouse.down();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.equal(await ink.count(), 2, 'Escape cancels an erase gesture');
  if (!(await canvas.evaluate(el => el.style.cursor.includes('circle')))) await erase();
  await page.mouse.move(blank.x + 20, blank.y);
  await page.mouse.down();
  await page.mouse.move(blank.x + 20, start.y + 65);
  await page.mouse.up();
  await ink.first().waitFor({ state: 'detached' });
  await saved(0);
  await page.keyboard.press('ControlOrMeta+z');
  await ink.nth(1).waitFor({ state: 'visible' });
  console.log('ok - a mouse sweep erases multiple canvas strokes as one undo step');

  // Chromium CDP can emit a pen tip but exposes no eraser-button enum.
  await page.keyboard.press('p');
  const reversed = { pointerId: 91, pointerType: 'pen', isPrimary: true, bubbles: true, cancelable: true, clientX: blank.x + 20, clientY: blank.y + 12 };
  await canvas.dispatchEvent('pointerdown', { ...reversed, button: 5, buttons: 32 });
  await canvas.dispatchEvent('pointerup', { ...reversed, button: 5, buttons: 0 });
  await ink.nth(1).waitFor({ state: 'detached' });
  await saved(1);
  const secondInk = await ink.first().locator('svg > path:not([data-testid])').evaluate(path => {
    const point = path.getPointAtLength(path.getTotalLength() * 0.2).matrixTransform(path.getScreenCTM());
    return { clientX: point.x, clientY: point.y };
  });
  await canvas.dispatchEvent('pointerdown', { ...reversed, button: 0, buttons: 1 });
  await canvas.dispatchEvent('pointermove', { ...reversed, ...secondInk, button: 5, buttons: 33 });
  await canvas.dispatchEvent('pointerup', { ...reversed, ...secondInk, button: 5, buttons: 0 });
  await ink.first().waitFor({ state: 'detached' });
  await page.keyboard.press('ControlOrMeta+z');
  await ink.first().waitFor({ state: 'visible' });
  console.log('ok - standard inverted-tip input and a chorded transition both erase in Pencil mode');

  await erase();
  await frame.locator('body[data-dc-editor-tool="eraser"]').waitFor({ state: 'visible' });
  await page.mouse.move(point(250, 265).x, point(250, 265).y, { steps: 4 });
  const placementBox = await frame.locator('body').evaluate(body => [...body.querySelectorAll('div[data-dc-editor-overlay]')]
    .some(el => el.style.borderStyle === 'dashed' && getComputedStyle(el).display !== 'none'));
  assert.equal(placementBox, false, 'eraser hover must not create a shape-placement box');

  const unmarkedDivider = host.locator('[data-review-divider] > path');
  await penClick(unmarkedDivider);
  assert.equal(await unmarkedDivider.count(), 1, 'SVG artwork with its own metadata is protected');
  const oldStroke = host.locator('svg:not([data-review-divider]):not([data-stylus-ink]) > path[d="M0 0 L66 20"]');
  const clickPath = async (locator, fraction = 0.5) => {
    const box = await locator.boundingBox();
    assert.ok(box);
    const offset = await locator.evaluate((el, t) => {
      const p = el.getPointAtLength(el.getTotalLength() * t).matrixTransform(el.getScreenCTM());
      const r = el.getBoundingClientRect();
      return { x: (p.x - r.x) / (r.width || 1), y: (p.y - r.y) / (r.height || 1) };
    }, fraction);
    await page.mouse.click(box.x + offset.x * box.width, box.y + offset.y * box.height);
  };
  const hiddenPath = host.locator('[data-hidden-ink] path');
  const clippedPath = host.locator('[data-clipped-ink] path');
  await clickPath(oldStroke);
  await clickPath(hiddenPath);
  await clickPath(clippedPath, 0.85);
  assert.equal(await oldStroke.count(), 1, 'ambiguous old artwork must remain');
  assert.equal(await hiddenPath.count(), 1, 'zero-opacity ancestry must prevent erasure');
  assert.equal(await clippedPath.count(), 1, 'clipped portions must not erase a path');
  await snapshot(page, '01-before-erase.png');
  console.log('ok - hidden and clipped strokes and ambiguous old artwork survive; hovering draws no box');
  await pen('mousePressed', point(133, 130), 1);
  await pen('mouseMoved', point(139, 225), 1, 'none');
  await pen('mouseReleased', point(139, 225), 0);
  await drawnInk.first().waitFor({ state: 'detached' });
  await snapshot(page, '02-after-erase.png');
  const erased = await waitForSaved(svgPaths, html => countDrawn(html) === before, 'Pen tip eraser should remove both artboard strokes');
  assert.match(erased, /data-review-divider/);
  assert.equal((erased.match(/d="M0 0 L66 20"/g) ?? []).length, 2);
  await page.keyboard.press('ControlOrMeta+z');
  await drawnInk.nth(1).waitFor({ state: 'visible' });
  await snapshot(page, '03-after-undo.png');
  await waitForSaved(svgPaths, html => countDrawn(html) === before + 2, 'One undo should restore both artboard strokes');
  await frame.getByText('From reactants to bound complex', { exact: true }).waitFor({ state: 'visible' });
  assert.equal((await call('check', scratch)).problems, 0);
  assert.deepEqual(errors, []);
  console.log('ok - a pen sweep erases two artboard strokes as one undo step and preserves ordinary SVG artwork');

  const chooseTool = async id => {
    await page.getByRole('button', { name: 'Drawing tools', exact: true }).click();
    await page.getByTestId(`dc-tool-${id}`).click();
  };
  const drawVector = async points => {
    await chooseTool('pen');
    await page.getByTestId('mega-pen-draw').waitFor({ state: 'visible' });
    for (const { x, y } of points) await page.mouse.click(x, y);
    await page.keyboard.press('Enter');
  };
  await drawVector([point(335, 110), point(375, 122), point(423, 100)]);
  const artboardVector = host.locator('svg[data-stylus-vector] > path');
  await artboardVector.waitFor({ state: 'visible' });
  await chooseTool('eraser');
  await clickPath(artboardVector);
  assert.equal(await artboardVector.count(), 1, 'Eraser must preserve a real Pen vector on the artboard');

  await drawVector([at(0, 0), at(30, 20), at(62, 20)]);
  const canvasVector = canvas.locator('[data-stroke-tool="pen"]');
  await canvasVector.waitFor({ state: 'visible' });
  await waitForSaved(strokes, notes => notes.some(note => note.strokeTool === 'pen'), 'vector provenance must survive disk serialization');
  await waitForSaved(svgPaths, html => html.includes('data-stylus-vector'), 'artboard Pen provenance must survive disk serialization');
  await page.reload();
  await canvasVector.waitFor({ state: 'visible' });
  await artboardVector.waitFor({ state: 'visible' });
  await chooseTool('eraser');
  await clickPath(canvasVector.locator('svg > path:not([data-testid])'));
  assert.equal(await canvasVector.count(), 1, 'Eraser must preserve a canvas Pen vector after reload');
  assert.equal(await artboardVector.count(), 1, 'the artboard Pen vector must also survive reload');
  await snapshot(page, '04-pen-vectors-preserved.png');
  console.log('ok - real Pen vectors survive Eraser on the artboard and canvas after reload');

  await chooseTool('draw');
  const beforeBarrel = await ink.count();
  await pen('mousePressed', at(0, 0), 2, 'right');
  await pen('mouseReleased', at(0, 0), 0, 'right');
  assert.equal(await ink.count(), beforeBarrel, 'a barrel-button press must not create another stroke');
  console.log('ok - pen barrel button does not produce ink');

  await page.close();
  const mouse = await browser.newPage({ viewport: { width: 1440, height: 1000 }, hasTouch: false });
  await mouse.goto(url);
  await mouse.frameLocator('iframe').first().locator('.sc-host').waitFor({ state: 'visible' });
  const drawing = mouse.getByRole('button', { name: 'Drawing tools', exact: true });
  const items = [['draw', 'Pencil'], ['pen', 'Pen'], ['eraser', 'Eraser']];
  const verifyMenu = async () => {
    for (const [id, name] of items) {
      const item = mouse.getByTestId(`dc-tool-${id}`);
      await item.getByText(name, { exact: true }).waitFor({ state: 'visible' });
      assert.equal(await item.getAttribute('role'), 'menuitemradio');
    }
  };
  const choose = async (tool, current) => {
    await drawing.click();
    await verifyMenu();
    if (current) assert.equal(await mouse.getByTestId(`dc-tool-${current}`).getAttribute('aria-checked'), 'true');
    await mouse.getByTestId(`dc-tool-${tool}`).click();
    await mouse.getByTestId(`dc-tool-${tool}`).waitFor({ state: 'hidden' });
  };
  await choose('draw');
  const pencilCursor = mouse.getByTestId('mega-canvas');
  assert.match(await pencilCursor.evaluate(el => el.style.cursor), /crosshair/);
  await choose('pen', 'draw');
  await mouse.getByTestId('mega-pen-draw').waitFor({ state: 'visible' });
  await choose('eraser', 'pen');
  assert.match(await pencilCursor.evaluate(el => el.style.cursor), /circle/);
  await choose('draw', 'eraser');
  assert.doesNotMatch(await pencilCursor.evaluate(el => el.style.cursor), /circle/);

  await mouse.setViewportSize({ width: 760, height: 850 });
  await mouse.locator('[data-testid="dc-tool-drawing"], [data-testid="dc-tool-more"], [data-testid="dc-tool-add"]').first().waitFor({ state: 'visible' });
  const narrowTrigger = await drawing.isVisible() ? drawing : mouse.locator('[data-testid="dc-tool-more"], [data-testid="dc-tool-add"]').first();
  await narrowTrigger.click();
  await verifyMenu();
  await snapshot(mouse, '05-drawing-menu.png');
  console.log('ok - one mouse-click drawing menu exposes Pencil, Pen and Eraser on desktop and narrow windows');
} finally {
  await browser?.close();
  await call('stop', scratch).catch(() => {});
  await fs.rm(scratch, { recursive: true, force: true });
}
