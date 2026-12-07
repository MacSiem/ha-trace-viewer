'use strict';
// REMAINING-20261206 B: createFormatUi.forHass built new Intl objects on every hass
// update. 5.4.0 memoizes it by HA language, locale, time zones, navigator.language
// and the device's Intl locale/time zone (as Data Exporter 4.5.0), without changing
// what is displayed.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');

function fixture(){
  const dom=new JSDOM('',{runScripts:'outside-only',url:'http://qa.invalid/',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
  const w=dom.window;w.ResizeObserver=class{observe(){}disconnect(){}};
  w.eval(fs.readFileSync('ha-trace-viewer.js','utf8'));
  const card=w.document.createElement('ha-trace-viewer');
  card.setConfig({});
  const connection={connected:true,addEventListener(){},removeEventListener(){}};
  const hass=(extra={})=>({language:'pl',locale:{language:'pl',time_zone:'server',time_format:'24',date_format:'language'},config:{time_zone:'Europe/Warsaw'},
    user:{id:'u',is_admin:false},connection,states:{},callWS:async()=>[],...extra});
  return {dom,card,hass,close(){card.remove();dom.window.close();}};
}

test('the same profile reuses one formatter across hass updates',()=>{
  const f=fixture();try{
    f.card.hass=f.hass();const first=f.card._formatUi;
    f.card.hass=f.hass();f.card.hass=f.hass();
    assert.equal(f.card._formatUi,first,'new hass objects with the same profile reuse the formatter');
    assert.equal(first.timeZone,'Europe/Warsaw');
  }finally{f.close();}
});

test('a changed language, server zone, profile or navigator.language gives a new formatter with the right output',()=>{
  const f=fixture();try{
    f.card.hass=f.hass();const pl=f.card._formatUi;
    const stamp='2026-12-07T10:05:00Z';
    assert.equal(pl.clock(stamp),'11:05');
    f.card.hass=f.hass({config:{time_zone:'America/New_York'}});
    assert.notEqual(f.card._formatUi,pl);assert.equal(f.card._formatUi.clock(stamp),'05:05');
    f.card.hass=f.hass({language:'en',locale:{language:'en',time_zone:'server',time_format:'12',date_format:'language'}});
    assert.match(f.card._formatUi.clock(stamp),/11:05\s?AM/i);
    const before=f.card._formatUi;
    Object.defineProperty(f.dom.window.navigator,'language',{configurable:true,get:()=>'de-DE'});
    f.card.hass=f.hass({language:'en',locale:{language:'en',time_zone:'server',time_format:'12',date_format:'language'}});
    assert.notEqual(f.card._formatUi,before,'navigator.language is part of the key');
  }finally{f.close();}
});

test('a device time zone change is picked up (local time zone setting)',()=>{
  const f=fixture();try{
    const local={language:'en',locale:{language:'en',time_zone:'local',time_format:'24',date_format:'language'}};
    const proto=f.dom.window.Intl.DateTimeFormat.prototype,original=proto.resolvedOptions;
    let zone='Europe/Warsaw';
    proto.resolvedOptions=function(){const r=original.call(this);return {...r,timeZone:zone};};
    try{
      f.card.hass=f.hass(local);const warsaw=f.card._formatUi;
      assert.equal(warsaw.timeZone,'Europe/Warsaw');
      f.card.hass=f.hass(local);assert.equal(f.card._formatUi,warsaw);
      zone='Asia/Tokyo';
      f.card.hass=f.hass(local);
      assert.notEqual(f.card._formatUi,warsaw);assert.equal(f.card._formatUi.timeZone,'Asia/Tokyo');
    }finally{proto.resolvedOptions=original;}
  }finally{f.close();}
});

test('the memo is bounded and the shipped copy equals shared/ha-tools-format.js',()=>{
  const card=fs.readFileSync('ha-trace-viewer.js','utf8'),shared=fs.readFileSync('shared/ha-tools-format.js','utf8');
  assert.match(shared,/const cache = new Map\(\), limit = 16;/);
  assert.match(shared,/if \(cache\.size > limit\) cache\.delete\(cache\.keys\(\)\.next\(\)\.value\);/);
  assert.ok(card.includes(shared.split('// Node tests use the canonical factory;')[0].trimEnd()));
});
