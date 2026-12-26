// This check runs in an isolated CI browser with no network and no profile.
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { demoAudio, wavBytes } from '../../web/audio.mjs';

const browser = await chromium.launch({channel: 'chrome', headless: true});
try {
  const context = await browser.newContext({locale: 'zh-CN', offline: true, acceptDownloads: true});
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const failures = [];
  page.on('pageerror', err => failures.push(String(err)));
  page.on('request', r => {
    if (/^https?:/.test(r.url())) failures.push('network request from standalone page');
  });
  const open = async () => {
    await page.goto(pathToFileURL(resolve('dist/CutCue.html')).href);
    await page.locator('#demo').waitFor();
  };
  async function save(id) {
    const [download] = await Promise.all([
      page.waitForEvent('download'), page.locator(id).click()
    ]);
    return readFile(await download.path(), 'utf8');
  }

  await open();
  await page.locator('#demo').click();
  await page.locator('#list textarea').first().waitFor();
  const report = JSON.parse(await save('#exportReport'));
  assert.deepEqual(report.unplaced, [2]);
  assert.deepEqual(report.rows.map(x=>x.source_index), [3,0,1,3]);
  assert.doesNotMatch(await save('#exportSrt'), /轮渡/);
  await page.locator('[data-filter="partial"]').click();
  await page.locator('#list textarea').fill('赶在第一班…');
  await page.locator('#list input').check();
  assert.match(await save('#exportSrt'), /赶在第一班…/);
  assert.match(await save('#draft'), /轮渡/);
  assert.match(await page.locator('#byMap').innerText(), /剪辑时间表/);
  await page.locator('#lang').click();
  assert.match(await page.locator('#byMap').innerText(), /edit map/i);

  await open();
  const [original, edited] = demoAudio().map((pcm, i) => ({
    name: 'test'+i+'.wav', mimeType: 'audio/wav', buffer: Buffer.from(wavBytes(pcm))
  }));
  await page.locator('#original').setInputFiles(original);
  await page.locator('#edited').setInputFiles(edited);
  await page.locator('#subs').setInputFiles('examples/source.srt');
  await page.locator('#run').click();
  await page.locator('#list textarea').first().waitFor();
  const decoded = JSON.parse(await save('#exportReport'));
  assert.deepEqual(decoded.rows.map(x=>x.source_index), [3,0,1,3]);
  assert.equal(decoded.spans.length, 3);
  await page.locator('#byMap').click();
  await page.locator('#mapping').setInputFiles('examples/spans.json');
  await page.locator('#subs').setInputFiles('examples/source.srt');
  await page.locator('#run').click();
  await page.locator('#list textarea').first().waitFor();
  assert.equal(JSON.parse(await save('#exportReport')).alignment, null);
  assert.deepEqual(failures, []);
  console.log('Standalone HTML passed demo, review, download, WAV and map checks offline.');
} finally {
  await browser.close();
}
