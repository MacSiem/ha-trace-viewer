const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const SOURCE=fs.readFileSync('ha-trace-viewer.js','utf8');
const MiB=1024*1024;

function setup(t,uid='user-a'){
  const dom=new JSDOM('',{runScripts:'outside-only',url:'http://qa.invalid',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
  const w=dom.window;
  w.ResizeObserver=class{observe(){}disconnect(){}};
  const logs=[];
  for(const m of ['log','info','debug','warn','error'])w.console[m]=(...a)=>logs.push([m,a]);
  w.eval(SOURCE);
  logs.length=0;// 5.4.0: the one load banner is not cache output
  t.after(()=>w.close());
  const card=w.document.createElement('ha-trace-viewer');
  card._hass={language:'en',user:{id:uid,is_admin:true},callWS:async()=>[]};
  return {w,card,logs};
}
// Bytes the way the card counts them: UTF-16 code units of key plus value, times two.
const cacheBytes=(w,uid)=>{
  let n=0;
  for(let i=0;i<w.localStorage.length;i++){
    const k=w.localStorage.key(i);
    if(k.includes(uid)&&k.startsWith('ha-tools-tv:'))n+=(k.length+w.localStorage.getItem(k).length)*2;
  }
  return n;
};
const cacheKeys=w=>Object.keys(w.localStorage).filter(k=>k.startsWith('ha-tools-tv:'));
const trace=(i,pad=0)=>({item_id:'a1',run_id:'r'+String(i).padStart(6,'0'),state:'stopped',timestamp:{start:new Date(Date.UTC(2026,0,1,0,0,i)).toISOString()},pad:'x'.repeat(pad)});
const detail=(kb)=>({trace:{blob:'d'.repeat(kb*512)}});// kb*512 chars = kb KiB as UTF-16

test('stored trace cache stays within the 2 MiB byte budget and keeps the newest runs',t=>{
  const {w,card}=setup(t);
  for(let i=0;i<2000;i++)card._storedTraces['a1::r'+i]=trace(i,600);
  card._saveStoredTraces();
  assert.ok(cacheBytes(w,'user-a')<=2*MiB,'cache bytes '+cacheBytes(w,'user-a'));
  const kept=card._loadStoredTraces();
  const ids=Object.values(kept).map(x=>x.run_id).sort();
  assert.ok(ids.length>0&&ids.length<2000);
  const newest=Object.values(kept).map(x=>x.timestamp.start).sort().pop();
  assert.equal(newest,trace(1999).timestamp.start,'newest run survives trimming');
});

test('detail entries beyond the per-entry cap are not cached',t=>{
  const {w,card}=setup(t);
  card._storedDetails['a1::small']=detail(10);
  card._storedDetails['a1::huge']=detail(400);
  card._saveStoredDetails();
  const loaded=card._loadStoredDetails();
  assert.ok('a1::small' in loaded);
  assert.ok(!('a1::huge' in loaded));
  assert.ok(cacheBytes(w,'user-a')<=2*MiB);
});

test('details are evicted by last write time, not by key name',t=>{
  const {w,card}=setup(t);
  const names=['z1','y1','x1','w1','v1','u1','t1','s1','r1','q1'];// written in this order; alphabetical order is the reverse
  for(const n of names){card._storedDetails['a1::'+n]=detail(200);card._saveStoredDetails();}
  const kept=Object.keys(card._loadStoredDetails());
  assert.ok(kept.length<names.length&&kept.length>0);
  assert.ok(cacheBytes(w,'user-a')<=2*MiB);
  assert.ok(kept.includes('a1::q1'),'last written survives');
  assert.ok(!kept.includes('a1::z1'),'first written is evicted first');
  // Rewriting an old entry makes it the newest.
  const first=kept[0];
  card._storedDetails=card._loadStoredDetails();
  card._touchStoredDetail(first);
  card._storedDetails['a1::new']=detail(200);card._saveStoredDetails();
  const after=Object.keys(card._loadStoredDetails());
  assert.ok(after.includes(first),'recently accessed entry is kept');
  assert.ok(after.includes('a1::new'));
});

test('quota error evicts and retries once without console output',t=>{
  const {w,card,logs}=setup(t);
  for(let i=0;i<100;i++)card._storedTraces['a1::r'+i]=trace(i,50);
  const real=w.Storage.prototype.setItem;let calls=0;
  w.Storage.prototype.setItem=function(k,v){calls++;if(calls===1)throw new w.DOMException('full','QuotaExceededError');return real.call(this,k,v);};
  card._saveStoredTraces();
  assert.equal(calls,2,'exactly one retry');
  const kept=Object.keys(card._loadStoredTraces()).length;
  assert.ok(kept>0&&kept<100,'oldest entries were evicted before the retry, got '+kept);
  assert.deepEqual(logs,[]);
});

test('persistent quota failure degrades to no cache and keeps the card working',t=>{
  const {w,card,logs}=setup(t);
  for(let i=0;i<10;i++)card._storedTraces['a1::r'+i]=trace(i);
  let calls=0;
  w.Storage.prototype.setItem=function(){calls++;throw new w.DOMException('full','QuotaExceededError');};
  assert.doesNotThrow(()=>card._saveStoredTraces());
  assert.equal(calls,2,'one attempt plus one retry');
  assert.equal(Object.keys(card._storedTraces).length,10,'in-memory data is untouched');
  card._storedDetails['a1::x']=detail(1);
  assert.doesNotThrow(()=>card._saveStoredDetails());
  assert.equal(calls,2,'no further writes once the cache is switched off');
  assert.deepEqual(logs,[]);
  assert.deepEqual(cacheKeys(w),[]);
});

test('cache keys are namespaced by version and HA user id',t=>{
  const {w,card}=setup(t,'user-a');
  card._storedTraces['a1::r1']=trace(1);card._saveStoredTraces();
  const keys=cacheKeys(w);
  assert.ok(keys.length&&keys.every(k=>k.startsWith('ha-tools-tv:v2:user-a:')),keys.join());
  // Same browser storage, another HA user.
  card._hass={...card._hass,user:{id:'user-b',is_admin:true}};
  assert.equal(Object.keys(card._loadStoredTraces()).length,0,'user-b does not see user-a cache');
  card._storedTraces={'a1::r2':trace(2)};card._saveStoredTraces();
  assert.ok(cacheKeys(w).some(k=>k.startsWith('ha-tools-tv:v2:user-b:')));
  card._hass={...card._hass,user:{id:'user-a',is_admin:true}};
  assert.deepEqual(Object.keys(card._loadStoredTraces()),['a1::r000001'],'user-a still has only its own runs');
});

test('without a user id nothing is cached',t=>{
  const {w,card}=setup(t,undefined);
  card._hass.user={is_admin:true};
  card._storedTraces['a1::r1']=trace(1);card._saveStoredTraces();
  assert.deepEqual(cacheKeys(w),[]);
  assert.equal(Object.keys(card._loadStoredTraces()).length,0);
});

test('old global cache keys are cleared once and not migrated',t=>{
  const {w,card}=setup(t);
  w.localStorage.setItem('ha-tools-trace-viewer-stored',JSON.stringify([trace(1)]));
  w.localStorage.setItem('ha-tools-trace-viewer-details',JSON.stringify({'a1::r1':detail(1)}));
  w.localStorage.setItem('ha-tools-trace-viewer-pageSize','25');
  assert.equal(Object.keys(card._loadStoredTraces()).length,0);
  assert.equal(w.localStorage.getItem('ha-tools-trace-viewer-stored'),null);
  assert.equal(w.localStorage.getItem('ha-tools-trace-viewer-details'),null);
  assert.equal(w.localStorage.getItem('ha-tools-trace-viewer-pageSize'),'25','non-cache settings are untouched');
});
