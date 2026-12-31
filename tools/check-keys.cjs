'use strict';
// Dev helper: lists text keys used by index.html / ui.js that are missing in en.js.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const T = require(path.join(root, 'src/text/en.js')).en;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ui = fs.readFileSync(path.join(root, 'src/ui.js'), 'utf8');
const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
const keys = new Set();
let m;
const reHtml = /data-i18n(?:-aria|-placeholder)?="([^"]+)"/g;
while ((m = reHtml.exec(html))) keys.add(m[1]);
const reUi = /T\.([A-Za-z0-9_.]+)/g;
while ((m = reUi.exec(ui))) keys.add(m[1]);
const missing = [...keys].filter((k) => typeof get(T, k) !== 'string' && typeof get(T, k) !== 'function');
console.log('missing static keys:', missing);
const badFn = [...keys].filter((k) => /^why\./.test(k) && typeof get(T, k) !== 'function');
console.log('bad why keys:', badFn);
// Keys that hold objects/functions rather than plain text (expected).
const dynamic = missing.filter((k) => ['years', 'warnings', 'applianceNames', 'why', 'info'].indexOf(k) >= 0);
const unexpected = missing.filter((k) => dynamic.indexOf(k) < 0);
console.log('dynamic sections:', dynamic);
if (unexpected.length || badFn.length) process.exitCode = 1;
