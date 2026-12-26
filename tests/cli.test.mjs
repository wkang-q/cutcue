import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { remap } from '../_build/js/release/build/bridge/bridge.js';

function run(args) {
  return spawnSync(process.execPath, ['tools/cutcue.mjs', ...args], { encoding:'utf8', windowsHide:true });
}

function sandbox(t) {
  const dir = mkdtempSync(join(tmpdir(), 'cutcue-'));
  t.after(() => rmSync(dir, { recursive:true, force:true }));
  return dir;
}

const example = ['--map', 'examples/spans.json', 'examples/source.srt'];

test('replays one bilingual line, marks a partial and reports the cut line', t => {
  const path = join(sandbox(t), '新目录 & a');
  const r = run([...example, '--out', path]);
  assert.equal(r.status, 0, r.stderr);
  const read = name => readFileSync(join(path,name),'utf8');
  const report = JSON.parse(read('report.json'));
  assert.deepEqual(report.rows.map(x => x.source_index), [3,0,1,3]);
  assert.deepEqual(report.unplaced, [2]);
  assert.equal(report.rows[2].trimmed, true);
  assert.equal(report.rows[2].cue.end_ms, 6500);
  assert.equal(read('full-lines.srt').split('Hear that?').length, 3);
  assert.doesNotMatch(read('full-lines.srt'), /轮渡/);
  assert.match(read('review-draft.srt'), /轮渡/);
  assert.deepEqual(JSON.parse(read('spans.json')),report.spans);
  assert.equal(run([...example,'--out',path]).status, 1);
  assert.equal(read('review-draft.srt').includes('轮渡'),true);
});

test('invalid UTF-8 and bad maps leave no files, even beside an existing folder', t => {
  const dir = sandbox(t);
  const path = join(dir,'fresh');
  const bad = join(dir,'broken.srt');
  writeFileSync(bad, Buffer.from([0xff,0x00]));
  assert.equal(run(['--map',example[1],bad,'--out',path]).status,1);
  assert.equal(run(['--map',example[2],example[2],'--out',path]).status,1);
  assert.equal(existsSync(path), false);
  mkdirSync(path);
  assert.equal(run([...example,'--out',path]).status,1);
});

test('empty map is a reportable no-match, not a successful caption export', t => {
  const dir = sandbox(t);
  const map = join(dir,'empty.json');
  writeFileSync(map,'[]');
  const r = run(['--map',map,example[2],'--out',join(dir,'report')]);
  assert.equal(r.status, 2);
  assert.match(r.stderr,/No captions/);
});

test('a damaged map is not silently truncated or rounded', () => {
  const s = '00:00:00,010 --> 00:00:02,300\nHi';
  for (const n of [0.1, 2147483648, -1, 359999999]) {
    const r = JSON.parse(remap(s,JSON.stringify([{source_ms:n,output_ms:0,length_ms:1}])));
    assert.ok(r.error, String(n));
  }
});

test('replays cannot amplify a short input into gigabytes of subtitle output', () => {
  const input = '00:00:00,000 --> 00:00:00,001\n' + 'b'.repeat(16384);
  const spans = Array.from({length:513}, (_, output_ms) =>
    ({ source_ms:0, output_ms, length_ms:1 }));
  assert.match(JSON.parse(remap(input,JSON.stringify(spans))).error,/output is too large/);
  assert.match(JSON.parse(remap('\n'.repeat(500000),'[]')).error,/500000 lines/);
  assert.match(JSON.parse(remap(input,' '.repeat(8388609))).error,/timeline exceeds/);
});

test('EDL mode needs an explicit rate and no audio files', t=>{
  const dir=sandbox(t);
  const edl=['--edl','examples/harbor.edl'];
  const path=join(dir,'export');
  for(const invalid of [
    edl, [...edl,'--fps','23.98'], [...edl,'--fps','24','--map',example[1]],
    [...edl,'--fps','24','--strict'], ['--map',example[1],'--clip','B'],
    ['--map',example[1],'--fps','24'], [...edl,'--fps','24','--reel','missing'],
    [...edl,'--fps','24','--clip',''], [...edl,'--fps','24','--source-start','01:00:00:00'],
  ]){
    const outcome=run([...invalid,example[2],'--out',path]);
    assert.equal(outcome.status,1,invalid.join(' '));
    assert.equal(existsSync(path),false);
  }
  const ok=run([...edl,'--fps','24','--clip','Ferry.mov','--reel','BOAT',
    '--source-start','00:00:00:00','--record-start','01:00:00:00',example[2],'--out',path]);
  assert.equal(ok.status,0,ok.stderr);
  assert.match(ok.stdout,/3\/4 video events at 24 fps NDF/);
  const info=JSON.parse(readFileSync(join(path,'report.json'),'utf8'));
  assert.deepEqual(info.spans,JSON.parse(readFileSync(example[1],'utf8')));
  assert.equal(info.edl.output_ms,8500);
  assert.equal(info.edl.source_start,'00:00:00:00');
  assert.doesNotMatch(JSON.stringify(info),/BOAT|Ferry.mov/);
});
