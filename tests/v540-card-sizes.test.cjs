'use strict';
// 5.4.0 (DB1 plan; KONTRAKT: shared card layout 1.0.3 for HACS plugin cards, K1
// small sizes work right after install, no flicker, existing YAML unchanged).
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {JSDOM,VirtualConsole}=require('jsdom');
const SOURCE=fs.readFileSync('ha-trace-viewer.js','utf8');
const wait=(ms=20)=>new Promise(r=>setTimeout(r,ms));
const ago=min=>new Date(Date.now()-min*60000).toISOString();

function env(){
  const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(String(e?.message||e)));
  const dom=new JSDOM('<!doctype html><body></body>',{runScripts:'dangerously',url:'https://local.invalid/lovelace/0',pretendToBeVisual:true,virtualConsole:vc});
  const w=dom.window;
  if(w.HTMLDialogElement&&!w.HTMLDialogElement.prototype.showModal)w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  if(w.HTMLDialogElement&&!w.HTMLDialogElement.prototype.close)w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  w.ResizeObserver=class{observe(){}disconnect(){}};
  const info=[];w.console.info=(...a)=>info.push(a.join(' '));
  w.eval(SOURCE);
  const counter={ws:0};
  const connection={connected:true,addEventListener(){},removeEventListener(){}};
  const states={
    'automation.porch_light':{entity_id:'automation.porch_light',state:'on',attributes:{friendly_name:'Porch light',last_triggered:ago(5),current:0}},
    'automation.morning':{entity_id:'automation.morning',state:'on',attributes:{friendly_name:'Morning routine',last_triggered:ago(300),current:0}},
    'automation.old':{entity_id:'automation.old',state:'off',attributes:{friendly_name:'Old one',last_triggered:ago(60*24*3),current:0}},
    'automation.never':{entity_id:'automation.never',state:'on',attributes:{friendly_name:'Never run',last_triggered:null,current:0}},
    'light.hall':{entity_id:'light.hall',state:'on',attributes:{}},
  };
  const hass=(extra={})=>({language:'en',locale:{language:'en',time_format:'24',time_zone:'server'},config:{time_zone:'UTC',version:'2026.12.0'},themes:{darkMode:false},
    user:{id:'u1',is_admin:true},connection,states,callWS:async()=>{counter.ws++;return [];},...extra});
  const make=(config,{order='hass-first',h=hass()}={})=>{
    const card=w.document.createElement('ha-trace-viewer');card.setConfig(config);
    if(order==='hass-first'){card.hass=h;w.document.body.append(card);}else{w.document.body.append(card);card.hass=h;}
    return card;
  };
  return {dom,w,errors,hass,states,make,counter,info,close(){dom.window.close();}};
}
const text=card=>card.shadowRoot.textContent.replace(/\s+/g,' ').trim();
const plain=v=>JSON.parse(JSON.stringify(v));

test('without variant the card and its grid are exactly the full Trace Viewer of 5.3.2',async()=>{
  const e=env();try{
    const card=e.make({});
    assert.deepEqual(plain(card.getGridOptions()),{columns:12,min_columns:6},'content-driven height, no rows');
    assert.equal(card.getCardSize(),10);
    assert.ok(card.shadowRoot.querySelector('.topbar'));
    assert.equal(card.shadowRoot.querySelector('.hat-l'),null);
    assert.equal(card.shadowRoot.querySelector('.topbar .title').hidden,false,'title shown outside the dialog');
    const full=e.make({variant:'full'});
    assert.deepEqual(plain(full.getGridOptions()),{columns:12,min_columns:6});
    assert.ok(full.shadowRoot.querySelector('.topbar'));
    await wait();assert.deepEqual(e.errors,[]);
  }finally{e.close();}
});

test('a config valid before 5.4.0 never becomes an error; layout keys are checked only with variant',()=>{
  const e=env();try{
    const card=e.w.document.createElement('ha-trace-viewer');
    assert.doesNotThrow(()=>card.setConfig({title:'Old',appearance:'round',tap_target:'x',show_header:'yes',default_tab:'all-traces'}));
    assert.deepEqual(plain(card.getGridOptions()),{columns:12,min_columns:6});
    assert.throws(()=>card.setConfig({variant:'huge'}),/variant/);
    assert.throws(()=>card.setConfig({variant:'tile',appearance:'round'}),/appearance/);
    assert.doesNotThrow(()=>card.setConfig({variant:'tile',show_support:'no'}),'show_support existed before 5.4.0 and stays lenient');
  }finally{e.close();}
});

