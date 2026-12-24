'use strict';
// Keep the full local app, private files, QA examples and the coach off the public origin.
const fs = require('node:fs');
const path = require('node:path');
const { files } = require('../online.cjs');
const { vocab } = require('../duel.cjs');
const site = path.join(__dirname, '.site');
const generated = path.join(__dirname, '.generated');
const bank = JSON.stringify(vocab);
const assets = new Map(files.map(file => [
  file === 'online.html' ? 'index.html' : file,
  fs.readFileSync(path.join(__dirname, '..', file))
]));
assets.set('js/words.js', 'window.CHYHAB_VOCAB=' + bank + ';');
assets.set('_headers', `/*
  Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/assets/*
  Cache-Control: public, max-age=604800
`);
fs.mkdirSync(site, {recursive:true});
for (const file of fs.readdirSync(site, {recursive:true, withFileTypes:true})) {
  const relative = path.relative(site, path.join(file.parentPath,file.name)).split(path.sep).join('/');
  if (file.isSymbolicLink() || (!file.isDirectory() && !assets.has(relative))) {
    throw Error('Unexpected public file: ' + relative);
  }
}
for (const [file, content] of assets) {
  const output = path.join(site, file);
  fs.mkdirSync(path.dirname(output), {recursive:true});
  fs.writeFileSync(output, content);
}
fs.mkdirSync(generated, {recursive:true});
fs.writeFileSync(path.join(generated, 'words.json'), bank);
console.log('Prepared ' + (assets.size - 1) + ' Meteor files.');
