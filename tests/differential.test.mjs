import test from 'node:test';
import assert from 'node:assert/strict';
import { conform, remap } from '../_build/js/release/build/bridge/bridge.js';

function random(seed) {
  let state = seed;
  return n => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor(state / 2 ** 32 * n);
  };
}
const stamp = t => new Date(t).toISOString().slice(11,23).replace('.',',');
const lines = cues => cues.map(({a,b}, i) =>
  (i + 1) + '\n' + stamp(a) + ' --> ' + stamp(b) + '\nrow ' + i).join('\n\n');

test('300 shuffled timelines agree with an independent millisecond occupancy oracle', () => {
  const roll = random(9817);
  for (let run=0;run<300;run++) {
    const cues = Array.from({length:1+roll(17)}, () => {
      const a = roll(80);
      return {a,b:a+1+roll(38)};
    });
    let cursor = 0;
    const spans = Array.from({length:roll(10)}, () => {
      const span = {source_ms:roll(120),output_ms:cursor+roll(8),length_ms:1+roll(40)};
      cursor = span.output_ms+span.length_ms;
      return span;
    });
    const actual = JSON.parse(remap(lines(cues), JSON.stringify(spans)));
    assert.ok(!actual.error, actual.error);
    const expected = [];
    const seen = new Set();
    spans.forEach(({source_ms,output_ms,length_ms}, k) => {
      cues.forEach(({a,b}, i) => {
        const active = [];
        for (let t=0;t<length_ms;t++) {
          const old = source_ms+t;
          if (old>=a && old<b) active.push(output_ms+t);
        }
        if (active.length) {
          expected.push([i,k,active[0],active.at(-1)+1,active.length !== b-a]);
          seen.add(i);
        }
      });
    });
    expected.sort((a,b) => a[1]-b[1] || cues[a[0]].a-cues[b[0]].a || a[0]-b[0]);
    assert.deepEqual(actual.rows.map(r=>[r.source_index,r.span_index,r.cue.start_ms,r.cue.end_ms,r.trimmed]),expected,'case '+run);
    assert.deepEqual(actual.unplaced,cues.map((_,i)=>i).filter(i=>!seen.has(i)));
  }
});

function signal(seconds, seed) {
  const roll = random(seed);
  const samples = new Int16Array(4000*seconds);
  let level;
  for (let i=0;i<samples.length;i++) {
    if (i%137===0) level=2+roll(21);
    samples[i]=(roll(1024)-512)*level;
  }
  return samples;
}
const pcm = samples => {
  const bytes = Buffer.alloc(samples.length*2);
  for (let i=0;i<samples.length;i++) bytes.writeInt16LE(samples[i],2*i);
  return bytes;
};
test('24 hard-cut edits with noise and gain preserve the known source at checked positions', () => {
  const roll = random(893311);
  const captions = lines([{a:1,b:8000}]);
  for (let run=0;run<24;run++) {
    const src=signal(16,77+run);
    const edit=new Int16Array(4*7300);
    const offsets=[roll(13000)+40000,roll(19000),roll(7000)+23000];
    const plan=[[0,2400,offsets[0]],[2400,4800,offsets[1]],[5300,7300,offsets[2]]];
    for(const [a,b,start] of plan) {
      for(let i=4*a;i<4*b;i++) edit[i]=Math.round(src[start+i-4*a]*0.63)+roll(13)-6;
    }
    const result = JSON.parse(conform(pcm(src),pcm(edit),captions,true)).alignment;
    const gaps=result.gaps.reduce((n,g)=>n+g.end_ms-g.start_ms,0);
    assert.equal(result.matched_ms+gaps,result.output_ms);
    assert.ok(result.matched_ms>=6630 && result.matched_ms<=6800,'coverage for case '+run+' = '+result.matched_ms);
    for(const s of result.spans) {
      const source=plan.find(([a,b])=>s.output_ms>=a && s.output_ms+s.length_ms<=b);
      assert.ok(source,'unjustified match #'+run);
      assert.ok(Math.abs(s.source_ms-(source[2]/4+s.output_ms-source[0]))<=0.5);
    }
  }
});