for(const variant of ['button','tile','compact']){
  for(const order of ['hass-first','connect-first']){
    test(`${variant} renders a summary in either order (K1, ${order})`,async()=>{
      const e=env();try{
        const card=e.make({variant},{order});
        assert.ok(card.shadowRoot.querySelector('[data-hat-open]'),'small surface rendered at once');
        assert.equal(card.shadowRoot.querySelector('.hat-l').dataset.variant,variant);
        assert.match(text(card),/Trace Viewer/);
        assert.match(card.shadowRoot.querySelector('.hat-l-value').textContent,/^2 automations in 24 h$/);
        const secondary=card.shadowRoot.querySelector(variant==='compact'?'.hat-l-summary':'.hat-l-secondary').textContent;
        assert.match(secondary,/^Last: Porch light · \d\d:\d\d$/);
        assert.equal(card.shadowRoot.querySelector('.hat-l').dataset.state,'ok');
        assert.equal(card.shadowRoot.querySelector('.topbar'),null,'no full card on the small card');
        assert.equal(card.getGridOptions().columns,variant==='compact'?12:6);
        assert.equal(card.getCardSize(),variant==='compact'?3:1);
        card.remove();e.w.document.body.append(card);
        assert.ok(card.shadowRoot.querySelector('[data-hat-open]'),'still drawn after a move');
        await wait();assert.deepEqual(e.errors,[]);
      }finally{e.close();}
    });
  }
}

test('a small card renders before Home Assistant connects, for a household member and without automations',async()=>{
  const e=env();try{
    const card=e.w.document.createElement('ha-trace-viewer');card.setConfig({variant:'tile'});e.w.document.body.append(card);
    assert.match(text(card),/Trace Viewer/);assert.match(text(card),/—/);
    assert.equal(card.shadowRoot.querySelector('.hat-l').dataset.state,'idle');
    card.hass=e.hass({user:{id:'m',is_admin:false}});
    assert.match(card.shadowRoot.querySelector('.hat-l-value').textContent,/2 automations in 24 h/,'states are visible to every user');
    card.hass=e.hass({states:{}});
    assert.match(text(card),/0 automations in 24 h/);assert.match(text(card),/No automations/);
    assert.equal(card.shadowRoot.querySelector('.hat-l').dataset.state,'idle');
  }finally{e.close();}
});

test('the small card reads no traces and never polls',async()=>{
  const e=env();try{
    let intervals=0;e.w.setInterval=()=>{intervals++;return 1;};
    const card=e.make({variant:'compact'});
    for(let i=0;i<50;i++)card.hass=e.hass({states:{...e.states,[`sensor.s${i}`]:{state:String(i),attributes:{}}}});
    await wait(60);
    assert.equal(e.counter.ws,0,'no trace/list or any other WebSocket call');
    assert.equal(intervals,0);
  }finally{e.close();}
});

test('a configured automation shows its own last run; Polish plural and labels',async()=>{
  const e=env();try{
    const one=e.make({variant:'tile',automation:'automation.morning',name:'Poranek'});
    assert.match(one.shadowRoot.querySelector('.hat-l-name').textContent,/Poranek/);
    assert.match(one.shadowRoot.querySelector('.hat-l-value').textContent,/^\d\d:\d\d$|^\d+ \w+ \d\d:\d\d$/);
    assert.equal(one.shadowRoot.querySelector('.hat-l-secondary').textContent,'Morning routine · on');
    const never=e.make({variant:'tile',automation:'automation.never'});
    assert.equal(never.shadowRoot.querySelector('.hat-l-value').textContent,'Not run yet');
    assert.equal(never.shadowRoot.querySelector('.hat-l').dataset.state,'idle');
    const missing=e.make({variant:'tile',automation:'automation.gone'});
    assert.equal(missing.shadowRoot.querySelector('.hat-l').dataset.state,'warn');
    const pl=e.make({variant:'button'},{h:e.hass({language:'pl',locale:{language:'pl',time_format:'24',time_zone:'server'}})});
    assert.equal(pl.shadowRoot.querySelector('.hat-l-value').textContent,'2 automatyzacje w 24 h');
    assert.match(pl.shadowRoot.querySelector('.hat-l-secondary').textContent,/^Ostatnio: Porch light · /);
    const five={};for(let i=0;i<5;i++)five['automation.a'+i]={state:'on',attributes:{friendly_name:'A'+i,last_triggered:ago(i+1)}};
    pl.hass=e.hass({language:'pl',locale:{language:'pl'},states:five});
    assert.equal(pl.shadowRoot.querySelector('.hat-l-value').textContent,'5 automatyzacji w 24 h');
  }finally{e.close();}
});

