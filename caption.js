/* Caption Workbench: plain-text subtitles with integer millisecond timing. */
(function(root){
'use strict';
const MAX=8*1024*1024, MAX_CUES=20000, MAX_TIME=359999999;
function timestamp(s){
 const m=/^(?:(\d{1,3}):)?([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(s.trim());
 if(!m)throw Error('Invalid timestamp: '+s.slice(0,80));
 const n=((Number(m[1]||0)*60+Number(m[2]))*60+Number(m[3]))*1000+Number(m[4]);
 if(n>MAX_TIME)throw Error('Timestamp exceeds supported range.');
 return n;
}
function format(n,vtt=false){
 if(!Number.isSafeInteger(n)||n<0||n>MAX_TIME)throw Error('Invalid time.');
 const p=(x,w=2)=>String(x).padStart(w,'0');
 return p(Math.floor(n/3600000))+':'+p(Math.floor(n/60000)%60)+':'+p(Math.floor(n/1000)%60)+(vtt?'.':',')+p(n%1000,3);
}
function validate(cues){
 if(!Array.isArray(cues)||cues.length>MAX_CUES)throw Error('Cue count limit exceeded.');
 for(const c of cues){
  if(!Number.isSafeInteger(c.start)||!Number.isSafeInteger(c.end)||c.start<0||c.end>MAX_TIME||c.end<=c.start)throw Error('Every cue needs a nonnegative start and a later end.');
  if(typeof c.text!=='string'||!c.text.trim()||c.text.length>32768||c.text.includes('\0')||/\n[ \t]*\n/.test(c.text)||c.text.includes('\r'))throw Error('Cue text is empty, too long or contains blank lines.');
 }
 return cues;
}
function parse(source){
 if(typeof source!=='string'||source.length>MAX)throw Error('Subtitle exceeds input limit.');
 const normalized=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 if(!normalized)throw Error('No subtitles found.');
 const vtt=/^WEBVTT(?:[ \t].*)?(?:\n|$)/.test(normalized);
 const blocks=normalized.split(/\n[ \t]*\n+/);
 if(vtt){const header=blocks.shift();if(header.includes('-->'))throw Error('WebVTT header must be separated from cues by a blank line.');}
 const cues=[], warnings=[];
 for(let block of blocks){
  const lines=block.split('\n');
  if(vtt&&/^(NOTE(?:\s|$)|STYLE$|REGION$)/.test(lines[0])){
   warnings.push('Non-cue WebVTT block omitted.');continue;
  }
  if(lines[0]&&!lines[0].includes('-->'))lines.shift();
  const timing=/^\s*(\S+)\s+-->\s+(\S+)(?:[ \t]+(.*))?\s*$/.exec(lines.shift()||'');
  if(!timing)throw Error('Invalid cue timing at cue '+(cues.length+1)+'.');
  if(timing[3])warnings.push('Cue positioning/settings omitted.');
  const text=vtt?lines.join('\n').replace(/&(amp|lt|gt);/g,(_,k)=>({amp:'&',lt:'<',gt:'>'})[k]):lines.join('\n');
  if(/<[^>]+>/.test(text))warnings.push('Markup is displayed as literal text; formatting is not preserved.');
  cues.push({start:timestamp(timing[1]),end:timestamp(timing[2]),text});
  if(cues.length>MAX_CUES)throw Error('Too many cues.');
 }
 if(!cues.length)throw Error('No cues found.');
 return {cues:validate(cues),format:vtt?'vtt':'srt',warnings:[...new Set(warnings)]};
}
function serialize(cues,vtt=false){
 validate(cues);
 if(!cues.length)throw Error('Nothing to export.');
 const result=cues.map((c,i)=>(vtt?'':(i+1)+'\n')+format(c.start,vtt)+' --> '+format(c.end,vtt)+'\n'+(vtt?c.text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'):c.text)).join('\n\n')+'\n';
 return (vtt?'WEBVTT\n\n':'')+result;
}
function shift(cues,ms){
 if(!Number.isSafeInteger(ms))throw Error('Offset must be whole milliseconds.');
 return validate(cues.map(c=>({...c,start:c.start+ms,end:c.end+ms})));
}
function retime(cues,fromA,toA,fromB,toB){
 if(![fromA,toA,fromB,toB].every(Number.isSafeInteger)||fromA<0||toA<0||fromB<=fromA||toB<=toA)throw Error('Both anchor pairs must be increasing, nonnegative times.');
 const factor=(toB-toA)/(fromB-fromA);
 return validate(cues.map(c=>({...c,start:Math.round(toA+(c.start-fromA)*factor),end:Math.round(toA+(c.end-fromA)*factor)})));
}
function analyze(cues){
 validate(cues);
 const sorted=cues.map((c,i)=>({...c,i})).sort((a,b)=>a.start-b.start||a.end-b.end);
 const issues=[];let priorEnd=-1,priorIndex=-1;
 for(const c of sorted){
  if(c.start<priorEnd)issues.push({index:c.i,code:'overlap',detail:'Overlaps cue '+(priorIndex+1)});
  if(c.end>priorEnd){priorEnd=c.end;priorIndex=c.i}
  const chars=Array.from(c.text.replace(/\n/g,'')).length;
  const cps=chars*1000/(c.end-c.start);
  if(c.end-c.start<1000)issues.push({index:c.i,code:'short',detail:'Under 1 second'});
  if(cps>20)issues.push({index:c.i,code:'fast',detail:cps.toFixed(1)+' characters/sec'});
  if(c.text.split('\n').some(l=>Array.from(l).length>42))issues.push({index:c.i,code:'long',detail:'Line exceeds 42 characters'});
 }
 for(let i=1;i<cues.length;i++)if(cues[i].start<cues[i-1].start)issues.push({index:i,code:'order',detail:'Cue starts before previous cue'});
 return issues;
}
function splitCue(cues,index,time,boundary){
 validate(cues);
 const c=cues[index];
 if(!Number.isSafeInteger(index)||!c||!Number.isSafeInteger(time)||time<=c.start||time>=c.end||!Number.isSafeInteger(boundary)||boundary<=0||boundary>=c.text.length)throw Error('Choose a split time inside the cue and a text boundary.');
 if(/[\uD800-\uDBFF]/.test(c.text[boundary-1])&&/[\uDC00-\uDFFF]/.test(c.text[boundary]))throw Error('Split cannot break a Unicode character.');
 const a=c.text.slice(0,boundary).trim(),b=c.text.slice(boundary).trim();
 return validate([...cues.slice(0,index),{start:c.start,end:time,text:a},{start:time,end:c.end,text:b},...cues.slice(index+1)]);
}
function mergeNext(cues,index){
 validate(cues);
 const a=cues[index],b=cues[index+1];
 if(!Number.isSafeInteger(index)||!a||!b||b.start<a.start)throw Error('Choose a cue with a following cue in time order.');
 return validate([...cues.slice(0,index),{start:a.start,end:Math.max(a.end,b.end),text:a.text+'\n'+b.text},...cues.slice(index+2)]);
}
const api={timestamp,format,parse,serialize,shift,retime,analyze,validate,MAX_CUES,MAX_TIME,splitCue,mergeNext};
if(typeof module==='object'&&module.exports)module.exports=api;else root.Caption=api;
})(globalThis);
