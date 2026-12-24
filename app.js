'use strict';
const $=id=>document.getElementById(id);
const C=Caption;
let cues=[],selected=-1,page=0,undo=[],undoBytes=0,sourceName='Untitled project',mediaUrl=null,dirty=false;
const PAGE=100,MAX_UNDO=16*1024*1024;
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
 if(dirty&&!confirm('Discard current changes? Export them first to keep a copy.'))return;
 cues=next;selected=0;sourceName=name;undo=[];undoBytes=0;dirty=false;page=0;$('search').value='';$('only-issues').checked=false;render();status(warnings.length?warnings.join(' '):'Loaded '+cues.length+' cues.');
}
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function svg(tag,attrs){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n}
function render(){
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
  b.append(el('span',String(i+1).padStart(2,'0'),'num'));const body=el('span');body.append(el('span',clock(c.start).slice(3)+' – '+clock(c.end).slice(3),'time'),el('span',c.text,'snippet'));b.append(body);
  if(by.has(i))b.append(el('span',String(by.get(i).length)+' flags','flag'));
  b.addEventListener('click',()=>{selected=i;render();});list.append(b);
 }
 if(!results.length)list.append(el('p',cues.length?'No matching cues.':'Import subtitles or open the example to begin.','empty'));
 $('page-info').textContent=results.length?((page*PAGE)+1)+'–'+Math.min(results.length,(page+1)*PAGE)+' of '+results.length:'0 cues';
 $('prev-page').disabled=page===0;$('next-page').disabled=(page+1)*PAGE>=results.length;
 const cue=cues[selected];$('selected-title').textContent=cue?'Edit cue '+(selected+1):'Edit cue';
 $('start').value=cue?clock(cue.start):'';$('end').value=cue?clock(cue.end):'';$('text').value=cue?.text??'';
 $('cue-issues').textContent=cue?(by.get(selected)?.map(x=>x.detail).join(' · ')||'No review flags for this cue.'):'Select a cue to edit.';
 for(const id of ['start','end','text','apply','remove','seek'])$(id).disabled=!cue;
 for(const id of ['shift','retime','save-srt','save-vtt'])$(id).disabled=!cues.length;
 $('undo').disabled=!undo.length;
 renderTimeline();preview();
}
function extent(){const d=$('video').duration;return Math.max(1000,Number.isFinite(d)?d*1000:0,...cues.map(c=>c.end))}
function renderTimeline(){
 const t=$('timeline');t.replaceChildren();const max=extent();
 t.append(svg('rect',{x:0,y:0,width:800,height:64,rx:5,fill:'#10151d'}));
 for(let i=0;i<=8;i++){let x=i*100;t.append(svg('line',{x1:x,x2:x,y1:0,y2:64,stroke:'#303b4b'}))}
 // Bound SVG nodes even for very large subtitle files.
 const stride=Math.max(1,Math.ceil(cues.length/1000));
 for(let i=0;i<cues.length;i+=stride){const c=cues[i];t.append(svg('rect',{x:800*c.start/max,y:9+(i%2)*22,width:Math.max(1,800*(c.end-c.start)/max),height:17,rx:2,fill:i===selected?'#b8f0df':'#527b89'}))}
 const x=Math.min(800,800*$('video').currentTime*1000/max);t.append(svg('line',{x1:x,x2:x,y1:0,y2:64,stroke:'#ffcf8a','stroke-width':2,id:'playhead'}));
}
function preview(){
 const v=$('video'),now=Math.round(v.currentTime*1000);
 $('position').textContent=clock(now);
 $('duration').textContent=Number.isFinite(v.duration)?'Duration '+clock(v.duration*1000):'Track duration '+clock(extent());
 const visible=cues.filter(c=>c.start<=now&&now<c.end).slice(0,4);
 $('overlay').textContent=visible.map(c=>c.text).join('\n');
 const play=$('playhead');if(play){const x=Math.min(800,800*now/extent());play.setAttribute('x1',x);play.setAttribute('x2',x)}
}
$('source').addEventListener('change',async()=>{try{
 const f=$('source').files[0];if(!f)return;if(f.size>8*1024*1024)throw Error('Subtitle file exceeds 8 MiB.');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());const data=C.parse(text);load(data.cues,f.name,data.warnings);
 }catch(e){status(e.message,true)}finally{$('source').value=''}});
