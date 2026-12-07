'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const shots = path.join(root, 'docs', 'screenshots');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const referenced = [...readme.matchAll(/\]\((docs\/screenshots\/[^)\s]+)\)/g)].map(m => m[1]);

test('every README image exists and stays below 300 KB', () => {
  assert.ok(referenced.length >= 5, 'README should show the 5.4 and comparison screenshots');
  for (const rel of referenced) {
    const file = path.join(root, rel);
    assert.ok(fs.existsSync(file), rel + ' is missing');
    assert.ok(fs.statSync(file).size < 300 * 1024, rel + ' is 300 KB or larger');
  }
});

test('the screenshots folder holds no unused image', () => {
  const used = new Set(referenced.map(rel => path.basename(rel)));
  const images = fs.readdirSync(shots).filter(name => /\.(png|jpe?g|gif|webp|html)$/i.test(name));
  assert.deepEqual(images.filter(name => !used.has(name)), []);
});

test('5.4 provenance matches the published images', () => {
  const prov = JSON.parse(fs.readFileSync(path.join(shots, 'card-5.4-provenance.json'), 'utf8'));
  assert.equal(prov.version, '5.4.0');
  assert.equal(prov.synthetic, true);
  for (const entry of prov.files) {
    const bytes = fs.readFileSync(path.join(shots, entry.file));
    assert.equal(bytes.length, entry.bytes, entry.file);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), entry.sha256, entry.file);
    assert.ok(referenced.includes('docs/screenshots/' + entry.file), entry.file + ' is not shown in README');
  }
  for (const rel of referenced.filter(r => /5\.4/.test(r))) {
    assert.ok(prov.files.some(e => 'docs/screenshots/' + e.file === rel), rel + ' has no provenance');
  }
});
