'use strict';
// 5.4.0: one version in the file header, the console banner and the CHANGELOG.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('header, console banner and newest CHANGELOG entry carry the same version',()=>{
  const card=fs.readFileSync('ha-trace-viewer.js','utf8');
  const header=card.split('\n')[0].match(/ha-trace-viewer v(\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\)/);
  const banner=card.match(/HA-TRACE-VIEWER  %c v(\d+\.\d+\.\d+) /);
  const log=fs.readFileSync('CHANGELOG.md','utf8').match(/^## (\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\)/m);
  assert.ok(header&&banner&&log);
  assert.equal(banner[1],header[1]);assert.equal(log[1],header[1]);assert.equal(log[2],header[2]);
  assert.equal(header[1],'5.4.2');
  assert.equal((card.match(/HA-TRACE-VIEWER  %c v/g)||[]).length,1,'one banner');
  assert.equal((card.match(/const VERSION\b/g)||[]).length,0,'no competing VERSION constant for the frontend publish check');
});
test('the card picker entry uses the HACS name, links the documentation and is listed once',()=>{
  const card=fs.readFileSync('ha-trace-viewer.js','utf8');
  const hacs=JSON.parse(fs.readFileSync('hacs.json','utf8'));
  assert.match(card,new RegExp(`name: '${hacs.name}'`));
  assert.match(card,/documentationURL: 'https:\/\/github\.com\/MacSiem\/ha-trace-viewer'/);
  assert.match(card,/if \(!window\.customCards\.some\(c => c && c\.type === 'ha-trace-viewer'\)\)/);
});
