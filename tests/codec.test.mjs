import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { demoAudio, wavBytes } from '../web/audio.mjs';

const ffmpeg = spawnSync('ffmpeg', ['-version'], { windowsHide: true });
test('AAC round trip keeps a replay, a cut line and an unmatched insert', {
  skip: ffmpeg.error?.code === 'ENOENT' ? 'optional FFmpeg not installed' : false,
}, t => {
  const dir = mkdtempSync(join(tmpdir(), 'cutcue-codec-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const [src, cut] = demoAudio();
  const original = join(dir, 'original.wav');
  const input = join(dir, 'cut.wav');
  const edited = join(dir, 'edited.m4a');
  const folder = join(dir, 'output');
  const options = { windowsHide: true, timeout: 30000 };
  writeFileSync(original, wavBytes(src));
  writeFileSync(input, wavBytes(cut));
  execFileSync('ffmpeg', ['-v', 'error', '-nostdin', '-i', input, '-af',
    'volume=0.53', '-ar', '44100', '-c:a', 'aac', '-b:a', '80k', edited], options);
  execFileSync(process.execPath, ['tools/cutcue.mjs', original, edited, 'examples/source.srt',
    '--out', folder], options);
  const report = JSON.parse(readFileSync(join(folder, 'report.json'), 'utf8'));
  const placements = report.rows.map(r => [r.source_index, r.trimmed]);
  assert.deepEqual(placements, [[3,false], [0,false], [1,true], [3,false]]);
  assert.deepEqual(report.unplaced, [2]);
  assert.ok(report.alignment.gaps.some(g => g.start_ms <= 2010 && g.end_ms >= 2990));
  for (const t of [250, 1350, 3210, 6120, 6800, 8290]) {
    const s = report.spans.find(s => s.output_ms <= t && t < s.output_ms + s.length_ms);
    const trueOffset = t < 2000 ? 8000 : t < 6500 ? -3000 : 1500;
    assert.ok(s && Math.abs(s.source_ms-s.output_ms-trueOffset) <= 10,
      'unexpected alignment at '+t+' ms');
  }
});
