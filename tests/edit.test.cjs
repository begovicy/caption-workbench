const test=require('node:test'),assert=require('node:assert/strict'),C=require('../caption.js');
const a=[{start:0,end:4000,text:'First line\nSecond line'},{start:5000,end:7000,text:'Next'}];
test('split cue at explicit time and text boundary, preserve neighbors',()=>{
 const r=C.splitCue(a,0,2000,10);
 assert.deepEqual(r,[{start:0,end:2000,text:'First line'},{start:2000,end:4000,text:'Second line'},a[1]]);
 assert.equal(a.length,2);
});
test('split rejects empty pieces and invalid time or index',()=>{
 for(const [i,t,b] of [[0,0,10],[0,4000,10],[0,2000,0],[0,2000,99],[2,2000,2],[0,1.5,2]])assert.throws(()=>C.splitCue(a,i,t,b));
});
test('merge adjacent ordered cues without dropping text',()=>{
 assert.deepEqual(C.mergeNext(a,0),[{start:0,end:7000,text:'First line\nSecond line\nNext'}]);
 assert.throws(()=>C.mergeNext(a,1));assert.throws(()=>C.mergeNext([{start:2000,end:4000,text:'A'},{start:1000,end:3000,text:'B'}],0));
});
