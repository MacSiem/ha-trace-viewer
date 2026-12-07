'use strict';
// Keeps the shared card layout module vendored in ha-trace-viewer.js byte-equal to
// shared/ and its reviewed provenance. Default and --check are read-only; --write
// refreshes the marked block after a reviewed shared/ update. No network or packages.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const write = process.argv.includes('--write');
if (write && process.argv.includes('--check')) throw new Error('choose --write or --check');
const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'shared/card-layout-provenance.json'), 'utf8'));
const cardPath = path.join(root, 'ha-trace-viewer.js');
let card = fs.readFileSync(cardPath, 'utf8');
const problems = [];
for (const [name, provenance] of Object.entries(manifest.sources)) {
  const raw = fs.readFileSync(path.join(root, 'shared', name));
  if (crypto.createHash('sha256').update(raw).digest('hex') !== provenance.sha256) { problems.push(name + ': source hash differs from reviewed provenance'); continue; }
  const begin = '// BEGIN VENDORED ' + name + '\n', end = '\n// END VENDORED ' + name;
  if (card.split(begin).length !== 2 || card.split(end).length !== 2) { problems.push(name + ': missing or duplicate boundary'); continue; }
  const first = card.indexOf(begin) + begin.length, last = card.indexOf(end, first);
  const expected = raw.toString('utf8').split('// Node tests use the canonical factory;')[0].trimEnd();
  if (card.slice(first, last) !== expected) {
    if (write) card = card.slice(0, first) + expected + card.slice(last);
    else problems.push(name + ': vendored block drift');
  }
}
if ((card.match(/function createCardLayoutV1\(/g) || []).length !== 1) problems.push('competing card layout factories');
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
if (write) fs.writeFileSync(cardPath, card);
console.log('Card layout source/runtime/provenance parity PASS');
