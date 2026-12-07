'use strict';
// Notion audit 04.12 (P2): steps were named by their raw path ("Perform action:
// action/0") and sorted as text, so action/10 came before action/2. 5.4.0 takes the
// alias from the automation's configuration, otherwise a readable step type, and
// keeps execution order.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');

function card(language='en'){
  const dom=new JSDOM('',{runScripts:'outside-only',url:'http://qa.invalid/',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
  const w=dom.window;w.ResizeObserver=class{observe(){}disconnect(){}};
  w.eval(fs.readFileSync('ha-trace-viewer.js','utf8'));
  const c=w.document.createElement('ha-trace-viewer');c.setConfig({});
  c._lang=language;c._hass={language,user:{id:'u',is_admin:true},states:{}};
  return {c,close(){w.close();}};
}
const at=ms=>new Date(Date.UTC(2026,11,7,10,0,0)+ms).toISOString();
const row={id:'r1',item_id:'a1',automationName:'Synthetic',timestamp:new Date(at(0)),status:'success',duration:100};

test('a step with an alias in YAML shows the alias; without one a readable type',()=>{
  const {c,close}=card();try{
    const config={triggers:[{trigger:'state',entity_id:'binary_sensor.door',alias:'Door opened'}],
      conditions:[{condition:'state',entity_id:'sun.sun',state:'below_horizon',alias:'After sunset'},{condition:'time',after:'18:00:00'}],
      actions:[{action:'light.turn_on',target:{entity_id:'light.hall'},alias:'Hall light on'},{action:'notify.mobile_app',data:{message:'x'}},
        {delay:{seconds:5}},{if:[{condition:'state',entity_id:'input_boolean.guest',state:'on'}],then:[{action:'scene.turn_on',target:{entity_id:'scene.guest'}}]},
        {wait_template:'{{ true }}'},{choose:[{conditions:[{condition:'template',value_template:'{{ true }}'}],sequence:[{event:'synthetic_done',alias:'Fire done'}]}]}]};
    const trace={
      'trigger/0':[{path:'trigger/0',timestamp:at(0),changed_variables:{trigger:{platform:'state',entity_id:'binary_sensor.door',description:'state of binary_sensor.door'}}}],
      'condition/0':[{path:'condition/0',timestamp:at(1),result:{result:true}}],
      'condition/1':[{path:'condition/1',timestamp:at(2),result:{result:false}}],
      'action/0':[{path:'action/0',timestamp:at(3),result:{}}],
      'action/1':[{path:'action/1',timestamp:at(4),result:{}}],
      'action/2':[{path:'action/2',timestamp:at(5)}],
      'action/3':[{path:'action/3',timestamp:at(6)}],
      'action/3/if':[{path:'action/3/if',timestamp:at(6)}],
      'action/3/if/condition/0':[{path:'action/3/if/condition/0',timestamp:at(6)}],
      'action/3/then/0':[{path:'action/3/then/0',timestamp:at(7)}],
      'action/4':[{path:'action/4',timestamp:at(8)}],
      'action/5/choose/0/sequence/0':[{path:'action/5/choose/0/sequence/0',timestamp:at(10)}],
    };
    const steps=c._buildDetail(row,{trace,config}).steps.map(s=>[s.key,s.description]);
    const byKey=Object.fromEntries(steps);
    assert.equal(byKey['trigger/0'],'Door opened');
    assert.equal(byKey['condition/0'],'After sunset: ✔ true');
    assert.equal(byKey['condition/1'],'Condition time: ❌ false');
    assert.equal(byKey['action/0'],'Hall light on');
    assert.equal(byKey['action/1'],'Action notify.mobile_app');
    assert.equal(byKey['action/2'],'Delay 5 s');
    assert.equal(byKey['action/3'],'If');
    assert.equal(byKey['action/3/if'],'Check conditions');
    assert.equal(byKey['action/3/if/condition/0'],'Condition state \u00B7 input_boolean.guest');
    assert.deepEqual([...steps.map(x=>x[0]).slice(6,9)],['action/3','action/3/if','action/3/if/condition/0']);
    assert.equal(byKey['action/3/then/0'],'Action scene.turn_on · scene.guest');
    assert.equal(byKey['action/4'],'Wait for template');
    assert.equal(byKey['action/5/choose/0/sequence/0'],'Fire done');
    for(const [,d] of steps)assert.doesNotMatch(d,/action\/\d/,'no raw path for a step found in the configuration');
  }finally{close();}
});

test('older singular keys, single steps without a list and Polish labels',()=>{
  const {c,close}=card('pl');try{
    const config={trigger:{platform:'time',at:'07:00:00'},action:{service:'switch.turn_off',entity_id:'switch.pump'}};
    const steps=c._buildDetail(row,{trace:{'action/0':[{path:'action/0',timestamp:at(1)}]},config}).steps;
    assert.equal(steps[0].description,'Akcja switch.turn_off · switch.pump');
  }finally{close();}
});

test('a step missing from the configuration keeps the previous fallback',()=>{
  const {c,close}=card();try{
    const steps=c._buildDetail(row,{trace:{'action/7':[{path:'action/7',timestamp:at(1),result:{}}],'condition/4':[{path:'condition/4',timestamp:at(0),result:{result:true}}]},config:{actions:[]}}).steps;
    assert.equal(steps.find(s=>s.key==='action/7').description,'Perform action: action/7');
    assert.equal(steps.find(s=>s.key==='condition/4').description,'Test condition: ✔ true');
    const thrower={};Object.defineProperty(thrower,'actions',{get(){throw new Error('no');}});
    assert.equal(c._buildDetail(row,{trace:{'action/0':[{timestamp:at(1)}]},config:thrower}).steps[0].description,'Perform action: action/0');
  }finally{close();}
});

test('a trace with 12 actions keeps execution order (action/2 before action/10)',()=>{
  const {c,close}=card();try{
    const trace={};
    // Insert in text order to prove the card does not rely on key order.
    const keys=Array.from({length:12},(_,i)=>'action/'+i).sort();
    for(const k of keys)trace[k]=[{path:k,timestamp:at(Number(k.split('/')[1])*10)}];
    trace['trigger/0']=[{path:'trigger/0',timestamp:at(0),changed_variables:{trigger:{platform:'event'}}}];
    const order=[...c._buildDetail(row,{trace,config:{}}).steps.map(s=>s.key)];
    assert.deepEqual(order,['trigger/0',...Array.from({length:12},(_,i)=>'action/'+i)]);
    // Without timestamps the path is compared with numbers as numbers.
    const bare={};for(const k of keys)bare[k]=[{path:k}];
    assert.deepEqual([...c._buildDetail(row,{trace:bare,config:{}}).steps.map(s=>s.key)],Array.from({length:12},(_,i)=>'action/'+i));
    // A nested step follows its parent when both start at the same moment.
    const nested={'action/0/then/0':[{timestamp:at(5)}],'action/1':[{timestamp:at(9)}],'action/0':[{timestamp:at(5)}]};
    assert.deepEqual([...c._buildDetail(row,{trace:nested,config:{}}).steps.map(s=>s.key)],['action/0','action/0/then/0','action/1']);
  }finally{close();}
});