$('media').addEventListener('change',()=>{const f=$('media').files[0];if(!f)return;const v=$('video');v.pause();if(mediaUrl)URL.revokeObjectURL(mediaUrl);mediaUrl=URL.createObjectURL(f);v.src=mediaUrl;v.style.display='block';$('placeholder').hidden=true;status('Local media: '+f.name)});
$('video').addEventListener('loadedmetadata',()=>{renderTimeline();preview()});$('video').addEventListener('timeupdate',preview);$('video').addEventListener('seeked',preview);$('video').addEventListener('error',()=>status('Media cannot be decoded by this browser. Try a supported MP4 or WebM file.',true));
$('timeline').addEventListener('click',e=>{const v=$('video');if(!Number.isFinite(v.duration))return;const r=$('timeline').getBoundingClientRect();v.currentTime=Math.min(v.duration,Math.max(0,(e.clientX-r.left)/r.width*extent()/1000));preview()});
$('sample').addEventListener('click',()=>load(example.map(c=>({...c})),'example.srt'));
$('apply').addEventListener('click',()=>run(()=>{if(selected<0)return;const next=cues.map((c,i)=>i===selected?{start:ms('start'),end:ms('end'),text:$('text').value.replace(/\r\n?/g,'\n')}:c);change(next);status('Cue updated.')}));
$('add').addEventListener('click',()=>run(()=>{const start=Number.isFinite($('video').duration)?Math.round($('video').currentTime*1000):(cues.length?Math.max(...cues.map(c=>c.end))+250:0);change([...cues,{start,end:start+2000,text:'New caption'}],cues.length);page=Math.floor(selected/PAGE);render();status('New cue added. Edit its text and times.')}));
$('remove').addEventListener('click',()=>run(()=>{if(selected<0)return;change(cues.filter((_,i)=>i!==selected));status('Cue removed. Undo is available.')}));
$('shift').addEventListener('click',()=>run(()=>{const value=$('offset').value.trim();if(!value||!Number.isSafeInteger(Number(value)))throw Error('Enter a whole-number offset in milliseconds.');change(C.shift(cues,Number(value)));status('Offset applied to all cues.')}));
$('retime').addEventListener('click',()=>run(()=>{change(C.retime(cues,ms('from-a'),ms('to-a'),ms('from-b'),ms('to-b')));status('Drift corrected across the track.')}));
$('undo').addEventListener('click',()=>{const previous=undo.pop();if(!previous)return;undoBytes-=previous.bytes;cues=previous.cues;selected=previous.selected;dirty=true;render();status('Previous edit restored.')});
$('seek').addEventListener('click',()=>{const v=$('video');if(!Number.isFinite(v.duration)){status('Choose a local video first.',true);return}if(cues[selected].start/1000>v.duration){status('Cue starts after the media ends.',true);return}v.currentTime=cues[selected].start/1000;preview()});
for(const id of ['search','only-issues'])$(id).addEventListener('input',()=>{page=0;render()});
$('prev-page').addEventListener('click',()=>{page--;render()});$('next-page').addEventListener('click',()=>{page++;render()});
function save(vtt){run(()=>{const text=C.serialize(cues,vtt);const url=URL.createObjectURL(new Blob([text],{type:vtt?'text/vtt':'text/plain'}));const a=el('a');a.href=url;a.download=sourceName.replace(/\.(srt|vtt)$/i,'')+(vtt?'.vtt':'.srt');a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);dirty=false;render();status('Exported '+cues.length+' cues.')})}
$('save-srt').addEventListener('click',()=>save(false));$('save-vtt').addEventListener('click',()=>save(true));
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
render();
