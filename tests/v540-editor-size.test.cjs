'use strict';
// 5.4.0: the editor sets the card size, its look and tap actions on Home Assistant's
// ha-form (shared card layout schema), keeps the YAML minimal and keeps the
// existing Trace Viewer options (title, opening view, automation).
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');

function env(config={type:'custom:ha-trace-viewer'},language='en'){
  const dom=new JSDOM('<!doctype html><body></body>',{runScripts:'dangerously',url:'https://local.invalid/',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
  dom.window.ResizeObserver=class{observe(){}disconnect(){}};
  dom.window.eval(fs.readFileSync('ha-trace-viewer.js','utf8'));
  const editor=dom.window.document.createElement('ha-trace-viewer-editor');
  editor.hass={language,locale:{language},states:{'automation.a':{state:'on',attributes:{friendly_name:'A'}}}};
  editor.setConfig(config);dom.window.document.body.append(editor);
  const events=[];editor.addEventListener('config-changed',e=>events.push(e.detail.config));
  const form=()=>editor.shadowRoot.querySelector('ha-form[data-tv-layout-form]');
  const pick=value=>form().dispatchEvent(new dom.window.CustomEvent('value-changed',{detail:{value}}));
  return {dom,editor,events,form,pick,last:()=>events.at(-1),close(){dom.window.close();}};
}

test('the size field is on ha-form; full shows only the size, small sizes add appearance and tap actions',()=>{
  const e=env();try{
    const names=()=>Array.from(e.form().schema,item=>item.name);
    assert.deepEqual(names(),['variant']);
    assert.equal(e.form().data.variant,'full');
    e.pick({...e.form().data,variant:'button'});
    assert.equal(e.last().variant,'button');
    assert.deepEqual(names(),['variant','appearance_group','interactions_group']);
    const interactions=Array.from(e.form().schema.find(item=>item.name==='interactions_group').schema,f=>f.name);
    assert.ok(interactions.includes('hold_action'),'button offers hold and double tap');
    e.pick({...e.form().data,variant:'tile'});
    const tile=Array.from(e.form().schema.find(item=>item.name==='interactions_group').schema,f=>f.name);
    assert.equal(tile.includes('hold_action'),false);
  }finally{e.close();}
});

test('choosing Full removes variant; Trace Viewer options are kept; an invalid value shows a message and dispatches nothing',()=>{
  const e=env({type:'custom:ha-trace-viewer',variant:'tile',title:'Traces',default_tab:'all-traces',automation:'automation.a'});try{
    e.pick({...e.form().data,variant:'full'});
    assert.equal('variant' in e.last(),false);
    assert.equal(e.last().title,'Traces');assert.equal(e.last().default_tab,'all-traces');assert.equal(e.last().automation,'automation.a');
    assert.equal('appearance' in e.last(),false,'defaults are not written');
    const count=e.events.length;
    e.pick({...e.form().data,variant:'tile',appearance:'round'});
    assert.equal(e.events.length,count);
    assert.match(e.editor.shadowRoot.querySelector('[data-tv-layout-error]').textContent,/appearance/);
  }finally{e.close();}
});

test('the editor keeps one form across Home Assistant echoes and labels follow the language',()=>{
  const e=env({type:'custom:ha-trace-viewer'},'pl');try{
    const form=e.form();
    e.editor.setConfig({type:'custom:ha-trace-viewer',variant:'compact'});e.editor.hass={language:'pl',states:{}};
    assert.equal(e.form(),form,'same ha-form element');
    assert.equal(e.form().data.variant,'compact');
    assert.equal(e.form().computeLabel({name:'variant'}),'Rozmiar karty');
    assert.ok(e.editor.shadowRoot.querySelector('#cf_default_tab'),'existing fields stay');
  }finally{e.close();}
});
