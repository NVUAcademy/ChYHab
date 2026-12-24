'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {vocab}=require('../../duel.cjs');
const root=path.join(__dirname,'../..');
const out=path.join(__dirname,'.site');

// An explicit list prevents private chat code, accounts and multiplayer keys from shipping.
const files=new Map();
for(const name of ['index.html','demo.js','demo.css','sprout.svg','_headers']) {
  files.set(name,fs.readFileSync(path.join(__dirname,name)));
}
for(const name of ['assets/cast.webp','assets/world.webp','css/practice.css','css/arcade.css','css/buddy.css',
  'js/game-pool.js','js/practice.js','js/buddy-feedback.js','js/buddy.js']) {
  files.set(name,fs.readFileSync(path.join(root,name)));
}
files.set('js/words.js','window.CHYHAB_VOCAB='+JSON.stringify(vocab)+';');
fs.mkdirSync(out,{recursive:true});
for(const entry of fs.readdirSync(out,{withFileTypes:true,recursive:true})) {
  const file=path.relative(out,path.join(entry.parentPath,entry.name)).split(path.sep).join('/');
  if(entry.isSymbolicLink()||(!entry.isDirectory()&&!files.has(file))) throw Error('Unexpected public file: '+file);
}
for(const [name,data] of files) {
  if(name.endsWith('.js')&&/\bfetch\s*\(|\/coach|\/duel|XMLHttpRequest|WebSocket|sendBeacon|127\.0\.0\.1/.test(String(data))) {
    throw Error('Public ChyBuddy must run offline: '+name);
  }
  fs.mkdirSync(path.dirname(path.join(out,name)),{recursive:true});
  fs.writeFileSync(path.join(out,name),data);
}
console.log('Built '+(files.size-1)+' public ChyBuddy files.');