test('a new run updates text in place: the icon element and focus stay (no flicker)',async()=>{
  const e=env();try{
    const card=e.make({variant:'tile'});
    const icon=card.shadowRoot.querySelector('ha-icon'),main=card.shadowRoot.querySelector('[data-hat-open]');main.focus();
    let mutations=0;const observer=new e.w.MutationObserver(list=>{for(const m of list)if(m.type==='childList'&&[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1))mutations++;});
    observer.observe(card.shadowRoot,{childList:true,subtree:true});
    for(let i=0;i<20;i++)card.hass=e.hass();
    await wait();assert.equal(mutations,0,'unchanged states: no DOM change');
    card.hass=e.hass({states:{...e.states,'automation.new':{state:'on',attributes:{friendly_name:'New run',last_triggered:ago(0)}}}});
    await wait();
    assert.equal(card.shadowRoot.querySelector('ha-icon'),icon,'icon kept');
    assert.equal(mutations,0,'only text nodes changed');
    assert.equal(card.shadowRoot.querySelector('.hat-l-value').textContent,'3 automations in 24 h');
    assert.match(card.shadowRoot.querySelector('.hat-l-secondary').textContent,/New run/);
    assert.match(card.shadowRoot.querySelector('[data-hat-open]').getAttribute('aria-label'),/New run/);
    assert.equal(card.shadowRoot.activeElement,main);
    observer.disconnect();
  }finally{e.close();}
});

test('tap opens the full card in a dialog with the same settings, its own title hidden and live hass',async()=>{
  const e=env();try{
    const card=e.make({variant:'button',name:'Traces',automation:'automation.morning',default_tab:'all-traces'});
    card.shadowRoot.querySelector('[data-hat-open]').click();await wait();
    const dialog=card._fullDialog;
    assert.ok(dialog&&dialog.isConnected,'dialog mounted');
    const full=dialog.card;
    assert.equal(full.localName,'ha-trace-viewer');
    const cfg=full._rawConfig;
    assert.equal(cfg.variant,'full');assert.equal(cfg.show_title,false);
    assert.equal(cfg.automation,'automation.morning');assert.equal(cfg.default_tab,'all-traces');
    assert.equal(cfg.name,undefined,'small-card keys are not passed on');
    assert.ok(full.shadowRoot.querySelector('.topbar'),'full Trace Viewer inside the dialog');
    assert.equal(full.shadowRoot.querySelector('.topbar .title').hidden,true,'title shown once, by the dialog');
    assert.equal(dialog.shadowRoot.querySelector('h2').textContent,'Traces','dialog titled after the small card');
    const next=e.hass();card.hass=next;assert.equal(full._hass,next,'hass forwarded to the full card');
    assert.ok(e.counter.ws>0,'the full card in the dialog reads traces as before');
    dialog.close();await wait();
    assert.ok(card.shadowRoot.querySelector('[data-hat-open]'));
    await wait();assert.deepEqual(e.errors,[]);
  }finally{e.close();}
});

test('tap target more-info and navigate fire Home Assistant events',()=>{
  const e=env();try{
    const card=e.make({variant:'tile',tap_target:'more-info',tap_entity:'automation.morning'});
    let detail=null;card.addEventListener('hass-more-info',ev=>{detail=ev.detail;});
    card.shadowRoot.querySelector('[data-hat-open]').click();
    assert.deepEqual(plain(detail),{entityId:'automation.morning'});
    const nav=e.make({variant:'tile',tap_target:'navigate',navigation_path:'/config/automation/dashboard'});
    nav.shadowRoot.querySelector('[data-hat-open]').click();
    assert.equal(e.w.location.pathname,'/config/automation/dashboard');
  }finally{e.close();}
});

