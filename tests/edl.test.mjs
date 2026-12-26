import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {reconform, remap} from '../_build/js/release/build/bridge/bridge.js';

const srt=readFileSync('examples/source.srt','utf8');
const sample=readFileSync('examples/harbor.edl','utf8');
const map=readFileSync('examples/spans.json','utf8');

test('the documented EDL and the hand-authored map deliver the same two subtitle files',()=>{
  const {edl,...rest}=JSON.parse(reconform(srt,sample,'24','BOAT','Ferry.mov','',''));
  assert.deepEqual(rest,JSON.parse(remap(srt,map)));
  assert.equal(edl.video_events,4);
  assert.equal(edl.black_events,1);
  assert.equal(edl.selected_events,3);
  assert.equal(edl.output_ms,8500);
  assert.equal(edl.drop_frame,false);
  assert.doesNotMatch(JSON.stringify(edl),/Ferry|BOAT|Harbor/);
});

// Independent label counter. Advance through each actual frame: increment the
// frame field, then roll seconds and minutes and skip only invalid DF labels.
// No multiplication of timecode fields to recover frame indices.
function clock(rate,drop,hours) {
  let h=hours,m=58,s=48,f=0;
  const pad=x=>String(x).padStart(2,'0');
  return (n=0)=>{
    for(let step=0;step<n;++step){
      if(++f<rate) continue;
      f=0;
      if(++s<60) continue;
      s=0;
      if(++m===60){++h;m=0;}
      if(drop && m%10!==0)f=rate===60?4:2;
    }
    return [h,m,s].map(pad).join(':')+(drop?';':':')+pad(f);
  };
}

for (const [fps,nominal,drop,num,den] of [
  ['23.976',24,false,24000,1001], ['24',24,false,24,1], ['25',25,false,25,1],
  ['30000/1001',30,false,30000,1001], ['29.97',30,true,30000,1001], ['30',30,false,30,1],
  ['50',50,false,50,1], ['59.94',60,false,60000,1001],
  ['60000/1001',60,true,60000,1001], ['60',60,false,60,1],
]){
  test('1,250 edits across an hour boundary · '+fps+(drop?' DF':' NDF'),()=>{
    let state=511;
    const rand=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n;};
    const ms=x=>Math.round(x*den*1000/num);
    const rec=clock(nominal,drop,1), src=clock(nominal,drop,10);
    const origin=src(),start=rec(),lines=[],expected=[];
    let a=0,b=0;
    for(let i=1;i<=1250;++i){
      const gap=1+rand(20),len=1+rand(nominal*3);
      lines.push([i,'AX','V','C',src(gap),src(len),rec(),rec(len)].join('  '));
      a+=gap;
      expected.push({source_ms:ms(a),output_ms:ms(b),length_ms:ms(b+len)-ms(b)});
      a+=len;b+=len;
    }
    const result=JSON.parse(reconform(srt,lines.join('\r\n'),fps,'AX','',origin,start));
    assert.equal(result.error,undefined);
    assert.equal(result.edl.drop_frame,drop);
    assert.equal(result.edl.output_ms,ms(b));
    assert.deepEqual(result.spans,expected);
    assert.equal(result.spans.reduce((sum,x)=>sum+x.length_ms,0),ms(b));
  });
}

test('one source in a multi-reel timeline keeps both leading and trailing holes',()=>{
  const edl=sample.replace('BOAT','CUT1').replaceAll('BOAT','CUT2');
  const result=JSON.parse(reconform(srt,edl,'24','CUT1','','','00:59:59:00'));
  assert.deepEqual(result.spans,[{source_ms:8000,output_ms:1000,length_ms:2000}]);
  assert.equal(result.edl.output_ms,9500);
  assert.equal(result.edl.selected_events,1);
  assert.match(JSON.parse(reconform(srt,edl,'24','','','','')).error,/multiple/);
});
