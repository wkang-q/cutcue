import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { Script } from 'node:vm';
const utf = path => readFileSync(path,'utf8').replace(/\r\n/g,'\n');
const local = path => utf('web/'+path).replace(/^export (function|const) /gm,'$1 ');
const compiled = utf('_build/js/release/build/bridge/bridge.js');
const exportLine = /\bexport\s*\{([^}]+)\}\s*;?\s*$/;
const text = compiled.match(exportLine)?.[1];
if(!text) throw Error('MoonBit JS bridge needs a final named export list');
const exported = text.split(',').map(x=>x.trim()).filter(Boolean);
const pairs = exported.map(name=>{
  const [local, pub=local]=name.split(/\s+as\s+/);
  if(!/^[a-zA-Z_$][\w$]*$/.test(local) || !['conform','remap','reconform'].includes(pub)) throw Error('Unexpected export '+name);
  return pub+':'+local;
});
if(new Set(pairs.map(x=>x.split(':')[0])).size!==3) throw Error('Expected conform, remap and reconform');
const engine = 'const api = (()=>{\n'+compiled.replace(exportLine,'')+'\nreturn {'+pairs.join(',')+'};\n})();\n'+
  local('audio.mjs')+'\n'+local('worker.js');
const app = '(()=>{\n"use strict";\nconst DEMO_SRT='+JSON.stringify(utf('examples/source.srt'))+
  ';\nconst DEMO_EDL='+JSON.stringify(utf('examples/harbor.edl'))+
  ';\n'+local('audio.mjs')+'\n'+local('review.mjs')+'\n'+utf('web/app.js')+'\n})();';
for(const [name,script] of Object.entries({engine,app})){
  if(/<\/script/i.test(script)) throw Error('Unexpected end tag in '+name);
  new Script(script,{filename:name+'.js'});
}
const template = utf('web/index.html');
const license = utf('LICENSE').trim();
const parts = {ENGINE:engine,APP:app,STYLE:utf('web/style.css')};
const html = template.replace(/\/\*(STYLE|ENGINE|APP)\*\//g,(_,name)=>parts[name])
  .replace('</html>',()=>'\n<!--\n'+license+'\n-->\n</html>');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/CutCue.html',html);
console.log('dist/CutCue.html · %d bytes',Buffer.byteLength(html));
