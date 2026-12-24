'use strict';
const $=id=>document.getElementById(id);
const C=Caption;
let cues=[],selected=-1,page=0,undo=[],undoBytes=0,sourceName='Untitled project',mediaUrl=null,dirty=false;
const PAGE=100,MAX_UNDO=16*1024*1024;
let editorCue=null,sourceEpoch=0,zoom=1,viewStart=0,frame=0,cueExtent=0;
const example=[
 {start:600,end:2700,text:'Every voice deserves to be heard.'},
 {start:3000,end:5300,text:'Captions make information\naccessible to more people.'},
 {start:5500,end:8100,text:'Work with video and subtitles\nwithout sending files to a server.'},
 {start:8400,end:11200,text:'Adjust timing, review each line,\nand export your caption track.'},
 {start:11000,end:11700,text:'A short cue to review.'},
 {start:12000,end:14800,text:'Small adjustments make a difference.'}
];
function status(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error)}
function run(fn){try{fn()}catch(e){status(e.message,true)}}
function ms(input){return C.timestamp($(input).value)}
function clock(n){return C.format(Math.max(0,Math.min(C.MAX_TIME,Math.round(n))),true)}
function hasDraft(){
 const c=cues[selected];return !!c&&($('start').value!==clock(c.start)||$('end').value!==clock(c.end)||$('text').value!==c.text);
}
function draftStatus(){
 const pending=hasDraft();$('draft-state').textContent=pending?'Draft not applied':'';
 $('discard-draft').disabled=!pending;
}
function requireClean(){if(hasDraft())throw Error('Apply or discard the current cue draft first.')}
function resetDraft(){editorCue=null;render();status('Draft discarded.')}
function remember(){
 const bytes=JSON.stringify(cues).length*2;
 if(bytes>MAX_UNDO){undo=[];undoBytes=0;return}
 undo.push({cues,selected,bytes});undoBytes+=bytes;
 while(undo.length>20||undoBytes>MAX_UNDO)undoBytes-=undo.shift().bytes;
}
function change(next,index=selected){
 C.validate(next);if(JSON.stringify(next).length>8*1024*1024)throw Error('Project size limit exceeded.');
 remember();cues=next;selected=Math.min(index,cues.length-1);dirty=true;page=0;render();
}
function load(next,name,warnings=[]){
 if((dirty||hasDraft())&&!confirm('Discard current changes? Export them first to keep a copy.'))return;
 sourceEpoch++;$('source').value='';editorCue=null;zoom=1;$('zoom').value='1';viewStart=0;cues=next;selected=0;sourceName=name;undo=[];undoBytes=0;dirty=false;page=0;$('search').value='';$('only-issues').checked=false;render();status(warnings.length?warnings.join(' '):'Loaded '+cues.length+' cues.');
}
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function svg(tag,attrs){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n}
function render(){
 cueExtent=cues.reduce((m,c)=>Math.max(m,c.end),0);
 if($('loop-cue').checked&&!loopBounds())$('loop-cue').checked=false;
 const issues=C.analyze(cues),by=new Map();
 for(const i of issues){if(!by.has(i.index))by.set(i.index,[]);by.get(i.index).push(i)}
 const query=$('search').value.toLocaleLowerCase();
 const results=cues.map((c,i)=>({c,i})).filter(({c,i})=>(!query||c.text.toLocaleLowerCase().includes(query))&&(!$('only-issues').checked||by.has(i)));
 page=Math.max(0,Math.min(page,Math.ceil(results.length/PAGE)-1));
 $('filename').textContent=sourceName+(dirty?' • unsaved':'');
 $('count').textContent=cues.length.toLocaleString();$('flags').textContent=issues.length.toLocaleString();
 $('last').textContent=cues.length?clock(Math.max(...cues.map(c=>c.end))).slice(0,8):'00:00:00';
 const list=$('list');list.replaceChildren();
 for(const {c,i} of results.slice(page*PAGE,(page+1)*PAGE)){
  const b=el('button',undefined,'cue');b.type='button';b.setAttribute('aria-pressed',String(i===selected));
  b.append(el('span',String(i+1).padStart(2,'0'),'num'));const body=el('span');body.append(el('span',clock(c.start)+' – '+clock(c.end),'time'),el('span',c.text,'snippet'));b.append(body);
  if(by.has(i))b.append(el('span',String(by.get(i).length)+(by.get(i).length===1?' flag':' flags'),'flag'));
  b.addEventListener('click',()=>run(()=>{if(i===selected)return;requireClean();selected=i;render();list.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});}));list.append(b);
 }
 if(!results.length)list.append(el('p',cues.length?'No matching cues.':'Import subtitles or open the example to begin.','empty'));
 $('page-info').textContent=results.length?((page*PAGE)+1)+'–'+Math.min(results.length,(page+1)*PAGE)+' of '+results.length:'0 cues';
 $('prev-page').disabled=page===0;$('next-page').disabled=(page+1)*PAGE>=results.length;
 const cue=cues[selected];$('selected-title').textContent=cue?'Edit cue '+(selected+1):'Edit cue';
 if(editorCue!==cue){$('start').value=cue?clock(cue.start):'';$('end').value=cue?clock(cue.end):'';$('text').value=cue?.text??'';editorCue=cue;}draftStatus();
 $('cue-issues').textContent=cue?(by.get(selected)?.map(x=>x.detail).join(' · ')||'No review flags for this cue.'):'Select a cue to edit.';
 for(const id of ['start','end','text','apply','remove','seek'])$(id).disabled=!cue;
 for(const id of ['shift','retime','save-srt','save-vtt'])$(id).disabled=!cues.length;
 $('undo').disabled=!undo.length;
 $('split-cue').disabled=!cue;$('split-time').disabled=!cue;$('split-playhead').disabled=!cue;$('merge-cue').disabled=!cue||selected>=cues.length-1;
 renderTimeline();preview();transportState();
}
function extent(){const d=$('video').duration;return Math.max(1000,Number.isFinite(d)?d*1000:0,cueExtent)}
function viewport(){
 const max=extent(),span=Math.max(1,max/zoom);viewStart=Math.max(0,Math.min(viewStart,max-span));
 return {max,span,start:viewStart,end:viewStart+span};
}
function renderTimeline(){
 const t=$('timeline');t.replaceChildren();const {max,span,start,end}=viewport();
 const x=ms=>800*(ms-start)/span;
 $('timeline-pan').max=Math.max(0,Math.round(max-span));$('timeline-pan').value=Math.round(start);$('timeline-pan').disabled=zoom===1;
 $('timeline-window').textContent=clock(start)+' — '+clock(end);
 t.append(svg('rect',{x:0,y:0,width:800,height:88,rx:5,fill:'#10131b'}));
 for(let i=0;i<=8;i++){let xx=i*100;t.append(svg('line',{x1:xx,x2:xx,y1:0,y2:88,stroke:'#303848'}));
 if(i<8){const tick=svg('text',{x:xx+4,y:13,fill:'#aebaca','font-size':10,'font-family':'monospace'});tick.textContent=clock(start+i*span/8).slice(0,8);t.append(tick)}}
 const visible=cues.map((c,i)=>({c,i})).filter(({c})=>c.end>start&&c.start<end);
 const stride=Math.max(1,Math.ceil(visible.length/1000));
 const chosen=visible.filter(({i},j)=>j%stride===0||i===selected);
 chosen.sort((a,b)=>Number(a.i===selected)-Number(b.i===selected));
 for(const {c,i} of chosen){const l=Math.max(0,x(c.start)),r=Math.min(800,x(c.end));t.append(svg('rect',{x:l,y:21+(i%2)*28,width:Math.max(0,Math.min(800-l,Math.max(1,r-l))),height:23,rx:3,fill:i===selected?'#e8c5ff':'#596393','data-cue':i}))}
 const now=$('video').currentTime*1000;
 t.append(svg('line',{x1:x(now),x2:x(now),y1:0,y2:88,stroke:'#ffcf8a','stroke-width':2,id:'playhead',visibility:now>=start&&now<=end?'visible':'hidden'}));
}
function loopBounds(){const v=$('video'),c=cues[selected];return c&&Number.isFinite(v.duration)&&c.start/1000<v.duration&&c.end/1000<=v.duration?[c.start/1000,c.end/1000]:null}
function preview(){
 const v=$('video'),now=Math.round(v.currentTime*1000);
 $('position').textContent=clock(now);
 $('duration').textContent=Number.isFinite(v.duration)?'Duration '+clock(v.duration*1000):'Track duration '+clock(extent());
 const visible=[];for(const c of cues){if(c.start<=now&&now<c.end){visible.push(c.text);if(visible.length===4)break}}
 const text=visible.join('\n');if($('overlay').textContent!==text)$('overlay').textContent=text;
 const play=$('playhead');if(play){const {start,span,end}=viewport(),x=800*(now-start)/span;play.setAttribute('x1',x);play.setAttribute('x2',x);play.setAttribute('visibility',now>=start&&now<=end?'visible':'hidden')}
}
$('source').addEventListener('change',async()=>{let epoch;try{
 const f=$('source').files[0];if(!f)return;epoch=++sourceEpoch;if(f.size>8*1024*1024)throw Error('Subtitle file exceeds 8 MiB.');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());if(epoch!==sourceEpoch)return;const data=C.parse(text);load(data.cues,f.name,data.warnings);
 }catch(e){if(epoch===sourceEpoch)status(e.message,true)}finally{if(epoch===sourceEpoch)$('source').value=''}});
