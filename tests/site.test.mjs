import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import {demoAudio} from '../web/audio.mjs';
const site=readFileSync('dist/CutCue.html','utf8');
const srt=readFileSync('examples/source.srt','utf8');
const scripts=[...site.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];

test('single file has no remote dependencies and has a closed connection policy',()=>{
  assert.equal(scripts.length,2);
  assert.match(site,/connect-src 'none'/);
  assert.doesNotMatch(site,/<(?:script|img|iframe|audio|link)\b[^>]*(?:src|href)=/i);
  const ids=[...site.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,id] of scripts[1][1].matchAll(/\$\('(\w+)'\)/g))assert.ok(ids.includes(id),id);
  assert.doesNotMatch(scripts[1][1],/\.innerHTML\b|\.outerHTML\b|\beval\(/);
});
test('embedded worker runs the core for all three workflows and reports errors',()=>{
  const results=[];
  const self={postMessage:data=>results.push(data)};
  new Script(scripts[0][1]).runInNewContext({self,TextDecoder,TextEncoder,Uint8Array,Uint16Array,ArrayBuffer,DataView});
  self.onmessage({data:{samples:demoAudio(),srt,bridge:true}});
  self.onmessage({data:{timeline:JSON.stringify(results[0].spans),srt}});
  self.onmessage({data:{timeline:'[1]',srt}});
  assert.equal(results[0].rows.length,4);
  assert.equal(results[0].draft,results[1].draft);
  assert.ok(results[2].error);
  const edl=readFileSync('examples/harbor.edl','utf8');
  self.onmessage({data:{edl,fps:'24',srt}});
  self.onmessage({data:{edl,fps:'24',srt,clip:'missing'}});
  assert.equal(results[3].edl.selected_events,3);
  assert.deepEqual(JSON.parse(JSON.stringify(results[3].spans)),JSON.parse(readFileSync('examples/spans.json')));
  assert.equal(results[3].alignment,null);
  assert.ok(results[4].error);
  for (const r of results.slice(0,2)) assert.ok(!Object.hasOwn(r,'edl'));
});
