import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { startDesk } from '../scripts/desk.mjs';

const playwright = process.env.TEX_PREVIEW_PLAYWRIGHT;
const md = new URL('../../markdown-preview/', import.meta.url);

test('switch between a paper and linked Markdown notes using the same visible tab, even at 320 CSS px', {
  skip: !playwright || !existsSync(new URL('node_modules/markdown-it', md)), timeout: 30_000,
}, async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'switch-browser-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const tex = join(root, 'Scaling'), notes = join(root, 'Study notes');
  await Promise.all([cp(new URL('../examples/paper/', import.meta.url), tex, { recursive: true }),
    cp(new URL('examples/study-notes/', md), notes, { recursive: true })]);
  const session = await startDesk([join(tex, 'main.tex'), notes]);
  t.after(() => session.close());
  const { chromium } = await import(playwright);
  const browser = await chromium.launch({ executablePath: process.env.TEX_PREVIEW_CHROMIUM, channel: 'chromium' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(session.url);
  const select = async (from, to) => {
    const before = new URL(page.url()).origin;
    await page.getByRole('button', { name: `切换论文：${from}`, exact: true }).click();
    await Promise.all([page.waitForURL(url => url.origin !== before),
      page.getByRole('navigation', { name: '论文与笔记' }).getByRole('button', { name: new RegExp(to) }).click()]);
  };
  await select('Scaling', 'Study notes');
  await page.locator('#doc-picker-trigger').waitFor();
  await page.setViewportSize({ width: 320, height: 800 });
  await select('Study notes', 'Scaling');
  assert.equal(new URL(page.url()).origin, session.url);
  await page.locator('.pdfViewer .page[data-loaded] canvas').first().waitFor();
  assert.equal(page.context().pages().length, 1);
  assert.deepEqual(errors, []);
});
