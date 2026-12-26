// Each key has a Chinese and an English label. No remote translation service.
const phrases = {
  offline:['全程本地处理','Runs locally'],
  title:['剪完片，重新对齐字幕。','Retain your captions through a recut.'],
  explain:['用原声或剪辑清单找回挪动、删减或重复的片段，再逐句检查。','Find moved, cut or repeated sections by sound or edit list, then check each line.'],
  demo:['运行内置示例','Try the demo'], byaudio:['按音轨匹配','Match audio'], bymap:['用剪辑时间表','Use edit map'],
  byedl:['导入 EDL','Import EDL'], cuts:['剪辑清单 · CMX 3600','Cut list · CMX 3600'],
  edlPick:['拖放或选择 UTF-8 的 .edl','Drop or choose a UTF-8 .edl'],
  edlLimit:['仅支持单条视频轨道的等速硬切。有多个素材时，请展开上方选项，指定本份字幕对应的素材。','One video track, hard cuts at normal speed. Use the options above to select a source if the edit contains several.'],
  helpEdl:['EDL 模式无须音频。请选择真实帧率。跳帧计时由 FCM 标头决定，无标头时以视频事件的分号识别。素材为同一帧率，出点不包含在内。若多个文件共用同一卷号且缺少名称，请先拆分清单。','EDL mode needs no audio. Choose the actual frame rate. FCM selects drop-frame numbering, otherwise a semicolon in the video events indicates it. Use one frame rate and exclusive out points. Split lists that reuse a reel for several unnamed files.'],
  rate:['时间线帧率','Timeline fps'], pickRate:['选择帧率','Choose a rate'],
  needRate:['请先按剪辑工程设置选择时间线帧率。','Select the timeline frame rate from your project settings.'],
  origins:['指定源素材和起始时间码（可选）','Source selection and timecode origins (optional)'],
  reel:['卷号 · Reel','Reel'], clip:['素材名称 · Clip','Clip name'],
  srcZero:['原片零点','Source zero'],recZero:['成片零点','Record zero'],
  firstCut:['首个视频事件','First video event'],
  selectionHelp:['卷号和素材名称需完全匹配。名称取自 FROM CLIP NAME，缺失时取 SOURCE FILE。零点分别对应原字幕和成片的 0 秒，格式为 HH:MM:SS:FF。','Match the reel and clip name exactly. The name comes from FROM CLIP NAME or, if absent, SOURCE FILE. Enter the timecodes for zero seconds in the source SRT and output as HH:MM:SS:FF.'],
  events:['个视频事件','video events'],blacks:['留黑','Black'], audioIgnored:['忽略音频事件','Audio events ignored'],
  demoEdl:['运行 EDL 示例','Try an EDL'],demoCuts:['码头 · 24 fps · 示例','Harbor · 24 fps · demo'],
  edlDone:['示例选中了 3 个视频片段，中间留黑 1 秒。第 4 句出现两次，第 2 句需要检查。','The demo maps 3 clips around 1 second of black. Line 4 plays twice and line 2 needs review.'],
  reset:['清空','Clear'], src:['原片音频','Source audio'], dst:['剪辑版音频','Edited audio'],
  spans:['时间表 JSON','Edit map · JSON'], srt:['原片字幕','Source captions'],
  pauses:['接续同一片段内不超过 1 秒的静音','Bridge pauses of up to 1 s within the same passage'],
  cancel:['取消','Cancel'],run:['开始对齐','Align captions'], review:['检查结果','Review'],
  report:['原始报告','Original report'], saveMap:['导出时间表','Edit map'],
  listen:['剪辑版试听','Edited audio'], prev:['上一页','Back'], next:['下一页','Next'],
  key:['同色代表相同原片起点 · 斜线区未匹配','Same source start, same color · Hatching shows unmatched time'],
  draft:['含截断的原始草稿','Unedited draft'], save:['导出勾选的 SRT','Export selected SRT'],
  help:['适用范围和使用提示','Limitations and tips'],
  help1:['适合保留原声的等速硬切。重配音、变速、强背景音乐和很短的片段可能匹配失败。请抽听每个片段，尤其是切点附近。','Designed for same-speed hard cuts that retain the recording. Re-dubs, time-stretching, loud overlays and short clips may fail. Check each section, especially near cuts.'],
  help2:['浏览器解码格式因设备而异。优先用 WAV 或 MP3。若视频打不开，请先导出音频。较长的文件可用仓库里的 FFmpeg 命令行工具。','Browser codecs vary. Try WAV or MP3. Extract audio if a video cannot be read. Use the repository’s FFmpeg command-line tool for longer recordings.'],
  help3:['勾选代表纳入导出。截断行保留原文，请按实际内容修改后手动勾选。草稿和原始报告不含人工改动。更换输入、清空或关闭页面会丢失未导出的修改。','Check a row to export it. Partial lines keep their original words. Correct them before selecting. Draft and report exclude manual edits. Replacing an input, clearing or closing the page discards unsaved changes.'],
  help4:['时间表为按成片顺序排列的 JSON 数组。每段填写原片起点、成片起点和长度，单位毫秒。成片区间不可重叠。','Edit maps are JSON arrays ordered by output time. Use source start, output start and duration in integer milliseconds. Output spans may not overlap.'],
  help5:['这个例子把原片 8 秒到 10 秒放在成片开头。需要纠正匹配时，可下载时间表，修改后再用「剪辑时间表」模式导入。','The example moves source seconds 8–10 to the start of the edit. To fix a match, export the map, edit it and load it in edit-map mode.'],
  credit:['由 OpenAI Codex 协助开发','Built with OpenAI Codex assistance'],
  audioPick:['拖到这里，或点击选择音频','Drop or choose an audio file'],
  subsPick:['拖放或选择 UTF-8 的 .srt','Drop or choose a UTF-8 .srt'],
  jsonPick:['拖放或选择 .json 文件','Drop or choose a .json file'],
  audioLimit:['每段音频最多 15 分钟、120 MiB。仅处理音轨。','Audio only · Up to 15 min and 120 MiB per clip.'],
  mapLimit:['按成片时间排序，起点与长度均为整数毫秒。示例见下方。','Order by output time. Use whole milliseconds. See example below.'],
  need:['请先选好各项文件。','Choose each of the required files.'],
  subLimit:['单个文本文件请控制在 8 MiB 以内。','Text files may be at most 8 MiB each.'],
  badText:['文本无法读取，请先另存为 UTF-8。','Save the text as UTF-8, then try again.'],
  decodeFail:['解码失败，请先转为 WAV 或 MP3。','Cannot decode this file. Try WAV or MP3.'],
  interrupted:['已取消。','Cancelled.'], waiting:['正在对齐字幕…','Aligning captions…'], decoding:['正在解码…','Decoding…'],
  fail:['处理失败','Processing failed'], unsupported:['浏览器无法启动本地计算，请用新版桌面浏览器直接打开下载的 HTML。','Cannot start local processing. Open the downloaded HTML directly in a current desktop browser.'],
  none:['没有定位到字幕。请核对原片、成片、时间码和字幕。','No captions aligned. Check your inputs or supply an edit map.'],
  demoDone:['示例已运行。声音是合成的风噪，字幕是区间标记。第 4 行被重用，第 2 行只保留了一部分，第 3 行没有定位到。','Demo uses synthetic wind noise. Labels mark time intervals. Line 4 is replayed, line 2 is trimmed, and line 3 is unplaced.'],
  demoTrack:['示例风噪','Demo wind noise'], demoSrt:['示例字幕','Demo captions'],
  whole:['完整','Whole'], partial:['截断','Partial'], all:['成片','Output'], missing:['未定位','Unplaced'],
  noRows:['这里没有符合条件的字幕。','No matching captions.'], search:['查找原字幕文字','Search original text'],
  missingHint:['这些原片字幕与任何已知片段都不相交，可能已删除，也可能漏配。','No known span intersects these source lines. They may have been removed or missed.'],
  reviewHint:['截断行保留了原句，请对照成片改写并勾选。只导出勾选的行，原始草稿保留全部已定位行。','Partial rows keep the entire sentence. Check against the edit and select. The unedited draft includes every placed row.'],
  selection:['勾选导出','Include in export'], jump:['试听','Play from'], orig:['原片','Source'], span:['片段','Clip'],
  selected:['已勾选','Selected'], invalid:['请检查这一行的空行或误粘贴的时间码','Remove blank lines or extra timestamps from row'],
  ratio:['匹配时长','Mapped duration'], inferred:['推断静音','Inferred pauses'], manual:['手动时间表','Manual map'],
  gaps:['未匹配','Unmatched'], clipped:['部分保留','Partial'], count:['段','clips'],replacing:['继续会丢失尚未导出的修改。继续吗？','This will discard unexported edits. Continue?'],
  listenFail:['这段音频暂时无法试听，仍可编辑和导出。','Playback unavailable. Editing and export still work.'],
  inputOnlyOne:['每个位置只能选一个文件。','Drop one file per slot.'],
  tooLong:['修改后的字幕文本过大，请分段处理。','Edited text is too long. Split the timeline.']
};
const $ = id => document.getElementById(id);
const ids = ['original','edited','mapping','edl','subs'];
const options = ['fps','reel','clip','sourceStart','recordStart'];
const previous = new Map();
function resetOptions(sample=false){
  for(const id of options){
    const value=sample && id==='fps'?'24':'';
    $(id).value=value;
    previous.set(id,value);
  }
  $('origins').open=false;
}
resetOptions();
const inputs = new Map(), choices = new Map();
const getLang = () => (navigator.language || 'en').toLowerCase().startsWith('zh') ? 0 : 1;
let lang=getLang(), mode='audio', filter='all', page=0, dirty=false, demoMode=false, report=null;
let playbackUrl, engine=null, serial=0, busy=false;
const t = key => phrases[key][lang];
const buttons = Array.from(document.querySelectorAll('[data-filter]'));
const PAGE_SIZE=35;
const inform = (message='', kind='') => {
  $('status').className=kind;
  $('status').textContent=message;
};
const discard = () => !dirty || confirm(t('replacing'));
const seconds = n => (n/1000).toFixed(2)+' s';
const time = ms => clockTime(ms).replace(/^00:/,'').replace(',','.');
function refresh() {
  document.documentElement.lang = lang ? 'en' : 'zh-CN';
  document.title = 'CutCue · '+t('title');
  for (const el of document.querySelectorAll('[data-i]')) el.textContent=t(el.dataset.i);
  $('lang').textContent = lang ? '中文' : 'English';
  $('find').placeholder=t('search');
  $('find').setAttribute('aria-label',t('search'));
  $('exportMap').textContent=t('saveMap');
  $('limit').textContent=t(mode+'Limit');
  $('byEdl').setAttribute('aria-pressed',mode==='edl');
  $('edlField').hidden=$('edlOptions').hidden=mode!=='edl';
  $('recordStart').placeholder=t('firstCut');
  $('demo').querySelector('[data-i]').textContent=t(mode==='edl'?'demoEdl':'demo');
  for(const id of options) $(id).disabled=busy || (demoMode && mode==='edl');
  $('byMap').setAttribute('aria-pressed',mode==='map');
  $('byAudio').setAttribute('aria-pressed',mode==='audio');
  $('subnum').textContent = mode==='audio'?'03':'02';
  $('originalField').hidden=$('editedField').hidden=$('pauseOpt').hidden=mode!=='audio';
  $('mappingField').hidden=mode!=='map';
  $('run').disabled=busy;
  $('stop').hidden=!busy;
  for (const id of ids) {
    const file=inputs.get(id);
    const isDemo=demoMode && (id==='subs' || (mode==='edl'?id==='edl':id==='original'||id==='edited'));
    const label=isDemo ? t(id==='subs'?'demoSrt':id==='edl'?'demoCuts':'demoTrack') :
      file?.name || t(id==='subs'?'subsPick':id==='mapping'?'jsonPick':id==='edl'?'edlPick':'audioPick');
    const field=$(id+'Field');
    field.classList.toggle('filled',!!file||isDemo);
    $(id+'Name').textContent=label;
    $(id+'Name').title=label;
    field.querySelector('.pick').textContent=file||isDemo?'✓':'＋';
  }
  if(report) { summary(); drawList(); }
}
function clearResults(){
  ++serial;
  if(engine) { engine.terminate();engine=null; }
  busy=false;
  const player=$('player');
  if(playbackUrl) {
    player.pause(); player.removeAttribute('src');player.load();
    URL.revokeObjectURL(playbackUrl);
    playbackUrl=null;
  }
  if(demoMode && mode==='edl') resetOptions();
  report=null; dirty=false; demoMode=false; choices.clear();
  $('find').value=''; filter='all';page=0;
  $('result').hidden=true;$('list').replaceChildren();
  $('warning').textContent='';
  inform();
}
function replace(id,f) {
  $(id).value='';
  if (!f || !discard()) return;
  if(id==='edl' && inputs.has('edl')) resetOptions();
  clearResults(); inputs.set(id,f); refresh();
}
for (const id of ids) {
  const slot=$(id+'Field');
  $(id).onchange = e=>replace(id,e.target.files?.[0]);
  slot.ondragover=e=>{e.preventDefault();slot.classList.add('drop');};
  slot.ondragleave=()=>slot.classList.remove('drop');
  slot.ondrop=e=>{
    e.preventDefault();slot.classList.remove('drop');
    if(e.dataTransfer.files.length!==1) return inform(t('inputOnlyOne'),'error');
    replace(id,e.dataTransfer.files[0]);
  };
}
for(const event of ['dragover','drop']) document.addEventListener(event,e=>e.preventDefault());
function changeMode(next){
  if(mode===next || !discard()) return;
  clearResults();mode=next;refresh();
}
$('byEdl').onclick=()=>changeMode('edl');
for(const id of options) $(id).oninput=()=>{
  if(!discard()){ $(id).value=previous.get(id); return; }
  previous.set(id,$(id).value);
  if(report || $('status').textContent) {clearResults();refresh();}
};
$('byMap').onclick=()=>changeMode('map');
$('byAudio').onclick=()=>changeMode('audio');
$('lang').onclick=()=>{
  lang=1-lang;
  if(demoMode && report?.rows.length) inform(t(report.edl?'edlDone':'demoDone'));
  else if(!busy && report && !report.rows.length) inform(t('none'),'error');
  else if(!busy) inform();
  refresh();
};
$('reset').onclick=()=>{
  if(!discard()) return;
  clearResults();inputs.clear();resetOptions();$('pause').checked=true;refresh();
};
$('stop').onclick=()=>{clearResults();refresh();inform(t('interrupted'));};
$('pause').onchange=()=>{
  if(!discard()) { $('pause').checked=!$('pause').checked; return; }
  const rerun=demoMode;
  clearResults();refresh();if(rerun) run(true);
};
window.addEventListener('beforeunload',e=>{
  if(dirty){e.preventDefault();e.returnValue='';}
});
async function readText(file){
  if(file.size>8*1024*1024) throw Error(t('subLimit'));
  try {return new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}
  catch {throw Error(t('badText'));}
}
async function decode(file){
  if(file.size>120*1024*1024) throw Error(t('audioLimit'));
  let decoded;
  try {
    const offline = new OfflineAudioContext(1,1,16000);
    decoded=await offline.decodeAudioData(await file.arrayBuffer());
  } catch {throw Error(t('decodeFail'));}
  if(decoded.duration>900) throw Error(t('audioLimit'));
  if(decoded.sampleRate!==16000 || !decoded.length) throw Error(t('decodeFail'));
  return Array.from({length:decoded.numberOfChannels},(_,c)=>decoded.getChannelData(c).slice());
}
function failRun(err){
  clearResults(); refresh(); inform(t('fail')+' · '+err.message,'error');
}
async function run(demo){
  if(!demo && demoMode) demo=true;
  const required=mode==='audio'?['original','edited','subs']:[mode==='edl'?'edl':'mapping','subs'];
  if(!demo && required.some(id=>!inputs.has(id)))return inform(t('need'),'error');
  if(!demo && mode==='edl' && !$('fps').value){
    $('fps').focus();return inform(t('needRate'),'error');
  }
  if(!discard()) return;
  clearResults();
  if(demo){
    if(mode!=='edl')mode='audio';
    inputs.clear();resetOptions(mode==='edl');
  }
  busy=true; demoMode=demo;
  const ticket=serial;
  refresh();
  let playback=null;
  try {
    const data={srt:demo?DEMO_SRT:await readText(inputs.get('subs')),bridge:$('pause').checked};
    if(ticket!==serial) return;
    if(mode==='edl') {
      data.edl=demo?DEMO_EDL:await readText(inputs.get('edl'));
      for(const id of options) data[id]=$(id).value.trim();
    } else if(demo) {
      data.samples=demoAudio();
      playback=new Blob([wavBytes(data.samples[1])],{type:'audio/wav'});
    } else if (mode==='map'){
      data.timeline=await readText(inputs.get('mapping'));
    } else {
      inform(t('src')+' · '+t('decoding'),'busy');
      const a=await decode(inputs.get('original'));
      if(ticket!==serial) return;
      inform(t('dst')+' · '+t('decoding'),'busy');
      const b=await decode(inputs.get('edited'));
      data.tracks=[a,b];
      playback=inputs.get('edited');
    }
    if(ticket!==serial) return;
    inform(t('waiting'),'busy');
    const workerUrl=URL.createObjectURL(new Blob([$('engine').textContent],{type:'text/javascript'}));
    try { engine=new Worker(workerUrl); } finally { URL.revokeObjectURL(workerUrl); }
    engine.onerror=()=>{if(ticket===serial)failRun(Error(t('unsupported')));};
    engine.onmessage=event=>{
      if(ticket!==serial) return;
      engine.terminate();engine=null;busy=false;
      if(event.data.error) return failRun(Error(event.data.error));
      report=event.data;
      if(playback){
        playbackUrl=URL.createObjectURL(playback);
        $('player').src=playbackUrl;
      }
      $('playerRow').hidden=!playback;
      $('result').hidden=false;
      if(!report.rows.length) inform(t('none'),'error');
      else inform(demo?t(report.edl?'edlDone':'demoDone'):'');
      refresh();
      if($('result').getBoundingClientRect().top>window.innerHeight*.66) $('result').scrollIntoView({block:'start'});
    };
    const transfers=(data.tracks?.flat() ?? data.samples ?? []).map(a=>a.buffer);
    engine.postMessage(data,transfers);
  } catch (err) {if(ticket===serial) failRun(err);}
}
$('demo').onclick=()=>run(true);
$('run').onclick=()=>run(false);