test('switching size: small to full renders Trace Viewer and reads traces, full to small releases it',async()=>{
  const e=env();try{
    const card=e.make({variant:'tile'});await wait();
    assert.equal(e.counter.ws,0);
    card.setConfig({});await wait();
    assert.ok(card.shadowRoot.querySelector('.topbar'),'full card after clearing the size');
    assert.equal(card.shadowRoot.querySelector('.hat-l'),null);
    assert.ok(e.counter.ws>0,'full card loads traces');
    card.setConfig({variant:'compact'});
    assert.ok(card.shadowRoot.querySelector('.hat-l'));
    assert.equal(card.shadowRoot.querySelector('.topbar'),null);
    const reads=e.counter.ws;card.hass=e.hass();await wait();
    assert.equal(e.counter.ws,reads,'small again: no reads');
    await wait();assert.deepEqual(e.errors,[]);
  }finally{e.close();}
});

test('legacy compact: true without variant keeps the full card and grid; only variant: compact gives the compact size',async()=>{
  const e=env();try{
    const legacy=e.make({compact:true});
    assert.equal(legacy.shadowRoot.querySelector('.hat-l'),null);
    assert.ok(legacy.shadowRoot.querySelector('.topbar'),'full card as before 5.4.0');
    assert.deepEqual(plain(legacy.getGridOptions()),{columns:12,min_columns:6});
    assert.equal(legacy.getCardSize(),10);
    const compact=e.make({variant:'compact'});
    assert.equal(compact.shadowRoot.querySelector('.hat-l').dataset.variant,'compact');
    assert.equal(compact.getGridOptions().rows,'auto');
    const tile=e.make({variant:'tile',compact:true});
    assert.equal(tile.shadowRoot.querySelector('.hat-l').dataset.variant,'tile','an explicit size wins');
    await wait();
  }finally{e.close();}
});

test('vendored card layout is the canonical 1.0.3 module, once, inside the closure, checked in CI',()=>{
  const raw=fs.readFileSync('shared/ha-tools-card-layout.js');
  assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'23dc9e1be8262e1f655f74cdb2d1e1de19738d269f8810832cf1f5a31af2a9a5');
  assert.match(SOURCE,/\/\/ Provenance: ha-tools-shared shared\/ha-tools-card-layout\.js 1\.0\.3 SHA256 23dc9e1be8262e1f655f74cdb2d1e1de19738d269f8810832cf1f5a31af2a9a5\n\/\/ BEGIN VENDORED ha-tools-card-layout\.js\n/);
  assert.equal((SOURCE.match(/function createCardLayoutV1\(/g)||[]).length,1);
  assert.doesNotMatch(SOURCE,/const VERSION = '1\.0\.3'/,'no plugin-like VERSION constant from the module');
  assert.match(execFileSync(process.execPath,['scripts/sync-card-layout.cjs','--check'],{encoding:'utf8'}),/PASS/);
  const ci=fs.readFileSync('.github/workflows/validate.yml','utf8');
  for(const script of ['sync-card-layout','sync-presentation-vendors','sync-export-vendors','sync-trace-contract'])assert.match(ci,new RegExp(`node scripts/${script}\\.cjs --check`));
});

test('drift in the vendored module fails the check',()=>{
  const tmp=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'tv-drift-'));
  try{
    fs.mkdirSync(tmp+'/scripts');fs.mkdirSync(tmp+'/shared');
    fs.copyFileSync('scripts/sync-card-layout.cjs',tmp+'/scripts/sync-card-layout.cjs');
    for(const f of ['ha-tools-card-layout.js','card-layout-provenance.json'])fs.copyFileSync('shared/'+f,tmp+'/shared/'+f);
    fs.writeFileSync(tmp+'/ha-trace-viewer.js',SOURCE.replace("const LAYOUT_VERSION = '1.0.3';","const LAYOUT_VERSION = '1.0.4';"));
    assert.throws(()=>execFileSync(process.execPath,[tmp+'/scripts/sync-card-layout.cjs','--check'],{encoding:'utf8',stdio:'pipe'}),/drift/);
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});

test('narrow cards expose their complete summary and keep it current',()=>{
  const e=env();try{
    const card=e.make({variant:'tile',name:'A very long custom automation name'});
    const target=card.shadowRoot.querySelector('[data-hat-open]');
    assert.equal(target.title,target.getAttribute('aria-label'));
    assert.match(target.title,/A very long custom automation name/);
    card.hass=e.hass({states:{}});
    assert.equal(target.title,target.getAttribute('aria-label'));
    assert.match(target.title,/0 automations in 24 h/);
  }finally{e.close();}
});
