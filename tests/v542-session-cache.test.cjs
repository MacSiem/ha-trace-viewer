const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');

test('session boundaries reset in-memory cache; ordinary updates preserve it',()=>{
 const dom=new JSDOM('',{runScripts:'outside-only',url:'http://qa.invalid',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
 const w=dom.window;w.ResizeObserver=class{observe(){} disconnect(){}};w.eval(fs.readFileSync('ha-trace-viewer.js','utf8'));
 const c=w.document.createElement('ha-trace-viewer');c.setConfig({show_support:false});
 c.updateAutomationData=()=>{}; c.render=()=>{};w.document.body.append(c);
 const themes={}; const connection={connected:true};
 const h=(id,admin=true)=>({language:'en',themes,connection,user:{id,is_admin:admin},states:{}});
 const fill=()=>{c._storedTraces={marker:true};c._storedDetails={marker:true};c._adminStorageLoaded=true;};
 const empty=()=>{assert.equal(Object.keys(c._storedTraces).length,0);assert.equal(Object.keys(c._storedDetails).length,0);assert.equal(c._adminStorageLoaded,false);};
 c.hass=null;empty(); c.hass=h('a');fill();const epoch=c._accessEpoch;
 c.hass=h('a');assert.equal(c._storedTraces.marker,true);assert.equal(c._accessEpoch,epoch);
 c.hass=h('b');empty();assert.ok(c._accessEpoch>epoch);
 fill();c.hass=h('b',false);empty();fill();c.hass=h('b',true);empty();
 fill();c.hass=null;empty();c.hass=h('a');empty();
 fill();const before=c._accessEpoch;c.remove();empty();assert.ok(c._accessEpoch>before);
 w.document.body.append(c);empty();c.hass=h('b');empty();c.remove();dom.window.close();
});