function summary(){
  const a=report.alignment,spans=report.spans;
  const last=spans.at(-1);
  const end=a?.output_ms ?? report.edl?.output_ms ?? (last ? last.output_ms+last.length_ms : 0);
  $('end').textContent=time(end);
  $('coverage').textContent=a ? t('ratio')+' '+seconds(a.matched_ms)+' / '+seconds(end)+' · '+spans.length+' '+t('count') :
    t('manual')+' · '+spans.length+' '+t('count');
  $('gaps').textContent=a?t('gaps')+' '+seconds(end-a.matched_ms)+' · '+t('inferred')+' '+seconds(a.bridged_ms):'';
  if(report.edl){
    const e=report.edl;
    $('coverage').textContent='EDL · '+e.fps+' fps '+(e.drop_frame?'DF':'NDF')+' · '+e.selected_events+' / '+e.video_events+' '+t('events');
    $('gaps').textContent=t('recZero')+' '+e.record_start+' · '+t('blacks')+' '+e.black_events+' · '+t('audioIgnored')+' '+e.audio_events;
  }
  const canvas=$('strip'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.fillStyle='#224248';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#48696c';ctx.lineWidth=1.6;
  ctx.beginPath();
  for(let x=-h;x<w;x+=10){ctx.moveTo(x,h);ctx.lineTo(x+h,0);}
  ctx.stroke();
  const colors=['#84e2b9','#9ebefa','#ffc480','#d8b7ef','#e5df97','#7dcfd7','#ee9f9d'];
  const seen=new Map();
  for(const s of spans) {
    if(!seen.has(s.source_ms)) seen.set(s.source_ms,seen.size);
    const col=colors[seen.get(s.source_ms)%colors.length];
    const x=s.output_ms/end*w, width=s.length_ms/end*w;
    ctx.fillStyle=col;ctx.fillRect(x,0,width,h);
    ctx.fillStyle='#0d3c3d';ctx.fillRect(x,0,Math.min(2,width*.05),h);
    if(width>135) {ctx.font='bold 18px monospace';ctx.fillText(time(s.source_ms),x+11,h/2+6);}
  }
  const n=report.rows.length,partial=report.rows.reduce((sum,row)=>sum+Number(row.trimmed),0);
  const counts={all:n,whole:n-partial,partial,missing:report.unplaced.length};
  for(const b of buttons)b.textContent=t(b.dataset.filter)+' '+counts[b.dataset.filter];
  $('draft').disabled=!report.draft;
  $('exportMap').disabled=!report.spans.length;
}
function showSelected(){
  let n=0;
  report.rows.forEach((r,i)=>{ if(choices.get(i)?.include ?? !r.trimmed)++n; });
  $('nSelected').textContent=t('selected')+'  '+n+' / '+report.rows.length;
  $('exportSrt').disabled=n===0;
}
function element(tag,cls,text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
}
function drawList(){
  const missing=filter==='missing', player=$('player');
  const results=shownRows(report,filter,$('find').value);
  const lastPage=Math.max(0,Math.ceil(results.length/PAGE_SIZE)-1);
  page=Math.min(page,lastPage);
  const list=$('list');list.replaceChildren();
  $('guide').textContent=t(missing?'missingHint':'reviewHint');
  for(const button of buttons) button.setAttribute('aria-pressed',button.dataset.filter===filter);
  $('page').textContent=(page+1)+' / '+(lastPage+1);
  $('prev').disabled=page===0;
  $('next').disabled=page===lastPage;
  $('page').parentNode.hidden=!lastPage;
  if(!results.length) list.append(element('p','empty',t('noRows')));
  for(const i of results.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE)) {
    const r=missing ? null : report.rows[i];
    const index=missing?report.unplaced[i]:r.source_index;
    const source=report.source[index], cue=r?.cue ?? source;
    const row=element('div','row'+(missing?' missing':r.trimmed?' cut':''));
    const info=element('div','time');
    const start=time(cue.start_ms)+' – '+time(cue.end_ms);
    const jump=element(!missing&&playbackUrl?'button':'span','jump',start);
    if(jump.tagName==='BUTTON'){
      jump.textContent='▶ '+start;
      jump.setAttribute('aria-label',t('jump')+' '+start);
      jump.onclick=async()=>{
        const ref=serial;
        try {
          player.currentTime=Math.max(0,cue.start_ms/1000-.12);
          await player.play();
        }catch{ if(ref===serial) $('warning').textContent=t('listenFail'); }
      };
    }
    info.append(jump,element('span','',t('orig')+' #'+(index+1)+(r?' · '+t('span')+' '+(r.span_index+1):'')));
    if(missing) row.append(info,element('div','line',source.text));
    else {
      const decision=choices.get(i) ?? {include:!r.trimmed,text:cue.text};
      const check=element('input');check.type='checkbox';check.checked=decision.include;
      check.setAttribute('aria-label',t('selection')+' '+(i+1));
      const field=element('textarea');field.rows=Math.min(5,decision.text.split('\n').length);
      field.setAttribute('aria-label',t('srt')+' '+(i+1));field.spellcheck=false;
      field.maxLength=Math.max(32768,cue.text.length);field.value=decision.text;
      const update=()=>{
        dirty=true;
        choices.set(i,{include:check.checked,text:field.value});
        $('warning').textContent='';
      };
      check.onchange=()=>{update();showSelected();};
      field.oninput=update;
      row.append(check,info,field);
    }
    row.append(element('span','tag',t(missing?'missing':r.trimmed?'clipped':'whole')));
    list.append(row);
  }
  showSelected();
}
function goPage(p){
  page=p;drawList();
  document.querySelector('.rowtools').scrollIntoView({block:'start'});
}
$('prev').onclick=()=>goPage(Math.max(0,page-1));
$('next').onclick=()=>goPage(page+1);
for(const button of buttons) button.onclick=()=>{filter=button.dataset.filter;page=0;drawList();};
$('find').oninput=()=>{page=0;drawList();};
function download(name,text,mime='application/json') {
  const link=element('a');
  link.href=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));link.download=name;
  document.body.appendChild(link); link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
$('exportMap').onclick=()=>download('spans.json',JSON.stringify(report.spans,null,2)+'\n');
$('exportReport').onclick=()=>{
  const {draft,srt,...original}=report;
  download('report.json',JSON.stringify(original,null,2)+'\n');
};
$('draft').onclick=()=>download('review-draft.srt',report.draft,'text/plain');
$('exportSrt').onclick=()=>{
  let size=0;
  for(const decision of choices.values())size+=decision.text.length;
  if(size>8388608){$('warning').textContent=t('tooLong');return;}
  try {
    const text=reviewText(report.rows,choices);
    if(!text)return;
    download(choices.size?'reviewed.srt':'full-lines.srt',text,'text/plain');
    dirty=false;$('warning').textContent='';
  } catch(err){
    $('warning').textContent=t('invalid')+' #'+err.message;
    if(err instanceof RangeError && /^[0-9]+$/.test(err.message)){
      filter='all';$('find').value='';
      const pos=Number(err.message)-1;
      goPage(Math.floor(pos/PAGE_SIZE));
      $('list').querySelectorAll('textarea')[pos%PAGE_SIZE]?.focus();
    }
  }
};
refresh();
