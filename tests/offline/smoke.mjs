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
  await page.locator('#byEdl').click();
  await page.locator('#edl').setInputFiles('examples/harbor.edl');
  await page.locator('#run').click();
  assert.match(await page.locator('#status').innerText(),/帧率/);
  await page.locator('#fps').selectOption('24');
  await page.locator('#origins > summary').click();
  await page.locator('#clip').fill('missing');
  await page.locator('#run').click();
  await page.locator('#status.error').waitFor();
  assert.equal(await page.locator('#result').isVisible(),false);
  await page.locator('#clip').fill('Ferry.mov');
  await page.locator('#reel').fill('BOAT');
  await page.locator('#recordStart').fill('00:59:59:00');
  await page.locator('#run').click();
  await page.locator('#list textarea').first().waitFor();
  assert.equal(await page.locator('#playerRow').isVisible(),false);
  const fromEdl=JSON.parse(await save('#exportReport'));
  assert.equal(fromEdl.edl.output_ms,9500);
  assert.equal(fromEdl.edl.selected_events,3);
  assert.match(await save('#exportSrt'),/00:00:01,100 --> 00:00:02,400/);
  await page.locator('#list textarea').first().fill('Revised');
  page.once('dialog', dialog=>dialog.dismiss());
  await page.locator('#fps').selectOption('25');
  assert.equal(await page.locator('#fps').inputValue(),'24');
  assert.equal(await page.locator('#list textarea').first().inputValue(),'Revised');
  assert.match(await save('#exportSrt'),/Revised/);
  await page.locator('#reset').click();
  assert.equal(await page.locator('#fps').inputValue(),'');
  await page.locator('#demo').click();
  await page.locator('#list textarea').first().waitFor();
  assert.deepEqual(JSON.parse(await save('#exportMap')),JSON.parse(await readFile('examples/spans.json','utf8')));
  await page.locator('#lang').click();
  assert.match(await page.locator('#coverage').innerText(),/3 \/ 4 video events/);
  for(const width of [375,1280]){
    await page.setViewportSize({width,height:812});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
    assert.ok(!overflow,'Horizontal scroll at '+width);
  }
  await page.locator('#byAudio').click();
  await page.locator('#byEdl').click();
  assert.equal(await page.locator('#fps').isEnabled(),true);
  assert.equal(await page.locator('#fps').inputValue(),'');
  assert.deepEqual(failures, []);
  console.log('Standalone HTML passed demo, review, download, WAV, map and EDL checks offline.');
} finally {
  await browser.close();
}
