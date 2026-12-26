import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conform } from '../_build/js/release/build/bridge/bridge.js';
import { decimate, demoAudio, wavBytes } from '../web/audio.mjs';
import { reviewText, shownRows } from '../web/review.mjs';

function level(f,h=0.5) {
  const data = Float32Array.from({length:16000},(_,i)=>h*Math.sin(2*Math.PI*i*f/16000));
  const wav = new DataView(decimate([data,data]).buffer);
  let peak=0;
  for(let i=16;i<3984;i++) peak=Math.max(peak,Math.abs(wav.getInt16(i*2,true)));
  return peak;
}

test('downmix clips to signed PCM and filters frequencies above the new Nyquist',()=>{
  assert.ok(level(1000)>16000);
  assert.ok(level(1000,1.5)<=32768);
  assert.ok(level(3000)<60);
  const a=Float32Array.from({length:120},(_,i)=>Math.cos(i));
  assert.ok(decimate([a,a.map(x=>-x)]).every(x=>!x));
  const pulse=new Float32Array(257);
  pulse[128]=1;
  const bytes=decimate([pulse]);
  const wav=new DataView(bytes.buffer);
  const values=Array.from({length:bytes.length/2},(_,i)=>wav.getInt16(2*i,true));
  assert.equal(values.indexOf(Math.max(...values)),32);
});

const sample = demoAudio();
const srt = readFileSync('examples/source.srt','utf8');
const result = JSON.parse(conform(...sample,srt,true));

test('one-click demo recovers the example from audio independently of the manual map',()=>{
  assert.deepEqual(result.spans,JSON.parse(readFileSync('examples/spans.json','utf8')));
  assert.deepEqual(result.unplaced,[2]);
  assert.deepEqual(shownRows(result,'missing','伞'),[0]);
  assert.deepEqual(shownRows(result,'partial',''),[2]);
  assert.deepEqual(shownRows(result,'all','HEAR'),[0,3]);
  const wav=wavBytes(sample[1]);
  assert.equal(wav.length,8500*16+44);
  assert.equal(new DataView(wav.buffer).getUint32(24,true),8000);
});

test('review can add a corrected fragment and drop one replay without changing the report',()=>{
  const edits = new Map();
  assert.equal(reviewText(result.rows,edits),result.srt);
  edits.set(2,{include:true,text:'赶在第一班…'});
  edits.set(3,{include:false});
  const reviewed = reviewText(result.rows,edits);
  assert.match(reviewed,/赶在第一班…/);
  assert.equal(reviewed.split('Hear that?').length,2);
  assert.doesNotMatch(result.draft,/…/);
  assert.notEqual(result.draft,result.srt);
  for(const text of ['',' \nHi','a\n\nb','a\n00:00:00,000 --> 00:00:01,000']) {
    edits.set(2,{include:true,text});
    assert.throws(()=>reviewText(result.rows,edits),/3/);
  }
});