$('media').addEventListener('change',()=>{const f=$('media').files[0];if(!f)return;const v=$('video');v.pause();$('loop-cue').checked=false;if(mediaUrl)URL.revokeObjectURL(mediaUrl);mediaUrl=URL.createObjectURL(f);v.src=mediaUrl;v.style.display='block';$('placeholder').hidden=true;status('Local media: '+f.name)});
$('video').addEventListener('loadedmetadata',()=>{renderTimeline();preview();transportState()});$('video').addEventListener('timeupdate',preview);$('video').addEventListener('seeked',preview);$('video').addEventListener('error',()=>status('Media cannot be decoded by this browser. Try a supported MP4 or WebM file.',true));
$('timeline').addEventListener('click',e=>{const v=$('video');if(!Number.isFinite(v.duration))return;const r=$('timeline').getBoundingClientRect();v.currentTime=Math.min(v.duration,Math.max(0,(viewport().start+(e.clientX-r.left)/r.width*viewport().span)/1000));preview()});
$('sample').addEventListener('click',()=>load(example.map(c=>({...c})),'example.srt'));
$('apply').addEventListener('click',()=>run(()=>{if(selected<0)return;const next=cues.map((c,i)=>i===selected?{start:ms('start'),end:ms('end'),text:$('text').value.replace(/\r\n?/g,'\n')}:c);change(next);status('Cue updated.')}));
$('add').addEventListener('click',()=>run(()=>{requireClean();const start=Number.isFinite($('video').duration)?Math.round($('video').currentTime*1000):(cues.length?Math.max(...cues.map(c=>c.end))+250:0);change([...cues,{start,end:start+2000,text:'New caption'}],cues.length);page=Math.floor(selected/PAGE);render();status('New cue added. Edit its text and times.')}));
$('remove').addEventListener('click',()=>run(()=>{requireClean();if(selected<0)return;change(cues.filter((_,i)=>i!==selected));status('Cue removed. Undo is available.')}));
$('shift').addEventListener('click',()=>run(()=>{requireClean();const value=$('offset').value.trim();if(!value||!Number.isSafeInteger(Number(value)))throw Error('Enter a whole-number offset in milliseconds.');change(C.shift(cues,Number(value)));status('Offset applied to all cues.')}));
$('retime').addEventListener('click',()=>run(()=>{requireClean();change(C.retime(cues,ms('from-a'),ms('to-a'),ms('from-b'),ms('to-b')));status('Drift corrected across the track.')}));
$('undo').addEventListener('click',()=>run(()=>{requireClean();const previous=undo.pop();if(!previous)return;undoBytes-=previous.bytes;cues=previous.cues;selected=previous.selected;dirty=true;render();status('Previous edit restored.')}));
$('seek').addEventListener('click',()=>{const v=$('video');if(!Number.isFinite(v.duration)){status('Choose a local video first.',true);return}if(cues[selected].start/1000>v.duration){status('Cue starts after the media ends.',true);return}v.currentTime=cues[selected].start/1000;preview()});
for(const id of ['search','only-issues'])$(id).addEventListener('input',()=>{page=0;render()});
$('prev-page').addEventListener('click',()=>{page--;render()});$('next-page').addEventListener('click',()=>{page++;render()});
function save(vtt){run(()=>{requireClean();const text=C.serialize(cues,vtt);const url=URL.createObjectURL(new Blob([text],{type:vtt?'text/vtt':'text/plain'}));const a=el('a');a.href=url;a.download=sourceName.replace(/\.(srt|vtt)$/i,'')+(vtt?'.vtt':'.srt');a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);dirty=false;render();status('Exported '+cues.length+' cues.')})}
$('save-srt').addEventListener('click',()=>save(false));$('save-vtt').addEventListener('click',()=>save(true));
window.addEventListener('beforeunload',e=>{if(dirty||hasDraft()){e.preventDefault();e.returnValue=''}});
render();
for(const id of ['start','end','text'])$(id).addEventListener('input',draftStatus);
$('discard-draft').onclick=resetDraft;
$('split-playhead').onclick=()=>run(()=>{if(!Number.isFinite($('video').duration))throw Error('Load local media first.');$('split-time').value=clock($('video').currentTime*1000)});
$('split-cue').onclick=()=>run(()=>{requireClean();if(selected<0)return;const t=$('text');if(t.selectionStart!==t.selectionEnd)throw Error('Place the caret at a single text boundary.');change(C.splitCue(cues,selected,ms('split-time'),t.selectionStart));status('Cue split. Undo is available.')});
$('merge-cue').onclick=()=>run(()=>{requireClean();change(C.mergeNext(cues,selected));status('Cues merged. Undo is available.')});
$('zoom').onchange=()=>{const old=viewport();zoom=Number($('zoom').value);viewStart=old.start+old.span/2-extent()/zoom/2;renderTimeline()};
$('timeline-pan').oninput=()=>{viewStart=Number($('timeline-pan').value);renderTimeline()};
$('show-cue').onclick=()=>{if(selected<0)return;const c=cues[selected];viewStart=(c.start+c.end)/2-extent()/zoom/2;renderTimeline()};
$('import-button').onclick=()=>$('source').click();
$('media-button').onclick=()=>$('media').click();
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&selected>=0){e.preventDefault();$('apply').click()}
});
function transportState(){
 const v=$('video'),ready=Number.isFinite(v.duration)&&v.duration>0;
 for(const id of ['back','forward','transport-play','speed'])$(id).disabled=!ready;
 $('loop-cue').disabled=!loopBounds();
 $('transport-play').textContent=v.paused?'Play':'Pause';
 $('transport-status').textContent=!ready?'Load media to begin':v.paused?'Paused':'Playing';
}
function seekBy(delta){
 const v=$('video');if(!Number.isFinite(v.duration))return;
 $('loop-cue').checked=false;v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+delta));preview();
}
function playToggle(){
 const v=$('video');if(!Number.isFinite(v.duration))return;
 if(!v.paused){v.pause();return}
 const bounds=$('loop-cue').checked&&loopBounds();
 if(bounds&&(v.currentTime<bounds[0]||v.currentTime>=bounds[1]))v.currentTime=bounds[0];
 v.play().catch(e=>status(e.message,true));
}
function animate(){
 const v=$('video');frame=0;if(v.paused||v.ended)return;
 const bounds=$('loop-cue').checked&&loopBounds();
 if(bounds&&v.currentTime>=bounds[1]&&!v.seeking)v.currentTime=bounds[0];
 preview();frame=requestAnimationFrame(animate);
}
$('transport-play').onclick=playToggle;
$('back').onclick=()=>seekBy(-1);$('forward').onclick=()=>seekBy(1);
$('speed').onchange=()=>{$('video').playbackRate=Number($('speed').value)};
$('loop-cue').onchange=()=>{const bounds=loopBounds();if($('loop-cue').checked&&bounds){const v=$('video');v.currentTime=bounds[0];preview()}};
$('video').addEventListener('play',()=>{transportState();if(!frame)frame=requestAnimationFrame(animate)});
for(const ev of ['pause','ended','emptied','error'])$('video').addEventListener(ev,()=>{cancelAnimationFrame(frame);frame=0;transportState();preview()});
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.closest('input,textarea,select,button,summary,video,a,[contenteditable]'))return;
 if(e.code==='Space'){e.preventDefault();playToggle()}
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seekBy(e.key==='ArrowLeft'?-1:1)}
});
