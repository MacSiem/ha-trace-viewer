const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const tick=()=>new Promise(r=>setImmediate(r));
const SOURCE=fs.readFileSync('ha-trace-viewer.js','utf8');

function windowFor(t){
  const dom=new JSDOM('',{runScripts:'outside-only',url:'http://qa.invalid',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
  dom.window.ResizeObserver=class{observe(){}disconnect(){}};
  dom.window.eval(SOURCE);
  t.after(()=>dom.window.close());
  return dom.window;
}
// Synthetic admin session with one automation; triggers are new last_triggered values.
function liveSetup(t){
  t.mock.timers.enable({apis:['setTimeout']});
  const window=windowFor(t);
  const card=window.document.createElement('ha-trace-viewer');card.setConfig({show_support:false});window.document.body.append(card);
  const requests=[];let respond=async()=>[];
  const hass={language:'en',user:{id:'qa',is_admin:true},connection:{connected:true},states:{},callWS:req=>{requests.push(req);return respond(req);}};
  let n=0;
  const trigger=()=>{n++;hass.states={'automation.synthetic':{state:'on',attributes:{id:'synthetic',friendly_name:'Synthetic',last_triggered:`2026-01-01T00:00:${String(n).padStart(2,'0')}Z`}}};card.hass=hass;};
  hass.states={'automation.synthetic':{state:'on',attributes:{id:'synthetic',friendly_name:'Synthetic',last_triggered:null}}};
  card.hass=hass;
  t.after(()=>card.remove());
  return {window,card,hass,requests,trigger,respond:fn=>respond=fn};
}
const row=(id,second)=>({item_id:'synthetic',run_id:id,state:'stopped',script_execution:'finished',timestamp:{start:`2026-01-01T00:00:${String(second).padStart(2,'0')}Z`}});

test('one trigger reads the trace list once after a 1.5 s quiet period',async t=>{
  const f=liveSetup(t);await tick();const start=f.requests.length;
  f.trigger();await tick();
  t.mock.timers.tick(1499);await tick();assert.equal(f.requests.length,start,'no read before the quiet period ends');
  t.mock.timers.tick(1);await tick();assert.equal(f.requests.length,start+1);
  t.mock.timers.tick(10000);await tick();assert.equal(f.requests.length,start+1,'no polling without new triggers');
});

test('a continuous burst of triggers is read at most every 5 s',async t=>{
  const f=liveSetup(t);await tick();const start=f.requests.length;
  for(let i=0;i<10;i++){f.trigger();t.mock.timers.tick(i<9?500:499);await tick();}
  assert.equal(f.requests.length,start,'triggers keep extending the quiet period until the maximum wait');
  t.mock.timers.tick(1);await tick();assert.equal(f.requests.length,start+1,'the maximum wait forces one read');
  t.mock.timers.tick(10000);await tick();assert.equal(f.requests.length,start+1,'the read already covered the last trigger');
});

test('only one read is in flight and the newest list wins',async t=>{
  const f=liveSetup(t);await tick();const start=f.requests.length;
  const releases=[];f.respond(()=>new Promise(r=>releases.push(r)));
  f.trigger();t.mock.timers.tick(1500);await tick();assert.equal(f.requests.length,start+1);
  f.trigger();t.mock.timers.tick(5000);await tick();assert.equal(f.requests.length,start+1,'a second read waits for the first');
  releases[0]([row('first',1)]);await tick();await tick();
  assert.equal(f.requests.length,start+2,'the trigger seen during the read is fetched right after it');
  assert.deepEqual(Array.from(f.card._allTraces,x=>x.run_id).sort(),['first']);
  releases[1]([row('first',1),row('second',2)]);await tick();await tick();
  assert.deepEqual(Array.from(f.card._allTraces,x=>x.run_id).sort(),['first','second']);
  t.mock.timers.tick(10000);await tick();assert.equal(f.requests.length,start+2);
});

test('removing the card cancels a scheduled live read',async t=>{
  const f=liveSetup(t);await tick();const start=f.requests.length;
  f.trigger();f.card.remove();t.mock.timers.tick(5000);await tick();
  assert.equal(f.requests.length,start);
  assert.equal(f.card._liveDebounceTimer,null);assert.equal(f.card._liveMaxWaitTimer,null);
});

test('theme brightness is read only when hass.themes changes or the card connects',t=>{
  const window=windowFor(t);
  const card=window.document.createElement('ha-trace-viewer');card.setConfig({show_support:false});
  let reads=0;const original=window.getComputedStyle.bind(window);
  window.getComputedStyle=(el,...rest)=>{if(el===card)reads++;return original(el,...rest);};
  window.document.body.append(card);
  const themes={darkMode:true};
  const hass={language:'en',themes,user:{id:'qa',is_admin:false},connection:{connected:true},states:{},callWS:async()=>[]};
  card.hass=hass;assert.equal(reads,1);assert.ok(card.classList.contains('bento-dark'));
  for(let i=0;i<20;i++){hass.states={['sensor.n'+i]:{state:String(i),attributes:{}}};card.hass={...hass};}
  assert.equal(reads,1,'ordinary state pushes with the same themes object do not read styles');
  card.hass={...hass,themes:{darkMode:false}};assert.equal(reads,2);assert.ok(!card.classList.contains('bento-dark'));
  card.remove();window.document.body.append(card);assert.equal(reads,3,'reconnecting rechecks the theme');
});

test('visual editor labels follow the HA language and an explicit card language',t=>{
  const window=windowFor(t);const editor=window.document.createElement('ha-trace-viewer-editor');
  editor.setConfig({title:'Draft'});editor.hass={language:'pl',states:{}};window.document.body.append(editor);
  const read=()=>{const r=editor.shadowRoot;return {
    tab:r.querySelector('label[for="cf_default_tab"]').textContent,auto:r.querySelector('label[for="cf_automation"]').textContent,
    options:[...r.querySelectorAll('#cf_default_tab option')].map(o=>o.textContent),all:r.querySelector('#cf_automation option[value=""]').textContent};};
  assert.deepEqual(read(),{tab:'Widok domyślny',auto:'Automatyzacja',options:['Zapisana preferencja','Automatyzacje','Wszystkie ślady'],all:'Wszystkie'});
  const select=editor.shadowRoot.getElementById('cf_default_tab');select.value='all-traces';
  editor.hass={language:'en',states:{}};
  assert.deepEqual(read(),{tab:'Default view',auto:'Automation',options:['Saved preference','Automations','All traces'],all:'All'});
  assert.equal(editor.shadowRoot.getElementById('cf_default_tab'),select,'language changes keep the same controls');
  editor.setConfig({title:'Draft',language:'pl'});editor.hass={language:'en',states:{}};
  assert.equal(read().tab,'Widok domyślny','an explicit card language overrides HA');
});

test('loading the script twice registers one card picker entry',t=>{
  const window=windowFor(t);window.eval(SOURCE);
  assert.equal(window.customCards.filter(c=>c&&c.type==='ha-trace-viewer').length,1);
});

test('buttons wrap between words and detail tabs stay on one scrollable line',t=>{
  const window=windowFor(t);const card=window.document.createElement('ha-trace-viewer');card.setConfig({show_support:false});window.document.body.append(card);
  card.hass={language:'en',user:{id:'qa',is_admin:false},connection:{connected:true},states:{},callWS:async()=>[]};
  t.after(()=>card.remove());
  const css=[...card.shadowRoot.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  const rule=selector=>{const i=css.indexOf(selector+' {');assert.notEqual(i,-1,selector);return css.slice(i,css.indexOf('}',i));};
  assert.match(rule(':host button,:host summary,:host a[href]'),/overflow-wrap:break-word/);
  assert.doesNotMatch(rule(':host button,:host summary,:host a[href]'),/anywhere/);
  const strip=rule('.tabs,.det-tabs');
  assert.match(strip,/flex-wrap:nowrap !important/);assert.match(strip,/overflow-x:auto !important/);
  const tabs=rule(':host .tabs button,:host .det-tabs button');
  assert.match(tabs,/white-space:nowrap !important/);assert.match(tabs,/flex:1 0 auto !important/,'tabs never shrink below their label');
  assert.doesNotMatch(tabs,/anywhere/);
});
